import type { Story16ClientMessage, Story16ServerMessage } from '../protocol';
import {
  resolveDefaultStory16WsEndpoint,
  type IStory16BrowserTransport,
  type Story16BrowserConnectionState,
  type Story16BrowserTransportConnectOptions
} from './types';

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

function isValidServerMessageEnvelope(raw: unknown): raw is Story16ServerMessage {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return false;
  }
  const candidate = raw as { type?: unknown };
  return typeof candidate.type === 'string' && KNOWN_SERVER_MESSAGE_TYPES.has(candidate.type);
}

/**
 * Default browser WebSocket transport speaking `protocol.ts`.
 * Strictly forwards messages without buffering stale gameplay inputs across disconnects
 * or generating any local gameplay state.
 */
export class WebSocketStory16BrowserTransport implements IStory16BrowserTransport {
  private endpointUrl: string;
  private socket: WebSocket | null = null;
  private state: Story16BrowserConnectionState = 'disconnected';
  private disposed = false;
  private connectPromise: Promise<void> | null = null;

  private readonly messageListeners = new Set<(msg: Story16ServerMessage) => void>();
  private readonly stateListeners = new Set<
    (state: Story16BrowserConnectionState, detail?: string) => void
  >();

  constructor(initialEndpointUrl = resolveDefaultStory16WsEndpoint()) {
    this.endpointUrl = initialEndpointUrl;
  }

  public getState(): Story16BrowserConnectionState {
    return this.state;
  }

  public getEndpointUrl(): string {
    return this.endpointUrl;
  }

  public async connect(options: Story16BrowserTransportConnectOptions = {}): Promise<void> {
    if (this.disposed) {
      throw new Error('Transport is disposed');
    }

    const nextEndpoint = options.endpointUrl?.trim() || this.endpointUrl;
    if (this.socket && this.socket.readyState === WebSocket.OPEN && nextEndpoint === this.endpointUrl) {
      return;
    }
    if (this.connectPromise && nextEndpoint === this.endpointUrl) {
      return await this.connectPromise;
    }

    this.closeSocketOnly('reconnect_replaced');
    this.endpointUrl = nextEndpoint;
    this.setState(this.state === 'reconnecting' ? 'reconnecting' : 'connecting', `서버 연결 중: ${nextEndpoint}`);

    const promise = new Promise<void>((resolve, reject) => {
      if (typeof WebSocket === 'undefined') {
        const err = new Error('이 브라우저 환경은 WebSocket을 지원하지 않습니다.');
        this.setState('disconnected', err.message);
        reject(err);
        return;
      }

      let ws: WebSocket;
      try {
        ws = new WebSocket(nextEndpoint);
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        this.setState('disconnected', `WebSocket 생성 실패: ${message}`);
        reject(err instanceof Error ? err : new Error(message));
        return;
      }

      this.socket = ws;
      let settled = false;

      ws.addEventListener('open', () => {
        if (this.socket !== ws || this.disposed) {
          ws.close(1000, 'superseded');
          return;
        }
        settled = true;
        this.connectPromise = null;
        this.setState('connected', `서버 연결됨 (${nextEndpoint})`);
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
        if (this.socket !== ws) return;
        if (!settled) {
          settled = true;
          this.connectPromise = null;
          const msg = `서버 연결 오류 (${nextEndpoint})`;
          this.setState('disconnected', msg);
          reject(new Error(msg));
        }
      });

      ws.addEventListener('close', (ev) => {
        if (this.socket !== ws) return;
        this.socket = null;
        this.connectPromise = null;
        const reason = ev.reason ? ` (${ev.reason})` : ` (code ${ev.code})`;
        if (!settled) {
          settled = true;
          const msg = `연결이 열리기 전에 종료되었습니다${reason}`;
          this.setState('disconnected', msg);
          reject(new Error(msg));
          return;
        }
        if (!this.disposed && this.state !== 'disconnected') {
          this.setState('disconnected', `서버 연결 끊김${reason}`);
        }
      });
    });

    this.connectPromise = promise;
    return await promise;
  }

  public disconnect(reason = 'client_disconnect'): void {
    this.connectPromise = null;
    this.closeSocketOnly(reason);
    this.setState('disconnected', reason);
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
