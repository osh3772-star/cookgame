import './online-status-banner.css';

const FRONTEND_ASSETS = '/assets/frontend/';

export type OnlineHudSeat = 1 | 2;

export type OnlinePeerConnectionState = 'connected' | 'reconnecting' | 'disconnected';

export interface OnlineHudStatusState {
  visible?: boolean;
  roomCode?: string;
  localSeat: OnlineHudSeat;
  localConnectionState?: OnlinePeerConnectionState;
  peerConnectionState: OnlinePeerConnectionState;
  /** Remaining reconnect grace seconds; rendered only when valid finite >= 0. */
  reconnectGraceSeconds?: number | null;
  /** Measured RTT in milliseconds; hidden when null/undefined/non-finite/negative. */
  rttMs?: number | null;
}

function createSpan(className: string, text = ''): HTMLSpanElement {
  const span = document.createElement('span');
  span.className = className;
  if (text) span.textContent = text;
  return span;
}

function formatGraceSeconds(seconds: number | null | undefined): string | null {
  if (typeof seconds !== 'number' || !Number.isFinite(seconds) || seconds < 0) {
    return null;
  }
  return `${Math.max(0, Math.ceil(seconds))}초`;
}

export class OnlineHudStatusBanner {
  private root: HTMLDivElement | null = null;
  private portraitEl!: HTMLImageElement;
  private seatLabelEl!: HTMLSpanElement;
  private codeEl!: HTMLSpanElement;
  private peerDotEl!: HTMLSpanElement;
  private peerTextEl!: HTMLSpanElement;
  private rttEl!: HTMLSpanElement;
  private alertEl!: HTMLDivElement;

  private state: OnlineHudStatusState = {
    localSeat: 1,
    peerConnectionState: 'connected',
  };
  private visible = false;
  private hiddenManually = false;
  private disposed = false;

  constructor(container: HTMLElement) {
    const root = document.createElement('div');
    root.className = 'oc2-online-banner';
    root.hidden = true;
    root.setAttribute('aria-live', 'polite');

    const ribbon = document.createElement('div');
    ribbon.className = 'oc2-online-banner__ribbon';

    const seatWrap = createSpan('oc2-online-banner__seat');
    this.portraitEl = new Image();
    this.portraitEl.alt = '';
    this.portraitEl.draggable = false;
    this.portraitEl.className = 'oc2-online-banner__portrait';
    this.seatLabelEl = createSpan('oc2-online-banner__seat-label');
    seatWrap.append(this.portraitEl, this.seatLabelEl);

    this.codeEl = createSpan('oc2-online-banner__code');
    this.codeEl.hidden = true;

    const peerWrap = createSpan('oc2-online-banner__peer');
    this.peerDotEl = createSpan('oc2-online-banner__dot');
    this.peerDotEl.setAttribute('aria-hidden', 'true');
    this.peerTextEl = createSpan('oc2-online-banner__peer-text');
    peerWrap.append(this.peerDotEl, this.peerTextEl);

    this.rttEl = createSpan('oc2-online-banner__rtt');
    this.rttEl.hidden = true;

    ribbon.append(seatWrap, this.codeEl, peerWrap, this.rttEl);

    this.alertEl = document.createElement('div');
    this.alertEl.className = 'oc2-online-banner__alert';
    this.alertEl.setAttribute('role', 'status');
    this.alertEl.hidden = true;

    root.append(ribbon, this.alertEl);
    this.root = root;
    container.append(root);
    this.render();
  }

  public update(state: OnlineHudStatusState): void {
    if (this.disposed) return;
    this.state = { ...state };
    if (typeof state.visible === 'boolean') {
      this.visible = state.visible;
      this.hiddenManually = !state.visible;
    } else if (!this.hiddenManually) {
      this.visible = true;
    }
    this.render();
  }

  public show(): void {
    if (this.disposed) return;
    this.hiddenManually = false;
    this.visible = true;
    if (this.root) {
      this.root.hidden = false;
    }
  }

  public hide(): void {
    if (this.disposed) return;
    this.hiddenManually = true;
    this.visible = false;
    if (this.root) {
      this.root.hidden = true;
    }
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    if (this.root) {
      this.root.replaceChildren();
      this.root.remove();
      this.root = null;
    }
  }

  private render(): void {
    if (this.disposed || !this.root) return;
    this.root.hidden = !this.visible;

    const seat = this.state.localSeat === 2 ? 2 : 1;
    const portraitFile =
      seat === 1 ? 'results-portrait-blue.png' : 'results-portrait-red.png';
    if (!this.portraitEl.src.endsWith(portraitFile)) {
      this.portraitEl.src = FRONTEND_ASSETS + portraitFile;
    }
    this.seatLabelEl.textContent = `P${seat}`;
    this.seatLabelEl.className = `oc2-online-banner__seat-label ${
      seat === 1
        ? 'oc2-online-banner__seat-label--p1'
        : 'oc2-online-banner__seat-label--p2'
    }`;

    const shortCode = this.state.roomCode?.trim().toUpperCase();
    if (shortCode) {
      this.codeEl.textContent = shortCode.slice(0, 6);
      this.codeEl.hidden = false;
    } else {
      this.codeEl.textContent = '';
      this.codeEl.hidden = true;
    }

    const graceText = formatGraceSeconds(this.state.reconnectGraceSeconds);
    const peerState = this.state.peerConnectionState;
    this.peerDotEl.className = 'oc2-online-banner__dot';
    if (peerState === 'reconnecting') {
      this.peerDotEl.classList.add('oc2-online-banner__dot--reconnecting');
      this.peerTextEl.textContent = graceText ? `대기 ${graceText}` : '재접속 대기';
    } else if (peerState === 'disconnected') {
      this.peerDotEl.classList.add('oc2-online-banner__dot--disconnected');
      this.peerTextEl.textContent = '연결 끊김';
    } else {
      this.peerTextEl.textContent = '연결됨';
    }

    const rttMs = this.state.rttMs;
    if (typeof rttMs === 'number' && Number.isFinite(rttMs) && rttMs >= 0) {
      this.rttEl.textContent = `${Math.round(rttMs)}ms`;
      this.rttEl.hidden = false;
    } else {
      this.rttEl.textContent = '';
      this.rttEl.hidden = true;
    }

    const localState = this.state.localConnectionState ?? 'connected';
    let alertText: string | null = null;
    let isErrorAlert = false;

    if (localState === 'reconnecting') {
      alertText = graceText ? `연결 복구 중… (${graceText})` : '연결 복구 중…';
    } else if (localState === 'disconnected') {
      alertText = '서버와의 연결이 끊어졌습니다';
      isErrorAlert = true;
    } else if (peerState === 'reconnecting') {
      alertText = graceText
        ? `상대방 재접속 대기 중 (${graceText})`
        : '상대방 재접속 대기 중…';
    } else if (peerState === 'disconnected') {
      alertText = '상대방 연결이 끊어졌습니다';
      isErrorAlert = true;
    }

    if (alertText) {
      this.alertEl.textContent = alertText;
      this.alertEl.className = isErrorAlert
        ? 'oc2-online-banner__alert oc2-online-banner__alert--error'
        : 'oc2-online-banner__alert';
      this.alertEl.hidden = false;
    } else {
      this.alertEl.textContent = '';
      this.alertEl.hidden = true;
    }
  }
}
