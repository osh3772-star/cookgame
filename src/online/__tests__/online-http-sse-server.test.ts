import * as http from 'node:http';
import { afterEach, describe, expect, it } from 'vitest';
import {
  ONLINE_HTTP_SSE_DEFAULT_HOST,
  ONLINE_SESSION_HEADER,
  createOnlineHttpSseServer,
  type OnlineHttpSseServer
} from '../OnlineHttpSseServer';
import {
  ONLINE_DEFAULT_RULE_PROFILE_ID,
  ONLINE_MAP_ID,
  ONLINE_PROTOCOL_VERSION,
  type OnlineCommandAck,
  type OnlineKitchenCommandKind,
  type OnlineSeat,
  type OnlineStateChange
} from '../protocol';
import { BALLOON_STATIONS } from '../../visual/story16/story-1-6-config';

interface JsonHttpResponse {
  readonly status: number;
  readonly body: Record<string, unknown>;
}

interface RoomTicketBody {
  readonly ok: true;
  readonly roomCode: string;
  readonly sessionId: string;
  readonly seat: OnlineSeat;
  readonly actorId: 'chef_1' | 'chef_2';
  readonly matchEpoch: number;
  readonly connectionEpoch: number;
  readonly inputStreamEpoch: number;
  readonly reconnected: boolean;
}

interface SseClient {
  readonly statusCode: number;
  readonly messages: Record<string, unknown>[];
  readonly closedPromise: Promise<void>;
  nextMessage(timeoutMs?: number): Promise<Record<string, unknown>>;
  waitFor(
    predicate: (msg: Record<string, unknown>) => boolean,
    timeoutMs?: number
  ): Promise<Record<string, unknown>>;
  close(): Promise<void>;
}

interface HttpClientSession {
  roomCode: string;
  readonly sessionId: string;
  readonly seat: OnlineSeat;
  readonly actorId: 'chef_1' | 'chef_2';
  matchEpoch: number;
  connectionEpoch: number;
  inputStreamEpoch: number;
  moveSeq: number;
  commandSeq: number;
  x: number;
  z: number;
}

let activeServer: OnlineHttpSseServer | null = null;
const trackedSses: SseClient[] = [];

afterEach(async () => {
  await Promise.allSettled(trackedSses.splice(0).map((client) => client.close()));
  if (activeServer) {
    await activeServer.stop();
    activeServer = null;
  }
});

async function startTestServer(): Promise<{ server: OnlineHttpSseServer; url: string }> {
  const server = createOnlineHttpSseServer({
    host: ONLINE_HTTP_SSE_DEFAULT_HOST,
    port: 0,
    autoTick: false,
    keepaliveMs: 0
  });
  activeServer = server;
  const addr = await server.start();
  return { server, url: addr.url };
}

function sendRawHttp(
  baseUrl: string,
  method: string,
  path: string,
  rawBody?: string,
  headers: Record<string, string> = {}
): Promise<JsonHttpResponse> {
  return new Promise((resolve, reject) => {
    const target = new URL(path, baseUrl);
    const bodyBuf = rawBody !== undefined ? Buffer.from(rawBody, 'utf8') : null;
    const reqHeaders: Record<string, string | number> = { ...headers };
    if (bodyBuf !== null) {
      reqHeaders['content-length'] = bodyBuf.byteLength;
      if (!('content-type' in reqHeaders) && !('Content-Type' in reqHeaders)) {
        reqHeaders['content-type'] = 'application/json';
      }
    }
    const req = http.request(
      {
        hostname: target.hostname,
        port: Number(target.port),
        path: `${target.pathname}${target.search}`,
        method,
        headers: reqHeaders
      },
      (res) => {
        const chunks: Buffer[] = [];
        res.on('data', (chunk: Buffer) => chunks.push(chunk));
        res.on('end', () => {
          const text = Buffer.concat(chunks).toString('utf8');
          let parsed: Record<string, unknown> = {};
          try {
            parsed = text ? (JSON.parse(text) as Record<string, unknown>) : {};
          } catch {
            parsed = { raw: text };
          }
          resolve({ status: res.statusCode ?? 0, body: parsed });
        });
      }
    );
    req.on('error', reject);
    if (bodyBuf !== null) req.write(bodyBuf);
    req.end();
  });
}

function requestJson(
  baseUrl: string,
  method: string,
  path: string,
  body?: unknown,
  headers: Record<string, string> = {}
): Promise<JsonHttpResponse> {
  const raw = body !== undefined ? JSON.stringify(body) : undefined;
  return sendRawHttp(baseUrl, method, path, raw, headers);
}

function openSseClient(baseUrl: string, roomCode: string, sessionId: string): Promise<SseClient> {
  return new Promise((resolve, reject) => {
    const target = new URL(
      `/api/online/rooms/${encodeURIComponent(roomCode)}/events?sessionId=${encodeURIComponent(sessionId)}`,
      baseUrl
    );
    let buffer = '';
    let readCursor = 0;
    const messages: Record<string, unknown>[] = [];
    const waiters: Array<{
      predicate: (msg: Record<string, unknown>) => boolean;
      resolve: (msg: Record<string, unknown>) => void;
      reject: (err: Error) => void;
      timer: ReturnType<typeof setTimeout>;
    }> = [];

    let resolveClosed!: () => void;
    const closedPromise = new Promise<void>((r) => {
      resolveClosed = r;
    });

    const flushWaiters = (msg: Record<string, unknown>): void => {
      for (let i = waiters.length - 1; i >= 0; i -= 1) {
        const w = waiters[i];
        if (w.predicate(msg)) {
          waiters.splice(i, 1);
          clearTimeout(w.timer);
          w.resolve(msg);
        }
      }
    };

    const failWaiters = (reason: string): void => {
      while (waiters.length > 0) {
        const w = waiters.shift()!;
        clearTimeout(w.timer);
        w.reject(new Error(reason));
      }
    };

    const req = http.get(target, (res) => {
      res.setEncoding('utf8');
      res.on('data', (chunk: string) => {
        buffer += chunk.replace(/\r\n/g, '\n');
        let sep = buffer.indexOf('\n\n');
        while (sep >= 0) {
          const block = buffer.slice(0, sep);
          buffer = buffer.slice(sep + 2);
          const dataLines = block
            .split('\n')
            .filter((line) => line.startsWith('data:'))
            .map((line) => line.slice(5).trim());
          if (dataLines.length > 0) {
            const parsed = JSON.parse(dataLines.join('\n')) as Record<string, unknown>;
            messages.push(parsed);
            flushWaiters(parsed);
          }
          sep = buffer.indexOf('\n\n');
        }
      });

      const handleClose = (): void => {
        resolveClosed();
        failWaiters('SSE stream closed');
      };
      res.once('end', handleClose);
      res.once('close', handleClose);

      const client: SseClient = {
        statusCode: res.statusCode ?? 0,
        messages,
        closedPromise,
        nextMessage(timeoutMs = 2000): Promise<Record<string, unknown>> {
          if (readCursor < messages.length) {
            const msg = messages[readCursor];
            readCursor += 1;
            return Promise.resolve(msg);
          }
          return new Promise((resMsg, rejMsg) => {
            const timer = setTimeout(() => {
              const idx = waiters.findIndex((entry) => entry.timer === timer);
              if (idx >= 0) waiters.splice(idx, 1);
              rejMsg(new Error(`Timed out waiting for SSE message (${timeoutMs}ms)`));
            }, timeoutMs);
            waiters.push({
              predicate: () => true,
              resolve: (msg) => {
                readCursor = messages.indexOf(msg) + 1;
                resMsg(msg);
              },
              reject: rejMsg,
              timer
            });
          });
        },
        waitFor(
          predicate: (msg: Record<string, unknown>) => boolean,
          timeoutMs = 2000
        ): Promise<Record<string, unknown>> {
          for (let i = 0; i < messages.length; i += 1) {
            if (predicate(messages[i])) {
              return Promise.resolve(messages[i]);
            }
          }
          return new Promise((resMsg, rejMsg) => {
            const timer = setTimeout(() => {
              const idx = waiters.findIndex((entry) => entry.timer === timer);
              if (idx >= 0) waiters.splice(idx, 1);
              rejMsg(new Error(`Timed out waiting for matching SSE message (${timeoutMs}ms)`));
            }, timeoutMs);
            waiters.push({
              predicate,
              resolve: (msg) => {
                resMsg(msg);
              },
              reject: rejMsg,
              timer
            });
          });
        },
        close(): Promise<void> {
          req.destroy();
          return Promise.race([
            closedPromise,
            new Promise<void>((r) => setTimeout(r, 150))
          ]);
        }
      };

      trackedSses.push(client);
      resolve(client);
    });

    req.on('error', (err) => {
      resolveClosed();
      reject(err);
    });
  });
}

async function waitUntil(predicate: () => boolean, timeoutMs = 1500): Promise<void> {
  const start = Date.now();
  while (!predicate()) {
    if (Date.now() - start > timeoutMs) {
      throw new Error(`Condition not met within ${timeoutMs}ms`);
    }
    await new Promise((r) => setTimeout(r, 10));
  }
}

function stationStandPoint(stationId: string): readonly [number, number] {
  const spec = BALLOON_STATIONS.find((s) => s.stationId === stationId);
  if (!spec) throw new Error(`Missing station spec: ${stationId}`);
  return spec.standPointXZ;
}

function syncClientPosFromMessage(client: HttpClientSession, msg: Record<string, unknown>): void {
  const actors = msg.actors as Array<{ actorId: string; x: number; z: number }> | undefined;
  const mine = actors?.find((a) => a.actorId === client.actorId);
  if (mine) {
    client.x = mine.x;
    client.z = mine.z;
  }
}

function clientFromTicket(ticket: RoomTicketBody): HttpClientSession {
  const client: HttpClientSession = {
    roomCode: ticket.roomCode,
    sessionId: ticket.sessionId,
    seat: ticket.seat,
    actorId: ticket.actorId,
    matchEpoch: ticket.matchEpoch,
    connectionEpoch: ticket.connectionEpoch,
    inputStreamEpoch: Math.max(1, ticket.inputStreamEpoch),
    moveSeq: 0,
    commandSeq: 0,
    x: 0,
    z: 0
  };
  return client;
}

async function sendCommandInput(
  baseUrl: string,
  client: HttpClientSession,
  kind: OnlineKitchenCommandKind,
  extra: Record<string, unknown> = {}
): Promise<JsonHttpResponse> {
  client.commandSeq += 1;
  return requestJson(
    baseUrl,
    'POST',
    `/api/online/rooms/${client.roomCode}/input`,
    {
      type: 'command',
      sessionId: client.sessionId,
      matchEpoch: client.matchEpoch,
      connectionEpoch: client.connectionEpoch,
      inputStreamEpoch: client.inputStreamEpoch,
      actorId: client.actorId,
      commandSeq: client.commandSeq,
      kind,
      ...extra
    }
  );
}

async function sendMoveInput(
  baseUrl: string,
  client: HttpClientSession,
  dx: number,
  dz: number
): Promise<JsonHttpResponse> {
  client.moveSeq += 1;
  return requestJson(
    baseUrl,
    'POST',
    `/api/online/rooms/${client.roomCode}/input`,
    {
      type: 'move',
      sessionId: client.sessionId,
      matchEpoch: client.matchEpoch,
      connectionEpoch: client.connectionEpoch,
      inputStreamEpoch: client.inputStreamEpoch,
      moveSeq: client.moveSeq,
      dx,
      dz,
      dash: false
    }
  );
}

function latestStateVersion(sse: SseClient): number {
  for (let i = sse.messages.length - 1; i >= 0; i -= 1) {
    const version = sse.messages[i].version;
    if (typeof version === 'number') return version;
  }
  return 0;
}

async function moveHttpClientWaypoints(
  server: OnlineHttpSseServer,
  baseUrl: string,
  client: HttpClientSession,
  sse: SseClient,
  waypoints: readonly (readonly [number, number])[]
): Promise<void> {
  for (const [tx, tz] of waypoints) {
    for (let tick = 0; tick < 120; tick += 1) {
      const dist = Math.hypot(tx - client.x, tz - client.z);
      if (dist <= 0.14) break;
      const minVer = latestStateVersion(sse);
      await sendMoveInput(baseUrl, client, (tx - client.x) / dist, (tz - client.z) / dist);
      server.stepOnce(0.05);
      const change = await sse.waitFor(
        (m) => m.type === 'state_change' && typeof m.version === 'number' && m.version > minVer
      );
      syncClientPosFromMessage(client, change);
    }
    await sendMoveInput(baseUrl, client, 0, 0);
    server.stepOnce(0.05);
  }
}

async function runHttpCommandAndAck(
  server: OnlineHttpSseServer,
  baseUrl: string,
  client: HttpClientSession,
  sse: SseClient,
  kind: OnlineKitchenCommandKind,
  extra: Record<string, unknown> = {}
): Promise<OnlineCommandAck> {
  const res = await sendCommandInput(baseUrl, client, kind, extra);
  expect(res.status).toBe(200);
  server.stepOnce(0.05);
  const ackMsg = await sse.waitFor(
    (m) => m.type === 'command_ack' && m.commandSeq === client.commandSeq
  );
  return ackMsg as unknown as OnlineCommandAck;
}

describe('OnlineHttpSseServer integration suite (1-10)', () => {
  it('1. binds 127.0.0.1 by default and throws when binding 0.0.0.0 without allowPublicBind', async () => {
    expect(() =>
      createOnlineHttpSseServer({ host: '0.0.0.0', port: 0, autoTick: false })
    ).toThrow(/allowPublicBind/i);

    const defaultServer = createOnlineHttpSseServer({ port: 0, autoTick: false, keepaliveMs: 0 });
    activeServer = defaultServer;
    const addr = await defaultServer.start();
    expect(addr.host).toBe('127.0.0.1');
    expect(addr.port).toBeGreaterThan(0);
  });

  it('2. GET /api/online/health returns 200 with ok, rooms, protocolVersion, and uptimeMs', async () => {
    const { url } = await startTestServer();
    const res1 = await requestJson(url, 'GET', '/api/online/health');
    expect(res1.status).toBe(200);
    expect(res1.body.ok).toBe(true);
    expect(res1.body.rooms).toBe(0);
    expect(res1.body.protocolVersion).toBe(ONLINE_PROTOCOL_VERSION);
    expect(typeof res1.body.uptimeMs).toBe('number');
    expect(res1.body.uptimeMs as number).toBeGreaterThanOrEqual(0);

    await requestJson(url, 'POST', '/api/online/rooms', {
      protocolVersion: ONLINE_PROTOCOL_VERSION,
      mapId: ONLINE_MAP_ID,
      ruleProfileId: ONLINE_DEFAULT_RULE_PROFILE_ID
    });
    const res2 = await requestJson(url, 'GET', '/api/online/health');
    expect(res2.status).toBe(200);
    expect(res2.body.rooms).toBe(1);
  });

  it('3. creates room for client A (201, P1/chef_1), joins client B (200, P2/chef_2), and rejects client C with 409 ROOM_FULL', async () => {
    const { url } = await startTestServer();
    const createRes = await requestJson(url, 'POST', '/api/online/rooms', {});
    expect(createRes.status).toBe(201);
    const ticketA = createRes.body as unknown as RoomTicketBody;
    expect(ticketA.ok).toBe(true);
    expect(ticketA.seat).toBe('P1');
    expect(ticketA.actorId).toBe('chef_1');

    const joinResB = await requestJson(url, 'POST', `/api/online/rooms/${ticketA.roomCode}/join`, {});
    expect(joinResB.status).toBe(200);
    const ticketB = joinResB.body as unknown as RoomTicketBody;
    expect(ticketB.ok).toBe(true);
    expect(ticketB.seat).toBe('P2');
    expect(ticketB.actorId).toBe('chef_2');

    const joinResC = await requestJson(url, 'POST', `/api/online/rooms/${ticketA.roomCode}/join`, {});
    expect(joinResC.status).toBe(409);
    expect(joinResC.body.ok).toBe(false);
    expect(joinResC.body.reason).toBe('ROOM_FULL');
  });

  it('4. SSE streams for both A and B receive full_snapshot as their first data message', async () => {
    const { url } = await startTestServer();
    const createRes = await requestJson(url, 'POST', '/api/online/rooms', {});
    const ticketA = createRes.body as unknown as RoomTicketBody;
    const joinRes = await requestJson(url, 'POST', `/api/online/rooms/${ticketA.roomCode}/join`, {});
    const ticketB = joinRes.body as unknown as RoomTicketBody;

    const sseA = await openSseClient(url, ticketA.roomCode, ticketA.sessionId);
    const sseB = await openSseClient(url, ticketB.roomCode, ticketB.sessionId);
    expect(sseA.statusCode).toBe(200);
    expect(sseB.statusCode).toBe(200);

    const firstA = await sseA.nextMessage();
    const firstB = await sseB.nextMessage();
    expect(firstA.type).toBe('full_snapshot');
    expect(firstA.roomCode).toBe(ticketA.roomCode);
    expect(firstA.roomPhase).toBe('LOBBY');
    expect(firstB.type).toBe('full_snapshot');
    expect(firstB.roomCode).toBe(ticketA.roomCode);
    expect(firstB.roomPhase).toBe('LOBBY');
  });

  it('5. both ready + P1 start then stepOnce broadcasts state_change to both SSE streams and ticks timer once per dt', async () => {
    const { server, url } = await startTestServer();
    const ticketA = (await requestJson(url, 'POST', '/api/online/rooms', {})).body as unknown as RoomTicketBody;
    const ticketB = (
      await requestJson(url, 'POST', `/api/online/rooms/${ticketA.roomCode}/join`, {})
    ).body as unknown as RoomTicketBody;

    const clientA = clientFromTicket(ticketA);
    const clientB = clientFromTicket(ticketB);
    const sseA = await openSseClient(url, clientA.roomCode, clientA.sessionId);
    const sseB = await openSseClient(url, clientB.roomCode, clientB.sessionId);
    await sseA.nextMessage();
    await sseB.nextMessage();

    await sendCommandInput(url, clientA, 'ready', { ready: true });
    await sendCommandInput(url, clientB, 'ready', { ready: true });
    server.stepOnce(0.05);

    const readyChangeA = await sseA.waitFor((m) => m.type === 'state_change');
    const readyChangeB = await sseB.waitFor((m) => m.type === 'state_change');
    expect(readyChangeA.roomPhase).toBe('LOBBY');
    expect(readyChangeB.roomPhase).toBe('LOBBY');

    await sendCommandInput(url, clientA, 'start');
    server.stepOnce(0.05);

    const startChangeA = (await sseA.waitFor(
      (m) => m.type === 'state_change' && m.roomPhase === 'PLAYING'
    )) as unknown as OnlineStateChange;
    const startChangeB = (await sseB.waitFor(
      (m) => m.type === 'state_change' && m.roomPhase === 'PLAYING'
    )) as unknown as OnlineStateChange;
    expect(startChangeA.roomPhase).toBe('PLAYING');
    expect(startChangeB.roomPhase).toBe('PLAYING');

    for (let i = 0; i < 10; i += 1) {
      server.stepOnce(0.1);
    }
    const tickChangeA = (await sseA.waitFor(
      (m) =>
        m.type === 'state_change' &&
        typeof (m.engine as { remainingSeconds?: number } | undefined)?.remainingSeconds === 'number' &&
        (m.engine as { remainingSeconds: number }).remainingSeconds <= 249.0001
    )) as unknown as OnlineStateChange;
    const tickChangeB = (await sseB.waitFor(
      (m) =>
        m.type === 'state_change' &&
        typeof (m.engine as { remainingSeconds?: number } | undefined)?.remainingSeconds === 'number' &&
        (m.engine as { remainingSeconds: number }).remainingSeconds <= 249.0001
    )) as unknown as OnlineStateChange;

    expect(tickChangeA.engine.remainingSeconds).toBeCloseTo(248.95, 4);
    expect(tickChangeB.engine.remainingSeconds).toBeCloseTo(248.95, 4);
  });

  it('6. P1 chops lettuce and P2 plates & serves (+28 TEST), syncing score to both and routing command_ack only to requesting seat', async () => {
    const { server, url } = await startTestServer();
    const ticketA = (await requestJson(url, 'POST', '/api/online/rooms', {})).body as unknown as RoomTicketBody;
    const ticketB = (
      await requestJson(url, 'POST', `/api/online/rooms/${ticketA.roomCode}/join`, {})
    ).body as unknown as RoomTicketBody;

    const clientA = clientFromTicket(ticketA);
    const clientB = clientFromTicket(ticketB);
    const sseA = await openSseClient(url, clientA.roomCode, clientA.sessionId);
    const sseB = await openSseClient(url, clientB.roomCode, clientB.sessionId);

    const snapA = await sseA.nextMessage();
    const snapB = await sseB.nextMessage();
    syncClientPosFromMessage(clientA, snapA);
    syncClientPosFromMessage(clientB, snapB);

    await runHttpCommandAndAck(server, url, clientA, sseA, 'ready', { ready: true });
    await runHttpCommandAndAck(server, url, clientB, sseB, 'ready', { ready: true });
    await runHttpCommandAndAck(server, url, clientA, sseA, 'start');

    // P2 gets clean plate at south_1 and waits on left lane
    const plateSouth1 = stationStandPoint('balloon_plate_south_1');
    await moveHttpClientWaypoints(server, url, clientB, sseB, [[0.9, 1.7], [0.1, 1.7], plateSouth1]);
    const plateAck = await runHttpCommandAndAck(server, url, clientB, sseB, 'interact');
    expect(plateAck.outcome?.action).toBe('pickup_plate');
    await moveHttpClientWaypoints(server, url, clientB, sseB, [[-1.35, 1.65], [-1.35, -0.4]]);

    // Keep clientA position synced from latest broadcast before A moves
    for (const msg of sseA.messages) syncClientPosFromMessage(clientA, msg);

    // P1 grabs lettuce, places on chop_top, chops 3x, steps aside
    const lettuceCrate = stationStandPoint('balloon_crate_lettuce');
    const chopTop = stationStandPoint('balloon_chop_top');
    await moveHttpClientWaypoints(server, url, clientA, sseA, [[1.45, 1.1], lettuceCrate]);
    const pickAck = await runHttpCommandAndAck(server, url, clientA, sseA, 'interact');
    expect(pickAck.outcome?.action).toBe('pickup_ingredient');

    await moveHttpClientWaypoints(server, url, clientA, sseA, [[1.35, -1.35], [-1.35, -1.35], chopTop]);
    await runHttpCommandAndAck(server, url, clientA, sseA, 'interact');
    for (let c = 0; c < 3; c += 1) {
      await runHttpCommandAndAck(server, url, clientA, sseA, 'chop');
    }
    await moveHttpClientWaypoints(server, url, clientA, sseA, [[-0.9, -1.35]]);

    for (const msg of sseB.messages) syncClientPosFromMessage(clientB, msg);

    // P2 plates chopped lettuce and serves at north service pass
    const servicePass = stationStandPoint('balloon_service_pass');
    await moveHttpClientWaypoints(server, url, clientB, sseB, [[-1.35, -1.5], chopTop]);
    const addAck = await runHttpCommandAndAck(server, url, clientB, sseB, 'interact');
    expect(addAck.outcome?.action).toBe('add_to_plate');

    await moveHttpClientWaypoints(server, url, clientB, sseB, [[-1.35, -2.35], servicePass]);
    const serveAck = await runHttpCommandAndAck(server, url, clientB, sseB, 'interact');
    expect(serveAck.status).toBe('applied');
    expect(serveAck.outcome?.action).toBe('served_order');
    expect(serveAck.outcome?.scoreDelta).toBe(28);

    const scoreChangeA = (await sseA.waitFor(
      (m) => m.type === 'state_change' && (m.engine as { score?: number } | undefined)?.score === 28
    )) as unknown as OnlineStateChange;
    const scoreChangeB = (await sseB.waitFor(
      (m) => m.type === 'state_change' && (m.engine as { score?: number } | undefined)?.score === 28
    )) as unknown as OnlineStateChange;

    expect(scoreChangeA.engine.score).toBe(28);
    expect(scoreChangeB.engine.score).toBe(28);

    // Seat isolation: sseA must never receive P2 command_acks; sseB must never receive P1 command_acks
    expect(sseA.messages.some((m) => m.type === 'command_ack' && m.seat === 'P2')).toBe(false);
    expect(sseB.messages.some((m) => m.type === 'command_ack' && m.seat === 'P1')).toBe(false);
  });

  it('7. resending the same commandSeq returns duplicate: true ack without altering score or deliveries', async () => {
    const { server, url } = await startTestServer();
    const ticketA = (await requestJson(url, 'POST', '/api/online/rooms', {})).body as unknown as RoomTicketBody;
    const ticketB = (
      await requestJson(url, 'POST', `/api/online/rooms/${ticketA.roomCode}/join`, {})
    ).body as unknown as RoomTicketBody;

    const clientA = clientFromTicket(ticketA);
    const clientB = clientFromTicket(ticketB);
    const sseA = await openSseClient(url, clientA.roomCode, clientA.sessionId);
    const sseB = await openSseClient(url, clientB.roomCode, clientB.sessionId);
    syncClientPosFromMessage(clientA, await sseA.nextMessage());
    await sseB.nextMessage();

    await runHttpCommandAndAck(server, url, clientA, sseA, 'ready', { ready: true });
    await runHttpCommandAndAck(server, url, clientB, sseB, 'ready', { ready: true });
    await runHttpCommandAndAck(server, url, clientA, sseA, 'start');

    // Move clientB south out of clientA's way first, then clientA does one ready command retransmit & chop/serve
    const lettuceCrate = stationStandPoint('balloon_crate_lettuce');
    const chopTop = stationStandPoint('balloon_chop_top');
    const plateSouth1 = stationStandPoint('balloon_plate_south_1');
    const servicePass = stationStandPoint('balloon_service_pass');

    await moveHttpClientWaypoints(server, url, clientA, sseA, [[0.0, 1.7], [1.45, 1.7], lettuceCrate]);
    await runHttpCommandAndAck(server, url, clientA, sseA, 'interact');
    await moveHttpClientWaypoints(server, url, clientA, sseA, [[1.35, -1.35], [-1.35, -1.35], chopTop]);
    await runHttpCommandAndAck(server, url, clientA, sseA, 'interact');
    for (let c = 0; c < 3; c += 1) await runHttpCommandAndAck(server, url, clientA, sseA, 'chop');
    await moveHttpClientWaypoints(server, url, clientA, sseA, [[-1.35, 1.65], plateSouth1]);
    await runHttpCommandAndAck(server, url, clientA, sseA, 'interact');
    await moveHttpClientWaypoints(server, url, clientA, sseA, [[-1.35, 1.65], [-1.35, -1.5], chopTop]);
    await runHttpCommandAndAck(server, url, clientA, sseA, 'interact');
    await moveHttpClientWaypoints(server, url, clientA, sseA, [[-1.35, -2.35], servicePass]);

    const firstServeAck = await runHttpCommandAndAck(server, url, clientA, sseA, 'interact');
    expect(firstServeAck.outcome?.scoreDelta).toBe(28);
    const serveSeq = firstServeAck.commandSeq;

    // Resend exact same commandSeq over HTTP
    const dupHttpRes = await requestJson(url, 'POST', `/api/online/rooms/${clientA.roomCode}/input`, {
      type: 'command',
      sessionId: clientA.sessionId,
      matchEpoch: clientA.matchEpoch,
      connectionEpoch: clientA.connectionEpoch,
      inputStreamEpoch: clientA.inputStreamEpoch,
      actorId: clientA.actorId,
      commandSeq: serveSeq,
      kind: 'interact'
    });
    expect(dupHttpRes.status).toBe(200);
    const dupAck = dupHttpRes.body.ack as OnlineCommandAck;
    expect(dupAck.duplicate).toBe(true);
    expect(dupAck.status).toBe('applied');
    expect(dupAck.outcome?.scoreDelta).toBe(28);

    server.stepOnce(0.05);
    const roomSnap = server.getDirectory().getRoom(clientA.roomCode)!.getFullSnapshot();
    expect(roomSnap.engineSnapshot.score).toBe(28);
    expect(roomSnap.engineSnapshot.deliveredHistory).toHaveLength(1);
  });

  it('8. enforces input guards: invalid JSON 400, >17KB body 413, disallowed Origin 403, session header/body mismatch 400', async () => {
    const { url } = await startTestServer();
    const ticketA = (await requestJson(url, 'POST', '/api/online/rooms', {})).body as unknown as RoomTicketBody;

    // Invalid JSON -> 400
    const badJsonRes = await sendRawHttp(url, 'POST', '/api/online/rooms', '{invalid-json');
    expect(badJsonRes.status).toBe(400);
    expect(badJsonRes.body.reason).toBe('INVALID_JSON');

    // >17KB payload -> 413
    const hugeBody = JSON.stringify({ filler: 'a'.repeat(17 * 1024) });
    const tooLargeRes = await sendRawHttp(url, 'POST', '/api/online/rooms', hugeBody);
    expect(tooLargeRes.status).toBe(413);
    expect(tooLargeRes.body.reason).toBe('PAYLOAD_TOO_LARGE');

    // Disallowed Origin -> 403
    const badOriginRes = await requestJson(url, 'GET', '/api/online/health', undefined, {
      origin: 'https://untrusted.example.com'
    });
    expect(badOriginRes.status).toBe(403);
    expect(badOriginRes.body.reason).toBe('ORIGIN_NOT_ALLOWED');

    // x-online-session header disagrees with body sessionId -> 400
    const mismatchRes = await requestJson(
      url,
      'POST',
      `/api/online/rooms/${ticketA.roomCode}/input`,
      {
        type: 'command',
        sessionId: ticketA.sessionId,
        matchEpoch: ticketA.matchEpoch,
        connectionEpoch: ticketA.connectionEpoch,
        inputStreamEpoch: 1,
        actorId: ticketA.actorId,
        commandSeq: 1,
        kind: 'ready'
      },
      { [ONLINE_SESSION_HEADER]: 'different-session-token' }
    );
    expect(mismatchRes.status).toBe(400);
    expect(mismatchRes.body.reason).toBe('SESSION_MISMATCH');
  });

  it('9. SSE disconnect puts seat in grace, /reconnect grants new connectionEpoch, and closing old socket never drops new generation', async () => {
    const { server, url } = await startTestServer();
    const ticketA = (await requestJson(url, 'POST', '/api/online/rooms', {})).body as unknown as RoomTicketBody;
    const ticketB = (
      await requestJson(url, 'POST', `/api/online/rooms/${ticketA.roomCode}/join`, {})
    ).body as unknown as RoomTicketBody;

    const clientA = clientFromTicket(ticketA);
    const clientB = clientFromTicket(ticketB);
    const sseA1 = await openSseClient(url, clientA.roomCode, clientA.sessionId);
    const sseB = await openSseClient(url, clientB.roomCode, clientB.sessionId);
    await sseA1.nextMessage();
    await sseB.nextMessage();

    await runHttpCommandAndAck(server, url, clientA, sseA1, 'ready', { ready: true });
    await runHttpCommandAndAck(server, url, clientB, sseB, 'ready', { ready: true });
    await runHttpCommandAndAck(server, url, clientA, sseA1, 'start');

    // Close P1 SSE socket -> seat P1 enters disconnect grace
    const epochGen1 = clientA.connectionEpoch;
    await sseA1.close();
    const room = server.getDirectory().getRoom(clientA.roomCode)!;
    await waitUntil(() => room.getFullSnapshot().seats[0].connection === 'grace');

    // P1 calls /reconnect -> receives new connectionEpoch > epochGen1
    const reconn1Res = await requestJson(
      url,
      'POST',
      `/api/online/rooms/${clientA.roomCode}/reconnect`,
      { sessionId: clientA.sessionId }
    );
    expect(reconn1Res.status).toBe(200);
    const ticketGen2 = reconn1Res.body as unknown as RoomTicketBody;
    expect(ticketGen2.reconnected).toBe(true);
    expect(ticketGen2.connectionEpoch).toBeGreaterThan(epochGen1);
    clientA.connectionEpoch = ticketGen2.connectionEpoch;

    // Now simulate lingering old stream open alongside a newer /reconnect generation:
    const sseA2 = await openSseClient(url, clientA.roomCode, clientA.sessionId);
    await sseA2.nextMessage();

    const reconn2Res = await requestJson(
      url,
      'POST',
      `/api/online/rooms/${clientA.roomCode}/reconnect`,
      { sessionId: clientA.sessionId }
    );
    expect(reconn2Res.status).toBe(200);
    const ticketGen3 = reconn2Res.body as unknown as RoomTicketBody;
    expect(ticketGen3.connectionEpoch).toBeGreaterThan(clientA.connectionEpoch);
    clientA.connectionEpoch = ticketGen3.connectionEpoch;

    const sseA3 = await openSseClient(url, clientA.roomCode, clientA.sessionId);
    await sseA3.nextMessage();
    server.stepOnce(0.05);
    await sseB.waitFor((m) => m.type === 'presentation_event' && m.kind === 'seat_disconnected');
    const disconnectCountBeforeOldClose = sseB.messages.filter(
      (m) => m.type === 'presentation_event' && m.kind === 'seat_disconnected'
    ).length;

    // Closing the superseded socket (sseA2) must NOT disconnect P1 gen3
    await sseA2.close();
    await new Promise((r) => setTimeout(r, 30));
    server.stepOnce(0.05);

    expect(room.getFullSnapshot().seats[0].connection).toBe('connected');
    expect(disconnectCountBeforeOldClose).toBe(1);
    expect(
      sseB.messages.filter(
        (m) => m.type === 'presentation_event' && m.kind === 'seat_disconnected'
      )
    ).toHaveLength(1);

    // P1 gen3 can still drive input cleanly
    const moveRes = await sendMoveInput(url, clientA, 0, 1);
    expect(moveRes.status).toBe(200);
    expect((moveRes.body.ack as { accepted: boolean }).accepted).toBe(true);
  });

  it('10. server.stop() cleanly shuts down active SSE connections without hanging', async () => {
    const { server, url } = await startTestServer();
    const ticketA = (await requestJson(url, 'POST', '/api/online/rooms', {})).body as unknown as RoomTicketBody;
    const ticketB = (
      await requestJson(url, 'POST', `/api/online/rooms/${ticketA.roomCode}/join`, {})
    ).body as unknown as RoomTicketBody;

    const sseA = await openSseClient(url, ticketA.roomCode, ticketA.sessionId);
    const sseB = await openSseClient(url, ticketB.roomCode, ticketB.sessionId);
    await sseA.nextMessage();
    await sseB.nextMessage();

    await Promise.race([
      server.stop(),
      new Promise((_, reject) =>
        setTimeout(() => reject(new Error('server.stop() timed out with active SSE connections')), 2000)
      )
    ]);
    activeServer = null;

    await Promise.race([
      Promise.all([sseA.closedPromise, sseB.closedPromise]),
      new Promise((_, reject) =>
        setTimeout(() => reject(new Error('Active SSE streams did not close after server.stop()')), 2000)
      )
    ]);
    expect(server.getAddress()).toBeNull();
  });
});
