/**
 * Story 1-6 online WebSocket transport (application level).
 *
 * - HTTP: `GET /health`, `POST /session` (principal token issue), CORS for loopback/dev.
 * - WebSocket: `/ws`, JSON payloads of the canonical `protocol.ts` messages.
 * - Room routing, handshake timeouts, ping/pong and the fixed clock live here;
 *   seat/epoch/grace/host/gameplay decisions belong to `Story16AuthoritativeRoom`.
 */
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { performance } from 'node:perf_hooks';
import type { Duplex } from 'node:stream';
import { WebSocket, WebSocketServer, type RawData } from 'ws';
import { STORY16_ONLINE_PROTOCOL_VERSION } from '../../../src/online/story16/protocol';
import {
  STORY16_TRANSPORT_SERVICE_NAME,
  isLoopbackHost,
  type Story16TransportConfig
} from './config';
import {
  createPrincipalId,
  hasPrincipalProtocolHeader,
  isOriginAllowed,
  isPrincipalId,
  issuePrincipalToken,
  parsePrincipalProtocolHeader,
  selectWebSocketSubprotocol,
  verifyPrincipalToken
} from './principal';
import {
  Story16RoomRegistry,
  type Story16TransportConnection
} from './room-registry';

const MAX_SESSION_BODY_BYTES = 4096;

interface TrackedWebSocket extends WebSocket {
  isAlive: boolean;
}

export interface Story16TransportServerHandle {
  readonly registry: Story16RoomRegistry;
  readonly wsPath: string;
  readonly httpUrl: string;
  readonly wsUrl: string;
  close(): Promise<void>;
}

function nowMs(): number {
  return performance.now();
}

function rawDataToText(data: RawData): string {
  if (Buffer.isBuffer(data)) return data.toString('utf8');
  if (Array.isArray(data)) return Buffer.concat(data).toString('utf8');
  return Buffer.from(data).toString('utf8');
}

function sendJson(res: ServerResponse, status: number, body: unknown): void {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(payload),
    'Cache-Control': 'no-store'
  });
  res.end(payload);
}

function applyCors(req: IncomingMessage, res: ServerResponse, config: Story16TransportConfig): boolean {
  const origin = req.headers.origin;
  if (origin === undefined) return true;
  if (!isOriginAllowed(origin, config.allowedOrigins)) return false;
  res.setHeader('Access-Control-Allow-Origin', origin);
  res.setHeader('Vary', 'Origin');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Access-Control-Max-Age', '600');
  return true;
}

function readJsonBody(req: IncomingMessage): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    let tooLarge = false;
    req.on('data', (chunk: Buffer) => {
      size += chunk.length;
      if (size > MAX_SESSION_BODY_BYTES) {
        tooLarge = true;
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (tooLarge) {
        reject(new Error('too_large'));
        return;
      }
      if (chunks.length === 0) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        reject(new Error('invalid_json'));
      }
    });
    req.on('error', reject);
  });
}

async function handleHttpRequest(
  req: IncomingMessage,
  res: ServerResponse,
  config: Story16TransportConfig,
  registry: Story16RoomRegistry,
  startedAtMs: number
): Promise<void> {
  const url = new URL(req.url ?? '/', `http://${req.headers.host ?? '127.0.0.1'}`);
  const pathname = url.pathname;
  if (pathname !== config.healthPath && pathname !== config.sessionPath) {
    sendJson(res, 404, { ok: false, error: 'not_found' });
    return;
  }
  if (!applyCors(req, res, config)) {
    sendJson(res, 403, { ok: false, error: 'origin_not_allowed' });
    return;
  }
  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  if (pathname === config.healthPath && req.method === 'GET') {
    const stats = registry.getStats();
    sendJson(res, 200, {
      ok: true,
      service: STORY16_TRANSPORT_SERVICE_NAME,
      protocolVersion: STORY16_ONLINE_PROTOCOL_VERSION,
      transport: 'websocket-json',
      uptimeSec: Number(((nowMs() - startedAtMs) / 1000).toFixed(1)),
      rooms: stats.rooms,
      connections: stats.connections
    });
    return;
  }

  if (pathname === config.sessionPath && req.method === 'POST') {
    let body: unknown;
    try {
      body = await readJsonBody(req);
    } catch (error) {
      const code = error instanceof Error ? error.message : 'invalid_body';
      sendJson(res, code === 'too_large' ? 413 : 400, { ok: false, error: code });
      return;
    }
    const requested =
      typeof body === 'object' && body !== null && !Array.isArray(body)
        ? (body as { principalId?: unknown }).principalId
        : undefined;
    if (requested !== undefined && !isPrincipalId(requested)) {
      sendJson(res, 400, { ok: false, error: 'invalid_principal_id' });
      return;
    }
    const principalId = requested ?? createPrincipalId();
    sendJson(res, 200, {
      ok: true,
      principalId,
      principalToken: issuePrincipalToken(principalId, config.principalSecret),
      protocolVersion: STORY16_ONLINE_PROTOCOL_VERSION
    });
    return;
  }

  sendJson(res, 405, { ok: false, error: 'method_not_allowed' });
}

function rejectUpgrade(socket: Duplex, status: number, message: string): void {
  try {
    socket.write(`HTTP/1.1 ${status} ${message}\r\nConnection: close\r\n\r\n`);
  } finally {
    socket.destroy();
  }
}

export async function startStory16TransportServer(
  config: Story16TransportConfig
): Promise<Story16TransportServerHandle> {
  const startedAtMs = nowMs();
  const registry = new Story16RoomRegistry({
    maxRooms: config.maxRooms,
    maxConnectionsPerRoom: config.maxConnectionsPerRoom,
    handshakeTimeoutMs: config.handshakeTimeoutMs,
    idleRoomTtlMs: config.idleRoomTtlMs,
    now: nowMs
  });

  const httpServer = createServer((req, res) => {
    void handleHttpRequest(req, res, config, registry, startedAtMs).catch((error) => {
      console.error('[story16-transport] http handler failed:', error);
      if (!res.headersSent) sendJson(res, 500, { ok: false, error: 'internal_error' });
      else res.end();
    });
  });

  const wss = new WebSocketServer({
    noServer: true,
    maxPayload: config.maxMessageBytes,
    handleProtocols: (protocols) => selectWebSocketSubprotocol(protocols)
  });

  let nextConnectionId = 1;
  const tickTimer = setInterval(() => {
    try {
      registry.tick(nowMs());
    } catch (error) {
      console.error('[story16-transport] tick failed:', error);
    }
  }, config.tickIntervalMs);

  const pingTimer = setInterval(() => {
    for (const client of wss.clients) {
      const tracked = client as TrackedWebSocket;
      if (!tracked.isAlive) {
        tracked.terminate();
        continue;
      }
      tracked.isAlive = false;
      try {
        tracked.ping();
      } catch {
        // the close handler cleans up
      }
    }
  }, config.pingIntervalMs);

  httpServer.on('upgrade', (req, socket, head) => {
    let pathname: string;
    try {
      pathname = new URL(req.url ?? '/', `http://${req.headers.host ?? '127.0.0.1'}`).pathname;
    } catch {
      rejectUpgrade(socket, 400, 'Bad Request');
      return;
    }
    if (pathname !== config.wsPath) {
      rejectUpgrade(socket, 404, 'Not Found');
      return;
    }
    const origin = req.headers.origin;
    if (origin !== undefined && !isOriginAllowed(origin, config.allowedOrigins)) {
      rejectUpgrade(socket, 403, 'Forbidden');
      return;
    }

    const protocolHeader = req.headers['sec-websocket-protocol'];
    let principalId: string;
    if (hasPrincipalProtocolHeader(protocolHeader)) {
      const verified = verifyPrincipalToken(
        parsePrincipalProtocolHeader(protocolHeader),
        config.principalSecret
      );
      if (verified === null) {
        rejectUpgrade(socket, 401, 'Unauthorized');
        return;
      }
      principalId = verified;
    } else {
      // Raw clients that do not present a principal get a per-socket identity; initial
      // joins work, but seat reconnection requires the stable principal from
      // `src/online/story16/client-transport.ts`.
      principalId = createPrincipalId();
    }

    wss.handleUpgrade(req, socket, head, (ws) => {
      attachSocket(ws, principalId);
    });
  });

  function attachSocket(ws: WebSocket, principalId: string): void {
    const tracked = ws as TrackedWebSocket;
    tracked.isAlive = true;
    let slowConsumerFenced = false;
    const connection: Story16TransportConnection = {
      id: `c${nextConnectionId++}`,
      principalId,
      send: (message) => {
        if (ws.readyState !== WebSocket.OPEN) return;
        if (ws.bufferedAmount > config.maxBufferedBytes) {
          // Slow consumer: fence only this socket. The close event feeds the registry's
          // disconnect path, so the seat stays provisional through the reconnect grace and
          // the client restores from the existing full-snapshot reconnect flow. Messages for
          // healthy seats are never dropped individually.
          if (!slowConsumerFenced) {
            slowConsumerFenced = true;
            console.warn(
              `[story16-transport] socket ${connection.id} send backlog ${ws.bufferedAmount} B ` +
                `exceeds ${config.maxBufferedBytes} B; terminating slow consumer`
            );
          }
          try {
            tracked.terminate();
          } catch {
            // already closing
          }
          return;
        }
        try {
          ws.send(JSON.stringify(message));
        } catch (error) {
          console.error(`[story16-transport] socket ${connection.id} send failed:`, error);
        }
      },
      close: (reason) => {
        try {
          ws.close(4000, reason.slice(0, 120));
        } catch {
          // already closed
        }
      }
    };

    registry.handleConnect(connection);

    ws.on('pong', () => {
      tracked.isAlive = true;
    });
    ws.on('message', (data, isBinary) => {
      if (isBinary) {
        connection.send({
          type: 'protocol_error',
          code: 'malformed_message',
          detail: 'binary payload is not supported'
        });
        return;
      }
      let parsed: unknown;
      try {
        parsed = JSON.parse(rawDataToText(data));
      } catch {
        connection.send({
          type: 'protocol_error',
          code: 'malformed_message',
          detail: 'invalid JSON'
        });
        return;
      }
      registry.handleMessage(connection, parsed);
    });
    ws.on('close', () => {
      registry.handleDisconnect(connection);
    });
    ws.on('error', (error) => {
      console.error(`[story16-transport] socket ${connection.id} error:`, error.message);
    });
  }

  await new Promise<void>((resolve, reject) => {
    httpServer.once('error', reject);
    httpServer.listen(config.port, config.host, () => {
      httpServer.removeListener('error', reject);
      resolve();
    });
  });

  const address = httpServer.address();
  const boundPort = typeof address === 'object' && address !== null ? address.port : config.port;
  const urlHost = config.host.includes(':') ? `[${config.host}]` : config.host;
  const httpUrl = `http://${urlHost}:${boundPort}`;
  const wsUrl = `ws://${urlHost}:${boundPort}${config.wsPath}`;

  console.log(
    `[story16-transport] listening ${wsUrl} (health ${config.healthPath}, session ${config.sessionPath})`
  );
  if (!isLoopbackHost(config.host)) {
    console.log(
      '[story16-transport] non-loopback bind: terminate HTTPS/WSS in the Fubuki-owned reverse proxy and set STORY16_ALLOWED_ORIGINS.'
    );
    if (config.allowedOrigins.length === 0) {
      console.warn(
        '[story16-transport] STORY16_ALLOWED_ORIGINS is empty: browser origins other than loopback will be rejected.'
      );
    }
  }

  return {
    registry,
    wsPath: config.wsPath,
    httpUrl,
    wsUrl,
    close: async () => {
      clearInterval(tickTimer);
      clearInterval(pingTimer);
      for (const client of [...wss.clients]) client.terminate();
      await new Promise<void>((resolve) => wss.close(() => resolve()));
      registry.dispose();
      httpServer.closeIdleConnections();
      await new Promise<void>((resolve) => httpServer.close(() => resolve()));
    }
  };
}
