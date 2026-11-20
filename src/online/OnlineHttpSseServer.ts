// Online two-player Story 1-6: HTTP + SSE authoritative server (Node standard library only).
//
// Exposes Story16OnlineRoomDirectory to two real browser clients over the endpoint contract used
// by `OnlineTransport.ts` (HttpSseOnlineClientTransport):
//
//   GET  /api/online/health                              → { ok, rooms, protocolVersion, uptimeMs }
//   POST /api/online/rooms                               → create room (creator = P1), room ticket
//   POST /api/online/rooms/:code/join                    → join by code (P2), room ticket
//   POST /api/online/rooms/:code/reconnect               → same-process return, room ticket
//   POST /api/online/rooms/:code/input                   → { type:'move'|'command', sessionId, ...frame }
//   GET  /api/online/rooms/:code/events?sessionId=...    → text/event-stream (JSON in `data:`)
//
// Room ticket: { ok, roomCode, sessionId, seat, actorId, matchEpoch, connectionEpoch,
//                inputStreamEpoch, reconnected, fullSnapshot[, settledCommands] }.
// SSE messages are unnamed (default `message` event) JSON objects with a `type`:
//   full_snapshot (once on open) · state_change · presentation_event (one per event) ·
//   command_ack (only to the owning seat) · room_closed. Keepalive comments every 15 s.
//
// Security defaults: binds 127.0.0.1 (a non-loopback host needs `allowPublicBind: true`), CORS only
// for the configured origins (default: localhost / 127.0.0.1 dev origins), 16 KB request bodies,
// sessionId is a server-issued random bearer token (clients never choose their seat or session).
//
// Node-only module. Node builtins are namespace-imported so that a browser bundle which reaches
// this file through `index.ts` does not fail at import time (nothing here runs in a browser).

import * as http from 'node:http';
import * as nodeCrypto from 'node:crypto';
import { parseChefAppearanceId } from '../visual/chef/ChefVisual';
import {
  ONLINE_DEFAULT_RULE_PROFILE_ID,
  ONLINE_MAP_ID,
  ONLINE_PROTOCOL_VERSION,
  type OnlineCommandAck,
  type OnlineFullSnapshot,
  type OnlineJoinRequest,
  type OnlineKitchenCommand,
  type OnlineMovementFrame,
  type OnlineRejectCode,
  type OnlineRoomCode,
  type OnlineSeat,
  type OnlineSeatGrant,
  type OnlineSessionId,
  type OnlineStepOutput
} from './protocol';
import {
  Story16OnlineRoomDirectory,
  type Story16OnlineRoom,
  type Story16OnlineRoomDirectoryOptions
} from './Story16OnlineRoom';

// ---------------------------------------------------------------------------------------------
// Options & public surface
// ---------------------------------------------------------------------------------------------

export const ONLINE_HTTP_SSE_DEFAULT_HOST = '127.0.0.1';
export const ONLINE_HTTP_SSE_DEFAULT_PORT = 8787;
export const ONLINE_HTTP_SSE_DEFAULT_TICK_HZ = 20;
export const ONLINE_HTTP_SSE_DEFAULT_KEEPALIVE_MS = 15_000;
export const ONLINE_HTTP_SSE_MAX_BODY_BYTES = 16 * 1024;
export const ONLINE_SESSION_HEADER = 'x-online-session';

/** Default CORS allow-list; any `http(s)://localhost|127.0.0.1|[::1][:port]` origin is also allowed
 *  while `allowLoopbackDevOrigins` is true. */
export const ONLINE_HTTP_SSE_DEFAULT_ALLOWED_ORIGINS: readonly string[] = [
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:4173',
  'http://127.0.0.1:4173'
];

export interface OnlineHttpSseServerOptions {
  /** Default 127.0.0.1. Any non-loopback host (e.g. 0.0.0.0) also needs `allowPublicBind: true`. */
  readonly host?: string;
  /** Default 8787; 0 picks a free port (see getAddress()). */
  readonly port?: number;
  /** Explicit opt-in for binding a non-loopback interface. */
  readonly allowPublicBind?: boolean;
  /** Exact origins allowed for CORS (in addition to loopback dev origins, see below). */
  readonly allowedOrigins?: readonly string[];
  /** Allow any localhost / 127.0.0.1 / [::1] origin on any port. Default true. */
  readonly allowLoopbackDevOrigins?: boolean;
  /** Run the fixed tick loop after start(). Default true; false = drive it with stepOnce(dt). */
  readonly autoTick?: boolean;
  /** Fixed tick rate (pilot setting 20 Hz → 50 ms). */
  readonly tickHz?: number;
  /** SSE keepalive comment interval; 0 disables. Default 15000 ms. */
  readonly keepaliveMs?: number;
  /** Request body limit. Default 16 KB. */
  readonly maxBodyBytes?: number;
  /** Existing directory to serve (tests); otherwise one is created from `directoryOptions`. */
  readonly directory?: Story16OnlineRoomDirectory;
  readonly directoryOptions?: Story16OnlineRoomDirectoryOptions;
  /** Session token factory (tests). Default: random UUID. */
  readonly createSessionId?: () => OnlineSessionId;
  readonly logger?: {
    readonly info?: (message: string) => void;
    readonly warn?: (message: string, error?: unknown) => void;
  };
}

export interface OnlineHttpSseServerAddress {
  readonly host: string;
  readonly port: number;
  readonly url: string;
}

export interface OnlineHttpSseStepSummary {
  readonly rooms: number;
  readonly streams: number;
  readonly closedRooms: readonly OnlineRoomCode[];
}

export interface OnlineHttpSseServer {
  start(): Promise<OnlineHttpSseServerAddress>;
  stop(): Promise<void>;
  getAddress(): OnlineHttpSseServerAddress | null;
  getDirectory(): Story16OnlineRoomDirectory;
  /** One fixed step for every room + broadcast. Deterministic when `autoTick: false`. */
  stepOnce(dtSeconds: number): OnlineHttpSseStepSummary;
}

// ---------------------------------------------------------------------------------------------
// Internals
// ---------------------------------------------------------------------------------------------

class HttpError extends Error {
  constructor(
    public readonly status: number,
    public readonly reason: string,
    message: string
  ) {
    super(message);
    this.name = 'HttpError';
  }
}

interface SseStream {
  readonly roomCode: OnlineRoomCode;
  readonly sessionId: OnlineSessionId;
  readonly seat: OnlineSeat;
  /** Connection generation the stream was opened for (disconnect guard). */
  readonly connectionEpoch: number;
  readonly res: http.ServerResponse;
  closed: boolean;
}

const LOOPBACK_BIND_HOSTS = new Set(['127.0.0.1', 'localhost', '::1']);
const LOOPBACK_ORIGIN = /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d{1,5})?$/i;
const ROOM_CODE_PATTERN = /^[A-Z0-9]{3,12}$/;

/** Room rejection → HTTP status (game-level input rejections stay 200 with an ack). */
function statusForReject(reason: OnlineRejectCode): number {
  switch (reason) {
    case 'ROOM_NOT_FOUND':
      return 404;
    case 'UNKNOWN_SESSION':
      return 401;
    case 'SEAT_SPOOF_REJECTED':
      return 403;
    case 'ROOM_FULL':
    case 'MATCH_IN_PROGRESS':
      return 409;
    case 'ROOM_CLOSED':
    case 'RECONNECT_GRACE_EXPIRED':
      return 410;
    default:
      return 400;
  }
}

function readString(value: unknown): string | null {
  return typeof value === 'string' && value.length > 0 ? value : null;
}

function headerValue(req: http.IncomingMessage, name: string): string | null {
  const raw = req.headers[name];
  return readString(Array.isArray(raw) ? raw[0] : raw);
}

function normaliseRoomCode(raw: string): OnlineRoomCode | null {
  let decoded: string;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    return null;
  }
  const code = decoded.trim().toUpperCase();
  return ROOM_CODE_PATTERN.test(code) ? code : null;
}

function defaultSessionId(): OnlineSessionId {
  return typeof nodeCrypto.randomUUID === 'function'
    ? nodeCrypto.randomUUID()
    : nodeCrypto.randomBytes(16).toString('hex');
}

function joinRequestFrom(body: Record<string, unknown>): OnlineJoinRequest {
  return {
    protocolVersion: typeof body.protocolVersion === 'number' ? body.protocolVersion : ONLINE_PROTOCOL_VERSION,
    mapId: readString(body.mapId) ?? ONLINE_MAP_ID,
    ruleProfileId: readString(body.ruleProfileId) ?? ONLINE_DEFAULT_RULE_PROFILE_ID,
    chefId: parseChefAppearanceId(readString(body.chefId)) ?? 'default'
  };
}

function readJsonBody(req: http.IncomingMessage, limit: number): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    const declared = Number(headerValue(req, 'content-length'));
    if (Number.isFinite(declared) && declared > limit) {
      req.resume();
      reject(new HttpError(413, 'PAYLOAD_TOO_LARGE', `request body exceeds ${limit} bytes`));
      return;
    }
    const chunks: Buffer[] = [];
    let size = 0;
    let settled = false;
    req.on('data', (chunk: Buffer) => {
      if (settled) return;
      size += chunk.length;
      if (size > limit) {
        settled = true;
        req.resume();
        reject(new HttpError(413, 'PAYLOAD_TOO_LARGE', `request body exceeds ${limit} bytes`));
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (settled) return;
      settled = true;
      const text = Buffer.concat(chunks).toString('utf8').trim();
      if (text.length === 0) {
        resolve({});
        return;
      }
      try {
        const parsed: unknown = JSON.parse(text);
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
          reject(new HttpError(400, 'INVALID_JSON', 'request body must be a JSON object'));
          return;
        }
        resolve(parsed as Record<string, unknown>);
      } catch {
        reject(new HttpError(400, 'INVALID_JSON', 'request body is not valid JSON'));
      }
    });
    req.on('error', () => {
      if (settled) return;
      settled = true;
      reject(new HttpError(400, 'BAD_REQUEST', 'request stream error'));
    });
  });
}

function sendJson(res: http.ServerResponse, status: number, body: unknown): void {
  if (res.headersSent || res.writableEnded) return;
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store'
  });
  res.end(JSON.stringify(body));
}

function sendError(res: http.ServerResponse, status: number, reason: string, message: string): void {
  sendJson(res, status, { ok: false, reason, message });
}

// ---------------------------------------------------------------------------------------------
// Factory
// ---------------------------------------------------------------------------------------------

export function createOnlineHttpSseServer(options: OnlineHttpSseServerOptions = {}): OnlineHttpSseServer {
  const host = options.host ?? ONLINE_HTTP_SSE_DEFAULT_HOST;
  if (!LOOPBACK_BIND_HOSTS.has(host) && options.allowPublicBind !== true) {
    throw new Error(
      `OnlineHttpSseServer: refusing to bind non-loopback host "${host}" without allowPublicBind: true`
    );
  }
  const port =
    typeof options.port === 'number' && Number.isInteger(options.port) && options.port >= 0 && options.port <= 65535
      ? options.port
      : ONLINE_HTTP_SSE_DEFAULT_PORT;
  const tickHz =
    typeof options.tickHz === 'number' && Number.isFinite(options.tickHz) && options.tickHz > 0 && options.tickHz <= 120
      ? options.tickHz
      : ONLINE_HTTP_SSE_DEFAULT_TICK_HZ;
  const keepaliveMs =
    typeof options.keepaliveMs === 'number' && Number.isFinite(options.keepaliveMs) && options.keepaliveMs >= 0
      ? options.keepaliveMs
      : ONLINE_HTTP_SSE_DEFAULT_KEEPALIVE_MS;
  const maxBodyBytes =
    typeof options.maxBodyBytes === 'number' && Number.isInteger(options.maxBodyBytes) && options.maxBodyBytes > 0
      ? options.maxBodyBytes
      : ONLINE_HTTP_SSE_MAX_BODY_BYTES;
  const allowedOrigins = new Set(options.allowedOrigins ?? ONLINE_HTTP_SSE_DEFAULT_ALLOWED_ORIGINS);
  const allowLoopbackDevOrigins = options.allowLoopbackDevOrigins !== false;
  const autoTick = options.autoTick !== false;
  const createSessionId = options.createSessionId ?? defaultSessionId;
  const log = options.logger ?? {};

  const directory = options.directory ?? new Story16OnlineRoomDirectory(options.directoryOptions ?? {});
  /** Rooms created through this server (the directory has no listing API). */
  const roomCodes = new Set<OnlineRoomCode>();
  /** roomCode → sessionId → latest connectionEpoch granted to that session. */
  const sessionEpochs = new Map<OnlineRoomCode, Map<OnlineSessionId, number>>();
  const streams = new Set<SseStream>();
  const createdAt = Date.now();

  let server: http.Server | null = null;
  let address: OnlineHttpSseServerAddress | null = null;
  let tickTimer: ReturnType<typeof setInterval> | null = null;
  let keepaliveTimer: ReturnType<typeof setInterval> | null = null;
  let stopping = false;

  // --- sessions & tickets --------------------------------------------------------------------

  const recordGrant = (roomCode: OnlineRoomCode, sessionId: OnlineSessionId, grant: OnlineSeatGrant): void => {
    let bySession = sessionEpochs.get(roomCode);
    if (!bySession) {
      bySession = new Map();
      sessionEpochs.set(roomCode, bySession);
    }
    bySession.set(sessionId, grant.connectionEpoch);
  };

  const isKnownSession = (roomCode: OnlineRoomCode, sessionId: OnlineSessionId): boolean =>
    sessionEpochs.get(roomCode)?.has(sessionId) === true;

  const ticket = (
    roomCode: OnlineRoomCode,
    sessionId: OnlineSessionId,
    grant: OnlineSeatGrant,
    snapshot: OnlineFullSnapshot,
    extra: Record<string, unknown> = {}
  ): Record<string, unknown> => ({
    ok: true,
    roomCode,
    sessionId,
    seat: grant.seat,
    actorId: grant.actorId,
    matchEpoch: grant.matchEpoch,
    connectionEpoch: grant.connectionEpoch,
    inputStreamEpoch: grant.inputStreamEpoch,
    reconnected: grant.reconnected,
    fullSnapshot: snapshot,
    ...extra
  });

  const roomOr404 = (roomCode: OnlineRoomCode): Story16OnlineRoom => {
    const room = roomCodes.has(roomCode) ? directory.getRoom(roomCode) : null;
    if (!room) throw new HttpError(404, 'ROOM_NOT_FOUND', 'room code not found');
    return room;
  };

  /** Header wins; a body sessionId that disagrees with the header is refused. */
  const sessionFrom = (req: http.IncomingMessage, body: Record<string, unknown> | null): OnlineSessionId => {
    const fromHeader = headerValue(req, ONLINE_SESSION_HEADER);
    const fromBody = body ? readString(body.sessionId) : null;
    if (fromHeader && fromBody && fromHeader !== fromBody) {
      throw new HttpError(400, 'SESSION_MISMATCH', 'session header and body disagree');
    }
    const sessionId = fromHeader ?? fromBody;
    if (!sessionId) throw new HttpError(401, 'UNKNOWN_SESSION', 'sessionId is required');
    return sessionId;
  };

  // --- SSE -----------------------------------------------------------------------------------

  const writeSse = (stream: SseStream, message: unknown): void => {
    if (stream.closed || stream.res.writableEnded) return;
    try {
      stream.res.write(`data: ${JSON.stringify(message)}\n\n`);
    } catch (error) {
      log.warn?.('[OnlineHttpSseServer] SSE write failed', error);
    }
  };

  const streamsOf = (roomCode: OnlineRoomCode): SseStream[] =>
    [...streams].filter((stream) => stream.roomCode === roomCode && !stream.closed);

  /**
   * Old-socket guard: a closing stream disconnects its session only if it belongs to the session's
   * latest connectionEpoch and no other open stream of that generation remains. A stream left over
   * from before a /reconnect therefore never cuts the new connection.
   */
  const onStreamClosed = (stream: SseStream): void => {
    if (stream.closed) return;
    stream.closed = true;
    streams.delete(stream);
    if (stopping) return;
    const latest = sessionEpochs.get(stream.roomCode)?.get(stream.sessionId);
    if (latest !== stream.connectionEpoch) return;
    const sibling = [...streams].some(
      (other) =>
        !other.closed &&
        other.roomCode === stream.roomCode &&
        other.sessionId === stream.sessionId &&
        other.connectionEpoch === stream.connectionEpoch
    );
    if (sibling) return;
    directory.getRoom(stream.roomCode)?.handleDisconnect(stream.sessionId);
  };

  const openEventStream = (
    req: http.IncomingMessage,
    res: http.ServerResponse,
    roomCode: OnlineRoomCode,
    sessionId: OnlineSessionId
  ): void => {
    const room = roomOr404(roomCode);
    const seat = room.getSeatOf(sessionId);
    const connectionEpoch = sessionEpochs.get(roomCode)?.get(sessionId);
    if (!seat || connectionEpoch === undefined) {
      throw new HttpError(401, 'UNKNOWN_SESSION', 'session has no seat in this room');
    }
    res.writeHead(200, {
      'content-type': 'text/event-stream; charset=utf-8',
      'cache-control': 'no-cache, no-transform',
      connection: 'keep-alive',
      'x-accel-buffering': 'no'
    });
    res.flushHeaders?.();
    req.socket.setKeepAlive?.(true);
    req.socket.setNoDelay?.(true);
    const stream: SseStream = { roomCode, sessionId, seat, connectionEpoch, res, closed: false };
    streams.add(stream);
    res.write('retry: 3000\n\n');
    writeSse(stream, room.getFullSnapshot());
    const close = (): void => onStreamClosed(stream);
    req.on('close', close);
    res.on('close', close);
  };

  const closeRoomStreams = (roomCode: OnlineRoomCode): void => {
    for (const stream of streamsOf(roomCode)) {
      writeSse(stream, { type: 'room_closed', roomCode });
      stream.closed = true;
      streams.delete(stream);
      try {
        stream.res.end();
      } catch {
        // Socket already gone.
      }
    }
  };

  const broadcast = (roomCode: OnlineRoomCode, output: OnlineStepOutput): void => {
    const roomStreams = streamsOf(roomCode);
    if (roomStreams.length === 0) return;
    if (output.stateChange) {
      for (const stream of roomStreams) writeSse(stream, output.stateChange);
    }
    for (const event of output.events) {
      for (const stream of roomStreams) writeSse(stream, event);
    }
    for (const ack of output.acks) {
      for (const stream of roomStreams) {
        if (stream.seat === ack.seat) writeSse(stream, ack);
      }
    }
  };

  const forgetRoom = (roomCode: OnlineRoomCode): void => {
    closeRoomStreams(roomCode);
    directory.removeRoom(roomCode);
    roomCodes.delete(roomCode);
    sessionEpochs.delete(roomCode);
  };

  // --- tick ----------------------------------------------------------------------------------

  const stepOnce = (dtSeconds: number): OnlineHttpSseStepSummary => {
    const closedRooms: OnlineRoomCode[] = [];
    for (const roomCode of [...roomCodes]) {
      const room = directory.getRoom(roomCode);
      if (!room) {
        forgetRoom(roomCode);
        closedRooms.push(roomCode);
        continue;
      }
      let output: OnlineStepOutput;
      try {
        output = room.step(dtSeconds);
      } catch (error) {
        log.warn?.(`[OnlineHttpSseServer] room ${roomCode} step failed; closing room`, error);
        room.close();
        forgetRoom(roomCode);
        closedRooms.push(roomCode);
        continue;
      }
      broadcast(roomCode, output);
      if (room.getRoomPhase() === 'CLOSED') {
        forgetRoom(roomCode);
        closedRooms.push(roomCode);
      }
    }
    return { rooms: roomCodes.size, streams: streams.size, closedRooms };
  };

  // --- CORS ----------------------------------------------------------------------------------

  const isOriginAllowed = (origin: string): boolean =>
    allowedOrigins.has(origin) || (allowLoopbackDevOrigins && LOOPBACK_ORIGIN.test(origin));

  /** Same-origin / non-browser requests carry no Origin and pass; foreign origins are refused. */
  const applyCors = (req: http.IncomingMessage, res: http.ServerResponse): boolean => {
    const origin = headerValue(req, 'origin');
    if (!origin) return true;
    if (!isOriginAllowed(origin)) return false;
    res.setHeader('access-control-allow-origin', origin);
    res.setHeader('vary', 'Origin');
    res.setHeader('access-control-allow-methods', 'GET, POST, OPTIONS');
    res.setHeader('access-control-allow-headers', `content-type, accept, ${ONLINE_SESSION_HEADER}`);
    res.setHeader('access-control-max-age', '600');
    return true;
  };

  // --- routes --------------------------------------------------------------------------------

  const handleCreateRoom = async (req: http.IncomingMessage, res: http.ServerResponse): Promise<void> => {
    const body = await readJsonBody(req, maxBodyBytes);
    const sessionId = createSessionId();
    const { room, join } = directory.createRoom(sessionId, joinRequestFrom(body));
    if (!join.ok || !room) {
      const reason = join.ok ? 'ROOM_CLOSED' : join.reason;
      sendError(res, statusForReject(reason), reason, join.ok ? 'room could not be created' : join.message);
      return;
    }
    roomCodes.add(room.roomCode);
    recordGrant(room.roomCode, sessionId, join.grant);
    log.info?.(`[OnlineHttpSseServer] room ${room.roomCode} created`);
    sendJson(res, 201, ticket(room.roomCode, sessionId, join.grant, join.snapshot));
  };

  const handleJoin = async (
    req: http.IncomingMessage,
    res: http.ServerResponse,
    roomCode: OnlineRoomCode
  ): Promise<void> => {
    const body = await readJsonBody(req, maxBodyBytes);
    roomOr404(roomCode);
    // A supplied sessionId is honoured only when it already belongs to this room (resume);
    // otherwise the server issues a fresh token, so a client can never pick its identity.
    const supplied = readString(body.sessionId) ?? headerValue(req, ONLINE_SESSION_HEADER);
    const sessionId = supplied && isKnownSession(roomCode, supplied) ? supplied : createSessionId();
    const result = directory.joinRoom(roomCode, sessionId, joinRequestFrom(body));
    if (!result.ok) {
      sendError(res, statusForReject(result.reason), result.reason, result.message);
      return;
    }
    recordGrant(roomCode, sessionId, result.grant);
    sendJson(res, 200, ticket(roomCode, sessionId, result.grant, result.snapshot));
  };

  const handleReconnect = async (
    req: http.IncomingMessage,
    res: http.ServerResponse,
    roomCode: OnlineRoomCode
  ): Promise<void> => {
    const body = await readJsonBody(req, maxBodyBytes);
    const room = roomOr404(roomCode);
    const sessionId = sessionFrom(req, body);
    if (!isKnownSession(roomCode, sessionId)) {
      throw new HttpError(401, 'UNKNOWN_SESSION', 'session has no seat in this room');
    }
    const result = room.handleReconnect(sessionId);
    if (!result.ok) {
      sendError(res, statusForReject(result.reason), result.reason, result.message);
      return;
    }
    // New generation first: the old stream's close can no longer disconnect this session.
    recordGrant(roomCode, sessionId, result.result.grant);
    sendJson(
      res,
      200,
      ticket(roomCode, sessionId, result.result.grant, result.result.snapshot, {
        settledCommands: result.result.settledCommands
      })
    );
  };

  const handleInput = async (
    req: http.IncomingMessage,
    res: http.ServerResponse,
    roomCode: OnlineRoomCode
  ): Promise<void> => {
    const body = await readJsonBody(req, maxBodyBytes);
    const room = roomOr404(roomCode);
    const sessionId = sessionFrom(req, body);
    if (!isKnownSession(roomCode, sessionId) || room.getSeatOf(sessionId) === null) {
      throw new HttpError(401, 'UNKNOWN_SESSION', 'session has no seat in this room');
    }
    // Game-level rejections (stale epoch, spoofed actor, wrong phase, …) answer 200 with the ack;
    // only transport/auth problems use HTTP errors.
    if (body.type === 'move') {
      const ack = room.submitMovement(sessionId, body as unknown as OnlineMovementFrame);
      sendJson(res, 200, { ok: true, ack });
      return;
    }
    if (body.type === 'command') {
      const ack: OnlineCommandAck = room.submitCommand(sessionId, body as unknown as OnlineKitchenCommand);
      sendJson(res, 200, { ok: true, ack });
      return;
    }
    throw new HttpError(400, 'INVALID_PAYLOAD', "input type must be 'move' or 'command'");
  };

  const route = async (req: http.IncomingMessage, res: http.ServerResponse): Promise<void> => {
    if (!applyCors(req, res)) {
      sendError(res, 403, 'ORIGIN_NOT_ALLOWED', 'origin not allowed');
      return;
    }
    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return;
    }
    const url = new URL(req.url ?? '/', 'http://localhost');
    const parts = url.pathname.split('/').filter((part) => part.length > 0);
    if (parts[0] !== 'api' || parts[1] !== 'online') {
      sendError(res, 404, 'NOT_FOUND', 'unknown endpoint');
      return;
    }
    const method = req.method ?? 'GET';

    if (parts.length === 3 && parts[2] === 'health') {
      if (method !== 'GET') throw new HttpError(405, 'METHOD_NOT_ALLOWED', 'use GET');
      sendJson(res, 200, {
        ok: true,
        rooms: roomCodes.size,
        protocolVersion: ONLINE_PROTOCOL_VERSION,
        uptimeMs: Date.now() - createdAt
      });
      return;
    }
    if (parts[2] !== 'rooms') {
      sendError(res, 404, 'NOT_FOUND', 'unknown endpoint');
      return;
    }
    if (parts.length === 3) {
      if (method !== 'POST') throw new HttpError(405, 'METHOD_NOT_ALLOWED', 'use POST');
      await handleCreateRoom(req, res);
      return;
    }
    if (parts.length !== 5) {
      sendError(res, 404, 'NOT_FOUND', 'unknown endpoint');
      return;
    }
    const roomCode = normaliseRoomCode(parts[3]);
    if (!roomCode) throw new HttpError(404, 'ROOM_NOT_FOUND', 'room code not found');
    const action = parts[4];

    if (action === 'events') {
      if (method !== 'GET') throw new HttpError(405, 'METHOD_NOT_ALLOWED', 'use GET');
      const sessionId = readString(url.searchParams.get('sessionId')) ?? headerValue(req, ONLINE_SESSION_HEADER);
      if (!sessionId) throw new HttpError(401, 'UNKNOWN_SESSION', 'sessionId is required');
      openEventStream(req, res, roomCode, sessionId);
      return;
    }
    if (method !== 'POST') throw new HttpError(405, 'METHOD_NOT_ALLOWED', 'use POST');
    if (action === 'join') return handleJoin(req, res, roomCode);
    if (action === 'reconnect') return handleReconnect(req, res, roomCode);
    if (action === 'input') return handleInput(req, res, roomCode);
    sendError(res, 404, 'NOT_FOUND', 'unknown endpoint');
  };

  const onRequest = (req: http.IncomingMessage, res: http.ServerResponse): void => {
    route(req, res).catch((error: unknown) => {
      if (error instanceof HttpError) {
        if (error.status === 413) res.setHeader('connection', 'close');
        sendError(res, error.status, error.reason, error.message);
        return;
      }
      log.warn?.('[OnlineHttpSseServer] request failed', error);
      sendError(res, 500, 'INTERNAL_ERROR', 'internal error');
    });
  };

  // --- lifecycle -----------------------------------------------------------------------------

  const startTimers = (): void => {
    if (autoTick && !tickTimer) {
      const dt = 1 / tickHz;
      tickTimer = setInterval(() => {
        stepOnce(dt);
      }, 1000 / tickHz);
    }
    if (keepaliveMs > 0 && !keepaliveTimer) {
      keepaliveTimer = setInterval(() => {
        for (const stream of streams) {
          if (stream.closed || stream.res.writableEnded) continue;
          try {
            stream.res.write(': keepalive\n\n');
          } catch {
            // Closed sockets are cleaned up by their close handler.
          }
        }
      }, keepaliveMs);
    }
  };

  const stopTimers = (): void => {
    if (tickTimer) clearInterval(tickTimer);
    if (keepaliveTimer) clearInterval(keepaliveTimer);
    tickTimer = null;
    keepaliveTimer = null;
  };

  return {
    start(): Promise<OnlineHttpSseServerAddress> {
      if (server && address) return Promise.resolve(address);
      stopping = false;
      const created = http.createServer(onRequest);
      server = created;
      return new Promise((resolve, reject) => {
        const onError = (error: Error): void => {
          created.off('listening', onListening);
          server = null;
          reject(error);
        };
        const onListening = (): void => {
          created.off('error', onError);
          const info = created.address();
          const boundPort = info && typeof info === 'object' ? info.port : port;
          const urlHost = host.includes(':') ? `[${host}]` : host;
          address = { host, port: boundPort, url: `http://${urlHost}:${boundPort}` };
          startTimers();
          log.info?.(`[OnlineHttpSseServer] listening on ${address.url}`);
          resolve(address);
        };
        created.once('error', onError);
        created.once('listening', onListening);
        created.listen(port, host);
      });
    },

    stop(): Promise<void> {
      stopping = true;
      stopTimers();
      for (const stream of [...streams]) {
        stream.closed = true;
        try {
          stream.res.end();
        } catch {
          // Socket already gone.
        }
      }
      streams.clear();
      const current = server;
      server = null;
      address = null;
      if (!current) return Promise.resolve();
      return new Promise((resolve) => {
        current.close(() => resolve());
        // SSE keeps sockets open; drop them so close() can finish.
        (current as http.Server & { closeAllConnections?: () => void }).closeAllConnections?.();
      });
    },

    getAddress(): OnlineHttpSseServerAddress | null {
      return address;
    },

    getDirectory(): Story16OnlineRoomDirectory {
      return directory;
    },

    stepOnce
  };
}
