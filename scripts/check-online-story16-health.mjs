import { URL } from 'node:url';

const DEFAULT_URL = 'http://127.0.0.1:8787';
const DEFAULT_TIMEOUT_MS = 5000;
const MAX_TIMEOUT_MS = 2_147_483_647;

const usage = `Usage: node scripts/check-online-story16-health.mjs [--url <base-url>] [--timeout-ms <ms>] [--probe-room] [--json]
  --url         Server base URL. Defaults to ONLINE_SERVER_URL or ${DEFAULT_URL}.
  --timeout-ms  Deadline for the whole check. Defaults to ${DEFAULT_TIMEOUT_MS} ms.
  --probe-room  After health succeeds, create and validate one new lobby.
  --json        Print one JSON line on success or failure.

Run recurring checks without --probe-room. A room probe leaves a new idle lobby on the current server.`;

function parseOptions(args) {
  const options = {
    url: process.env.ONLINE_SERVER_URL ?? DEFAULT_URL,
    timeoutMs: DEFAULT_TIMEOUT_MS,
    probeRoom: false
  };

  for (let index = 0; index < args.length; index += 1) {
    const [flag, inline] = splitOption(args[index]);
    if (flag === '--probe-room' || flag === '--json') {
      if (inline !== undefined) throw new Error(`${flag} does not take a value`);
      if (flag === '--probe-room') options.probeRoom = true;
      continue;
    }
    if (flag !== '--url' && flag !== '--timeout-ms') throw new Error(`Unknown option: ${flag}`);
    const value = inline ?? args[++index];
    if (!value || value.startsWith('--')) throw new Error(`${flag} requires a value`);
    if (flag === '--url') {
      options.url = value;
    } else {
      const timeoutMs = Number(value);
      if (!/^\d+$/.test(value) || timeoutMs < 1 || timeoutMs > MAX_TIMEOUT_MS) {
        throw new Error(`--timeout-ms must be an integer from 1 to ${MAX_TIMEOUT_MS}`);
      }
      options.timeoutMs = timeoutMs;
    }
  }

  return options;
}

function splitOption(arg) {
  const equals = arg.indexOf('=');
  return equals < 0 ? [arg, undefined] : [arg.slice(0, equals), arg.slice(equals + 1)];
}

function parseBaseUrl(raw) {
  let url;
  try {
    url = new URL(raw);
  } catch {
    throw new Error('Expected an absolute HTTP(S) URL from --url or ONLINE_SERVER_URL');
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new Error('The server URL must use HTTP or HTTPS');
  }
  if (url.username || url.password || url.search || url.hash) {
    throw new Error('Use a base URL without embedded credentials, a query, or a fragment');
  }
  url.pathname = url.pathname.replace(/\/+$/, '') + '/';
  return url;
}

async function requestJson(url, method, signal, timeoutMs, body) {
  const request = `${method} ${url.pathname}`;
  try {
    const response = await fetch(url, {
      method,
      signal,
      redirect: 'manual',
      headers: body === undefined
        ? { accept: 'application/json' }
        : { accept: 'application/json', 'content-type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body)
    });

    if (!response.ok) {
      await response.body?.cancel();
      throw new Error(`HTTP ${response.status}`);
    }
    try {
      return await response.json();
    } catch {
      throw new Error('Response body is not valid JSON');
    }
  } catch (error) {
    if (signal.aborted) throw new Error(`${request} timed out (deadline ${timeoutMs} ms)`);
    const code = error?.cause?.code;
    const detail = error instanceof Error ? error.message : String(error);
    throw new Error(`${request} failed: ${detail}${code ? ` (${code})` : ''}`);
  }
}

function isRecord(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isCount(value) {
  return Number.isSafeInteger(value) && value >= 0;
}

function validateHealth(value) {
  if (!isRecord(value) || value.ok !== true) throw new Error('Health response must have ok: true');
  if (!isCount(value.rooms)) throw new Error('Health response has an invalid rooms count');
  if (!isCount(value.protocolVersion) || value.protocolVersion === 0) {
    throw new Error('Health response has an invalid protocolVersion');
  }
  if (!isCount(value.uptimeMs)) throw new Error('Health response has an invalid uptimeMs');
  return {
    ok: true,
    rooms: value.rooms,
    protocolVersion: value.protocolVersion,
    uptimeMs: value.uptimeMs
  };
}

function validateRoom(value, protocolVersion) {
  if (!isRecord(value) || value.ok !== true) throw new Error('Room ticket must have ok: true');
  if (typeof value.roomCode !== 'string' || !/^[A-Z0-9]{3,12}$/.test(value.roomCode)) {
    throw new Error('Room ticket has an invalid roomCode');
  }
  if (typeof value.sessionId !== 'string' || !value.sessionId.trim()) {
    throw new Error('Room ticket is missing a valid sessionId');
  }
  if (value.seat !== 'P1') throw new Error('Room ticket must grant seat P1');
  const snapshot = value.fullSnapshot;
  if (
    !isRecord(snapshot) ||
    snapshot.type !== 'full_snapshot' ||
    snapshot.protocolVersion !== protocolVersion ||
    snapshot.roomCode !== value.roomCode ||
    snapshot.roomPhase !== 'LOBBY' ||
    !isCount(snapshot.version) ||
    !Array.isArray(snapshot.seats) ||
    !Array.isArray(snapshot.actors) ||
    !isRecord(snapshot.engineSnapshot)
  ) {
    throw new Error('Room ticket has an invalid fullSnapshot for the new lobby');
  }
  // The session credential and full game state are deliberately omitted from monitor logs.
  return { roomCode: value.roomCode, seat: value.seat, snapshotVersion: snapshot.version };
}

async function check(options, base, url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeoutMs);
  try {
    const healthData = await requestJson(
      new URL('api/online/health', base), 'GET', controller.signal, options.timeoutMs
    );
    const health = validateHealth(healthData);
    const result = { ok: true, url, health };
    if (options.probeRoom) {
      const ticket = await requestJson(
        new URL('api/online/rooms', base), 'POST', controller.signal, options.timeoutMs,
        { protocolVersion: health.protocolVersion }
      );
      return { ...result, roomProbe: validateRoom(ticket, health.protocolVersion) };
    }
    return result;
  } finally {
    clearTimeout(timer);
  }
}

const args = process.argv.slice(2);
if (args.includes('--help')) {
  console.log(usage);
} else {
  const json = args.some((arg) => arg === '--json');
  let url;
  try {
    const options = parseOptions(args);
    const base = parseBaseUrl(options.url);
    url = base.href.slice(0, -1);
    const result = await check(options, base, url);
    console.log(JSON.stringify(result, null, json ? 0 : 2));
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (json) console.log(JSON.stringify({ ok: false, url, error: message }));
    else console.error(message);
    process.exitCode = 1;
  }
}
