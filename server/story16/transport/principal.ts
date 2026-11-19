/**
 * Transport-level principal authentication.
 *
 * The authoritative room only trusts the `principalId` the transport supplies for a
 * connection. Browsers present a principal token as a WebSocket subprotocol
 * (`story16.principal.<token>`), so two tabs keep distinct principals while one tab
 * keeps its principal across reloads. With `STORY16_PRINCIPAL_SECRET` set the token is
 * `principalId.HMAC-SHA256(principalId)`; without it (loopback only) the token is the
 * principal id itself.
 */
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

export const STORY16_WS_SUBPROTOCOL = 'story16.v1';
export const STORY16_PRINCIPAL_SUBPROTOCOL_PREFIX = 'story16.principal.';

const PRINCIPAL_ID_PATTERN = /^[A-Za-z0-9_-]{16,64}$/;
const MAX_TOKEN_LENGTH = 256;

export function createPrincipalId(): string {
  return randomBytes(24).toString('base64url');
}

export function isPrincipalId(value: unknown): value is string {
  return typeof value === 'string' && PRINCIPAL_ID_PATTERN.test(value);
}

export function issuePrincipalToken(principalId: string, secret: string | null): string {
  if (!isPrincipalId(principalId)) {
    throw new Error('[story16-transport] invalid principal id');
  }
  if (secret === null) return principalId;
  const signature = createHmac('sha256', secret).update(principalId).digest('base64url');
  return `${principalId}.${signature}`;
}

/** Returns the authenticated principal id, or null when the token is absent/invalid. */
export function verifyPrincipalToken(token: unknown, secret: string | null): string | null {
  if (typeof token !== 'string' || token.length === 0 || token.length > MAX_TOKEN_LENGTH) {
    return null;
  }
  if (secret === null) {
    return isPrincipalId(token) ? token : null;
  }
  const separator = token.lastIndexOf('.');
  if (separator <= 0 || separator === token.length - 1) return null;
  const principalId = token.slice(0, separator);
  if (!isPrincipalId(principalId)) return null;
  const provided = Buffer.from(token.slice(separator + 1), 'utf8');
  const expected = Buffer.from(
    createHmac('sha256', secret).update(principalId).digest('base64url'),
    'utf8'
  );
  if (provided.length !== expected.length || !timingSafeEqual(provided, expected)) return null;
  return principalId;
}

/** Extracts `story16.principal.<token>` from a `Sec-WebSocket-Protocol` header. */
export function parsePrincipalProtocolHeader(header: string | string[] | undefined): string | null {
  if (header === undefined) return null;
  const raw = Array.isArray(header) ? header.join(',') : header;
  for (const part of raw.split(',')) {
    const value = part.trim();
    if (value.startsWith(STORY16_PRINCIPAL_SUBPROTOCOL_PREFIX)) {
      return value.slice(STORY16_PRINCIPAL_SUBPROTOCOL_PREFIX.length);
    }
  }
  return null;
}

export function hasPrincipalProtocolHeader(header: string | string[] | undefined): boolean {
  if (header === undefined) return false;
  const raw = Array.isArray(header) ? header.join(',') : header;
  return raw
    .split(',')
    .some((part) => part.trim().startsWith(STORY16_PRINCIPAL_SUBPROTOCOL_PREFIX));
}

export function selectWebSocketSubprotocol(protocols: Set<string>): string | false {
  return protocols.has(STORY16_WS_SUBPROTOCOL) ? STORY16_WS_SUBPROTOCOL : false;
}

/** Browser origins: loopback (any port) is allowed for the local default; others are explicit. */
export function isOriginAllowed(origin: string, allowedOrigins: readonly string[]): boolean {
  if (allowedOrigins.includes('*')) return true;
  if (allowedOrigins.includes(origin)) return true;
  let parsed: URL;
  try {
    parsed = new URL(origin);
  } catch {
    return false;
  }
  const hostname = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  return hostname === '127.0.0.1' || hostname === 'localhost' || hostname === '::1';
}
