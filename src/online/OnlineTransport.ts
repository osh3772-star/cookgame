/**
 * Replaceable client transport for online 2-player Story 1-6.
 *
 * The room layer depends only on `OnlineClientTransport`; HTTP/SSE and WebSocket are two
 * interchangeable adapters (handover §3.5: "방·패치·복귀 어댑터만 교체 가능하게"). No external
 * package is used: both adapters talk to the standard `fetch` / `EventSource` / `WebSocket`
 * globals, and each constructor can be injected so the adapters run under Node tests.
 *
 * HTTP + SSE (pilot / regression baseline)
 *   POST {base}/api/online/rooms                            → room ticket
 *   POST {base}/api/online/rooms/:code/join                 → room ticket
 *   POST {base}/api/online/rooms/:code/reconnect            → room ticket
 *   POST {base}/api/online/rooms/:code/input                → 2xx, body ignored
 *   GET  {base}/api/online/rooms/:code/events?sessionId=... → text/event-stream, JSON in `data:`
 *
 *   `base` is the server origin (`https://host[:port]`), never a path prefix.
 *   Room ticket fields: `roomCode`, `sessionId`, optional `seat`, `connectionEpoch`,
 *   `inputStreamEpoch`. Input bodies: `{ sessionId, type: 'move', ...frame }` and
 *   `{ sessionId, type: 'command', ...command }`.
 *
 * WebSocket (future Colyseus / WS adapter)
 *   Text JSON frames. Requests carry a `requestId` and the reply echoes it:
 *   `create_room` / `join_room` / `reconnect_room` → ticket fields at the top level;
 *   `move` / `command` are fire-and-forget; `{ type: 'error', requestId }` rejects the request.
 *
 * Both adapters share the same guarantees:
 * - one connection generation at a time; messages from a closed generation are dropped,
 * - errors and timeouts surface through `onStateChange` (reason `'error'`) and rejected promises,
 * - `dispose()` is idempotent and silences everything that follows,
 * - duplicate movement / command frames are not sent twice.
 */

// ---------------------------------------------------------------------------------------------
// Shared contract
// ---------------------------------------------------------------------------------------------

export type OnlineTransportConnectionState =
  | 'idle'
  | 'connecting'
  | 'connected'
  | 'reconnecting'
  | 'disconnected'
  | 'disposed';

export type OnlineTransportStateReason =
  | 'connect'
  | 'open'
  | 'close'
  | 'error'
  | 'reconnect'
  | 'disconnect'
  | 'dispose';

export interface OnlineTransportStateDetail {
  readonly reason: OnlineTransportStateReason;
  readonly error?: OnlineTransportError;
  /** Reconnect attempt number (1-based) for `'reconnect'` notifications. */
  readonly attempt?: number;
}

/**
 * One decoded server frame. The transport does not interpret it beyond `type` / `requestId`;
 * the room layer maps it onto the protocol types.
 */
export interface OnlineTransportMessage {
  readonly type?: string;
  readonly [key: string]: unknown;
}

export type OnlineMessageHandler = (message: OnlineTransportMessage) => void;

export type OnlineStateChangeHandler = (
  state: OnlineTransportConnectionState,
  detail: OnlineTransportStateDetail,
) => void;

export type OnlineTransportErrorCode =
  | 'unsupported'
  | 'network'
  | 'timeout'
  | 'http'
  | 'protocol'
  | 'closed'
  | 'aborted'
  | 'disposed';

export class OnlineTransportError extends Error {
  public readonly code: OnlineTransportErrorCode;
  public readonly status: number | null;
  public readonly details: unknown;

  constructor(
    code: OnlineTransportErrorCode,
    message: string,
    options: { readonly status?: number; readonly details?: unknown; readonly cause?: unknown } = {},
  ) {
    super(message, options.cause !== undefined ? { cause: options.cause } : undefined);
    this.name = 'OnlineTransportError';
    this.code = code;
    this.status = options.status ?? null;
    this.details = options.details ?? null;
  }
}

/** Movement frame fields; identical to `OnlineInputAdapter`'s frame and the wire `move` frame. */
export interface OnlineMovementPayload {
  readonly matchEpoch: number;
  readonly connectionEpoch: number;
  readonly inputStreamEpoch: number;
  readonly moveSeq: number;
  readonly dx: number;
  readonly dz: number;
  readonly dash: boolean;
}

/** Command packet fields; identical to `OnlineInputAdapter`'s packet and the wire `command` frame. */
export interface OnlineCommandPayload {
  readonly matchEpoch: number;
  readonly connectionEpoch: number;
  readonly inputStreamEpoch: number;
  readonly actorId: string;
  readonly commandSeq: number;
  readonly kind: string;
  readonly ready?: boolean;
  readonly moveSeqFence?: number;
}

export interface OnlineCreateRoomOptions {
  readonly playerName?: string;
  readonly ruleProfileId?: string;
  readonly protocolVersion?: number;
  readonly mapId?: string;
}

export interface OnlineJoinRoomOptions {
  readonly playerName?: string;
  readonly sessionId?: string;
}

export interface OnlineRoomTicket {
  readonly roomCode: string;
  readonly sessionId: string;
  /** Seat assigned by the room (`P1` / `P2`), or null when the server does not report one. */
  readonly seat: string | null;
  readonly connectionEpoch: number;
  readonly inputStreamEpoch: number;
  /** Raw server payload, kept for fields the room layer may need later. */
  readonly raw: unknown;
}

export interface OnlineClientTransport {
  /** Establishes the transport. For HTTP/SSE this also opens the stream when a room is bound. */
  connect(): Promise<void>;
  disconnect(): void;
  createRoom(options?: OnlineCreateRoomOptions): Promise<OnlineRoomTicket>;
  joinRoom(code: string, options?: OnlineJoinRoomOptions): Promise<OnlineRoomTicket>;
  reconnectRoom(code: string, sessionId: string): Promise<OnlineRoomTicket>;
  sendMovement(frame: OnlineMovementPayload): void;
  sendCommand(command: OnlineCommandPayload): void;
  /** Raw server frames. Returns an unsubscribe function. */
  onMessage(handler: OnlineMessageHandler): () => void;
  /** Connection state / transport error notifications. Returns an unsubscribe function. */
  onStateChange(handler: OnlineStateChangeHandler): () => void;
  getConnectionState(): OnlineTransportConnectionState;
  dispose(): void;
}

export interface OnlineTransportBaseOptions {
  /** Server origin, e.g. `https://h255.local:8787`. Empty = same origin. */
  readonly baseUrl?: string;
  /** Time allowed for a socket / event stream to open. Default 8000 ms. */
  readonly connectTimeoutMs?: number;
  /** Time allowed for one room / input request. Default 8000 ms. */
  readonly requestTimeoutMs?: number;
}

// ---------------------------------------------------------------------------------------------
// Shared helpers
// ---------------------------------------------------------------------------------------------

const DEFAULT_CONNECT_TIMEOUT_MS = 8000;
const DEFAULT_REQUEST_TIMEOUT_MS = 8000;
const DEFAULT_WS_PATH = '/api/online/ws';
const MAX_QUEUED_FRAMES = 64;
const WEB_SOCKET_OPEN = 1;

function resolveTimeout(value: number | undefined, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : fallback;
}

function normalizeBaseUrl(value: string | undefined): string {
  const trimmed = (value ?? '').trim();
  if (!trimmed) return '';
  return trimmed.endsWith('/') ? trimmed.slice(0, -1) : trimmed;
}

function resolveGlobalConstructor<T>(name: string): T | null {
  const scope = globalThis as unknown as Record<string, unknown>;
  const value = scope[name];
  return typeof value === 'function' ? (value as T) : null;
}

function toTransportError(error: unknown): OnlineTransportError {
  if (error instanceof OnlineTransportError) return error;
  if (error instanceof Error) {
    return new OnlineTransportError('network', error.message, { cause: error });
  }
  return new OnlineTransportError('network', String(error));
}

function readString(value: unknown): string | null {
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : null;
}

function readFiniteNumber(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function parseRoomTicket(raw: unknown, fallbackRoomCode: string | null): OnlineRoomTicket {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new OnlineTransportError('protocol', 'room response must be a JSON object');
  }
  const record = raw as Record<string, unknown>;
  const roomCode = readString(record.roomCode) ?? readString(record.code) ?? fallbackRoomCode;
  const sessionId = readString(record.sessionId) ?? readString(record.session);
  if (!roomCode) {
    throw new OnlineTransportError('protocol', 'room response is missing roomCode');
  }
  if (!sessionId) {
    throw new OnlineTransportError('protocol', 'room response is missing sessionId');
  }
  return {
    roomCode,
    sessionId,
    seat: readString(record.seat),
    connectionEpoch: readFiniteNumber(record.connectionEpoch, 0),
    inputStreamEpoch: readFiniteNumber(record.inputStreamEpoch, 0),
    raw,
  };
}

function notifyState(
  handlers: ReadonlySet<OnlineStateChangeHandler>,
  state: OnlineTransportConnectionState,
  detail: OnlineTransportStateDetail,
): void {
  for (const handler of [...handlers]) {
    handler(state, detail);
  }
}

function notifyMessage(
  handlers: ReadonlySet<OnlineMessageHandler>,
  message: OnlineTransportMessage,
): void {
  for (const handler of [...handlers]) {
    handler(message);
  }
}

function readErrorMessage(message: OnlineTransportMessage): string | null {
  const text = readString(message.message);
  if (text) return text;
  return readString(message.code);
}

// ---------------------------------------------------------------------------------------------
// HTTP + SSE (pilot / regression baseline)
// ---------------------------------------------------------------------------------------------

/** Minimal `EventSource` surface; the DOM class satisfies it. */
export interface OnlineEventSourceLike {
  onopen: ((event: Event) => void) | null;
  onmessage: ((event: MessageEvent) => void) | null;
  onerror: ((event: Event) => void) | null;
  readonly readyState?: number;
  close(): void;
}

export type OnlineEventSourceConstructor = new (url: string) => OnlineEventSourceLike;

export interface HttpSseTransportOptions extends OnlineTransportBaseOptions {
  readonly fetchImpl?: typeof fetch;
  readonly EventSourceCtor?: OnlineEventSourceConstructor;
}

export class HttpSseOnlineClientTransport implements OnlineClientTransport {
  private readonly baseUrl: string;
  private readonly fetchImpl: typeof fetch | null;
  private readonly eventSourceCtor: OnlineEventSourceConstructor | null;
  private readonly connectTimeoutMs: number;
  private readonly requestTimeoutMs: number;

  private readonly messageHandlers = new Set<OnlineMessageHandler>();
  private readonly stateHandlers = new Set<OnlineStateChangeHandler>();

  private state: OnlineTransportConnectionState = 'idle';
  private disposed = false;
  /** Bumped on every (re)open / close so events from an old stream are dropped. */
  private generation = 0;
  private source: OnlineEventSourceLike | null = null;
  private openPromise: Promise<void> | null = null;
  private cancelOpen: ((error: OnlineTransportError) => void) | null = null;

  private roomCode: string | null = null;
  private sessionId: string | null = null;

  private readonly fence: SequenceFence = {
    lastMovementStream: -1,
    lastMovementSeq: -1,
    lastCommandEpoch: -1,
    lastCommandSeq: -1,
  };

  constructor(options: HttpSseTransportOptions = {}) {
    this.baseUrl = normalizeBaseUrl(options.baseUrl);
    this.fetchImpl = options.fetchImpl ?? resolveGlobalConstructor<typeof fetch>('fetch');
    this.eventSourceCtor =
      options.EventSourceCtor ?? resolveGlobalConstructor<OnlineEventSourceConstructor>('EventSource');
    this.connectTimeoutMs = resolveTimeout(options.connectTimeoutMs, DEFAULT_CONNECT_TIMEOUT_MS);
    this.requestTimeoutMs = resolveTimeout(options.requestTimeoutMs, DEFAULT_REQUEST_TIMEOUT_MS);
  }

  public async connect(): Promise<void> {
    this.assertNotDisposed();
    if (!this.fetchImpl) {
      throw new OnlineTransportError('unsupported', 'fetch is not available in this runtime');
    }
    if (this.roomCode && this.sessionId) {
      if (this.source && this.state === 'connected') return;
      await this.openEventStream();
      return;
    }
    // No room yet: HTTP has nothing persistent to open, the transport is ready to send.
    this.setState('connected', { reason: 'connect' });
  }

  public disconnect(): void {
    if (this.disposed) return;
    this.generation += 1;
    this.cancelPendingOpen(new OnlineTransportError('aborted', 'transport disconnected'));
    this.closeEventStream();
    this.setState('disconnected', { reason: 'disconnect' });
  }

  public async createRoom(options: OnlineCreateRoomOptions = {}): Promise<OnlineRoomTicket> {
    this.assertNotDisposed();
    const raw = await this.postJson('/api/online/rooms', { ...options });
    const ticket = parseRoomTicket(raw, null);
    this.bindRoom(ticket);
    return ticket;
  }

  public async joinRoom(code: string, options: OnlineJoinRoomOptions = {}): Promise<OnlineRoomTicket> {
    this.assertNotDisposed();
    const roomCode = requireRoomCode(code);
    const raw = await this.postJson(this.roomPath(roomCode, '/join'), { ...options });
    const ticket = parseRoomTicket(raw, roomCode);
    this.bindRoom(ticket);
    return ticket;
  }

  public async reconnectRoom(code: string, sessionId: string): Promise<OnlineRoomTicket> {
    this.assertNotDisposed();
    const roomCode = requireRoomCode(code);
    const previousSession = requireSessionId(sessionId);
    const raw = await this.postJson(this.roomPath(roomCode, '/reconnect'), {
      sessionId: previousSession,
    });
    const ticket = parseRoomTicket(raw, roomCode);
    this.bindRoom(ticket);
    return ticket;
  }

  public sendMovement(frame: OnlineMovementPayload): void {
    const sessionId = this.sessionId;
    const roomCode = this.roomCode;
    if (this.disposed || !roomCode || !sessionId) return;
    if (!acceptMovementFrame(frame, this.fence)) return;
    this.sendInput(roomCode, { type: 'move', sessionId, ...frame });
  }

  public sendCommand(command: OnlineCommandPayload): void {
    const sessionId = this.sessionId;
    const roomCode = this.roomCode;
    if (this.disposed || !roomCode || !sessionId) return;
    if (!acceptCommandPacket(command, this.fence)) return;
    this.sendInput(roomCode, { type: 'command', sessionId, ...command });
  }

  public onMessage(handler: OnlineMessageHandler): () => void {
    this.messageHandlers.add(handler);
    return () => {
      this.messageHandlers.delete(handler);
    };
  }

  public onStateChange(handler: OnlineStateChangeHandler): () => void {
    this.stateHandlers.add(handler);
    return () => {
      this.stateHandlers.delete(handler);
    };
  }

  public getConnectionState(): OnlineTransportConnectionState {
    return this.state;
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.generation += 1;
    this.cancelPendingOpen(new OnlineTransportError('disposed', 'transport disposed'));
    this.closeEventStream();
    this.messageHandlers.clear();
    this.setState('disposed', { reason: 'dispose' });
    this.stateHandlers.clear();
  }

  // --- room binding / event stream -----------------------------------------------------------

  private bindRoom(ticket: OnlineRoomTicket): void {
    this.roomCode = ticket.roomCode;
    this.sessionId = ticket.sessionId;
    resetSequenceFence(this.fence);
    // The room is accepted even if the stream fails; the failure is reported through state so
    // the caller keeps the ticket and can retry `connect()`.
    void this.openEventStream().catch((error: unknown) => this.reportError(error));
  }

  private openEventStream(): Promise<void> {
    if (this.disposed) {
      return Promise.reject(new OnlineTransportError('disposed', 'transport disposed'));
    }
    if (!this.roomCode || !this.sessionId) {
      return Promise.reject(new OnlineTransportError('protocol', 'no room is bound'));
    }
    if (!this.eventSourceCtor) {
      return Promise.reject(
        new OnlineTransportError('unsupported', 'EventSource is not available in this runtime'),
      );
    }
    if (this.openPromise) return this.openPromise;

    const Ctor = this.eventSourceCtor;
    const roomCode = this.roomCode;
    const sessionId = this.sessionId;
    const generation = ++this.generation;
    this.closeEventStream();
    this.setState('connecting', { reason: 'connect' });

    let source: OnlineEventSourceLike;
    try {
      source = new Ctor(this.eventsUrl(roomCode, sessionId));
    } catch (error) {
      const transportError = new OnlineTransportError('network', 'failed to open event stream', {
        cause: error,
      });
      this.setState('disconnected', { reason: 'error', error: transportError });
      return Promise.reject(transportError);
    }
    this.source = source;

    const promise = new Promise<void>((resolve, reject) => {
      let settled = false;
      const timer = setTimeout(() => {
        settle(new OnlineTransportError('timeout', 'event stream did not open in time'));
      }, this.connectTimeoutMs);

      const settle = (error: OnlineTransportError | null): void => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        this.cancelOpen = null;
        if (error) {
          this.closeEventStream();
          if (error.code !== 'aborted' && error.code !== 'disposed') {
            this.setState('disconnected', { reason: 'error', error });
          }
          reject(error);
          return;
        }
        this.setState('connected', { reason: 'open' });
        resolve();
      };
      this.cancelOpen = settle;

      source.onopen = () => {
        if (generation !== this.generation || this.disposed) return;
        if (settled) {
          // EventSource reconnected on its own after a transient error.
          this.setState('connected', { reason: 'open' });
          return;
        }
        settle(null);
      };

      source.onerror = () => {
        if (generation !== this.generation || this.disposed) return;
        const error = new OnlineTransportError('network', 'event stream error');
        if (!settled) {
          settle(error);
          return;
        }
        // EventSource reconnects by itself; readyState 2 (CLOSED) means it gave up.
        this.setState(source.readyState === 2 ? 'disconnected' : 'reconnecting', {
          reason: 'error',
          error,
        });
      };

      source.onmessage = (event: MessageEvent) => {
        if (generation !== this.generation || this.disposed) return;
        this.handleRawMessage(event.data);
      };
    });

    this.openPromise = promise.finally(() => {
      this.openPromise = null;
    });
    return this.openPromise;
  }

  private closeEventStream(): void {
    const source = this.source;
    this.source = null;
    if (!source) return;
    source.onopen = null;
    source.onmessage = null;
    source.onerror = null;
    try {
      source.close();
    } catch {
      // Closing an already-closed stream is not an error.
    }
  }

  private cancelPendingOpen(error: OnlineTransportError): void {
    const cancel = this.cancelOpen;
    this.cancelOpen = null;
    this.openPromise = null;
    cancel?.(error);
  }

  private handleRawMessage(data: unknown): void {
    if (typeof data !== 'string' || data.length === 0) return;
    let parsed: unknown;
    try {
      parsed = JSON.parse(data);
    } catch {
      this.reportError(new OnlineTransportError('protocol', 'event stream message is not JSON'));
      return;
    }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      this.reportError(new OnlineTransportError('protocol', 'event stream message is not an object'));
      return;
    }
    notifyMessage(this.messageHandlers, parsed as OnlineTransportMessage);
  }

  // --- requests ------------------------------------------------------------------------------

  private async postJson(path: string, body: unknown): Promise<unknown> {
    const fetchImpl = this.fetchImpl;
    if (!fetchImpl) {
      throw new OnlineTransportError('unsupported', 'fetch is not available in this runtime');
    }

    let payload: string;
    try {
      payload = JSON.stringify(body);
    } catch (error) {
      throw new OnlineTransportError('protocol', 'request body is not JSON serializable', {
        cause: error,
      });
    }

    const controller = typeof AbortController === 'function' ? new AbortController() : null;
    let timedOut = false;
    const timer = controller
      ? setTimeout(() => {
          timedOut = true;
          controller.abort();
        }, this.requestTimeoutMs)
      : null;

    try {
      const response = await fetchImpl(this.endpoint(path), {
        method: 'POST',
        headers: { 'content-type': 'application/json', accept: 'application/json' },
        body: payload,
        signal: controller?.signal,
      });
      if (!response.ok) {
        const detail = await response.text().catch(() => '');
        throw new OnlineTransportError('http', `request failed with HTTP ${response.status}`, {
          status: response.status,
          details: detail.slice(0, 512),
        });
      }
      const text = await response.text();
      if (!text.trim()) return null;
      try {
        return JSON.parse(text);
      } catch (error) {
        throw new OnlineTransportError('protocol', 'response is not JSON', { cause: error });
      }
    } catch (error) {
      if (error instanceof OnlineTransportError) throw error;
      if (timedOut) {
        throw new OnlineTransportError('timeout', 'request timed out', { cause: error });
      }
      throw new OnlineTransportError('network', 'request failed', { cause: error });
    } finally {
      if (timer !== null) clearTimeout(timer);
    }
  }

  private sendInput(roomCode: string, body: Record<string, unknown>): void {
    void this.postJson(this.roomPath(roomCode, '/input'), body).catch((error: unknown) => {
      this.reportError(error);
    });
  }

  private endpoint(path: string): string {
    return `${this.baseUrl}${path}`;
  }

  private roomPath(code: string, suffix: string): string {
    return `/api/online/rooms/${encodeURIComponent(code)}${suffix}`;
  }

  private eventsUrl(code: string, sessionId: string): string {
    return this.endpoint(
      `${this.roomPath(code, '/events')}?sessionId=${encodeURIComponent(sessionId)}`,
    );
  }

  // --- state ---------------------------------------------------------------------------------

  private setState(
    next: OnlineTransportConnectionState,
    detail: OnlineTransportStateDetail,
  ): void {
    const changed = next !== this.state;
    this.state = next;
    if (!changed && detail.reason !== 'error') return;
    notifyState(this.stateHandlers, next, detail);
  }

  private reportError(error: unknown): void {
    this.setState(this.state, { reason: 'error', error: toTransportError(error) });
  }

  private assertNotDisposed(): void {
    if (this.disposed) {
      throw new OnlineTransportError('disposed', 'transport disposed');
    }
  }
}

// ---------------------------------------------------------------------------------------------
// WebSocket (future Colyseus / WS adapter)
// ---------------------------------------------------------------------------------------------

/** Minimal `WebSocket` surface; the DOM class satisfies it. */
export interface OnlineWebSocketLike {
  readonly readyState: number;
  onopen: ((event: Event) => void) | null;
  onmessage: ((event: MessageEvent) => void) | null;
  onerror: ((event: Event) => void) | null;
  onclose: ((event: CloseEvent) => void) | null;
  send(data: string): void;
  close(code?: number, reason?: string): void;
}

export type OnlineWebSocketConstructor = new (url: string) => OnlineWebSocketLike;

export interface OnlineReconnectOptions {
  readonly enabled?: boolean;
  readonly initialDelayMs?: number;
  readonly maxDelayMs?: number;
  readonly multiplier?: number;
  /** 0 disables jitter (deterministic tests). Default 0. */
  readonly jitterRatio?: number;
  /** 0 = unlimited attempts. Default 0. */
  readonly maxAttempts?: number;
}

export interface WebSocketTransportOptions extends OnlineTransportBaseOptions {
  /** Explicit socket URL; otherwise derived from `baseUrl` or the browser origin. */
  readonly url?: string;
  readonly WebSocketCtor?: OnlineWebSocketConstructor;
  readonly reconnect?: OnlineReconnectOptions;
}

interface PendingRequest {
  readonly resolve: (value: OnlineTransportMessage) => void;
  readonly reject: (error: OnlineTransportError) => void;
  readonly timer: ReturnType<typeof setTimeout>;
}

interface QueuedFrame {
  readonly kind: 'move' | 'command';
  readonly payload: Record<string, unknown>;
}

export class WebSocketOnlineClientTransport implements OnlineClientTransport {
  private readonly baseUrl: string;
  private readonly explicitUrl: string | null;
  private readonly webSocketCtor: OnlineWebSocketConstructor | null;
  private readonly connectTimeoutMs: number;
  private readonly requestTimeoutMs: number;
  private readonly reconnectEnabled: boolean;
  private readonly reconnectInitialDelayMs: number;
  private readonly reconnectMaxDelayMs: number;
  private readonly reconnectMultiplier: number;
  private readonly reconnectJitterRatio: number;
  private readonly reconnectMaxAttempts: number;

  private readonly messageHandlers = new Set<OnlineMessageHandler>();
  private readonly stateHandlers = new Set<OnlineStateChangeHandler>();
  private readonly pendingRequests = new Map<string, PendingRequest>();

  private state: OnlineTransportConnectionState = 'idle';
  private disposed = false;
  private manuallyClosed = true;
  private generation = 0;
  private socket: OnlineWebSocketLike | null = null;
  private connectPromise: Promise<void> | null = null;
  private cancelConnect: ((error: OnlineTransportError) => void) | null = null;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private attempt = 0;
  private requestSeq = 0;
  private queue: QueuedFrame[] = [];

  private roomCode: string | null = null;
  private sessionId: string | null = null;

  private readonly fence: SequenceFence = {
    lastMovementStream: -1,
    lastMovementSeq: -1,
    lastCommandEpoch: -1,
    lastCommandSeq: -1,
  };

  constructor(options: WebSocketTransportOptions = {}) {
    this.baseUrl = normalizeBaseUrl(options.baseUrl);
    this.explicitUrl = readString(options.url);
    this.webSocketCtor =
      options.WebSocketCtor ?? resolveGlobalConstructor<OnlineWebSocketConstructor>('WebSocket');
    this.connectTimeoutMs = resolveTimeout(options.connectTimeoutMs, DEFAULT_CONNECT_TIMEOUT_MS);
    this.requestTimeoutMs = resolveTimeout(options.requestTimeoutMs, DEFAULT_REQUEST_TIMEOUT_MS);

    const reconnect = options.reconnect ?? {};
    this.reconnectEnabled = reconnect.enabled !== false;
    this.reconnectInitialDelayMs = resolveTimeout(reconnect.initialDelayMs, 500);
    this.reconnectMaxDelayMs = resolveTimeout(reconnect.maxDelayMs, 10000);
    this.reconnectMultiplier =
      typeof reconnect.multiplier === 'number' && reconnect.multiplier > 1
        ? reconnect.multiplier
        : 2;
    this.reconnectJitterRatio =
      typeof reconnect.jitterRatio === 'number' && reconnect.jitterRatio > 0
        ? Math.min(1, reconnect.jitterRatio)
        : 0;
    this.reconnectMaxAttempts =
      typeof reconnect.maxAttempts === 'number' && reconnect.maxAttempts > 0
        ? Math.floor(reconnect.maxAttempts)
        : 0;
  }

  public connect(): Promise<void> {
    if (this.disposed) {
      return Promise.reject(new OnlineTransportError('disposed', 'transport disposed'));
    }
    if (this.socket && this.state === 'connected') return Promise.resolve();
    if (this.connectPromise) return this.connectPromise;

    this.manuallyClosed = false;
    this.clearReconnectTimer();
    const promise = this.openSocket(false);
    this.connectPromise = promise.finally(() => {
      this.connectPromise = null;
    });
    return this.connectPromise;
  }

  public disconnect(): void {
    if (this.disposed) return;
    this.manuallyClosed = true;
    this.clearReconnectTimer();
    this.generation += 1;
    this.cancelPendingConnect(new OnlineTransportError('aborted', 'transport disconnected'));
    this.closeSocket();
    this.queue = [];
    this.rejectPending(new OnlineTransportError('closed', 'transport disconnected'));
    this.setState('disconnected', { reason: 'disconnect' });
  }

  public async createRoom(options: OnlineCreateRoomOptions = {}): Promise<OnlineRoomTicket> {
    this.assertNotDisposed();
    const response = await this.request('create_room', { ...options });
    const ticket = parseRoomTicket(response, null);
    this.bindRoom(ticket);
    return ticket;
  }

  public async joinRoom(code: string, options: OnlineJoinRoomOptions = {}): Promise<OnlineRoomTicket> {
    this.assertNotDisposed();
    const roomCode = requireRoomCode(code);
    const response = await this.request('join_room', { roomCode, ...options });
    const ticket = parseRoomTicket(response, roomCode);
    this.bindRoom(ticket);
    return ticket;
  }

  public async reconnectRoom(code: string, sessionId: string): Promise<OnlineRoomTicket> {
    this.assertNotDisposed();
    const roomCode = requireRoomCode(code);
    const previousSession = requireSessionId(sessionId);
    const response = await this.request('reconnect_room', {
      roomCode,
      sessionId: previousSession,
    });
    const ticket = parseRoomTicket(response, roomCode);
    this.bindRoom(ticket);
    return ticket;
  }

  public sendMovement(frame: OnlineMovementPayload): void {
    if (this.disposed) return;
    if (!acceptMovementFrame(frame, this.fence)) return;
    this.enqueueOrSend({ type: 'move', ...frame }, 'move');
  }

  public sendCommand(command: OnlineCommandPayload): void {
    if (this.disposed) return;
    if (!acceptCommandPacket(command, this.fence)) return;
    this.enqueueOrSend({ type: 'command', ...command }, 'command');
  }

  public onMessage(handler: OnlineMessageHandler): () => void {
    this.messageHandlers.add(handler);
    return () => {
      this.messageHandlers.delete(handler);
    };
  }

  public onStateChange(handler: OnlineStateChangeHandler): () => void {
    this.stateHandlers.add(handler);
    return () => {
      this.stateHandlers.delete(handler);
    };
  }

  public getConnectionState(): OnlineTransportConnectionState {
    return this.state;
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.manuallyClosed = true;
    this.clearReconnectTimer();
    this.generation += 1;
    this.cancelPendingConnect(new OnlineTransportError('disposed', 'transport disposed'));
    this.closeSocket();
    this.queue = [];
    this.rejectPending(new OnlineTransportError('disposed', 'transport disposed'));
    this.messageHandlers.clear();
    this.setState('disposed', { reason: 'dispose' });
    this.stateHandlers.clear();
  }

  // --- socket lifecycle ----------------------------------------------------------------------

  private openSocket(isReconnect: boolean): Promise<void> {
    const Ctor = this.webSocketCtor;
    if (!Ctor) {
      return Promise.reject(
        new OnlineTransportError('unsupported', 'WebSocket is not available in this runtime'),
      );
    }

    let url: string;
    try {
      url = this.resolveUrl();
    } catch (error) {
      return Promise.reject(toTransportError(error));
    }

    this.closeSocket();
    const generation = ++this.generation;
    this.setState(isReconnect ? 'reconnecting' : 'connecting', {
      reason: isReconnect ? 'reconnect' : 'connect',
      attempt: this.attempt,
    });

    let socket: OnlineWebSocketLike;
    try {
      socket = new Ctor(url);
    } catch (error) {
      const transportError = new OnlineTransportError('network', 'failed to open WebSocket', {
        cause: error,
      });
      this.setState('disconnected', { reason: 'error', error: transportError });
      return Promise.reject(transportError);
    }
    this.socket = socket;

    return new Promise<void>((resolve, reject) => {
      let opened = false;
      let failed = false;

      const fail = (error: OnlineTransportError): void => {
        if (failed) return;
        failed = true;
        this.cancelConnect = null;
        clearTimeout(timer);
        this.queue = [];
        if (this.socket === socket) this.closeSocket();
        if (error.code !== 'aborted' && error.code !== 'disposed') {
          this.setState('disconnected', { reason: 'error', error });
        }
        reject(error);
        if (isReconnect) this.scheduleReconnect();
      };
      this.cancelConnect = fail;

      const timer = setTimeout(() => {
        fail(new OnlineTransportError('timeout', 'WebSocket did not open in time'));
      }, this.connectTimeoutMs);

      socket.onopen = () => {
        if (generation !== this.generation || this.disposed) return;
        if (failed || opened) return;
        opened = true;
        this.cancelConnect = null;
        clearTimeout(timer);
        this.attempt = 0;
        this.setState('connected', { reason: 'open' });
        this.flushQueue();
        resolve();
      };

      socket.onmessage = (event: MessageEvent) => {
        if (generation !== this.generation || this.disposed) return;
        this.handleSocketData(event.data);
      };

      socket.onerror = () => {
        if (generation !== this.generation || this.disposed) return;
        const error = new OnlineTransportError('network', 'WebSocket error');
        if (!opened) {
          fail(error);
          return;
        }
        this.setState('reconnecting', { reason: 'error', error });
      };

      socket.onclose = () => {
        if (generation !== this.generation || this.disposed) return;
        if (this.socket === socket) this.socket = null;
        if (!opened) {
          fail(new OnlineTransportError('closed', 'WebSocket closed before opening'));
          return;
        }
        this.queue = [];
        this.setState('reconnecting', { reason: 'close' });
        this.scheduleReconnect();
      };
    });
  }

  private closeSocket(): void {
    const socket = this.socket;
    this.socket = null;
    if (!socket) return;
    socket.onopen = null;
    socket.onmessage = null;
    socket.onerror = null;
    socket.onclose = null;
    try {
      socket.close();
    } catch {
      // Closing an already-closed socket is not an error.
    }
  }

  private cancelPendingConnect(error: OnlineTransportError): void {
    const cancel = this.cancelConnect;
    this.cancelConnect = null;
    this.connectPromise = null;
    cancel?.(error);
  }

  private scheduleReconnect(): void {
    if (this.disposed || this.manuallyClosed) return;
    if (!this.reconnectEnabled) {
      this.setState('disconnected', { reason: 'close' });
      return;
    }
    if (this.reconnectTimer !== null) return;
    if (this.reconnectMaxAttempts > 0 && this.attempt >= this.reconnectMaxAttempts) {
      this.setState('disconnected', { reason: 'close' });
      return;
    }

    this.attempt += 1;
    const delay = this.nextReconnectDelay(this.attempt);
    this.setState('reconnecting', { reason: 'reconnect', attempt: this.attempt });
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      if (this.disposed || this.manuallyClosed) return;
      // A manual `connect()` may have taken over while the timer was pending.
      if (this.connectPromise) return;
      const promise = this.openSocket(true);
      this.connectPromise = promise.finally(() => {
        this.connectPromise = null;
      });
      void this.connectPromise.catch(() => {
        // `openSocket` already reported the failure and scheduled the next attempt.
      });
    }, delay);
  }

  private nextReconnectDelay(attempt: number): number {
    const base = Math.min(
      this.reconnectMaxDelayMs,
      this.reconnectInitialDelayMs * Math.pow(this.reconnectMultiplier, attempt - 1),
    );
    const jitter =
      this.reconnectJitterRatio > 0
        ? 1 + (Math.random() * 2 - 1) * this.reconnectJitterRatio
        : 1;
    return Math.max(0, Math.round(base * jitter));
  }

  private clearReconnectTimer(): void {
    if (this.reconnectTimer === null) return;
    clearTimeout(this.reconnectTimer);
    this.reconnectTimer = null;
  }

  // --- requests / frames ---------------------------------------------------------------------

  private async request(
    type: string,
    payload: Record<string, unknown>,
  ): Promise<OnlineTransportMessage> {
    await this.connect();
    const socket = this.socket;
    if (!socket || socket.readyState !== WEB_SOCKET_OPEN) {
      throw new OnlineTransportError('closed', 'WebSocket is not open');
    }

    const requestId = `req_${++this.requestSeq}`;
    return new Promise<OnlineTransportMessage>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pendingRequests.delete(requestId);
        reject(new OnlineTransportError('timeout', `request "${type}" timed out`));
      }, this.requestTimeoutMs);
      this.pendingRequests.set(requestId, { resolve, reject, timer });

      if (!this.sendNow({ type, requestId, ...payload })) {
        clearTimeout(timer);
        this.pendingRequests.delete(requestId);
        reject(new OnlineTransportError('closed', 'WebSocket send failed'));
      }
    });
  }

  private handleSocketData(data: unknown): void {
    if (typeof data !== 'string') {
      this.reportError(new OnlineTransportError('protocol', 'WebSocket frame must be text JSON'));
      return;
    }
    let parsed: unknown;
    try {
      parsed = JSON.parse(data);
    } catch {
      this.reportError(new OnlineTransportError('protocol', 'WebSocket frame is not JSON'));
      return;
    }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      this.reportError(new OnlineTransportError('protocol', 'WebSocket frame is not an object'));
      return;
    }
    const message = parsed as OnlineTransportMessage;

    const requestId = readString(message.requestId);
    if (requestId) {
      const pending = this.pendingRequests.get(requestId);
      // A reply for a timed-out or abandoned request is stale: never hand it to the room layer.
      if (!pending) return;
      this.pendingRequests.delete(requestId);
      clearTimeout(pending.timer);
      if (message.type === 'error') {
        pending.reject(
          new OnlineTransportError('protocol', readErrorMessage(message) ?? 'request rejected', {
            details: message,
          }),
        );
      } else {
        pending.resolve(message);
      }
      return;
    }

    notifyMessage(this.messageHandlers, message);
  }

  private enqueueOrSend(payload: Record<string, unknown>, kind: 'move' | 'command'): void {
    const socket = this.socket;
    if (socket && socket.readyState === WEB_SOCKET_OPEN) {
      this.sendNow(payload);
      return;
    }
    // Queue only while a socket is being established; never replay input from a closed session.
    if (this.state !== 'connecting' && this.state !== 'reconnecting') return;
    if (kind === 'move') {
      this.queue = this.queue.filter((item) => item.kind !== 'move');
    }
    this.queue.push({ kind, payload });
    if (this.queue.length > MAX_QUEUED_FRAMES) {
      this.queue.splice(0, this.queue.length - MAX_QUEUED_FRAMES);
    }
  }

  private flushQueue(): void {
    const queue = this.queue;
    this.queue = [];
    for (const item of queue) {
      this.sendNow(item.payload);
    }
  }

  private sendNow(payload: Record<string, unknown>): boolean {
    const socket = this.socket;
    if (!socket || socket.readyState !== WEB_SOCKET_OPEN) return false;

    let text: string;
    try {
      text = JSON.stringify(payload);
    } catch (error) {
      this.reportError(
        new OnlineTransportError('protocol', 'frame is not JSON serializable', { cause: error }),
      );
      return false;
    }
    try {
      socket.send(text);
      return true;
    } catch (error) {
      this.reportError(
        new OnlineTransportError('network', 'WebSocket send failed', { cause: error }),
      );
      return false;
    }
  }

  private rejectPending(error: OnlineTransportError): void {
    const pending = [...this.pendingRequests.values()];
    this.pendingRequests.clear();
    for (const item of pending) {
      clearTimeout(item.timer);
      item.reject(error);
    }
  }

  // --- room binding / state ------------------------------------------------------------------

  private bindRoom(ticket: OnlineRoomTicket): void {
    this.roomCode = ticket.roomCode;
    this.sessionId = ticket.sessionId;
    this.queue = [];
    resetSequenceFence(this.fence);
  }

  private resolveUrl(): string {
    if (this.explicitUrl) return this.explicitUrl;
    if (this.baseUrl) {
      if (/^wss?:\/\//i.test(this.baseUrl)) return `${this.baseUrl}${DEFAULT_WS_PATH}`;
      if (/^https?:\/\//i.test(this.baseUrl)) {
        return `${this.baseUrl.replace(/^http/i, 'ws')}${DEFAULT_WS_PATH}`;
      }
      throw new OnlineTransportError(
        'protocol',
        'WebSocket url cannot be derived from a relative baseUrl',
      );
    }
    if (typeof location !== 'undefined' && location.host) {
      const protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
      return `${protocol}//${location.host}${DEFAULT_WS_PATH}`;
    }
    throw new OnlineTransportError(
      'unsupported',
      'WebSocket url is required outside a browser',
    );
  }

  private setState(
    next: OnlineTransportConnectionState,
    detail: OnlineTransportStateDetail,
  ): void {
    const changed = next !== this.state;
    this.state = next;
    if (!changed && detail.reason !== 'error') return;
    notifyState(this.stateHandlers, next, detail);
  }

  private reportError(error: unknown): void {
    this.setState(this.state, { reason: 'error', error: toTransportError(error) });
  }

  private assertNotDisposed(): void {
    if (this.disposed) {
      throw new OnlineTransportError('disposed', 'transport disposed');
    }
  }
}

// ---------------------------------------------------------------------------------------------
// Validation helpers shared by both adapters
// ---------------------------------------------------------------------------------------------

interface SequenceFence {
  lastMovementStream: number;
  lastMovementSeq: number;
  lastCommandEpoch: number;
  lastCommandSeq: number;
}

function resetSequenceFence(fence: SequenceFence): void {
  fence.lastMovementStream = -1;
  fence.lastMovementSeq = -1;
  fence.lastCommandEpoch = -1;
  fence.lastCommandSeq = -1;
}

/** True when the frame is newer than the last one sent (duplicate / stale frames are dropped). */
function acceptMovementFrame(frame: OnlineMovementPayload, fence: SequenceFence): boolean {
  if (!Number.isFinite(frame.moveSeq) || !Number.isFinite(frame.inputStreamEpoch)) return false;
  if (frame.inputStreamEpoch < fence.lastMovementStream) return false;
  if (
    frame.inputStreamEpoch === fence.lastMovementStream &&
    frame.moveSeq <= fence.lastMovementSeq
  ) {
    return false;
  }
  fence.lastMovementStream = frame.inputStreamEpoch;
  fence.lastMovementSeq = frame.moveSeq;
  return true;
}

/** True when the command is newer than the last one sent for the same connection generation. */
function acceptCommandPacket(command: OnlineCommandPayload, fence: SequenceFence): boolean {
  if (!Number.isFinite(command.commandSeq) || !Number.isFinite(command.connectionEpoch)) {
    return false;
  }
  if (command.connectionEpoch < fence.lastCommandEpoch) return false;
  if (
    command.connectionEpoch === fence.lastCommandEpoch &&
    command.commandSeq <= fence.lastCommandSeq
  ) {
    return false;
  }
  fence.lastCommandEpoch = command.connectionEpoch;
  fence.lastCommandSeq = command.commandSeq;
  return true;
}

function requireRoomCode(code: string): string {
  const normalized = readString(code);
  if (!normalized) {
    throw new OnlineTransportError('protocol', 'room code is required');
  }
  return normalized;
}

function requireSessionId(sessionId: string): string {
  const normalized = readString(sessionId);
  if (!normalized) {
    throw new OnlineTransportError('protocol', 'sessionId is required');
  }
  return normalized;
}
