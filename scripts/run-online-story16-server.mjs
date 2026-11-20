#!/usr/bin/env node
/**
 * Online Story 1-6 server CLI runner.
 *
 * Boots the authoritative HTTP + SSE server (`OnlineHttpSseServer.ts`) inside Vite's
 * SSR module loader, so it can import the TypeScript project tree (including the
 * `WebWorker`/`three` refs) without bundling. Runs entirely with Node built-ins:
 * no external dependencies, no bundling step.
 *
 * Usage:
 *   ONLINE_HOST=127.0.0.1 ONLINE_PORT=8787 node scripts/run-online-story16-server.mjs
 *   node scripts/run-online-story16-server.mjs --host 127.0.0.1 --port 8787 --tick-hz 20
 *
 * Non-loopback binding requires explicit opt-in:
 *   ONLINE_ALLOW_PUBLIC=1 node scripts/run-online-story16-server.mjs --host 0.0.0.0
 */

import { createServer } from 'vite';
import { fileURLToPath } from 'node:url';
import process from 'node:process';

const DEFAULT_ALLOWED_ORIGINS = [
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:4173',
  'http://127.0.0.1:4173',
];

// ---------------------------------------------------------------------------
// Argument / env parsing
// ---------------------------------------------------------------------------

const DEFAULTS = {
  host: '127.0.0.1',
  port: 8787,
  tickHz: 20,
};

function parseArgs(argv: string[]): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--host') {
      out.host = argv[++i];
    } else if (arg.startsWith('--host=')) {
      out.host = arg.slice('--host='.length);
    } else if (arg === '--port') {
      out.port = Number(argv[++i]);
    } else if (arg.startsWith('--port=')) {
      out.port = Number(arg.slice('--port='.length));
    } else if (arg === '--tick-hz') {
      out.tickHz = Number(argv[++i]);
    } else if (arg.startsWith('--tick-hz=')) {
      out.tickHz = Number(arg.slice('--tick-hz='.length));
    } else if (arg === '--allow-public') {
      out.allowPublic = true;
    } else if (arg.startsWith('--allow-public=')) {
      out.allowPublic = arg.slice('--allow-public='.length).toLowerCase() !== 'false';
    } else if (arg.startsWith('--')) {
      // Unknown flag: ignore.
    } else {
      // Positional: ignore.
    }
  }
  return out;
}

function resolvedValue<T>(envKey: string, argValue: T | undefined, argFlag: boolean, defaultValue: T): T {
  // Numeric/string value from CLI (--host 127.0.0.1, --port 8787, --tick-hz 20)
  if (argValue !== undefined && argValue !== null && argValue !== false) {
    return argValue as T;
  }
  // Boolean flag provided (--allow-public, or explicit tick-hz value)
  if (argFlag === true) {
    if (typeof defaultValue === 'boolean') return true;
    return defaultValue;
  }
  const env = process.env[envKey];
  if (env !== undefined && env !== '') {
    if (typeof defaultValue === 'number') {
      const parsed = Number(env);
      if (Number.isFinite(parsed)) return parsed as T;
      throw new Error(`${envKey} must be a number, got "${env}"`);
    }
    return env as T;
  }
  return defaultValue;
}

function parseAllowedOrigins(value: string | undefined): readonly string[] {
  if (!value) return [];
  return value
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

// ---------------------------------------------------------------------------
// Options resolution
// ---------------------------------------------------------------------------

const args = parseArgs(process.argv.slice(2));

const host = resolvedValue('ONLINE_HOST', args.host, args.allowPublic, DEFAULTS.host);
const port = resolvedValue('ONLINE_PORT', args.port, args.allowPublic, DEFAULTS.port);
const tickHz = resolvedValue('ONLINE_TICK_HZ', args.tickHz, args.allowPublic, DEFAULTS.tickHz);

let allowPublic: boolean | undefined = args.allowPublic;
if (process.env.ONLINE_ALLOW_PUBLIC === '1') {
  allowPublic = true;
}

const allowedOrigins = [
  ...DEFAULT_ALLOWED_ORIGINS,
  ...parseAllowedOrigins(process.env.ONLINE_ALLOWED_ORIGINS),
];

const env = {
  ONLINE_HOST: host,
  ONLINE_PORT: String(port),
  ONLINE_TICK_HZ: String(tickHz),
  ONLINE_ALLOWED_ORIGINS: allowedOrigins.join(','),
};

// ---------------------------------------------------------------------------
// Vite SSR server bootstrap
// ---------------------------------------------------------------------------

// Vite's client-side `import { createServer } from 'vite'` is the same module we
// reuse here; `ssrLoadModule` resolves and evaluates the TypeScript entry and
// returns its named exports (the `createOnlineHttpSseServer` factory).
const onlineServerFactory = await import(
  new URL('./src/online/OnlineHttpSseServer.ts', import.meta.url)
);

// The factory resolves relative imports (e.g. `./protocol`) against the source
// file's own URL, so Vite's SSR transform handles the whole graph.
const { createOnlineHttpSseServer } = onlineServerFactory;

const viteServer = await createServer({
  server: {
    middlewareMode: true,
  },
  appType: 'custom',
  logLevel: 'error',
};

const onlineServer = createOnlineHttpSseServer({
  host,
  port,
  tickHz,
  allowedOrigins: [
    ...DEFAULT_ALLOWED_ORIGINS,
    ...allowedOrigins,
  ],
  allowPublicBind: allowPublic === true,
});

const { host: boundHost, port: boundPort, url: boundUrl } =
  (await onlineServer.start()).address ?? {};

// ---------------------------------------------------------------------------
// Output & signal handling
// ---------------------------------------------------------------------------

const healthUrl = `${boundUrl}/api/online/health`;
const online16Url = `${boundUrl}/fixtures/web/online-1-6/`;
const cwd = fileURLToPath(new URL('.', import.meta.url));
console.log(`[online-server] http://${boundHost}:${boundPort}`);
console.log(`[online-server] health : ${healthUrl}`);
console.log(`[online-server] online-1-6 : ${online16Url}`);
console.log(`[online-server] press Ctrl+C to stop`);

const shutdown = async (signal: string): Promise<void> => {
  console.log(`[online-server] received ${signal}, stopping...`);
  try {
    await onlineServer.stop();
  } catch (error) {
    console.error('[online-server] stop() error:', error);
  }
  try {
    await viteServer.close();
  } catch (error) {
    console.error('[online-server] viteServer.close() error:', error);
  }
  process.exit(0);
};

process.on('SIGINT', () => {
  void shutdown('SIGINT');
});
process.on('SIGTERM', () => {
  void shutdown('SIGTERM');
});

// Keep the Node process alive while the Vite SSR server serves requests.
await new Promise<void>(() => {});
