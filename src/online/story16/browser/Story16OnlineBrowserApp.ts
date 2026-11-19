import type { QualityTier } from '../../../visual/contracts-bridge';
import { createStory16ClientTransport } from '../client-transport';
import type { Story16PresentationEventBuffer } from '../presentation-events';
import type {
  Story16ClientMessage,
  Story16HostControl,
  Story16RoomSnapshotDto,
  Story16ServerMessage
} from '../protocol';
import {
  STORY16_ONLINE_LEVEL_ID,
  STORY16_ONLINE_PROTOCOL_VERSION,
  STORY16_ONLINE_SEAT_TO_ACTOR
} from '../protocol';
import { OnlineInputAdapter } from './OnlineInputAdapter';
import { Story16OnlineLobbyOverlay } from './Story16OnlineLobbyOverlay';
import { Story16OnlineStagePresenter } from './Story16OnlineStagePresenter';
import {
  STORY16_ONLINE_DEFAULT_RULE_MODULE_ID,
  buildStory16InviteUrl,
  formatCommandStatusKo,
  formatHostControlStatusKo,
  formatJoinRejectReasonKo,
  formatProtocolErrorKo,
  isValidStory16RoomCode,
  normalizeStory16RoomCode,
  parseStory16InviteRoomCodeFromUrl,
  resolveDefaultStory16WsEndpoint,
  type IStory16BrowserTransport,
  type Story16BrowserConnectionState,
  type Story16OnlineSessionState
} from './types';

const RECONNECT_STORAGE_KEY = 'oc2.story16.online.seatSession.v1';
const RECONNECT_BACKOFF_MS = [800, 2000, 4000] as const;

interface StoredSeatSession {
  readonly roomCode: string;
  readonly seatToken: string;
  readonly endpointUrl: string;
}

export interface Story16OnlineBrowserAppOptions {
  readonly stageContainer: HTMLElement;
  readonly overlayContainer?: HTMLElement;
  readonly transport?: IStory16BrowserTransport;
  readonly presentationBuffer?: Story16PresentationEventBuffer;
  readonly endpointUrl?: string;
  readonly activeSetUrl?: string;
  readonly skipStagePack?: boolean;
  readonly initialRoomCode?: string;
}

function readStoredSeatSession(): StoredSeatSession | null {
  try {
    if (typeof window === 'undefined' || !window.sessionStorage) return null;
    const raw = window.sessionStorage.getItem(RECONNECT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredSeatSession>;
    if (
      typeof parsed.roomCode === 'string' &&
      parsed.roomCode.length > 0 &&
      typeof parsed.seatToken === 'string' &&
      parsed.seatToken.length > 0 &&
      typeof parsed.endpointUrl === 'string' &&
      parsed.endpointUrl.length > 0
    ) {
      return {
        roomCode: parsed.roomCode,
        seatToken: parsed.seatToken,
        endpointUrl: parsed.endpointUrl
      };
    }
    return null;
  } catch {
    return null;
  }
}

function writeStoredSeatSession(session: StoredSeatSession | null): void {
  try {
    if (typeof window === 'undefined' || !window.sessionStorage) return;
    if (!session) {
      window.sessionStorage.removeItem(RECONNECT_STORAGE_KEY);
      return;
    }
    window.sessionStorage.setItem(RECONNECT_STORAGE_KEY, JSON.stringify(session));
  } catch {
    // Ignore storage failures in restricted browser modes
  }
}

function resolveTransport(options: Story16OnlineBrowserAppOptions): IStory16BrowserTransport {
  if (options.transport) {
    return options.transport;
  }
  const endpoint = options.endpointUrl?.trim() || resolveDefaultStory16WsEndpoint();
  return createStory16ClientTransport({ endpointUrl: endpoint });
}

/**
 * Coordinates the Story 1-6 online 2-seat browser workflow:
 * Room-Code Lobby <-> Pluggable Transport (`protocol.ts`) <-> Input Adapter <-> Existing 3D Stage Presenter.
 *
 * Guarantees server authority: all timer, score, order queue, chef positions, station items, and
 * presentation effects are driven strictly from server snapshots/tick updates/confirmed events.
 */
export class Story16OnlineBrowserApp {
  private readonly transport: IStory16BrowserTransport;
  private readonly presenter: Story16OnlineStagePresenter;
  private readonly inputAdapter: OnlineInputAdapter;
  private readonly lobbyOverlay: Story16OnlineLobbyOverlay;

  private readonly unsubMessage: () => void;
  private readonly unsubState: () => void;

  private session: Story16OnlineSessionState;
  private readonly initialInviteRoomCode: string | null;
  private inviteAutoJoinStarted = false;
  private inviteReconnectFallbackUsed = false;
  private hostControlSeq = 0;
  private connectGeneration = 0;
  private userInitiatedLeave = false;
  private manualConnectInFlight = false;
  private reconnectAttempts = 0;
  private reconnectTimerId: number | null = null;
  private disposed = false;

  constructor(options: Story16OnlineBrowserAppOptions) {
    const overlayContainer = options.overlayContainer ?? document.body;
    const saved = readStoredSeatSession();
    const resolvedInviteRaw = options.initialRoomCode ?? parseStory16InviteRoomCodeFromUrl() ?? '';
    const resolvedInvite = normalizeStory16RoomCode(resolvedInviteRaw);
    this.initialInviteRoomCode = isValidStory16RoomCode(resolvedInvite) ? resolvedInvite : null;

    this.transport = resolveTransport(options);

    this.session = {
      protocolVersion: STORY16_ONLINE_PROTOCOL_VERSION,
      levelId: STORY16_ONLINE_LEVEL_ID,
      ruleModuleId: STORY16_ONLINE_DEFAULT_RULE_MODULE_ID,
      endpointUrl: this.transport.getEndpointUrl(),
      connectionState: this.transport.getState(),
      connectionDetail: null,
      roomCode: null,
      inviteUrl: null,
      seatId: null,
      actorId: null,
      seatToken: null,
      reconnected: false,
      matchEpoch: 0,
      connectionEpoch: 0,
      inputStreamEpoch: 0,
      serverTick: -1,
      tickHz: 20,
      roomPhase: 'LOBBY',
      seats: [],
      pendingCommandCount: 0,
      assets: {
        activeSetLoaded: false,
        stagePackMounted: false,
        ready: false,
        detail: '초기화 대기',
        error: null
      },
      snapshot: null,
      errorBanner: null,
      statusBanner: null,
      savedReconnectAvailable: saved
        ? { roomCode: saved.roomCode, seatToken: saved.seatToken }
        : null
    };

    this.inputAdapter = new OnlineInputAdapter({
      touchContainer: options.stageContainer,
      onMoveFrame: (msg) => {
        this.safeSend(msg);
      },
      onKitchenCommand: (msg) => {
        this.safeSend(msg);
        this.session = {
          ...this.session,
          pendingCommandCount: this.inputAdapter.getPendingCommandCount()
        };
      },
      onSoloSwitchBlocked: () => {
        this.session = {
          ...this.session,
          statusBanner: `온라인 2인 모드에서는 V(셰프 교대)가 비활성화됩니다. 좌석 고정: ${
            this.session.seatId ?? '-'
          } (${this.session.actorId ?? '-'})`
        };
        this.renderLobby();
      },
      onInputInterrupted: (reason) => {
        if (reason === 'blur' || reason === 'visibility_hidden') {
          this.session = {
            ...this.session,
            inputStreamEpoch: this.inputAdapter.getInputStreamEpoch(),
            statusBanner: '창 포커스 이탈/숨김으로 이동 및 작업 입력을 즉시 중립화했습니다.'
          };
          this.renderLobby();
        }
      }
    });

    this.presenter = new Story16OnlineStagePresenter({
      stageContainer: options.stageContainer,
      overlayContainer,
      activeSetUrl: options.activeSetUrl,
      skipStagePack: options.skipStagePack,
      presentationBuffer: options.presentationBuffer,
      onFramePoll: (cameraYawRad, nowMs) => {
        this.inputAdapter.pollAndDispatch(cameraYawRad, nowMs);
      },
      onViewportLayoutChange: (isPortrait) => {
        this.inputAdapter.setPortraitLayout(isPortrait);
      },
      onAssetReadinessChange: (readiness) => {
        this.session = {
          ...this.session,
          assets: readiness
        };
        this.syncInputAuthority();
        this.renderLobby();
      },
      onRoundEndRetryRequested: () => {
        if (this.session.seatId === 'P1') {
          this.sendHostControl({ control: 'restart_round' });
          return;
        }
        this.session = {
          ...this.session,
          errorBanner: '라운드 재시작은 호스트(P1)만 요청할 수 있습니다. P1의 선택을 기다리는 중입니다.'
        };
        this.presenter.syncRoundEndDeniedFeedback();
        this.renderLobby();
      },
      onRoundEndLeaveRequested: () => {
        this.leaveRoom();
      },
      onMissingSnapshotForTick: () => {
        this.requestSnapshot();
      }
    });

    this.lobbyOverlay = new Story16OnlineLobbyOverlay(
      overlayContainer,
      {
        onCreateRoom: (code, displayName, endpointUrl) => {
          void this.joinRoomWithEndpoint(code, displayName, endpointUrl, true);
        },
        onJoinRoom: (code, displayName, endpointUrl) => {
          void this.joinRoomWithEndpoint(code, displayName, endpointUrl, false);
        },
        onReconnectSeat: (roomCode, seatToken, endpointUrl) => {
          void this.reconnectSeatWithEndpoint(roomCode, seatToken, endpointUrl);
        },
        onLeaveRoom: () => {
          this.leaveRoom();
        },
        onToggleReady: (nextReady) => {
          this.setReady(nextReady);
        },
        onHostControl: (control) => {
          this.sendHostControl(control);
        },
        onRequestSnapshot: () => {
          this.requestSnapshot();
        },
        onToggleTouchPad: () => {
          const next = !this.inputAdapter.isTouchPadForceVisible();
          this.inputAdapter.setTouchPadForceVisible(next);
          this.presenter.setTouchForceVisible(next);
          this.renderLobby();
        },
        onToggleQualityTier: () => {
          const next: QualityTier = this.presenter.getQualityTier() === 'high' ? 'low' : 'high';
          this.presenter.setQualityTier(next);
          this.renderLobby();
        },
        onClearError: () => {
          if (this.session.errorBanner) {
            this.session = { ...this.session, errorBanner: null };
            this.renderLobby();
          }
        },
        onQuickInteract: () => {
          this.inputAdapter.triggerInteract();
        },
        onQuickWork: () => {
          this.inputAdapter.triggerWork();
        }
      },
      this.initialInviteRoomCode ?? ''
    );

    this.unsubMessage = this.transport.onMessage((msg) => {
      this.handleServerMessage(msg);
    });

    this.unsubState = this.transport.onStateChange((connState, detail) => {
      this.handleTransportStateChange(connState, detail);
    });

    this.renderLobby();
  }

  public async init(): Promise<void> {
    if (
      this.initialInviteRoomCode &&
      !this.inviteAutoJoinStarted &&
      this.session.seatId === null
    ) {
      this.inviteAutoJoinStarted = true;
      void this.autoJoinFromInviteLink(this.initialInviteRoomCode);
    }
    await this.presenter.init();
  }

  private async autoJoinFromInviteLink(roomCode: string): Promise<void> {
    const saved = readStoredSeatSession();
    if (saved && saved.roomCode === roomCode) {
      await this.reconnectSeatWithEndpoint(roomCode, saved.seatToken, saved.endpointUrl);
      return;
    }
    await this.joinRoomWithEndpoint(roomCode, '', this.session.endpointUrl, false);
  }

  public getSessionState(): Story16OnlineSessionState {
    return this.session;
  }

  public getPresenter(): Story16OnlineStagePresenter {
    return this.presenter;
  }

  public setTouchPadForceVisible(visible: boolean): void {
    this.inputAdapter.setTouchPadForceVisible(visible);
    this.presenter.setTouchForceVisible(visible);
    this.renderLobby();
  }

  public setQualityTier(tier: QualityTier): void {
    this.presenter.setQualityTier(tier);
    this.renderLobby();
  }

  public async joinRoomWithEndpoint(
    rawRoomCode: string,
    displayName: string,
    endpointUrl: string,
    isCreatorIntent: boolean
  ): Promise<void> {
    if (this.disposed) return;
    const roomCode = normalizeStory16RoomCode(rawRoomCode);
    const targetEndpoint = endpointUrl.trim() || this.session.endpointUrl;
    const gen = ++this.connectGeneration;
    this.cancelScheduledReconnect();
    this.userInitiatedLeave = false;
    this.reconnectAttempts = 0;
    this.manualConnectInFlight = true;

    this.session = {
      ...this.session,
      endpointUrl: targetEndpoint,
      errorBanner: null,
      statusBanner: isCreatorIntent
        ? `새 방(${roomCode}) 연결 및 P1 좌석 요청 중...`
        : `방(${roomCode}) 연결 및 좌석 요청 중...`
    };
    this.renderLobby();

    try {
      await this.transport.connect({ endpointUrl: targetEndpoint });
      if (this.disposed || this.connectGeneration !== gen) return;
      this.safeSend({
        type: 'join_room',
        protocolVersion: STORY16_ONLINE_PROTOCOL_VERSION,
        levelId: STORY16_ONLINE_LEVEL_ID,
        ruleModuleId: STORY16_ONLINE_DEFAULT_RULE_MODULE_ID,
        roomCode,
        ...(displayName ? { displayName: displayName.slice(0, 32) } : {})
      });
    } catch (err) {
      if (this.disposed || this.connectGeneration !== gen) return;
      const msg = err instanceof Error ? err.message : String(err);
      this.session = {
        ...this.session,
        errorBanner: `서버 연결 실패: ${msg}`
      };
      this.renderLobby();
    } finally {
      if (this.connectGeneration === gen) {
        this.manualConnectInFlight = false;
      }
    }
  }

  public async reconnectSeatWithEndpoint(
    rawRoomCode: string,
    seatToken: string,
    endpointUrl: string
  ): Promise<void> {
    if (this.disposed) return;
    const roomCode = normalizeStory16RoomCode(rawRoomCode);
    const targetEndpoint =
      endpointUrl.trim() || readStoredSeatSession()?.endpointUrl || this.session.endpointUrl;
    const gen = ++this.connectGeneration;

    this.cancelScheduledReconnect();
    this.userInitiatedLeave = false;
    this.manualConnectInFlight = true;

    this.session = {
      ...this.session,
      endpointUrl: targetEndpoint,
      connectionState: 'reconnecting',
      errorBanner: null,
      statusBanner: `방(${roomCode}) 이전 좌석 재접속 요청 중...`
    };
    this.renderLobby();

    try {
      await this.transport.connect({ endpointUrl: targetEndpoint });
      if (this.disposed || this.connectGeneration !== gen) return;
      this.safeSend({
        type: 'reconnect_seat',
        protocolVersion: STORY16_ONLINE_PROTOCOL_VERSION,
        roomCode,
        seatToken
      });
    } catch (err) {
      if (this.disposed || this.connectGeneration !== gen) return;
      const msg = err instanceof Error ? err.message : String(err);
      this.session = {
        ...this.session,
        errorBanner: `재접속 실패: ${msg}`
      };
      this.renderLobby();
    } finally {
      if (this.connectGeneration === gen) {
        this.manualConnectInFlight = false;
      }
    }
  }

  private readonly pendingHostControls = new Map<string, Story16HostControl>();

  public setReady(ready: boolean): void {
    if (this.disposed) return;
    if (
      this.session.connectionState !== 'connected' ||
      this.session.seatId === null ||
      this.session.connectionEpoch <= 0 ||
      this.session.roomPhase !== 'LOBBY'
    ) {
      return;
    }
    this.blurFocusedControl();
    this.safeSend({
      type: 'set_ready',
      connectionEpoch: this.session.connectionEpoch,
      ready
    });

    // Reflect local ready click immediately until the next authoritative server tick arrives.
    const nextSeats = this.session.seats.map((s) =>
      s.seatId === this.session.seatId ? { ...s, ready } : s
    );
    this.session = {
      ...this.session,
      seats: nextSeats,
      errorBanner: null
    };
    this.renderLobby();
  }

  public sendHostControl(body: Story16HostControl): void {
    if (this.disposed) return;
    if (this.session.seatId !== 'P1') {
      const reason = '호스트(P1)만 라운드 시작 및 방 제어를 실행할 수 있습니다.';
      this.session = {
        ...this.session,
        errorBanner: reason
      };
      if (this.session.roomPhase === 'ENDED') {
        this.presenter.syncRoundEndDeniedFeedback(reason);
      }
      this.renderLobby();
      return;
    }
    if (
      this.session.connectionState !== 'connected' ||
      this.session.matchEpoch <= 0 ||
      this.session.connectionEpoch <= 0
    ) {
      this.session = {
        ...this.session,
        errorBanner: '서버와 연결된 상태에서만 호스트 제어를 보낼 수 있습니다.'
      };
      this.renderLobby();
      return;
    }

    this.blurFocusedControl();
    this.hostControlSeq += 1;
    const requestId = `hc_${this.session.connectionEpoch}_${this.hostControlSeq}`;
    this.pendingHostControls.set(requestId, body);
    while (this.pendingHostControls.size > 32) {
      const oldest = this.pendingHostControls.keys().next().value;
      if (oldest === undefined) break;
      this.pendingHostControls.delete(oldest);
    }

    this.safeSend({
      type: 'host_control',
      requestId,
      matchEpoch: this.session.matchEpoch,
      connectionEpoch: this.session.connectionEpoch,
      body
    });
  }

  public requestSnapshot(): void {
    if (this.session.connectionState !== 'connected') return;
    this.safeSend({ type: 'request_snapshot' });
  }

  public leaveRoom(): void {
    this.connectGeneration += 1;
    this.manualConnectInFlight = false;
    this.userInitiatedLeave = true;
    this.cancelScheduledReconnect();
    this.pendingHostControls.clear();
    this.inputAdapter.handleDisconnect();
    if (this.session.connectionState === 'connected') {
      this.safeSend({ type: 'leave_room' });
    }
    this.transport.disconnect('leave_room');
    writeStoredSeatSession(null);
    this.presenter.resetToPreviewState();
    this.syncBrowserUrlForRoom(null);

    this.session = {
      ...this.session,
      roomCode: null,
      inviteUrl: null,
      seatId: null,
      actorId: null,
      seatToken: null,
      reconnected: false,
      matchEpoch: 0,
      connectionEpoch: 0,
      inputStreamEpoch: this.inputAdapter.getInputStreamEpoch(),
      serverTick: -1,
      roomPhase: 'LOBBY',
      seats: [],
      pendingCommandCount: 0,
      snapshot: null,
      errorBanner: null,
      statusBanner: '방을 나갔습니다.',
      savedReconnectAvailable: null
    };
    this.syncInputAuthority();
    this.renderLobby();
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.userInitiatedLeave = true;
    this.cancelScheduledReconnect();
    this.unsubMessage();
    this.unsubState();
    this.inputAdapter.dispose();
    this.lobbyOverlay.dispose();
    this.presenter.dispose();
    this.transport.dispose();
  }

  private handleTransportStateChange(
    connState: Story16BrowserConnectionState,
    detail?: string
  ): void {
    if (this.disposed) return;

    if (connState === 'disconnected') {
      this.inputAdapter.handleDisconnect();
    }

    this.session = {
      ...this.session,
      connectionState: connState,
      connectionDetail: detail ?? null,
      inputStreamEpoch: this.inputAdapter.getInputStreamEpoch()
    };
    this.syncInputAuthority();

    if (
      connState === 'disconnected' &&
      !this.userInitiatedLeave &&
      !this.manualConnectInFlight &&
      this.session.seatId !== null &&
      this.session.roomCode &&
      this.session.seatToken
    ) {
      this.scheduleAutoReconnect();
    }

    this.renderLobby();
  }

  private scheduleAutoReconnect(): void {
    if (this.reconnectTimerId !== null || this.disposed) return;
    if (this.reconnectAttempts >= RECONNECT_BACKOFF_MS.length) {
      this.session = {
        ...this.session,
        errorBanner: '연결이 끊어졌습니다. "이전 좌석 재접속" 버튼으로 다시 연결해 주세요.'
      };
      return;
    }

    const delayMs = RECONNECT_BACKOFF_MS[this.reconnectAttempts];
    this.reconnectAttempts += 1;
    const targetRoomCode = this.session.roomCode;
    const targetSeatToken = this.session.seatToken;
    const targetEndpoint = this.session.endpointUrl;
    if (!targetRoomCode || !targetSeatToken) return;

    this.session = {
      ...this.session,
      connectionState: 'reconnecting',
      connectionDetail: `${(delayMs / 1000).toFixed(1)}초 후 자동 재접속 시도 (${this.reconnectAttempts}/${RECONNECT_BACKOFF_MS.length})...`
    };

    this.reconnectTimerId = window.setTimeout(() => {
      this.reconnectTimerId = null;
      if (this.disposed || this.userInitiatedLeave) return;
      void this.reconnectSeatWithEndpoint(targetRoomCode, targetSeatToken, targetEndpoint);
    }, delayMs);
  }

  private cancelScheduledReconnect(): void {
    if (this.reconnectTimerId !== null) {
      window.clearTimeout(this.reconnectTimerId);
      this.reconnectTimerId = null;
    }
  }

  private handleServerMessage(msg: Story16ServerMessage): void {
    if (this.disposed) return;

    switch (msg.type) {
      case 'join_accepted': {
        this.reconnectAttempts = 0;
        const expectedActor = STORY16_ONLINE_SEAT_TO_ACTOR[msg.seatId];
        writeStoredSeatSession({
          roomCode: msg.snapshot.roomCode,
          seatToken: msg.seatToken,
          endpointUrl: this.session.endpointUrl
        });
        const inviteUrl = this.syncBrowserUrlForRoom(msg.snapshot.roomCode);

        this.session = {
          ...this.session,
          roomCode: msg.snapshot.roomCode,
          inviteUrl,
          seatId: msg.seatId,
          actorId: expectedActor,
          seatToken: msg.seatToken,
          reconnected: msg.reconnected,
          connectionEpoch: msg.connectionEpoch,
          errorBanner: null,
          statusBanner: msg.reconnected
            ? `재접속 성공: ${msg.seatId} (${expectedActor}) 좌석 및 스냅샷을 복구했습니다.`
            : `입장 완료: ${msg.seatId} (${expectedActor}) 좌석이 배정되었습니다.`,
          savedReconnectAvailable: {
            roomCode: msg.snapshot.roomCode,
            seatToken: msg.seatToken
          }
        };

        this.applyAuthoritativeSnapshot(msg.snapshot);

        // On reconnect, query in-flight commands rather than blindly replaying queued presses.
        if (msg.reconnected) {
          const keysToQuery = this.inputAdapter.getUnsettledCommandKeys(msg.snapshot.matchEpoch);
          if (keysToQuery.length > 0) {
            this.safeSend({
              type: 'query_command_results',
              keys: keysToQuery
            });
          }
        }
        break;
      }

      case 'join_rejected': {
        if (msg.reason === 'seat_token_invalid' || msg.reason === 'seat_not_reconnectable') {
          writeStoredSeatSession(null);
          this.session = {
            ...this.session,
            seatId: null,
            actorId: null,
            seatToken: null,
            savedReconnectAvailable: null,
            errorBanner: formatJoinRejectReasonKo(msg.reason)
          };
          if (this.initialInviteRoomCode && !this.inviteReconnectFallbackUsed) {
            this.inviteReconnectFallbackUsed = true;
            void this.joinRoomWithEndpoint(
              this.initialInviteRoomCode,
              '',
              this.session.endpointUrl,
              false
            );
            break;
          }
        } else {
          this.session = {
            ...this.session,
            errorBanner: formatJoinRejectReasonKo(msg.reason)
          };
        }
        this.syncInputAuthority();
        this.renderLobby();
        break;
      }

      case 'room_snapshot': {
        this.applyAuthoritativeSnapshot(msg.snapshot);
        break;
      }

      case 'tick_update': {
        if (this.session.matchEpoch > 0 && msg.matchEpoch < this.session.matchEpoch) {
          return;
        }
        if (
          this.session.matchEpoch === msg.matchEpoch &&
          msg.serverTick <= this.session.serverTick
        ) {
          return;
        }

        const becamePlaying = this.session.roomPhase !== 'PLAYING' && msg.roomPhase === 'PLAYING';
        this.presenter.applyTickUpdate(msg);

        const prevSnap = this.session.snapshot;
        let updatedSnapshot: Story16RoomSnapshotDto | null = prevSnap;
        if (prevSnap) {
          const engineBase = msg.engine ?? prevSnap.engine;
          const heldByActor: Record<string, (typeof prevSnap.engine.heldItemsByActor)[string]> = {
            ...engineBase.heldItemsByActor
          };
          for (const pose of msg.chefs) {
            heldByActor[pose.actorId] = pose.held;
          }
          const localActor = this.session.actorId ?? 'chef_1';
          updatedSnapshot = {
            ...prevSnap,
            roomPhase: msg.roomPhase,
            matchEpoch: msg.matchEpoch,
            serverTick: msg.serverTick,
            serverTimeMs: msg.serverTimeMs,
            seats: msg.seats,
            chefs: msg.chefs,
            engine: {
              ...engineBase,
              phase: msg.timer.phase,
              remainingSeconds: msg.timer.remainingSeconds,
              formattedTime: msg.timer.formattedTime,
              activeActorId: localActor,
              heldItem: heldByActor[localActor] ?? null,
              heldItemsByActor: heldByActor
            }
          };
        }

        this.session = {
          ...this.session,
          matchEpoch: msg.matchEpoch,
          serverTick: msg.serverTick,
          roomPhase: msg.roomPhase,
          seats: msg.seats,
          snapshot: updatedSnapshot
        };
        if (becamePlaying) {
          this.blurFocusedControl();
        }
        this.syncInputAuthority();
        this.renderLobby();
        break;
      }

      case 'command_result': {
        this.inputAdapter.markCommandSettled(msg.result.key);
        const statusMsg =
          msg.result.status !== 'executed' && msg.result.status !== 'pending'
            ? formatCommandStatusKo(msg.result.status)
            : msg.result.outcome && !msg.result.outcome.ok && msg.result.outcome.message
              ? msg.result.outcome.message
              : null;

        this.session = {
          ...this.session,
          pendingCommandCount: this.inputAdapter.getPendingCommandCount(),
          ...(statusMsg ? { statusBanner: statusMsg } : {})
        };
        this.renderLobby();
        break;
      }

      case 'command_results_reply': {
        let shouldResyncSnapshot = false;
        for (const r of msg.results) {
          if (r.status !== 'pending') {
            this.inputAdapter.markCommandSettled(r.key);
          }
          if (
            r.status === 'executed' &&
            r.executedAtTick !== null &&
            r.executedAtTick > this.session.serverTick
          ) {
            shouldResyncSnapshot = true;
          }
        }
        this.session = {
          ...this.session,
          pendingCommandCount: this.inputAdapter.getPendingCommandCount(),
          statusBanner: `재접속 명령 상태 확인 완료 (${msg.results.length}건)`
        };
        if (shouldResyncSnapshot) {
          this.requestSnapshot();
        }
        this.renderLobby();
        break;
      }

      case 'host_control_result': {
        const appliedControl = this.pendingHostControls.get(msg.requestId);
        this.pendingHostControls.delete(msg.requestId);

        if (msg.status !== 'applied') {
          const reason = formatHostControlStatusKo(msg.status);
          this.session = {
            ...this.session,
            errorBanner: reason
          };
          if (this.session.roomPhase === 'ENDED') {
            this.presenter.syncRoundEndDeniedFeedback(reason);
          }
          this.renderLobby();
        } else {
          const startedNow = appliedControl?.control === 'start_round' && this.session.roomPhase === 'LOBBY';
          if (startedNow) {
            this.blurFocusedControl();
          }
          this.session = {
            ...this.session,
            ...(startedNow ? { roomPhase: 'PLAYING' as const } : {}),
            errorBanner: null,
            statusBanner:
              appliedControl?.control === 'start_round'
                ? '호스트가 라운드를 시작했습니다.'
                : '호스트 제어 명령이 방에 적용되었습니다.'
          };
          if (startedNow) {
            this.syncInputAuthority();
          }
          this.renderLobby();
        }
        break;
      }

      case 'protocol_error': {
        this.session = {
          ...this.session,
          errorBanner: formatProtocolErrorKo(msg.code, msg.detail)
        };
        if (msg.code === 'stale_connection') {
          this.requestSnapshot();
        }
        this.renderLobby();
        break;
      }
    }
  }

  private applyAuthoritativeSnapshot(snapshot: Story16RoomSnapshotDto): void {
    const becamePlaying = this.session.roomPhase !== 'PLAYING' && snapshot.roomPhase === 'PLAYING';
    this.presenter.applyRoomSnapshot(snapshot, this.session.seatId);
    const inviteUrl = this.syncBrowserUrlForRoom(snapshot.roomCode);

    this.session = {
      ...this.session,
      roomCode: snapshot.roomCode,
      inviteUrl,
      roomPhase: snapshot.roomPhase,
      matchEpoch: snapshot.matchEpoch,
      serverTick: snapshot.serverTick,
      tickHz: snapshot.tickHz,
      seats: snapshot.seats,
      snapshot,
      pendingCommandCount: this.inputAdapter.getPendingCommandCount()
    };
    if (becamePlaying) {
      this.blurFocusedControl();
    }
    this.syncInputAuthority();
    this.renderLobby();
  }

  private syncInputAuthority(): void {
    const canMove =
      this.session.connectionState === 'connected' &&
      this.session.seatId !== null &&
      this.session.actorId !== null &&
      this.session.roomPhase !== 'ENDED' &&
      this.session.matchEpoch > 0 &&
      this.session.connectionEpoch > 0;
    const playable = canMove && this.session.roomPhase === 'PLAYING';

    this.inputAdapter.setAuthorityContext(
      this.session.seatId && this.session.actorId
        ? {
            matchEpoch: this.session.matchEpoch,
            connectionEpoch: this.session.connectionEpoch,
            seatId: this.session.seatId,
            actorId: this.session.actorId,
            playable,
            canMove
          }
        : null
    );
    const syncedStreamEpoch = this.inputAdapter.getInputStreamEpoch();
    if (this.session.inputStreamEpoch !== syncedStreamEpoch) {
      this.session = {
        ...this.session,
        inputStreamEpoch: syncedStreamEpoch
      };
    }
  }

  private syncBrowserUrlForRoom(roomCode: string | null): string | null {
    const inviteUrl = roomCode ? buildStory16InviteUrl(roomCode, this.session.endpointUrl) : null;
    if (typeof window !== 'undefined' && window.history?.replaceState) {
      try {
        const url = new URL(window.location.href);
        url.searchParams.delete('invite');
        url.searchParams.delete('code');
        if (roomCode) {
          url.searchParams.set('room', roomCode);
        } else {
          url.searchParams.delete('room');
        }
        window.history.replaceState(null, '', url.toString());
      } catch {
        // Ignore history restrictions in sandboxed environments
      }
    }
    return inviteUrl;
  }

  private blurFocusedControl(): void {
    if (typeof document === 'undefined') return;
    const active = document.activeElement as HTMLElement | null;
    if (active && active !== document.body && typeof active.blur === 'function') {
      active.blur();
    }
  }

  private safeSend(msg: Story16ClientMessage): void {
    try {
      this.transport.send(msg);
    } catch (err) {
      const text = err instanceof Error ? err.message : String(err);
      this.session = {
        ...this.session,
        errorBanner: `메시지 전송 실패: ${text}`
      };
      this.renderLobby();
    }
  }

  private renderLobby(): void {
    this.lobbyOverlay.render(
      this.session,
      this.inputAdapter.isTouchPadForceVisible(),
      this.presenter.getQualityTier()
    );
  }
}
