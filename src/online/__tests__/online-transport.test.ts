/**
 * Deterministic unit tests for `OnlineTransport.ts` — the replaceable client transport used by
 * the Story 1-6 online 2-player room.
 *
 * Covered safety guarantees:
 *   1. HTTP/SSE room endpoints (`POST /rooms`, `/join`, `/reconnect`, `/input`, `GET /events`)
 *      and the `OnlineRoomTicket` mapping,
 *   2. request and event-stream timeouts (8000 ms) with the resulting connection state,
 *   3. `dispose()` idempotency and a single `disposed` notification,
 *   4. stale generations: closed SSE streams and late HTTP replies stay out of `onMessage`,
 *   5. WebSocket exponential backoff (500 → 10000 ms cap) and manual `disconnect()` cancellation,
 *   6. outbound queue flush on open plus duplicate / regressing sequence fencing.
 *
 * Everything runs through the public API with injected `fetchImpl`, `EventSourceCtor` and
 * `WebSocketCtor`; no network, DOM, or real clock is involved.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  HttpSseOnlineClientTransport,
  OnlineTransportError,
  WebSocketOnlineClientTransport,
  type OnlineClientTransport,
  type OnlineCommandPayload,
  type OnlineEventSourceLike,
  type OnlineMovementPayload,
  type OnlineTransportConnectionState,
  type OnlineTransportMessage,
  type OnlineTransportStateDetail,
  type OnlineWebSocketLike,
} from '../OnlineTransport';

const BASE_URL = 'https://h255.local:8787';
const WS_URL = 'ws://h255.local:8787/api/online/ws';

// ---------------------------------------------------------------------------------------------
// Fakes
// ---------------------------------------------------------------------------------------------

/** Minimal `EventSource` stand-in whose lifecycle the test drives by hand. */
class FakeEventSource implements OnlineEventSourceLike {
  public static instances: FakeEventSource[] = [];

  public static reset(): void {
    FakeEventSource.instances = [];
  }

  public onopen: ((event: Event) => void) | null = null;
  public onmessage: ((event: MessageEvent) => void) | null = null;
  public onerror: ((event: Event) => void) | null = null;
  public readyState = 0;
  public closed = false;
  public readonly url: string;

  public constructor(url: string) {
    this.url = url;
    FakeEventSource.instances.push(this);
  }

  public close(): void {
    this.closed = true;
    this.readyState = 2;
  }

  public open(): void {
    this.readyState = 1;
    this.onopen?.(null as unknown as Event);
  }

  public emitJson(payload: unknown): void {
    this.onmessage?.({ data: JSON.stringify(payload) } as unknown as MessageEvent);
  }
}

/** Minimal `WebSocket` stand-in with explicit open / fail / close / deliver hooks. */
class FakeWebSocket implements OnlineWebSocketLike {
  public static instances: FakeWebSocket[] = [];

  public static reset(): void {
    FakeWebSocket.instances = [];
  }

  public readyState = 0;
  public onopen: ((event: Event) => void) | null = null;
  public onmessage: ((event: MessageEvent) => void) | null = null;
  public onerror: ((event: Event) => void) | null = null;
  public onclose: ((event: CloseEvent) => void) | null = null;
  public readonly sent: string[] = [];
  public readonly url: string;

  public constructor(url: string) {
    this.url = url;
    FakeWebSocket.instances.push(this);
  }

  public send(data: string): void {
    if (this.readyState !== 1) throw new Error('socket is not open');
    this.sent.push(data);
  }

  public close(): void {
    this.readyState = 3;
  }

  public open(): void {
    this.readyState = 1;
    this.onopen?.(null as unknown as Event);
  }

  public fail(): void {
    this.onerror?.(null as unknown as Event);
  }

  public serverClose(): void {
    this.readyState = 3;
    this.onclose?.(null as unknown as CloseEvent);
  }

  public deliver(payload: unknown): void {
    this.onmessage?.({ data: JSON.stringify(payload) } as unknown as MessageEvent);
  }
}

// ---------------------------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------------------------

interface RecordedRequest {
  readonly url: string;
  readonly method: string;
  readonly body: unknown;
}

interface RecordedState {
  readonly state: OnlineTransportConnectionState;
  readonly detail: OnlineTransportStateDetail;
}

function jsonResponse(payload: unknown, status = 200): Response {
  const text = JSON.stringify(payload);
  return {
    ok: status >= 200 && status < 300,
    status,
    text: () => Promise.resolve(text),
  } as unknown as Response;
}

function createFetchMock(responder: (request: RecordedRequest) => Response): {
  fetchImpl: typeof fetch;
  requests: RecordedRequest[];
} {
  const requests: RecordedRequest[] = [];
  const fetchImpl = ((input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const url =
      typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    const rawBody = init?.body;
    requests.push({
      url,
      method: init?.method ?? 'GET',
      body: typeof rawBody === 'string' ? (JSON.parse(rawBody) as unknown) : null,
    });
    return Promise.resolve(responder(requests[requests.length - 1]));
  }) as typeof fetch;
  return { fetchImpl, requests };
}

function defer<T>(): { promise: Promise<T>; resolve: (value: T) => void } {
  const box: { settle?: (value: T) => void } = {};
  const promise = new Promise<T>((resolve) => {
    box.settle = resolve;
  });
  return {
    promise,
    resolve: (value: T) => {
      box.settle?.(value);
    },
  };
}

/** Flushes chained microtasks (`await connect()` → `request()` → `sendNow()`). */
async function flushMicrotasks(): Promise<void> {
  for (let index = 0; index < 8; index += 1) {
    await Promise.resolve();
  }
}

function recordStates(transport: OnlineClientTransport): RecordedState[] {
  const states: RecordedState[] = [];
  transport.onStateChange((state, detail) => {
    states.push({ state, detail });
  });
  return states;
}

function moveFrame(
  moveSeq: number,
  inputStreamEpoch: number,
  overrides: Partial<OnlineMovementPayload> = {},
): OnlineMovementPayload {
  return {
    matchEpoch: 1,
    connectionEpoch: 1,
    inputStreamEpoch,
    moveSeq,
    dx: 0.25,
    dz: -0.5,
    dash: false,
    ...overrides,
  };
}

function commandPacket(
  commandSeq: number,
  connectionEpoch: number,
  overrides: Partial<OnlineCommandPayload> = {},
): OnlineCommandPayload {
  return {
    matchEpoch: 1,
    connectionEpoch,
    inputStreamEpoch: 1,
    actorId: 'chef_1',
    commandSeq,
    kind: 'interact',
    ...overrides,
  };
}

beforeEach(() => {
  FakeEventSource.reset();
  FakeWebSocket.reset();
});

afterEach(() => {
  vi.useRealTimers();
});

// ---------------------------------------------------------------------------------------------
// 1. HTTP/SSE endpoints and room ticket mapping
// ---------------------------------------------------------------------------------------------

describe('HttpSseOnlineClientTransport — room endpoints', () => {
  it('1. createRoom posts to /api/online/rooms and maps the returned room ticket', async () => {
    const serverTicket = {
      roomCode: 'ROOM42',
      sessionId: 'sess-1',
      seat: 'P1',
      connectionEpoch: 3,
      inputStreamEpoch: 2,
    };
    const { fetchImpl, requests } = createFetchMock(() => jsonResponse(serverTicket));
    const transport = new HttpSseOnlineClientTransport({
      baseUrl: `${BASE_URL}/`,
      fetchImpl,
      EventSourceCtor: FakeEventSource,
    });

    const ticket = await transport.createRoom({ playerName: 'chef-1' });

    expect(requests).toHaveLength(1);
    expect(requests[0]).toMatchObject({
      url: `${BASE_URL}/api/online/rooms`,
      method: 'POST',
      body: { playerName: 'chef-1' },
    });
    expect(ticket).toEqual({ ...serverTicket, raw: serverTicket });
    transport.dispose();
  });

  it('2. joinRoom posts to /:code/join with an encoded code and falls back to that code', async () => {
    const { fetchImpl, requests } = createFetchMock(() => jsonResponse({ sessionId: 'sess-2' }));
    const transport = new HttpSseOnlineClientTransport({
      baseUrl: BASE_URL,
      fetchImpl,
      EventSourceCtor: FakeEventSource,
    });

    const ticket = await transport.joinRoom('ROOM 7', { playerName: 'p2' });

    expect(requests).toHaveLength(1);
    expect(requests[0]).toMatchObject({
      url: `${BASE_URL}/api/online/rooms/ROOM%207/join`,
      method: 'POST',
      body: { playerName: 'p2' },
    });
    expect(ticket).toMatchObject({
      roomCode: 'ROOM 7',
      sessionId: 'sess-2',
      seat: null,
      connectionEpoch: 0,
      inputStreamEpoch: 0,
    });
    transport.dispose();
  });

  it('3. reconnectRoom posts to /:code/reconnect with the previous session id', async () => {
    const { fetchImpl, requests } = createFetchMock(() =>
      jsonResponse({ roomCode: 'ROOM7', sessionId: 'sess-9', connectionEpoch: 2 }),
    );
    const transport = new HttpSseOnlineClientTransport({
      baseUrl: BASE_URL,
      fetchImpl,
      EventSourceCtor: FakeEventSource,
    });

    const ticket = await transport.reconnectRoom('ROOM7', 'sess-old');

    expect(requests).toHaveLength(1);
    expect(requests[0]).toMatchObject({
      url: `${BASE_URL}/api/online/rooms/ROOM7/reconnect`,
      method: 'POST',
      body: { sessionId: 'sess-old' },
    });
    expect(ticket).toMatchObject({
      roomCode: 'ROOM7',
      sessionId: 'sess-9',
      seat: null,
      connectionEpoch: 2,
      inputStreamEpoch: 0,
    });
    transport.dispose();
  });

  it('4. movement and commands post to /:code/input while the stream opens GET /events?sessionId=', async () => {
    const { fetchImpl, requests } = createFetchMock(() =>
      jsonResponse({ roomCode: 'ROOM7', sessionId: 'sess-server' }),
    );
    const transport = new HttpSseOnlineClientTransport({
      baseUrl: BASE_URL,
      fetchImpl,
      EventSourceCtor: FakeEventSource,
    });

    await transport.joinRoom('ROOM7', { playerName: 'p2' });

    const source = FakeEventSource.instances.at(-1);
    expect(source).toBeDefined();
    expect(source?.url).toBe(
      `${BASE_URL}/api/online/rooms/ROOM7/events?sessionId=sess-server`,
    );

    transport.sendMovement(moveFrame(1, 1));
    transport.sendCommand(commandPacket(1, 1));

    expect(requests.map((request) => request.method)).toEqual(['POST', 'POST', 'POST']);
    expect(requests[1]).toMatchObject({
      url: `${BASE_URL}/api/online/rooms/ROOM7/input`,
      body: {
        type: 'move',
        sessionId: 'sess-server',
        moveSeq: 1,
        dx: 0.25,
        dz: -0.5,
        dash: false,
      },
    });
    expect(requests[2]).toMatchObject({
      url: `${BASE_URL}/api/online/rooms/ROOM7/input`,
      body: {
        type: 'command',
        sessionId: 'sess-server',
        actorId: 'chef_1',
        commandSeq: 1,
        kind: 'interact',
      },
    });
    transport.dispose();
  });
});

// ---------------------------------------------------------------------------------------------
// 2. Timeouts
// ---------------------------------------------------------------------------------------------

describe('HttpSseOnlineClientTransport — timeouts', () => {
  it('5. a room request that never answers rejects with code "timeout" after 8000 ms', async () => {
    vi.useFakeTimers();
    const fetchImpl = ((_input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => {
          reject(new Error('aborted'));
        });
      });
    }) as typeof fetch;
    const transport = new HttpSseOnlineClientTransport({
      baseUrl: BASE_URL,
      fetchImpl,
      EventSourceCtor: FakeEventSource,
    });

    let settled = false;
    const pending = transport.createRoom();
    void pending.then(
      () => {
        settled = true;
      },
      () => {
        settled = true;
      },
    );
    const assertion = expect(pending).rejects.toMatchObject({
      name: 'OnlineTransportError',
      code: 'timeout',
    });

    await vi.advanceTimersByTimeAsync(7999);
    expect(settled).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    await assertion;
    await flushMicrotasks();
    expect(settled).toBe(true);

    transport.dispose();
  });

  it('6. an event stream that never opens rejects with "timeout" and moves to "disconnected"', async () => {
    vi.useFakeTimers();
    const { fetchImpl } = createFetchMock(() =>
      jsonResponse({ roomCode: 'ROOM7', sessionId: 'sess-1' }),
    );
    const transport = new HttpSseOnlineClientTransport({
      baseUrl: BASE_URL,
      fetchImpl,
      EventSourceCtor: FakeEventSource,
    });
    const states = recordStates(transport);

    await transport.joinRoom('ROOM7');
    expect(transport.getConnectionState()).toBe('connecting');

    let caught: unknown = null;
    const handled = transport.connect().catch((error: unknown) => {
      caught = error;
    });

    await vi.advanceTimersByTimeAsync(8000);
    await handled;

    expect(caught).toBeInstanceOf(OnlineTransportError);
    expect((caught as OnlineTransportError).code).toBe('timeout');
    expect(transport.getConnectionState()).toBe('disconnected');

    const last = states.at(-1);
    expect(last?.state).toBe('disconnected');
    expect(last?.detail.reason).toBe('error');
    expect(last?.detail.error?.code).toBe('timeout');
    transport.dispose();
  });
});

// ---------------------------------------------------------------------------------------------
// 3. dispose() idempotency
// ---------------------------------------------------------------------------------------------

describe('HttpSseOnlineClientTransport — dispose', () => {
  it('7. dispose() twice does not throw, notifies "disposed" once, and silences later calls', async () => {
    const { fetchImpl } = createFetchMock(() =>
      jsonResponse({ roomCode: 'ROOM7', sessionId: 'sess-1' }),
    );
    const transport = new HttpSseOnlineClientTransport({
      baseUrl: BASE_URL,
      fetchImpl,
      EventSourceCtor: FakeEventSource,
    });
    const states = recordStates(transport);

    transport.dispose();
    expect(() => {
      transport.dispose();
    }).not.toThrow();

    expect(states.filter((entry) => entry.state === 'disposed')).toHaveLength(1);
    expect(transport.getConnectionState()).toBe('disposed');
    await expect(transport.connect()).rejects.toMatchObject({ code: 'disposed' });
    await expect(transport.createRoom()).rejects.toMatchObject({ code: 'disposed' });
  });
});

// ---------------------------------------------------------------------------------------------
// 4. Stale generations
// ---------------------------------------------------------------------------------------------

describe('HttpSseOnlineClientTransport — stale generations', () => {
  it('8. events from a closed stream generation never reach onMessage', async () => {
    const { fetchImpl } = createFetchMock(() =>
      jsonResponse({ roomCode: 'ROOM7', sessionId: 'sess-1' }),
    );
    const transport = new HttpSseOnlineClientTransport({
      baseUrl: BASE_URL,
      fetchImpl,
      EventSourceCtor: FakeEventSource,
    });
    const messages: OnlineTransportMessage[] = [];
    transport.onMessage((message) => {
      messages.push(message);
    });

    await transport.joinRoom('ROOM7');
    const source = FakeEventSource.instances.at(-1);
    expect(source).toBeDefined();
    source?.open();
    await flushMicrotasks();
    expect(transport.getConnectionState()).toBe('connected');

    source?.emitJson({ type: 'state', version: 1 });
    expect(messages).toHaveLength(1);

    // Keep the handler of the old generation and fire it after the stream was closed.
    const staleHandler = source?.onmessage ?? null;
    expect(staleHandler).not.toBeNull();
    transport.disconnect();
    expect(source?.closed).toBe(true);

    staleHandler?.({ data: JSON.stringify({ type: 'state', version: 2 }) } as unknown as MessageEvent);

    expect(messages).toHaveLength(1);
    expect(transport.getConnectionState()).toBe('disconnected');
    transport.dispose();
  });

  it('9. a room reply that arrives after disconnect() does not leak frames into onMessage', async () => {
    const deferred = defer<Response>();
    const fetchImpl = ((): Promise<Response> => deferred.promise) as typeof fetch;
    const transport = new HttpSseOnlineClientTransport({
      baseUrl: BASE_URL,
      fetchImpl,
      EventSourceCtor: FakeEventSource,
    });
    const messages: OnlineTransportMessage[] = [];
    const states = recordStates(transport);
    transport.onMessage((message) => {
      messages.push(message);
    });

    const pending = transport.createRoom();
    transport.disconnect();
    deferred.resolve(jsonResponse({ roomCode: 'ROOM7', sessionId: 'sess-1' }));

    const ticket = await pending;
    await flushMicrotasks();

    expect(ticket.roomCode).toBe('ROOM7');
    expect(messages).toHaveLength(0);
    expect(states.filter((entry) => entry.detail.reason === 'open')).toHaveLength(0);
    transport.dispose();
  });
});

// ---------------------------------------------------------------------------------------------
// 5. WebSocket reconnect backoff
// ---------------------------------------------------------------------------------------------

describe('WebSocketOnlineClientTransport — reconnect backoff', () => {
  it('10. reconnects at 500/1000/2000/4000/8000 ms, caps at 10000 ms, and disconnect() stops the timer', async () => {
    vi.useFakeTimers();
    const transport = new WebSocketOnlineClientTransport({
      url: WS_URL,
      WebSocketCtor: FakeWebSocket,
      reconnect: { initialDelayMs: 500, maxDelayMs: 10000, jitterRatio: 0 },
    });
    const attempts: number[] = [];
    transport.onStateChange((state, detail) => {
      if (
        state === 'reconnecting' &&
        detail.reason === 'reconnect' &&
        typeof detail.attempt === 'number'
      ) {
        attempts.push(detail.attempt);
      }
    });

    const connected = transport.connect();
    const first = FakeWebSocket.instances[0];
    first.open();
    await connected;

    first.serverClose();
    expect(attempts).toEqual([1]);

    const expectedDelays = [500, 1000, 2000, 4000, 8000, 10000];
    for (const [index, delay] of expectedDelays.entries()) {
      const before = FakeWebSocket.instances.length;
      await vi.advanceTimersByTimeAsync(delay - 1);
      expect(FakeWebSocket.instances).toHaveLength(before);
      await vi.advanceTimersByTimeAsync(1);
      expect(FakeWebSocket.instances).toHaveLength(before + 1);
      FakeWebSocket.instances.at(-1)?.fail();
      expect(attempts).toHaveLength(index + 2);
    }

    expect(attempts).toEqual([1, 2, 3, 4, 5, 6, 7]);

    const socketsBeforeDisconnect = FakeWebSocket.instances.length;
    transport.disconnect();
    await vi.advanceTimersByTimeAsync(60000);

    expect(FakeWebSocket.instances).toHaveLength(socketsBeforeDisconnect);
    expect(transport.getConnectionState()).toBe('disconnected');
    transport.dispose();
  });
});

// ---------------------------------------------------------------------------------------------
// 6. Outbound queue and sequence fencing
// ---------------------------------------------------------------------------------------------

describe('WebSocketOnlineClientTransport — outbound queue', () => {
  it('11. frames sent while connecting flush once on open and only the latest move survives', async () => {
    const transport = new WebSocketOnlineClientTransport({
      url: WS_URL,
      WebSocketCtor: FakeWebSocket,
    });
    const messages: OnlineTransportMessage[] = [];
    transport.onMessage((message) => {
      messages.push(message);
    });

    // No socket is being established yet: input is dropped, never replayed later.
    transport.sendMovement(moveFrame(0, 0));

    const connected = transport.connect();
    const socket = FakeWebSocket.instances[0];
    transport.sendMovement(moveFrame(1, 1));
    transport.sendMovement(moveFrame(2, 1));
    transport.sendCommand(commandPacket(1, 1));
    expect(socket.sent).toHaveLength(0);

    socket.open();
    await connected;

    expect(socket.sent).toHaveLength(2);
    const frames = socket.sent.map((text) => JSON.parse(text) as Record<string, unknown>);
    expect(frames[0]).toMatchObject({ type: 'move', moveSeq: 2, dx: 0.25, dz: -0.5 });
    expect(frames[1]).toMatchObject({
      type: 'command',
      actorId: 'chef_1',
      commandSeq: 1,
      kind: 'interact',
    });
    expect(messages).toHaveLength(0);
    transport.dispose();
  });

  it('12. duplicate and regressing move/command sequences are dropped before sending', async () => {
    const transport = new WebSocketOnlineClientTransport({
      url: WS_URL,
      WebSocketCtor: FakeWebSocket,
    });
    const connected = transport.connect();
    const socket = FakeWebSocket.instances[0];
    socket.open();
    await connected;

    transport.sendMovement(moveFrame(5, 5)); // sent
    transport.sendMovement(moveFrame(5, 5)); // duplicate
    transport.sendMovement(moveFrame(4, 5)); // regression
    transport.sendMovement(moveFrame(6, 4)); // older input stream
    transport.sendMovement(moveFrame(6, 5)); // sent

    transport.sendCommand(commandPacket(2, 2)); // sent
    transport.sendCommand(commandPacket(2, 2)); // duplicate
    transport.sendCommand(commandPacket(1, 2)); // regression
    transport.sendCommand(commandPacket(3, 1)); // older connection epoch
    transport.sendCommand(commandPacket(3, 2)); // sent

    expect(socket.sent).toHaveLength(4);
    expect(socket.sent.map((text) => JSON.parse(text) as Record<string, unknown>)).toMatchObject([
      { type: 'move', moveSeq: 5 },
      { type: 'move', moveSeq: 6 },
      { type: 'command', commandSeq: 2 },
      { type: 'command', commandSeq: 3 },
    ]);
    transport.dispose();
  });
});

// ---------------------------------------------------------------------------------------------
// WebSocket request correlation (stale / error replies)
// ---------------------------------------------------------------------------------------------

describe('WebSocketOnlineClientTransport — request correlation', () => {
  it('13. room requests resolve by requestId and stale or error replies never reach onMessage', async () => {
    const transport = new WebSocketOnlineClientTransport({
      url: WS_URL,
      WebSocketCtor: FakeWebSocket,
    });
    const messages: OnlineTransportMessage[] = [];
    transport.onMessage((message) => {
      messages.push(message);
    });

    const pending = transport.createRoom({ playerName: 'p1' });
    const socket = FakeWebSocket.instances[0];
    socket.open();
    await flushMicrotasks();

    expect(socket.sent).toHaveLength(1);
    const request = JSON.parse(socket.sent[0]) as Record<string, unknown>;
    expect(request).toMatchObject({ type: 'create_room', playerName: 'p1' });
    expect(typeof request.requestId).toBe('string');

    socket.deliver({
      type: 'room',
      requestId: request.requestId,
      roomCode: 'ROOM7',
      sessionId: 'sess-1',
      seat: 'P2',
    });
    const ticket = await pending;
    expect(ticket).toMatchObject({ roomCode: 'ROOM7', sessionId: 'sess-1', seat: 'P2' });
    expect(messages).toHaveLength(0);

    // Nobody waits for this requestId: the reply is stale and must not surface as a frame.
    socket.deliver({ type: 'room', requestId: 'req_stale', roomCode: 'GHOST', sessionId: 'ghost' });
    expect(messages).toHaveLength(0);

    const failing = transport.joinRoom('ROOM8');
    await flushMicrotasks();
    const joinRequest = JSON.parse(socket.sent.at(-1) ?? '{}') as Record<string, unknown>;
    socket.deliver({ type: 'error', requestId: joinRequest.requestId, message: 'room is full' });

    await expect(failing).rejects.toMatchObject({
      name: 'OnlineTransportError',
      code: 'protocol',
      message: 'room is full',
    });
    expect(messages).toHaveLength(0);
    transport.dispose();
  });
});
