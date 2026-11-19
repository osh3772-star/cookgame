/**
 * Story 1-6 online client transport (browser).
 *
 * Satisfies the browser worker's `IStory16BrowserTransport` contract and adds
 * transport-level principal authentication for reconnection:
 * - fetches a principal token from `POST /session` (per-tab id kept in sessionStorage),
 * - presents it as the `story16.principal.<token>` WebSocket subprotocol,
 * - never creates gameplay state, predicts items/score or buffers stale inputs.
 *
 * The browser UI keeps using the canonical `protocol.ts` messages; room creation is
 * the first `join_room` with a fresh client-generated room code.
 */
import {
  resolveDefaultStory16WsEndpoint,
  type IStory16BrowserTransport,
  type Story16BrowserConnectionState,
  type Story16BrowserTransportConnectOptions
} from './browser/types';
import type { Story16ClientMessage, Story16ServerMessage } from './protocol';

export const STORY16_CLIENT_SUBPROTOCOL = 'story16.v1';
export const STORY16_CLIENT_PRINCIPAL_PROTOCOL_PREFIX = 'story16.principal.';

const DEFAULT_SESSION_PATH = '/session';
const PRINCIPAL_STORAGE_KEY = 'story16-online-principal-id';
const PRINCIPAL_ID_PATTERN = /^[A-Za-z0-9_-]{16,64}$/;
const SESSION_TIMEOUT_MS = 5000;
const CONNECT_TIMEOUT_MS = 10_000;

const KNOWN_SERVER_MESSAGE_TYPES: ReadonlySet<string> = new Set<Story16ServerMessage['type']>([
  'join_accepted',
  'join_rejected',
  'room_snapshot',
  'tick_update',
  'command_result',
  'command_results_reply',
  'host_control_result',
  'protocol_error'
]);

export interface Story16ClientTransportOptions {
  readonly endpointUrl?: string;
  /** HTTP path for principal issuance; must match the server (default `/session`). */
  readonly sessionPath?: string;
  readonly fetchFn?: typeof fetch;
  /** `session` keeps the principal per tab across reloads; `memory` is per instance. */
  readonly principalStorage?: 'session' | 'memory';
}

export type Story16ClientTransportInit = string | Story16ClientTransportOptions;

function isValidServerMessageEnvelope(raw: unknown): raw is Story16ServerMessage {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return false;
  const candidate = raw as { type?: unknown };
  return typeof candidate.type === 'string' && KNOWN_SERVER_MESSAGE_TYPES.has(candidate.type);
}

function createClientPrincipalId(): string {
  const bytes = new Uint8Array(24);
  const cryptoObj = typeof globalThis.crypto !== 'undefined' ? globalThis.crypto : null;
  if (cryptoObj?.getRandomValues) {
    cryptoObj.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) bytes[i] = Math.floor(Math.random() * 256);
  }
  let id = '';
  for (const byte of bytes) id += byte.toString(16).padStart(2, '0');
  return id;
}

function readStoredPrincipalId(storage: 'session' | 'memory'): string | null {
  if (storage === 'memory' || typeof window === 'undefined') return null;
  try {
    const value = window.sessionStorage.getItem(PRINCIPAL_STORAGE_KEY);
    return value !== null && PRINCIPAL_ID_PATTERN.test(value) ? value : null;
  } catch {
    return null;
  }
}

function writeStoredPrincipalId(storage: 'session' | 'memory', principalId: string): void {
  if (storage === 'memory' || typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(PRINCIPAL_STORAGE_KEY, principalId);
  } catch {
    // storage can be unavailable in privacy modes; the in-memory id still works
  }
}

function toHttpBase(endpointUrl: string): string {
  const base = typeof window !== 'undefined' ? window.location.href : 'http://127.0.0.1';
  const url = new URL(endpointUrl, base);
  url.protocol = url.protocol === 'wss:' ? 'https:' : 'http:';
  return url.origin;
}

export class Story16ClientTransport implements IStory16BrowserTransport {
  private readonly sessionPath: string;
  private readonly fetchFn: typeof fetch | null;
  private readonly principalStorage: 'session' | 'memory';
  private endpointUrl: string;
  private socket: WebSocket | null = null;
  private state: Story16BrowserConnectionState = 'disconnected';
  private disposed = false;
  private connectPromise: Promise<void> | null = null;
  private connectAbortController: AbortController | null = null;
  private connectAttemptId = 0;
  private principalId: string | null = null;

  private readonly messageListeners = new Set<(message: Story16ServerMessage) => void>();
  private readonly stateListeners = new Set<
    (state: Story16BrowserConnectionState, detail?: string) => void
  >();

  public constructor(init: Story16ClientTransportInit = {}) {
    const options: Story16ClientTransportOptions =
      typeof init === 'string' ? { endpointUrl: init } : init;
    this.endpointUrl = options.endpointUrl?.trim() || resolveDefaultStory16WsEndpoint();
    this.sessionPath = options.sessionPath?.trim() || DEFAULT_SESSION_PATH;
    this.fetchFn =
      options.fetchFn ?? (typeof fetch === 'function' ? fetch.bind(globalThis) : null);
    this.principalStorage = options.principalStorage ?? 'session';
  }

  public getState(): Story16BrowserConnectionState {
    return this.state;
  }

  public getEndpointUrl(): string {
    return this.endpointUrl;
  }

  public async connect(options: Story16BrowserTransportConnectOptions = {}): Promise<void> {
    if (this.disposed) throw new Error('Transport is disposed');

    const nextEndpoint = options.endpointUrl?.trim() || this.endpointUrl;
    if (this.socket && this.socket.readyState === WebSocket.OPEN && nextEndpoint === this.endpointUrl) {
      return;
    }
    if (this.connectPromise && nextEndpoint === this.endpointUrl) {
      return await this.connectPromise;
    }

    this.cancelConnectAttempt('reconnect_replaced');
    this.closeSocketOnly('reconnect_replaced');
    this.endpointUrl = nextEndpoint;

    const attemptId = this.connectAttemptId;
    const controller = new AbortController();
    this.connectAbortController = controller;
    const attemptPromise = this.runConnectAttempt(attemptId, nextEndpoint, controller);
    this.connectPromise = attemptPromise;
    this.setState(
      this.state === 'reconnecting' ? 'reconnecting' : 'connecting',
      `서버 연결 중: ${nextEndpoint}`
    );

    try {
      await attemptPromise;
    } catch (error) {
      if (!this.isCurrentConnectAttempt(attemptId)) throw error;
      if (this.connectPromise === attemptPromise) this.connectPromise = null;
      if (this.connectAbortController === controller) this.connectAbortController = null;
      const message = error instanceof Error ? error.message : String(error);
      this.setState('disconnected', message);
      throw error;
    } finally {
      if (this.connectAbortController === controller) this.connectAbortController = null;
      if (this.connectPromise === attemptPromise) this.connectPromise = null;
    }
  }

  public disconnect(reason = 'client_disconnect'): void {
    this.cancelConnectAttempt(reason);
    this.closeSocketOnly(reason);
    this.setState('disconnected', reason);
  }

  private runConnectAttempt(
    attemptId: number,
    endpointUrl: string,
    controller: AbortController
  ): Promise<void> {
    return (async () => {
      const principalToken = await this.ensurePrincipalToken(endpointUrl, controller.signal);
      if (!this.isCurrentConnectAttempt(attemptId)) {
        throw new Error('Connection attempt superseded');
      }
      await this.openSocket(endpointUrl, principalToken, attemptId, controller.signal);
    })();
  }

  private isCurrentConnectAttempt(attemptId: number): boolean {
    return !this.disposed && attemptId === this.connectAttemptId;
  }

  private cancelConnectAttempt(reason: string): void {
    this.connectAttemptId += 1;
    this.connectPromise = null;
    const controller = this.connectAbortController;
    this.connectAbortController = null;
    if (controller && !controller.signal.aborted) {
      controller.abort(reason);
    }
  }

  public send(message: Story16ClientMessage): void {
    if (this.disposed) return;
    if (!this.socket || this.socket.readyState !== WebSocket.OPEN) {
      throw new Error(`Cannot send '${message.type}' while transport state is '${this.state}'`);
    }
    this.socket.send(JSON.stringify(message));
  }

  public onMessage(listener: (message: Story16ServerMessage) => void): () => void {
    this.messageListeners.add(listener);
    return () => {
      this.messageListeners.delete(listener);
    };
  }

  public onStateChange(
    listener: (state: Story16BrowserConnectionState, detail?: string) => void
  ): () => void {
    this.stateListeners.add(listener);
    return () => {
      this.stateListeners.delete(listener);
    };
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.disconnect('disposed');
    this.messageListeners.clear();
    this.stateListeners.clear();
  }

  // ─────────── principal + socket ───────────

  private async ensurePrincipalToken(endpointUrl: string, signal: AbortSignal): Promise<string> {
    if (this.fetchFn === null) {
      throw new Error('fetch is unavailable; cannot request a principal token');
    }
    const principalId =
      this.principalId ?? readStoredPrincipalId(this.principalStorage) ?? createClientPrincipalId();

    const controller = new AbortController();
    const abortFromParent = (): void => controller.abort();
    if (signal.aborted) {
      controller.abort();
    } else {
      signal.addEventListener('abort', abortFromParent, { once: true });
    }
    const timer = setTimeout(() => controller.abort(), SESSION_TIMEOUT_MS);
    try {
      const response = await this.fetchFn(`${toHttpBase(endpointUrl)}${this.sessionPath}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ principalId }),
        signal: controller.signal
      });
      if (!response.ok) {
        throw new Error(`principal session request failed (HTTP ${response.status})`);
      }
      const data = (await response.json()) as { principalId?: unknown; principalToken?: unknown };
      if (typeof data.principalToken !== 'string' || data.principalToken.length === 0) {
        throw new Error('principal session response is missing principalToken');
      }
      const resolvedId =
        typeof data.principalId === 'string' && PRINCIPAL_ID_PATTERN.test(data.principalId)
          ? data.principalId
          : principalId;
      this.principalId = resolvedId;
      writeStoredPrincipalId(this.principalStorage, resolvedId);
      return data.principalToken;
    } finally {
      clearTimeout(timer);
      signal.removeEventListener('abort', abortFromParent);
    }
  }

  private openSocket(
    endpointUrl: string,
    principalToken: string,
    attemptId: number,
    signal: AbortSignal
  ): Promise<void> {
    return new Promise<void>((resolve, reject) => {
      if (!this.isCurrentConnectAttempt(attemptId) || signal.aborted) {
        reject(new Error('Connection attempt cancelled'));
        return;
      }

      if (typeof WebSocket === 'undefined') {
        const error = new Error('이 브라우저 환경은 WebSocket을 지원하지 않습니다.');
        this.setState('disconnected', error.message);
        reject(error);
        return;
      }

      let ws: WebSocket;
      try {
        ws = new WebSocket(endpointUrl, [
          STORY16_CLIENT_SUBPROTOCOL,
          `${STORY16_CLIENT_PRINCIPAL_PROTOCOL_PREFIX}${principalToken}`
        ]);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        this.setState('disconnected', `WebSocket 생성 실패: ${message}`);
        reject(error instanceof Error ? error : new Error(message));
        return;
      }

      if (!this.isCurrentConnectAttempt(attemptId) || signal.aborted) {
        if (ws.readyState === WebSocket.CONNECTING || ws.readyState === WebSocket.OPEN) {
          ws.close(1000, 'superseded');
        }
        reject(new Error('Connection attempt cancelled'));
        return;
      }

      this.socket = ws;
      const transport = this;
      let settled = false;
      let openTimer: ReturnType<typeof setTimeout> | null = null;

      function clearOpenTimer(): void {
        if (openTimer !== null) {
          clearTimeout(openTimer);
          openTimer = null;
        }
      }

      function detachAbort(): void {
        signal.removeEventListener('abort', onAbort);
      }

      function abandonSocket(reason: string): void {
        if (transport.socket === ws) transport.socket = null;
        try {
          if (ws.readyState === WebSocket.CONNECTING || ws.readyState === WebSocket.OPEN) {
            ws.close(1000, reason.slice(0, 120));
          }
        } catch {
          return;
        }
      }

      function rejectBeforeOpen(error: Error): void {
        if (settled) return;
        settled = true;
        clearOpenTimer();
        detachAbort();
        reject(error);
      }

      function onAbort(): void {
        rejectBeforeOpen(new Error('Connection attempt aborted'));
        abandonSocket('connect_aborted');
      }

      ws.addEventListener('open', () => {
        if (this.socket !== ws || !this.isCurrentConnectAttempt(attemptId)) {
          rejectBeforeOpen(new Error('Connection attempt superseded'));
          abandonSocket('superseded');
          return;
        }
        settled = true;
        clearOpenTimer();
        detachAbort();
        this.setState('connected', `서버 연결됨 (${endpointUrl})`);
        resolve();
      });

      ws.addEventListener('message', (event) => {
        if (this.socket !== ws || this.disposed) return;
        if (typeof event.data !== 'string') return;
        let parsed: unknown;
        try {
          parsed = JSON.parse(event.data);
        } catch {
          return;
        }
        if (!isValidServerMessageEnvelope(parsed)) return;
        for (const listener of [...this.messageListeners]) {
          listener(parsed);
        }
      });

      ws.addEventListener('error', () => {
        const message = `서버 연결 오류 (${endpointUrl})`;
        if (!settled) {
          rejectBeforeOpen(new Error(message));
          abandonSocket('connect_error');
          return;
        }
        if (this.socket !== ws) return;
        abandonSocket('socket_error');
        if (!this.disposed) {
          this.setState('disconnected', message);
        }
      });

      ws.addEventListener('close', (event) => {
        const detail = event.reason ? ` (${event.reason})` : ` (code ${event.code})`;
        if (this.socket !== ws) {
          rejectBeforeOpen(new Error(`연결이 열리기 전에 종료되었습니다${detail}`));
          return;
        }
        this.socket = null;
        if (!settled) {
          rejectBeforeOpen(new Error(`연결이 열리기 전에 종료되었습니다${detail}`));
          return;
        }
        clearOpenTimer();
        detachAbort();
        if (!this.disposed) {
          this.setState('disconnected', `서버 연결 끊김${detail}`);
        }
      });

      signal.addEventListener('abort', onAbort, { once: true });
      if (signal.aborted) {
        onAbort();
        return;
      }
      openTimer = setTimeout(() => {
        rejectBeforeOpen(new Error(`서버 연결 시간 초과 (${endpointUrl})`));
        abandonSocket('connect_timeout');
      }, CONNECT_TIMEOUT_MS);
    });
  }

  private closeSocketOnly(reason: string): void {
    const current = this.socket;
    this.socket = null;
    if (!current) return;
    try {
      if (current.readyState === WebSocket.OPEN || current.readyState === WebSocket.CONNECTING) {
        current.close(1000, reason.slice(0, 120));
      }
    } catch {
      // ignore close errors on already-torn-down sockets
    }
  }

  private setState(nextState: Story16BrowserConnectionState, detail?: string): void {
    this.state = nextState;
    for (const listener of [...this.stateListeners]) {
      listener(nextState, detail);
    }
  }
}

export function createStory16ClientTransport(
  init: Story16ClientTransportInit = {}
): Story16ClientTransport {
  return new Story16ClientTransport(init);
}
