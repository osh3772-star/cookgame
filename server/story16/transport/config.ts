/**
 * Story 1-6 online transport configuration (application level only).
 *
 * Safe local default: bind loopback `127.0.0.1:20001`, WebSocket path `/ws`.
 * A non-loopback bind requires `STORY16_PRINCIPAL_SECRET`, because the transport
 * authenticates a principal with an HMAC-signed token issued by `POST /session`.
 * VM provisioning, systemd, reverse proxy and external WSS termination are owned
 * by Fubuki; this file only describes what the Node process needs.
 */

export const STORY16_TRANSPORT_SERVICE_NAME = 'story16-online-duo';

export interface Story16TransportConfig {
  readonly host: string;
  readonly port: number;
  readonly wsPath: string;
  readonly healthPath: string;
  readonly sessionPath: string;
  /** HMAC secret for principal tokens. `null` only on loopback. */
  readonly principalSecret: string | null;
  /** Extra browser origins; loopback origins are always allowed. */
  readonly allowedOrigins: readonly string[];
  readonly maxRooms: number;
  /** WebSocket connections per room (2 seats + reconnect overlap). */
  readonly maxConnectionsPerRoom: number;
  readonly handshakeTimeoutMs: number;
  /**
   * TTL for rooms that never got an accepted seat. Also the fallback window before an
   * accepted room with zero connections is force-disposed if the authority never
   * reports disposable; the reconnect grace is always honored first.
   */
  readonly idleRoomTtlMs: number;
  readonly pingIntervalMs: number;
  readonly maxMessageBytes: number;
  /**
   * Outbound per-socket send queue cap (bytes). A socket above this backlog is a slow
   * consumer: only that socket is terminated, its seat stays in the reconnect grace and
   * the client restores from the existing full-snapshot path. Healthy seats keep every
   * message; nothing is dropped per-message.
   */
  readonly maxBufferedBytes: number;
  readonly tickIntervalMs: number;
}

function positiveInt(raw: string | undefined, fallback: number, name: string): number {
  if (raw === undefined || raw.trim() === '') return fallback;
  const value = Number(raw);
  if (!Number.isSafeInteger(value) || value <= 0) {
    throw new Error(`[story16-transport] ${name} must be a positive integer (received '${raw}')`);
  }
  return value;
}

function parsePort(raw: string | undefined, fallback: number): number {
  const value = positiveInt(raw, fallback, 'PORT');
  if (value > 65535) throw new Error(`[story16-transport] PORT out of range: ${value}`);
  return value;
}

function parsePath(raw: string | undefined, fallback: string, name: string): string {
  const value = (raw ?? fallback).trim();
  if (!value.startsWith('/') || value.includes(' ') || value.includes('?')) {
    throw new Error(`[story16-transport] ${name} must be an absolute path (received '${value}')`);
  }
  return value.length > 1 && value.endsWith('/') ? value.slice(0, -1) : value;
}

function parseOrigins(raw: string | undefined): readonly string[] {
  if (raw === undefined || raw.trim() === '') return [];
  return raw
    .split(',')
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0);
}

export function isLoopbackHost(host: string): boolean {
  const normalized = host.trim().toLowerCase().replace(/^\[|\]$/g, '');
  return normalized === '127.0.0.1' || normalized === '::1' || normalized === 'localhost';
}

export function loadStory16TransportConfig(
  env: NodeJS.ProcessEnv = process.env
): Story16TransportConfig {
  const host = (env.STORY16_HOST ?? env.GAME_SERVER_HOST ?? '127.0.0.1').trim();
  const port = parsePort(env.STORY16_PORT ?? env.GAME_SERVER_PORT, 20001);
  const principalSecretRaw = env.STORY16_PRINCIPAL_SECRET;
  const principalSecret = principalSecretRaw && principalSecretRaw.trim() !== ''
    ? principalSecretRaw.trim()
    : null;

  if (principalSecret !== null && principalSecret.length < 16) {
    throw new Error('[story16-transport] STORY16_PRINCIPAL_SECRET must be at least 16 characters');
  }
  if (!isLoopbackHost(host) && principalSecret === null) {
    throw new Error(
      '[story16-transport] refusing to bind a non-loopback host without STORY16_PRINCIPAL_SECRET. ' +
        'Set the secret and terminate HTTPS/WSS in the Fubuki-owned reverse proxy.'
    );
  }

  return {
    host,
    port,
    wsPath: parsePath(env.STORY16_WS_PATH, '/ws', 'STORY16_WS_PATH'),
    healthPath: parsePath(env.STORY16_HEALTH_PATH, '/health', 'STORY16_HEALTH_PATH'),
    sessionPath: parsePath(env.STORY16_SESSION_PATH, '/session', 'STORY16_SESSION_PATH'),
    principalSecret,
    allowedOrigins: parseOrigins(env.STORY16_ALLOWED_ORIGINS),
    maxRooms: positiveInt(env.STORY16_MAX_ROOMS, 64, 'STORY16_MAX_ROOMS'),
    maxConnectionsPerRoom: positiveInt(
      env.STORY16_MAX_CONNECTIONS_PER_ROOM,
      6,
      'STORY16_MAX_CONNECTIONS_PER_ROOM'
    ),
    handshakeTimeoutMs: positiveInt(
      env.STORY16_HANDSHAKE_TIMEOUT_MS,
      15_000,
      'STORY16_HANDSHAKE_TIMEOUT_MS'
    ),
    idleRoomTtlMs: positiveInt(env.STORY16_IDLE_ROOM_TTL_MS, 60_000, 'STORY16_IDLE_ROOM_TTL_MS'),
    pingIntervalMs: positiveInt(env.STORY16_PING_INTERVAL_MS, 30_000, 'STORY16_PING_INTERVAL_MS'),
    maxMessageBytes: positiveInt(env.STORY16_MAX_MESSAGE_BYTES, 16_384, 'STORY16_MAX_MESSAGE_BYTES'),
    maxBufferedBytes: positiveInt(
      env.STORY16_MAX_BUFFERED_BYTES,
      1_048_576,
      'STORY16_MAX_BUFFERED_BYTES'
    ),
    tickIntervalMs: positiveInt(env.STORY16_TICK_INTERVAL_MS, 50, 'STORY16_TICK_INTERVAL_MS')
  };
}
