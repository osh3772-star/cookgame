import type { Story16StageId } from '../../../visual/story16/story-1-6-types';
import type { Story16HostControl, Story16SeatDto, Story16SeatId } from '../protocol';
import {
  generateStory16RoomCode,
  isValidStory16RoomCode,
  normalizeStory16RoomCode,
  type Story16OnlineSessionState
} from './types';

export interface Story16OnlineLobbyCallbacks {
  readonly onCreateRoom: (roomCode: string, displayName: string, endpointUrl: string) => void;
  readonly onJoinRoom: (roomCode: string, displayName: string, endpointUrl: string) => void;
  readonly onReconnectSeat: (roomCode: string, seatToken: string, endpointUrl: string) => void;
  readonly onLeaveRoom: () => void;
  readonly onToggleReady: (nextReady: boolean) => void;
  readonly onHostControl: (control: Story16HostControl) => void;
  readonly onRequestSnapshot: () => void;
  readonly onToggleTouchPad: () => void;
  readonly onToggleQualityTier: () => void;
  readonly onClearError: () => void;
}

const STAGE_BUTTON_DEFS: readonly [Story16StageId, string][] = [
  ['balloon', '1: 열기구'],
  ['balloon_storm', '2: 폭풍·화재'],
  ['descent', '3: 구름 낙하'],
  ['sushi_restaurant_after_crash', '4: 착지 식당']
];

function createButton(
  label: string,
  onClick: () => void,
  bg = '#1e293b',
  border = 'rgba(148, 163, 184, 0.45)'
): HTMLButtonElement {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.textContent = label;
  btn.style.cssText = `
    padding: 7px 10px;
    border-radius: 8px;
    border: 1px solid ${border};
    background: ${bg};
    color: #f8fafc;
    font-size: 12px;
    font-weight: 700;
    cursor: pointer;
  `;
  btn.addEventListener('click', onClick);
  return btn;
}

function presenceTextKo(seat: Story16SeatDto): string {
  if (seat.presence === 'connected') return '접속됨';
  if (seat.presence === 'provisional') {
    if (seat.graceDeadlineMs !== null) {
      const remSec = Math.max(0, Math.ceil((seat.graceDeadlineMs - Date.now()) / 1000));
      return `재접속 보류 (${remSec}s)`;
    }
    return '재접속 보류';
  }
  return '빈 좌석';
}

function connectionBadgeInfo(state: Story16OnlineSessionState['connectionState']): {
  readonly label: string;
  readonly bg: string;
  readonly fg: string;
} {
  switch (state) {
    case 'connected':
      return { label: '연결됨', bg: '#15803d', fg: '#ffffff' };
    case 'connecting':
      return { label: '연결 중', bg: '#0369a1', fg: '#ffffff' };
    case 'reconnecting':
      return { label: '재연결 중', bg: '#b45309', fg: '#ffffff' };
    case 'disconnected':
      return { label: '연결 끊김', bg: '#475569', fg: '#e2e8f0' };
  }
}

/**
 * Online 2-seat Room-Code Lobby & In-Round Online Control Overlay for Story 1-6.
 * Mirrors Story 1-6 HUD visual language while replacing local solo controls with
 * room code create/join, P1/P2 seat readiness, P1-only host controls, and error/reconnect alerts.
 */
export class Story16OnlineLobbyOverlay {
  private readonly root: HTMLDivElement;

  // Centered lobby panel (visible when unseated or roomPhase === 'LOBBY')
  private readonly lobbyBackdropEl: HTMLDivElement;
  private readonly lobbyCardEl: HTMLDivElement;
  private readonly connPillEl: HTMLSpanElement;
  private readonly endpointInputEl: HTMLInputElement;
  private readonly assetReadinessEl: HTMLDivElement;
  private readonly alertBannerEl: HTMLDivElement;
  private readonly reconnectCardEl: HTMLDivElement;
  private readonly reconnectDescEl: HTMLDivElement;
  private readonly reconnectBtn: HTMLButtonElement;

  private readonly unseatedSectionEl: HTMLDivElement;
  private readonly displayNameInputEl: HTMLInputElement;
  private readonly createRoomBtn: HTMLButtonElement;
  private readonly roomCodeInputEl: HTMLInputElement;
  private readonly joinRoomBtn: HTMLButtonElement;

  private readonly seatedSectionEl: HTMLDivElement;
  private readonly roomCodeValueEl: HTMLSpanElement;
  private readonly copyCodeBtn: HTMLButtonElement;
  private readonly seatCardsEl: HTMLDivElement;
  private readonly readyToggleBtn: HTMLButtonElement;
  private readonly startRoundBtn: HTMLButtonElement;
  private readonly leaveLobbyBtn: HTMLButtonElement;
  private readonly lobbyHintEl: HTMLDivElement;

  // Compact top-right panel (visible during PLAYING / ENDED when seated)
  private readonly playingBarEl: HTMLDivElement;
  private readonly playingHeaderEl: HTMLDivElement;
  private readonly playingStatusEl: HTMLDivElement;
  private readonly playingErrorEl: HTMLDivElement;
  private readonly hostStageButtons = new Map<Story16StageId, HTMLButtonElement>();
  private readonly hostWashBtn: HTMLButtonElement;
  private readonly hostRestartBtn: HTMLButtonElement;
  private readonly touchBtn: HTMLButtonElement;
  private readonly qualityBtn: HTMLButtonElement;

  private latestState: Story16OnlineSessionState | null = null;
  private disposed = false;

  constructor(
    container: HTMLElement,
    private readonly cb: Story16OnlineLobbyCallbacks,
    initialRoomCode = ''
  ) {
    this.root = document.createElement('div');
    this.root.id = 'story16-online-overlay-root';
    this.root.style.cssText = `
      position: fixed;
      inset: 0;
      pointer-events: none;
      z-index: 48;
      font-family: "Segoe UI", system-ui, -apple-system, sans-serif;
    `;

    // ──────────── Centered Lobby Backdrop ────────────
    this.lobbyBackdropEl = document.createElement('div');
    this.lobbyBackdropEl.id = 'story16-online-lobby';
    this.lobbyBackdropEl.style.cssText = `
      position: fixed;
      inset: 0;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 16px;
      background: rgba(2, 6, 23, 0.56);
      pointer-events: auto;
      overflow-y: auto;
    `;

    this.lobbyCardEl = document.createElement('div');
    this.lobbyCardEl.style.cssText = `
      width: 100%;
      max-width: 560px;
      border-radius: 16px;
      background: rgba(15, 23, 42, 0.94);
      border: 2px solid rgba(96, 165, 250, 0.55);
      box-shadow: 0 22px 50px rgba(0, 0, 0, 0.6);
      color: #f8fafc;
      padding: 18px 20px;
      display: flex;
      flex-direction: column;
      gap: 12px;
      backdrop-filter: blur(10px);
    `;

    // Header Row
    const headerRow = document.createElement('div');
    headerRow.style.cssText =
      'display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;';
    const titleWrap = document.createElement('div');
    titleWrap.innerHTML = `
      <div style="font-size:18px;font-weight:900;letter-spacing:-0.2px;">오버쿡 2 · 스토리 1-6 온라인 2인 협동</div>
      <div style="font-size:11px;color:#94a3b8;margin-top:2px;">P1 → chef_1 (파랑·호스트) · P2 → chef_2 (빨강) · 서버 권위 스냅샷</div>
    `;
    this.connPillEl = document.createElement('span');
    this.connPillEl.style.cssText =
      'padding:4px 10px;border-radius:999px;font-size:11px;font-weight:800;background:#475569;color:#e2e8f0;';
    this.connPillEl.textContent = '연결 대기';
    headerRow.append(titleWrap, this.connPillEl);

    // Readiness & Rule Disclosure Strip
    this.assetReadinessEl = document.createElement('div');
    this.assetReadinessEl.style.cssText =
      'background:rgba(30,41,59,0.75);border:1px solid rgba(148,163,184,0.28);border-radius:10px;padding:8px 10px;font-size:11px;line-height:1.45;color:#cbd5e1;';

    // Endpoint Input Row
    const endpointRow = document.createElement('div');
    endpointRow.style.cssText = 'display:flex;align-items:center;gap:8px;';
    const endpointLabel = document.createElement('label');
    endpointLabel.textContent = '서버 WS';
    endpointLabel.style.cssText = 'font-size:11px;font-weight:700;color:#94a3b8;white-space:nowrap;';
    this.endpointInputEl = document.createElement('input');
    this.endpointInputEl.type = 'text';
    this.endpointInputEl.spellcheck = false;
    this.endpointInputEl.style.cssText = `
      flex:1;min-width:0;padding:6px 9px;border-radius:8px;
      border:1px solid rgba(148,163,184,0.38);background:rgba(2,6,23,0.7);
      color:#f8fafc;font-family:ui-monospace,Consolas,monospace;font-size:11.5px;
    `;
    endpointRow.append(endpointLabel, this.endpointInputEl);

    // Rejection / Error Alert Banner
    this.alertBannerEl = document.createElement('div');
    this.alertBannerEl.setAttribute('role', 'alert');
    this.alertBannerEl.style.cssText = `
      display:none;padding:9px 11px;border-radius:10px;
      background:rgba(153,27,27,0.92);border:1px solid #fca5a5;
      color:#fef2f2;font-size:12px;font-weight:700;line-height:1.4;
    `;

    // Reconnect Banner
    this.reconnectCardEl = document.createElement('div');
    this.reconnectCardEl.style.cssText = `
      display:none;align-items:center;justify-content:space-between;gap:10px;
      padding:9px 11px;border-radius:10px;background:rgba(180,83,9,0.28);
      border:1px solid #f59e0b;font-size:12px;color:#fef3c7;
    `;
    this.reconnectDescEl = document.createElement('div');
    this.reconnectBtn = createButton(
      '이전 좌석 재접속',
      () => {
        const saved = this.latestState?.savedReconnectAvailable;
        if (saved) {
          this.cb.onReconnectSeat(
            saved.roomCode,
            saved.seatToken,
            this.endpointInputEl.value.trim()
          );
        }
      },
      '#d97706',
      '#fbbf24'
    );
    this.reconnectCardEl.append(this.reconnectDescEl, this.reconnectBtn);

    // Unseated Section (Create / Join Room Code)
    this.unseatedSectionEl = document.createElement('div');
    this.unseatedSectionEl.style.cssText = 'display:flex;flex-direction:column;gap:10px;';

    const nameRow = document.createElement('div');
    nameRow.style.cssText = 'display:flex;align-items:center;gap:8px;';
    const nameLabel = document.createElement('label');
    nameLabel.textContent = '닉네임';
    nameLabel.style.cssText = 'font-size:12px;font-weight:700;color:#cbd5e1;width:54px;';
    this.displayNameInputEl = document.createElement('input');
    this.displayNameInputEl.type = 'text';
    this.displayNameInputEl.maxLength = 32;
    this.displayNameInputEl.placeholder = '예: 셰프A (선택)';
    this.displayNameInputEl.style.cssText = `
      flex:1;padding:7px 10px;border-radius:8px;
      border:1px solid rgba(148,163,184,0.4);background:rgba(2,6,23,0.75);
      color:#f8fafc;font-size:13px;
    `;
    nameRow.append(nameLabel, this.displayNameInputEl);

    const actionCards = document.createElement('div');
    actionCards.style.cssText = 'display:grid;grid-template-columns:1fr 1.2fr;gap:10px;';

    const createBox = document.createElement('div');
    createBox.style.cssText =
      'padding:11px;border-radius:12px;background:rgba(30,58,95,0.55);border:1px solid rgba(147,197,253,0.4);display:flex;flex-direction:column;gap:8px;';
    createBox.innerHTML =
      '<div style="font-size:13px;font-weight:800;">새 방 만들기 (P1)</div><div style="font-size:11px;color:#cbd5e1;">6자리 방 코드를 생성하고 P1 (chef_1 · 파랑) 좌석으로 입장합니다.</div>';
    this.createRoomBtn = createButton(
      '새 방 만들기',
      () => {
        const code = generateStory16RoomCode();
        this.roomCodeInputEl.value = code;
        this.cb.onCreateRoom(
          code,
          this.displayNameInputEl.value.trim(),
          this.endpointInputEl.value.trim()
        );
      },
      '#2563eb',
      '#93c5fd'
    );
    this.createRoomBtn.id = 'btn-online-create-room';
    createBox.appendChild(this.createRoomBtn);

    const joinBox = document.createElement('div');
    joinBox.style.cssText =
      'padding:11px;border-radius:12px;background:rgba(30,41,59,0.72);border:1px solid rgba(148,163,184,0.35);display:flex;flex-direction:column;gap:8px;';
    const joinTitle = document.createElement('div');
    joinTitle.innerHTML =
      '<div style="font-size:13px;font-weight:800;">방 코드로 참가</div><div style="font-size:11px;color:#cbd5e1;">전달받은 6자리 코드를 입력해 P2 (chef_2 · 빨강)로 참가합니다.</div>';
    const joinRow = document.createElement('div');
    joinRow.style.cssText = 'display:flex;gap:6px;';
    this.roomCodeInputEl = document.createElement('input');
    this.roomCodeInputEl.id = 'input-online-room-code';
    this.roomCodeInputEl.type = 'text';
    this.roomCodeInputEl.maxLength = 6;
    this.roomCodeInputEl.placeholder = '예: ABC234';
    this.roomCodeInputEl.value = normalizeStory16RoomCode(initialRoomCode);
    this.roomCodeInputEl.style.cssText = `
      flex:1;min-width:0;padding:7px 9px;border-radius:8px;
      border:1px solid rgba(148,163,184,0.45);background:rgba(2,6,23,0.85);
      color:#f8fafc;font-family:ui-monospace,Consolas,monospace;font-size:14px;
      font-weight:800;letter-spacing:2px;text-transform:uppercase;text-align:center;
    `;
    this.roomCodeInputEl.addEventListener('input', () => {
      const normalized = normalizeStory16RoomCode(this.roomCodeInputEl.value).slice(0, 6);
      if (this.roomCodeInputEl.value !== normalized) {
        this.roomCodeInputEl.value = normalized;
      }
      this.cb.onClearError();
    });
    this.roomCodeInputEl.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter') {
        ev.preventDefault();
        this.submitJoinRoom();
      }
    });
    this.joinRoomBtn = createButton(
      '참가',
      () => this.submitJoinRoom(),
      '#0f766e',
      '#5eead4'
    );
    this.joinRoomBtn.id = 'btn-online-join-room';
    joinRow.append(this.roomCodeInputEl, this.joinRoomBtn);
    joinBox.append(joinTitle, joinRow);

    actionCards.append(createBox, joinBox);
    this.unseatedSectionEl.append(nameRow, actionCards);

    // Seated Section (Room code display + P1/P2 seats + Ready + Start)
    this.seatedSectionEl = document.createElement('div');
    this.seatedSectionEl.style.cssText = 'display:none;flex-direction:column;gap:10px;';

    const roomBanner = document.createElement('div');
    roomBanner.style.cssText = `
      display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;
      padding:10px 12px;border-radius:12px;background:rgba(30,58,95,0.65);border:1px solid #93c5fd;
    `;
    const codeWrap = document.createElement('div');
    codeWrap.style.cssText = 'display:flex;align-items:center;gap:8px;';
    const codeLabel = document.createElement('span');
    codeLabel.textContent = '방 코드';
    codeLabel.style.cssText = 'font-size:12px;color:#cbd5e1;font-weight:700;';
    this.roomCodeValueEl = document.createElement('span');
    this.roomCodeValueEl.id = 'story16-online-room-code';
    this.roomCodeValueEl.style.cssText =
      'font-family:ui-monospace,Consolas,monospace;font-size:20px;font-weight:900;letter-spacing:3px;color:#fde047;';
    codeWrap.append(codeLabel, this.roomCodeValueEl);

    const codeBtns = document.createElement('div');
    codeBtns.style.cssText = 'display:flex;gap:6px;';
    this.copyCodeBtn = createButton('코드 복사', () => this.copyRoomCode(), '#1e293b');
    this.leaveLobbyBtn = createButton('방 나가기', () => this.cb.onLeaveRoom(), '#7f1d1d', '#fca5a5');
    codeBtns.append(this.copyCodeBtn, this.leaveLobbyBtn);
    roomBanner.append(codeWrap, codeBtns);

    this.seatCardsEl = document.createElement('div');
    this.seatCardsEl.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:10px;';

    const readyStartRow = document.createElement('div');
    readyStartRow.style.cssText = 'display:flex;gap:8px;flex-wrap:wrap;';
    this.readyToggleBtn = createButton(
      '준비 완료',
      () => {
        const localSeat = this.findLocalSeat(this.latestState);
        this.cb.onToggleReady(!(localSeat?.ready === true));
      },
      '#0284c7',
      '#7dd3fc'
    );
    this.readyToggleBtn.id = 'btn-online-ready';
    this.readyToggleBtn.style.flex = '1';

    this.startRoundBtn = createButton(
      '라운드 시작 (P1)',
      () => this.cb.onHostControl({ control: 'start_round' }),
      '#16a34a',
      '#86efac'
    );
    this.startRoundBtn.id = 'btn-online-start-round';
    this.startRoundBtn.style.flex = '1.2';

    readyStartRow.append(this.readyToggleBtn, this.startRoundBtn);

    this.lobbyHintEl = document.createElement('div');
    this.lobbyHintEl.style.cssText = 'font-size:11.5px;color:#cbd5e1;line-height:1.4;';

    this.seatedSectionEl.append(roomBanner, this.seatCardsEl, readyStartRow, this.lobbyHintEl);

    this.lobbyCardEl.append(
      headerRow,
      this.assetReadinessEl,
      endpointRow,
      this.alertBannerEl,
      this.reconnectCardEl,
      this.unseatedSectionEl,
      this.seatedSectionEl
    );
    this.lobbyBackdropEl.appendChild(this.lobbyCardEl);

    // ──────────── Compact Top-Right In-Game Panel ────────────
    this.playingBarEl = document.createElement('div');
    this.playingBarEl.id = 'story16-online-playing-panel';
    this.playingBarEl.style.cssText = `
      position: fixed;
      top: 10px;
      right: 10px;
      width: 332px;
      pointer-events: auto;
      display: none;
      flex-direction: column;
      gap: 6px;
      padding: 10px;
      border-radius: 10px;
      background: rgba(15, 23, 42, 0.88);
      border: 1px solid rgba(148, 163, 184, 0.35);
      color: #f8fafc;
      font-size: 11.5px;
      backdrop-filter: blur(8px);
    `;

    this.playingHeaderEl = document.createElement('div');
    this.playingHeaderEl.style.cssText =
      'display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;';

    this.playingErrorEl = document.createElement('div');
    this.playingErrorEl.style.cssText =
      'display:none;padding:5px 7px;border-radius:6px;background:rgba(153,27,27,0.9);border:1px solid #fca5a5;color:#fef2f2;font-size:11px;font-weight:700;';

    const stageGrid = document.createElement('div');
    stageGrid.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:4px;';
    for (const [stageId, label] of STAGE_BUTTON_DEFS) {
      const btn = createButton(
        label,
        () => this.cb.onHostControl({ control: 'transition_stage', stage: stageId }),
        '#1e293b'
      );
      btn.style.padding = '5px 7px';
      btn.style.fontSize = '11px';
      this.hostStageButtons.set(stageId, btn);
      stageGrid.appendChild(btn);
    }

    const utilityRow = document.createElement('div');
    utilityRow.style.cssText = 'display:flex;flex-wrap:wrap;gap:4px;';
    this.hostWashBtn = createButton('오염접시: OFF', () => {
      const currentMode = this.latestState?.snapshot?.engine.plateReturnMode ?? 'clean';
      this.cb.onHostControl({
        control: 'set_plate_return_mode',
        mode: currentMode === 'dirty' ? 'clean' : 'dirty'
      });
    });
    this.hostRestartBtn = createButton(
      '재시작 (P1)',
      () => this.cb.onHostControl({ control: 'restart_round' }),
      '#0f766e'
    );
    const resyncBtn = createButton('재동기화', () => this.cb.onRequestSnapshot());
    this.touchBtn = createButton('터치패드: AUTO', () => this.cb.onToggleTouchPad());
    this.qualityBtn = createButton('화질: HIGH', () => this.cb.onToggleQualityTier());
    const leavePlayingBtn = createButton('나가기', () => this.cb.onLeaveRoom(), '#7f1d1d', '#fca5a5');

    for (const b of [
      this.hostWashBtn,
      this.hostRestartBtn,
      resyncBtn,
      this.touchBtn,
      this.qualityBtn,
      leavePlayingBtn
    ]) {
      b.style.padding = '5px 7px';
      b.style.fontSize = '11px';
      utilityRow.appendChild(b);
    }

    this.playingStatusEl = document.createElement('div');
    this.playingStatusEl.style.cssText =
      'background:rgba(2,6,23,0.65);padding:6px 8px;border-radius:6px;font-family:ui-monospace,Consolas,monospace;font-size:10.5px;line-height:1.45;color:#cbd5e1;';

    const controlsHint = document.createElement('div');
    controlsHint.textContent =
      '조작: WASD/방향키 이동 · Space 집기/담기/배식 · C 썰기/설거지 · V 교대 비활성(좌석 고정)';
    controlsHint.style.cssText = 'color:#94a3b8;font-size:10.5px;';

    this.playingBarEl.append(
      this.playingHeaderEl,
      this.playingErrorEl,
      stageGrid,
      utilityRow,
      this.playingStatusEl,
      controlsHint
    );

    this.root.append(this.lobbyBackdropEl, this.playingBarEl);
    container.appendChild(this.root);
  }

  public render(
    state: Story16OnlineSessionState,
    touchForceVisible: boolean,
    qualityTier: 'high' | 'low'
  ): void {
    if (this.disposed) return;
    this.latestState = state;

    if (
      this.endpointInputEl !== document.activeElement &&
      this.endpointInputEl.value.trim().length === 0
    ) {
      this.endpointInputEl.value = state.endpointUrl;
    }

    const connBadge = connectionBadgeInfo(state.connectionState);
    this.connPillEl.textContent = connBadge.label;
    this.connPillEl.style.background = connBadge.bg;
    this.connPillEl.style.color = connBadge.fg;

    const showLobby = state.seatId === null || state.roomPhase === 'LOBBY';
    this.lobbyBackdropEl.style.display = showLobby ? 'flex' : 'none';
    this.playingBarEl.style.display = showLobby ? 'none' : 'flex';

    // Assets + Protocol/Level/Rule readiness strip
    const assetStatusHtml = state.assets.error
      ? `<span style="color:#fca5a5;">오류: ${state.assets.error}</span>`
      : state.assets.ready
        ? `<span style="color:#86efac;">준비 완료</span> (${state.assets.detail})`
        : `<span style="color:#fde047;">로딩 중</span> (${state.assets.detail})`;
    this.assetReadinessEl.innerHTML = [
      `<div><b>프로토콜:</b> ${state.protocolVersion} · <b>레벨:</b> ${state.levelId}</div>`,
      `<div><b>규칙:</b> ${state.ruleModuleId} <span style="color:#fde047;">[TEST · 산식 UNMEASURED]</span></div>`,
      `<div><b>3D 맵·셰프:</b> ${assetStatusHtml}</div>`
    ].join('');

    // Alert banner
    const activeError = state.errorBanner ?? state.connectionDetail;
    const isConnectionError = !state.errorBanner && state.connectionState === 'disconnected';
    if (state.errorBanner || isConnectionError) {
      this.alertBannerEl.style.display = 'block';
      this.alertBannerEl.textContent = activeError ?? '오류가 발생했습니다.';
    } else {
      this.alertBannerEl.style.display = 'none';
    }

    // Reconnect prompt (only when unseated and a saved seat token exists)
    if (state.seatId === null && state.savedReconnectAvailable) {
      this.reconnectCardEl.style.display = 'flex';
      this.reconnectDescEl.textContent = `이전 세션 감지됨: 방 ${state.savedReconnectAvailable.roomCode} 좌석 복구 가능`;
    } else {
      this.reconnectCardEl.style.display = 'none';
    }

    // Seated vs Unseated panels in lobby
    if (state.seatId === null) {
      this.unseatedSectionEl.style.display = 'flex';
      this.seatedSectionEl.style.display = 'none';
      const busy = state.connectionState === 'connecting' || state.connectionState === 'reconnecting';
      this.createRoomBtn.disabled = busy;
      this.joinRoomBtn.disabled = busy;
    } else {
      this.unseatedSectionEl.style.display = 'none';
      this.seatedSectionEl.style.display = 'flex';
      this.roomCodeValueEl.textContent = state.roomCode ?? '------';
      this.renderSeatCards(state);
      this.renderLobbyButtons(state);
    }

    // Top-right in-game panel
    if (!showLobby) {
      this.renderPlayingPanel(state, touchForceVisible, qualityTier);
    }
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.root.remove();
  }

  private submitJoinRoom(): void {
    const code = normalizeStory16RoomCode(this.roomCodeInputEl.value);
    if (!isValidStory16RoomCode(code)) {
      this.alertBannerEl.style.display = 'block';
      this.alertBannerEl.textContent =
        '방 코드는 O/I/0/1을 제외한 6자리 영숫자(예: ABC234)여야 합니다.';
      return;
    }
    this.cb.onJoinRoom(
      code,
      this.displayNameInputEl.value.trim(),
      this.endpointInputEl.value.trim()
    );
  }

  private copyRoomCode(): void {
    const code = this.latestState?.roomCode;
    if (!code) return;
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(code).catch(() => {});
    }
    this.copyCodeBtn.textContent = '복사됨';
    window.setTimeout(() => {
      if (!this.disposed) {
        this.copyCodeBtn.textContent = '코드 복사';
      }
    }, 1200);
  }

  private findLocalSeat(state: Story16OnlineSessionState | null): Story16SeatDto | null {
    if (!state?.seatId) return null;
    return state.seats.find((s) => s.seatId === state.seatId) ?? null;
  }

  private renderSeatCards(state: Story16OnlineSessionState): void {
    this.seatCardsEl.innerHTML = '';
    const orderedIds: readonly Story16SeatId[] = ['P1', 'P2'];
    for (const id of orderedIds) {
      const seat = state.seats.find((s) => s.seatId === id) ?? {
        seatId: id,
        actorId: id === 'P1' ? 'chef_1' : 'chef_2',
        presence: 'empty',
        ready: false,
        displayName: null,
        graceDeadlineMs: null
      };
      const isMe = state.seatId === id;
      const accent = id === 'P1' ? '#3b82f6' : '#ef4444';
      const chefLabel = id === 'P1' ? 'chef_1 · 파랑 (호스트)' : 'chef_2 · 빨강';

      const card = document.createElement('div');
      card.dataset.seatCard = id;
      card.style.cssText = `
        padding: 10px;
        border-radius: 12px;
        background: ${isMe ? 'rgba(30, 58, 95, 0.72)' : 'rgba(30, 41, 59, 0.65)'};
        border: 2px solid ${isMe ? accent : 'rgba(148,163,184,0.3)'};
        display: flex;
        flex-direction: column;
        gap: 5px;
      `;

      const top = document.createElement('div');
      top.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:6px;';
      top.innerHTML = `<span style="font-weight:900;font-size:14px;color:${accent};">${id}${isMe ? ' (나)' : ''}</span>
        <span style="font-size:11px;font-weight:800;padding:2px 7px;border-radius:999px;background:${
          seat.ready ? '#15803d' : '#334155'
        };color:#fff;">${seat.ready ? 'READY' : '대기'}</span>`;

      const name = document.createElement('div');
      name.style.cssText = 'font-size:12.5px;font-weight:700;color:#f8fafc;';
      name.textContent = seat.displayName || (seat.presence === 'empty' ? '참가자 기다리는 중' : id);

      const meta = document.createElement('div');
      meta.style.cssText = 'font-size:11px;color:#cbd5e1;';
      meta.textContent = `${chefLabel} · ${presenceTextKo(seat)}`;

      card.append(top, name, meta);
      this.seatCardsEl.appendChild(card);
    }
  }

  private renderLobbyButtons(state: Story16OnlineSessionState): void {
    const localSeat = this.findLocalSeat(state);
    const p1 = state.seats.find((s) => s.seatId === 'P1');
    const p2 = state.seats.find((s) => s.seatId === 'P2');
    const connectedOk = state.connectionState === 'connected';
    const bothReady =
      p1?.presence === 'connected' &&
      p1.ready &&
      p2?.presence === 'connected' &&
      p2.ready;

    const localReady = localSeat?.ready === true;
    this.readyToggleBtn.textContent = localReady ? '준비 해제' : '준비 완료';
    this.readyToggleBtn.style.background = localReady ? '#334155' : '#0284c7';
    this.readyToggleBtn.disabled = !connectedOk || !state.assets.ready;

    const isHost = state.seatId === 'P1';
    this.startRoundBtn.disabled = !(isHost && connectedOk && state.assets.ready && bothReady);
    this.startRoundBtn.style.opacity = this.startRoundBtn.disabled ? '0.55' : '1';
    this.startRoundBtn.textContent = isHost ? '라운드 시작 (P1)' : 'P1 시작 대기 중';

    if (!state.assets.ready) {
      this.lobbyHintEl.textContent = '3D 맵/셰프 에셋 로드가 완료되면 READY 할 수 있습니다.';
    } else if (!bothReady) {
      this.lobbyHintEl.textContent =
        '두 플레이어(P1, P2) 모두 접속 후 READY 하면 P1이 라운드를 시작할 수 있습니다. (3번째 참가는 자동 거절)';
    } else if (isHost) {
      this.lobbyHintEl.textContent =
        '양쪽 모두 READY 완료! "라운드 시작 (P1)" 버튼을 눌러 타이머를 시작하세요.';
    } else {
      this.lobbyHintEl.textContent = '양쪽 모두 READY 완료! 호스트(P1)가 시작할 때까지 대기 중입니다.';
    }
  }

  private renderPlayingPanel(
    state: Story16OnlineSessionState,
    touchForceVisible: boolean,
    qualityTier: 'high' | 'low'
  ): void {
    const connBadge = connectionBadgeInfo(state.connectionState);
    const seatColor = state.seatId === 'P1' ? '#60a5fa' : '#f87171';
    this.playingHeaderEl.innerHTML = `
      <div>
        <strong>방 ${state.roomCode ?? '------'}</strong>
        <span style="color:${seatColor};font-weight:800;margin-left:6px;">${state.seatId ?? '-'} (${state.actorId ?? '-'})</span>
      </div>
      <span style="padding:2px 8px;border-radius:999px;font-size:10.5px;font-weight:800;background:${connBadge.bg};color:${connBadge.fg};">${connBadge.label}</span>
    `;

    if (state.errorBanner) {
      this.playingErrorEl.style.display = 'block';
      this.playingErrorEl.textContent = state.errorBanner;
    } else {
      this.playingErrorEl.style.display = 'none';
    }

    const isHost = state.seatId === 'P1' && state.connectionState === 'connected';
    const currentStage = state.snapshot?.engine.stage ?? 'balloon';
    for (const [stageId, btn] of this.hostStageButtons.entries()) {
      const active = stageId === currentStage;
      btn.disabled = !isHost;
      btn.style.background = active ? '#2563eb' : '#1e293b';
      btn.style.borderColor = active ? '#93c5fd' : 'rgba(148,163,184,0.45)';
      btn.style.opacity = isHost ? '1' : '0.6';
    }

    const washDirty = state.snapshot?.engine.plateReturnMode === 'dirty';
    this.hostWashBtn.textContent = washDirty ? '오염접시: ON' : '오염접시: OFF';
    this.hostWashBtn.style.background = washDirty ? '#0284c7' : '#1e293b';
    this.hostWashBtn.disabled = !isHost;
    this.hostRestartBtn.disabled = !isHost;

    this.touchBtn.textContent = touchForceVisible ? '터치패드: ON' : '터치패드: AUTO';
    this.touchBtn.style.background = touchForceVisible ? '#0284c7' : '#1e293b';
    this.qualityBtn.textContent = qualityTier === 'low' ? '화질: LOW' : '화질: HIGH';
    this.qualityBtn.style.background = qualityTier === 'low' ? '#b45309' : '#1e293b';

    const p1 = state.seats.find((s) => s.seatId === 'P1');
    const p2 = state.seats.find((s) => s.seatId === 'P2');
    const seatsLine = `좌석: P1(${p1 ? presenceTextKo(p1) : '없음'}) · P2(${p2 ? presenceTextKo(p2) : '없음'})`;
    const snap = state.snapshot?.engine;
    const statusMsg = state.statusBanner ?? snap?.lastActionMessage ?? '';

    this.playingStatusEl.innerHTML = [
      `${seatsLine}`,
      `stage=${currentStage} · tick=${state.serverTick} · epoch=${state.matchEpoch} · cmd=${state.pendingCommandCount}`,
      isHost ? '호스트 권한: P1 (단계/오염접시/재시작 제어)' : '게스트(P2): 호스트 제어가 잠겨 있습니다',
      statusMsg ? `상태: ${statusMsg}` : ''
    ]
      .filter(Boolean)
      .join('<br>');
  }
}
