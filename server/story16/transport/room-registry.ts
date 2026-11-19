/**
 * Application-level room registry for the Story 1-6 online transport.
 *
 * One room = one `Story16AuthoritativeRoom` (which owns the single Story16 engine).
 * The registry only routes sockets to a room by the client-generated room code,
 * tracks connection handshakes, drives `advance(nowMs)` on a fixed interval and
 * disposes rooms the authority reports as empty. No gameplay state lives here.
 */
import {
  createStory16AuthoritativeRoom,
  type Story16AuthoritativeRoom
} from '../authoritative-room';
import {
  STORY16_ROOM_CODE_PATTERN,
  parseStory16ClientMessage,
  type Story16ClientMessage,
  type Story16ServerMessage
} from '../../../src/online/story16/protocol';

export interface Story16TransportConnection {
  readonly id: string;
  readonly principalId: string;
  readonly send: (message: Story16ServerMessage) => void;
  readonly close: (reason: string) => void;
}

export interface Story16RoomRegistryOptions {
  readonly maxRooms: number;
  readonly maxConnectionsPerRoom: number;
  readonly handshakeTimeoutMs: number;
  readonly idleRoomTtlMs: number;
  readonly now: () => number;
}

interface ConnectionEntry {
  readonly connection: Story16TransportConnection;
  roomCode: string | null;
  accepted: boolean;
  readonly connectedAtMs: number;
}

interface RoomEntry {
  readonly code: string;
  authority: Story16AuthoritativeRoom;
  readonly connections: Map<string, Story16TransportConnection>;
  readonly createdAtMs: number;
  everAccepted: boolean;
  disposing: boolean;
}

export interface Story16RoomRegistryStats {
  readonly rooms: number;
  readonly connections: number;
}

export class Story16RoomRegistry {
  private readonly options: Story16RoomRegistryOptions;
  private readonly rooms = new Map<string, RoomEntry>();
  private readonly connections = new Map<string, ConnectionEntry>();
  private disposed = false;

  public constructor(options: Story16RoomRegistryOptions) {
    this.options = options;
  }

  public handleConnect(connection: Story16TransportConnection): void {
    if (this.disposed) {
      connection.close('shutting_down');
      return;
    }
    if (this.connections.has(connection.id)) return;
    this.connections.set(connection.id, {
      connection,
      roomCode: null,
      accepted: false,
      connectedAtMs: this.options.now()
    });
  }

  /** Routes one decoded client payload; malformed input gets the canonical protocol_error. */
  public handleMessage(connection: Story16TransportConnection, raw: unknown): void {
    if (this.disposed) return;
    const entry = this.connections.get(connection.id);
    if (!entry) return;

    const message = parseStory16ClientMessage(raw);
    if (message === null) {
      connection.send({
        type: 'protocol_error',
        code: 'malformed_message',
        detail: 'schema validation failed'
      });
      return;
    }

    if (message.type === 'join_room') {
      this.handleJoinRoom(entry, message);
      return;
    }
    if (message.type === 'reconnect_seat') {
      this.handleReconnectSeat(entry, message);
      return;
    }
    if (message.type === 'leave_room') {
      if (entry.roomCode === null) {
        connection.close('left');
        return;
      }
      this.forward(entry, message);
      return;
    }
    if (entry.roomCode === null) {
      connection.send({ type: 'protocol_error', code: 'not_joined', detail: message.type });
      return;
    }
    this.forward(entry, message);
  }

  /** Network close: detach the socket and let the authoritative room apply its grace rules. */
  public handleDisconnect(connection: Story16TransportConnection): void {
    const entry = this.connections.get(connection.id);
    if (!entry) return;
    this.connections.delete(connection.id);
    if (entry.roomCode === null) return;
    const room = this.rooms.get(entry.roomCode);
    if (!room) return;
    room.connections.delete(connection.id);
    if (!room.disposing) room.authority.disconnect(connection.id, this.options.now());
  }

  /** Fixed transport clock: advances every room, enforces handshake timeouts, disposes empty rooms. */
  public tick(nowMs: number): void {
    if (this.disposed) return;

    const disposable: RoomEntry[] = [];
    for (const room of this.rooms.values()) {
      if (room.disposing) continue;
      try {
        room.authority.advance(nowMs);
        if (!room.everAccepted) {
          if (nowMs - room.createdAtMs >= this.options.idleRoomTtlMs) disposable.push(room);
        } else if (room.authority.isDisposable()) {
          disposable.push(room);
        }
      } catch (error) {
        console.error(`[story16-transport] room ${room.code} tick failed:`, error);
      }
    }
    for (const room of disposable) this.disposeRoom(room);

    for (const [id, entry] of [...this.connections]) {
      if (entry.accepted) continue;
      if (nowMs - entry.connectedAtMs < this.options.handshakeTimeoutMs) continue;
      if (entry.roomCode !== null) {
        const room = this.rooms.get(entry.roomCode);
        if (room && !room.disposing) {
          room.authority.disconnect(id, nowMs);
          room.connections.delete(id);
        }
      }
      this.connections.delete(id);
      entry.connection.close('handshake_timeout');
    }
  }

  public getStats(): Story16RoomRegistryStats {
    return { rooms: this.rooms.size, connections: this.connections.size };
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (const room of [...this.rooms.values()]) this.disposeRoom(room);
    this.connections.clear();
  }

  // ─────────── joins ───────────

  private handleJoinRoom(
    entry: ConnectionEntry,
    message: Extract<Story16ClientMessage, { type: 'join_room' }>
  ): void {
    const connection = entry.connection;
    if (!STORY16_ROOM_CODE_PATTERN.test(message.roomCode)) {
      connection.send({ type: 'join_rejected', reason: 'room_code_mismatch' });
      return;
    }
    if (entry.roomCode !== null) {
      if (entry.roomCode !== message.roomCode) {
        connection.send({
          type: 'protocol_error',
          code: 'stale_connection',
          detail: 'connection already bound to another room'
        });
        return;
      }
      this.forward(entry, message);
      return;
    }

    let room = this.rooms.get(message.roomCode);
    if (room === undefined) {
      if (this.rooms.size >= this.options.maxRooms) {
        connection.send({ type: 'join_rejected', reason: 'room_full' });
        return;
      }
      room = this.createRoom(message.roomCode);
      if (room === null) {
        connection.close('room_create_failed');
        return;
      }
    }
    if (room.connections.size >= this.options.maxConnectionsPerRoom) {
      connection.send({ type: 'join_rejected', reason: 'room_full' });
      return;
    }
    this.bind(entry, room, message);
  }

  private handleReconnectSeat(
    entry: ConnectionEntry,
    message: Extract<Story16ClientMessage, { type: 'reconnect_seat' }>
  ): void {
    const connection = entry.connection;
    const room = this.rooms.get(message.roomCode);
    if (room === undefined) {
      connection.send({ type: 'join_rejected', reason: 'seat_not_reconnectable' });
      return;
    }
    if (entry.roomCode !== null && entry.roomCode !== message.roomCode) {
      connection.send({
        type: 'protocol_error',
        code: 'stale_connection',
        detail: 'connection already bound to another room'
      });
      return;
    }
    if (room.connections.size >= this.options.maxConnectionsPerRoom && !room.connections.has(connection.id)) {
      connection.send({ type: 'join_rejected', reason: 'room_full' });
      return;
    }
    this.bind(entry, room, message);
  }

  private bind(
    entry: ConnectionEntry,
    room: RoomEntry,
    message: Story16ClientMessage
  ): void {
    const nowMs = this.options.now();
    entry.roomCode = room.code;
    room.connections.set(entry.connection.id, entry.connection);
    room.authority.connect(entry.connection.id, entry.connection.principalId, nowMs);
    room.authority.receive(entry.connection.id, message, nowMs);
  }

  private forward(entry: ConnectionEntry, message: Story16ClientMessage): void {
    if (entry.roomCode === null) return;
    const room = this.rooms.get(entry.roomCode);
    if (room === undefined || room.disposing) return;
    room.authority.receive(entry.connection.id, message, this.options.now());
  }

  // ─────────── rooms ───────────

  private createRoom(code: string): RoomEntry | null {
    const nowMs = this.options.now();
    const room: RoomEntry = {
      code,
      authority: null as unknown as Story16AuthoritativeRoom,
      connections: new Map<string, Story16TransportConnection>(),
      createdAtMs: nowMs,
      everAccepted: false,
      disposing: false
    };
    try {
      room.authority = createStory16AuthoritativeRoom({
        roomCode: code,
        nowMs,
        output: {
          send: (connectionId, message) => this.sendToRoom(room, connectionId, message),
          close: (connectionId, reason) => this.closeRoomConnection(room, connectionId, reason)
        }
      });
    } catch (error) {
      console.error(`[story16-transport] failed to create room ${code}:`, error);
      return null;
    }
    this.rooms.set(code, room);
    return room;
  }

  private sendToRoom(room: RoomEntry, connectionId: string, message: Story16ServerMessage): void {
    if (room.disposing) return;
    const connection = room.connections.get(connectionId);
    if (connection === undefined) return;
    const entry = this.connections.get(connectionId);
    if (entry && message.type === 'join_accepted') {
      entry.accepted = true;
      room.everAccepted = true;
    }
    connection.send(message);
    if (entry && message.type === 'join_rejected' && !entry.accepted) {
      // A rejected first join/reconnect must not leave the socket bound to this room;
      // the client may retry with another room code on the same connection.
      entry.roomCode = null;
      room.connections.delete(connectionId);
      room.authority.disconnect(connectionId, this.options.now());
    }
  }

  private closeRoomConnection(
    room: RoomEntry,
    connectionId: string,
    reason: 'replaced' | 'left'
  ): void {
    const connection = room.connections.get(connectionId);
    if (connection === undefined) return;
    room.connections.delete(connectionId);
    connection.close(reason);
  }

  private disposeRoom(room: RoomEntry): void {
    if (room.disposing) return;
    room.disposing = true;
    for (const connection of [...room.connections.values()]) {
      this.connections.delete(connection.id);
      connection.close('left');
    }
    room.connections.clear();
    try {
      room.authority.dispose();
    } catch (error) {
      console.error(`[story16-transport] room ${room.code} dispose failed:`, error);
    }
    this.rooms.delete(room.code);
  }
}
