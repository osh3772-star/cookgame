import './online-lobby.css';
import { createIngredientIconElement } from '../visual/frontend/ingredient-icon-atlas';
import {
  CHEF_APPEARANCE_IDS,
  STATIC_CHEF_GLB_BY_ID,
  parseChefAppearanceId,
  type ChefAppearanceId
} from '../visual/chef/ChefVisual';

const FRONTEND_ASSETS = '/assets/frontend/';

function chefLabelKo(chefId: string | undefined): string {
  const parsed = parseChefAppearanceId(chefId);
  if (!parsed || parsed === 'default') return '블루 셰프';
  return STATIC_CHEF_GLB_BY_ID[parsed].labelKo;
}

const STORY16_MENU_PREVIEW_PHASES: ReadonlyArray<{
  readonly label: string;
  readonly tokens: readonly string[];
}> = [
  {
    label: 'Phase 1 열기구 샐러드',
    tokens: ['lettuce', 'tomato', 'cucumber', 'plate'],
  },
  {
    label: 'Phase 2 추락 초밥',
    tokens: ['fish', 'shrimp', 'rice', 'nori', 'pot'],
  },
];

export type OnlineLobbyMode = 'idle' | 'lobby' | 'reconnecting' | 'error';

export type OnlineSeatNumber = 1 | 2;

export type OnlineLobbyErrorCode =
  | 'room_full'
  | 'invalid_code'
  | 'room_not_found'
  | 'disconnected'
  | 'timeout'
  | 'unknown';

export interface OnlineLobbySeatViewModel {
  seat: OnlineSeatNumber;
  occupied: boolean;
  isLocal?: boolean;
  displayName?: string;
  chefId?: string;
  ready?: boolean;
  connected?: boolean;
}

export interface OnlineLobbyViewModel {
  mode: OnlineLobbyMode;
  visible?: boolean;
  roomCode?: string;
  localSeat?: OnlineSeatNumber;
  seats?: readonly OnlineLobbySeatViewModel[];
  isHost?: boolean;
  localReady?: boolean;
  pendingChefId?: ChefAppearanceId;
  canStartMatch?: boolean;
  copiedFeedback?: boolean;
  busy?: boolean;
  statusMessage?: string;
  reconnectGraceSeconds?: number;
  errorCode?: OnlineLobbyErrorCode;
  errorMessage?: string;
}

export interface OnlineLobbyCallbacks {
  onCreateRoom?: () => void;
  onJoinRoom?: (code: string) => void;
  onToggleReady?: () => void;
  onSelectChef?: (chefId: ChefAppearanceId) => void;
  onStartMatch?: () => void;
  onLeaveRoom?: () => void;
  onCopyCode?: (code: string) => void;
  onUiCue?: (cueId: string) => void;
}

const DEFAULT_ERROR_MESSAGES: Record<OnlineLobbyErrorCode, string> = {
  room_full: '방 정원이 가득 찼습니다 (최대 2인).',
  invalid_code: '올바르지 않은 방 코드입니다. 6자리 영문·숫자를 확인해 주세요.',
  room_not_found: '입력한 코드와 일치하는 온라인 방을 찾을 수 없습니다.',
  disconnected: '방과의 네트워크 연결이 끊어졌습니다.',
  timeout: '서버 응답 시간이 초과되었습니다. 잠시 후 다시 시도해 주세요.',
  unknown: '온라인 방 연결 중 오류가 발생했습니다.',
};

function createEl<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
  text?: string
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  el.className = className;
  if (text !== undefined) el.textContent = text;
  return el;
}

function createImg(fileName: string, className: string): HTMLImageElement {
  const img = new Image();
  img.alt = '';
  img.src = FRONTEND_ASSETS + fileName;
  img.className = className;
  img.draggable = false;
  return img;
}

function createTabButton(
  label: string,
  options?: { fullWidth?: boolean; subtle?: boolean; disabled?: boolean }
): HTMLButtonElement {
  const btn = createEl('button', 'oc2-lobby__tab-btn');
  btn.type = 'button';
  if (options?.fullWidth) btn.classList.add('oc2-lobby__tab-btn--full');
  if (options?.subtle) btn.classList.add('oc2-lobby__tab-btn--subtle');
  if (options?.disabled) btn.disabled = true;
  const span = createEl('span', 'oc2-lobby__tab-btn__label', label);
  btn.append(span);
  return btn;
}

function normalizeRoomCodeInput(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
}

function isContainerLike(value: unknown): value is HTMLElement {
  return (
    typeof value === 'object' &&
    value !== null &&
    'nodeType' in value &&
    (value as { nodeType: unknown }).nodeType === 1
  );
}

export class OnlineLobbyOverlay {
  private container: HTMLElement | null = null;
  private root: HTMLElement | null = null;
  private callbacks: OnlineLobbyCallbacks = {};
  private state: OnlineLobbyViewModel = { mode: 'idle', visible: false };
  private visible = false;
  private disposed = false;

  private draftCode = '';
  private localValidationError: string | null = null;
  private localCopied = false;
  private copyTimerId: ReturnType<typeof setTimeout> | null = null;
  private activeCodeInput: HTMLInputElement | null = null;

  private readonly onRootPointerOver = (event: PointerEvent): void => {
    if (this.disposed || !(event.target instanceof Element)) return;
    const button = event.target.closest('button');
    if (!(button instanceof HTMLButtonElement) || button.disabled) return;
    const related = event.relatedTarget;
    if (related instanceof Node && button.contains(related)) return;
    this.emitUiCue('ui.hover');
  };

  private emitUiCue(cueId: string): void {
    this.callbacks.onUiCue?.(cueId);
  }

  constructor(
    containerOrCallbacks?: HTMLElement | OnlineLobbyCallbacks,
    callbacksOrState?: OnlineLobbyCallbacks | OnlineLobbyViewModel,
    initialState?: OnlineLobbyViewModel
  ) {
    if (isContainerLike(containerOrCallbacks)) {
      this.container = containerOrCallbacks;
      this.callbacks = (callbacksOrState as OnlineLobbyCallbacks | undefined) ?? {};
      if (initialState) {
        this.state = { ...initialState };
        if (typeof initialState.visible === 'boolean') {
          this.visible = initialState.visible;
        }
      }
    } else {
      this.callbacks = containerOrCallbacks ?? {};
      if (callbacksOrState) {
        this.state = { ...(callbacksOrState as OnlineLobbyViewModel) };
        if (typeof this.state.visible === 'boolean') {
          this.visible = this.state.visible;
        }
      }
    }
  }

  public mount(container?: HTMLElement, state?: OnlineLobbyViewModel): void {
    if (this.disposed) return;
    if (container) {
      this.container = container;
    }
    const target = this.container;
    if (!target) {
      throw new Error('OnlineLobbyOverlay.mount requires a target container element');
    }

    if (!this.root) {
      this.root = createEl('section', 'oc2-lobby');
      this.root.setAttribute('role', 'dialog');
      this.root.setAttribute('aria-modal', 'true');
      this.root.setAttribute('aria-labelledby', 'oc2-lobby-title');
      this.root.addEventListener('pointerover', this.onRootPointerOver, true);
    }
    if (this.root.parentElement !== target) {
      target.append(this.root);
    }

    if (state) {
      this.setState(state);
    } else {
      this.render();
    }
  }

  public setCallbacks(callbacks: OnlineLobbyCallbacks): void {
    this.callbacks = callbacks;
  }

  public setState(state: OnlineLobbyViewModel): void {
    if (this.disposed) return;
    if (state.mode !== this.state.mode) {
      this.localValidationError = null;
    }
    if (state.roomCode && state.roomCode !== this.state.roomCode) {
      this.clearLocalCopyTimer();
    }
    this.state = { ...state };
    if (typeof state.visible === 'boolean') {
      this.visible = state.visible;
    }
    this.render();
  }

  public render(state?: OnlineLobbyViewModel): void {
    if (this.disposed) return;
    if (state) {
      this.state = { ...state };
      if (typeof state.visible === 'boolean') {
        this.visible = state.visible;
      }
    }
    if (!this.root) {
      if (this.container) {
        this.mount(this.container);
        return;
      }
      return;
    }

    this.root.hidden = !this.visible;
    this.root.setAttribute('aria-hidden', String(!this.visible));

    const focusedStep = this.root.querySelector<HTMLButtonElement>('.oc2-lobby__chef-step:focus')?.dataset.chefStep;
    const previousInput = this.activeCodeInput;
    const preserveInputFocus =
      previousInput !== null &&
      typeof document !== 'undefined' &&
      document.activeElement === previousInput;
    const selStart = preserveInputFocus ? previousInput.selectionStart : null;
    const selEnd = preserveInputFocus ? previousInput.selectionEnd : null;
    this.activeCodeInput = null;

    const board = createEl('div', 'oc2-lobby__board');
    if (this.state.mode === 'reconnecting' || this.state.mode === 'error') {
      board.classList.add('oc2-lobby__board--compact');
    }

    board.append(this.buildHeader());

    switch (this.state.mode) {
      case 'idle':
        board.append(...this.buildIdleContent());
        break;
      case 'lobby':
        board.append(...this.buildLobbyContent());
        break;
      case 'reconnecting':
        board.append(...this.buildReconnectingContent());
        break;
      case 'error':
        board.append(...this.buildErrorContent());
        break;
    }

    this.root.replaceChildren(board);
    if (focusedStep) {
      board.querySelector<HTMLButtonElement>(`[data-chef-step="${focusedStep}"]:not(:disabled)`)
        ?.focus({ preventScroll: true });
    }

    const inputEl = this.activeCodeInput as HTMLInputElement | null;
    if (preserveInputFocus && inputEl) {
      inputEl.focus({ preventScroll: true });
      if (selStart !== null && selEnd !== null) {
        try {
          inputEl.setSelectionRange(selStart, selEnd);
        } catch {
          // Ignore selection restoration failure in synthetic DOMs.
        }
      }
    }
  }

  public show(): void {
    if (this.disposed) return;
    this.visible = true;
    if (!this.root && this.container) {
      this.mount(this.container);
      return;
    }
    if (this.root) {
      this.root.hidden = false;
      this.root.setAttribute('aria-hidden', 'false');
    }
  }

  public hide(): void {
    if (this.disposed) return;
    this.visible = false;
    if (this.root) {
      this.root.hidden = true;
      this.root.setAttribute('aria-hidden', 'true');
    }
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.clearLocalCopyTimer();
    this.activeCodeInput = null;
    if (this.root) {
      this.root.removeEventListener('pointerover', this.onRootPointerOver, true);
      this.root.replaceChildren();
      this.root.remove();
      this.root = null;
    }
    this.container = null;
  }

  public getRoot(): HTMLElement | null {
    return this.root;
  }

  public getState(): Readonly<OnlineLobbyViewModel> {
    return { ...this.state };
  }

  private buildHeader(): HTMLElement {
    const header = createEl('header', 'oc2-lobby__header');
    const titleGroup = createEl('div', 'oc2-lobby__title-group');

    const burst = createEl('div', 'oc2-lobby__burst');
    burst.setAttribute('aria-hidden', 'true');
    burst.append(createEl('span', 'oc2-lobby__burst-text', '2P'));

    const titleMap: Record<OnlineLobbyMode, string> = {
      idle: '스토리 1-6 온라인 2인 협동',
      lobby: '온라인 대기실 (2인)',
      reconnecting: '네트워크 재접속 중',
      error: '온라인 방 연결 오류',
    };
    const title = createEl('h2', 'oc2-lobby__title', titleMap[this.state.mode]);
    title.id = 'oc2-lobby-title';

    titleGroup.append(burst, title);
    header.append(titleGroup);
    return header;
  }

  private buildIdleContent(): HTMLElement[] {
    const items: HTMLElement[] = [];
    const grid = createEl('div', 'oc2-lobby__idle-grid');
    const busy = Boolean(this.state.busy);

    const createPanel = createEl('section', 'oc2-lobby__panel');
    createPanel.append(
      createEl('h3', 'oc2-lobby__panel-title', '새 방 만들기'),
      createEl(
        'p',
        'oc2-lobby__panel-desc',
        '6자리 방 코드를 발급받아 친구를 초대하고 P1 방장으로 시작합니다.'
      )
    );
    const createBtn = createTabButton(busy ? '방 생성 중...' : '방 만들기', {
      fullWidth: true,
      disabled: busy,
    });
    createBtn.addEventListener('click', () => {
      this.localValidationError = null;
      this.emitUiCue('ui.confirm');
      this.callbacks.onCreateRoom?.();
    });
    createPanel.append(createBtn);

    const joinPanel = createEl('section', 'oc2-lobby__panel');
    joinPanel.append(
      createEl('h3', 'oc2-lobby__panel-title', '방 코드로 참가'),
      createEl(
        'p',
        'oc2-lobby__panel-desc',
        '전달받은 6자리 방 코드를 입력해 P2 자리로 바로 합류합니다.'
      )
    );

    const joinForm = createEl('form', 'oc2-lobby__join-form');
    const codeInput = createEl('input', 'oc2-lobby__code-input');
    codeInput.type = 'text';
    codeInput.name = 'roomCode';
    codeInput.maxLength = 6;
    codeInput.autocomplete = 'off';
    codeInput.autocapitalize = 'characters';
    codeInput.spellcheck = false;
    codeInput.placeholder = '코드 6자리';
    codeInput.setAttribute('aria-label', '온라인 방 코드 6자리');
    codeInput.value = this.draftCode;
    codeInput.disabled = busy;
    this.activeCodeInput = codeInput;

    const inlineError = createEl(
      'p',
      'oc2-lobby__inline-error',
      this.localValidationError ?? ''
    );
    inlineError.hidden = !this.localValidationError;
    inlineError.setAttribute('role', 'status');

    codeInput.addEventListener('input', () => {
      const normalized = normalizeRoomCodeInput(codeInput.value);
      if (codeInput.value !== normalized) {
        codeInput.value = normalized;
      }
      this.draftCode = normalized;
      if (this.localValidationError) {
        this.localValidationError = null;
        inlineError.hidden = true;
        inlineError.textContent = '';
      }
    });

    const joinBtn = createTabButton(busy ? '참가 중...' : '방 참가', {
      fullWidth: true,
      disabled: busy,
    });
    joinBtn.type = 'submit';

    joinForm.addEventListener('submit', (event) => {
      event.preventDefault();
      if (busy) return;
      const code = normalizeRoomCodeInput(codeInput.value);
      this.draftCode = code;
      if (code.length !== 6) {
        this.localValidationError = '6자리 영문·숫자 방 코드를 입력해 주세요.';
        inlineError.textContent = this.localValidationError;
        inlineError.hidden = false;
        this.emitUiCue('ui.invalid');
        codeInput.focus();
        return;
      }
      this.localValidationError = null;
      inlineError.hidden = true;
      this.emitUiCue('ui.confirm');
      this.callbacks.onJoinRoom?.(code);
    });

    joinForm.append(codeInput, inlineError, joinBtn);
    joinPanel.append(joinForm);
    grid.append(createPanel, joinPanel);
    items.push(grid);

    if (this.state.statusMessage) {
      const status = createEl('p', 'oc2-lobby__status-note', this.state.statusMessage);
      status.setAttribute('role', 'status');
      items.push(status);
    }

    if (this.callbacks.onLeaveRoom) {
      const footerActions = createEl('div', 'oc2-lobby__actions');
      const closeBtn = createTabButton('닫기', { subtle: true, disabled: busy });
      closeBtn.addEventListener('click', () => {
        this.emitUiCue('ui.back');
        this.callbacks.onLeaveRoom?.();
      });
      footerActions.append(closeBtn);
      items.push(footerActions);
    }

    items.push(this.buildMenuPreviewStrip());
    return items;
  }

  private buildLobbyContent(): HTMLElement[] {
    const items: HTMLElement[] = [];
    const roomCode = (this.state.roomCode ?? '------').toUpperCase();
    const busy = Boolean(this.state.busy);

    const codeBar = createEl('div', 'oc2-lobby__code-bar');
    const codeMeta = createEl('div', 'oc2-lobby__code-meta');
    codeMeta.append(
      createEl('span', 'oc2-lobby__code-label', '방 코드'),
      createEl('strong', 'oc2-lobby__code-value', roomCode)
    );

    const isCopied = Boolean(this.state.copiedFeedback || this.localCopied);
    const copyBtn = createEl(
      'button',
      'oc2-lobby__copy-btn',
      isCopied ? '복사됨!' : '코드 복사'
    );
    copyBtn.type = 'button';
    copyBtn.disabled = roomCode === '------';
    copyBtn.setAttribute('aria-label', `방 코드 ${roomCode} 복사`);
    copyBtn.addEventListener('click', () => {
      if (roomCode === '------') return;
      this.emitUiCue('ui.click');
      this.copyRoomCode(roomCode);
      this.callbacks.onCopyCode?.(roomCode);
    });
    codeBar.append(codeMeta, copyBtn);
    items.push(codeBar);

    const seats = this.normalizeSeats();
    const slotsGrid = createEl('div', 'oc2-lobby__slots');
    slotsGrid.setAttribute('role', 'list');
    for (const seatVm of seats) {
      slotsGrid.append(this.buildSeatCard(seatVm));
    }
    items.push(slotsGrid);

    const localSeat = this.resolveLocalSeat(seats);
    const localSeatVm = seats.find((s) => s.seat === localSeat);
    if (localSeatVm?.occupied && this.callbacks.onSelectChef) {
      const choice = this.state.pendingChefId ?? parseChefAppearanceId(localSeatVm.chefId) ?? 'default';
      items.push(this.buildChefPicker(choice, busy || localSeatVm.connected === false));
    }
    const localReady = Boolean(this.state.localReady ?? localSeatVm?.ready);
    const isHost = Boolean(this.state.isHost ?? localSeat === 1);
    const choosingChef = this.state.pendingChefId !== undefined;
    const bothReady =
      this.state.canStartMatch ??
      seats.every((s) => s.occupied && Boolean(s.ready) && s.connected !== false);

    const statusText =
      this.state.statusMessage ??
      (isHost
        ? bothReady
          ? '양쪽 셰프가 모두 준비되었습니다. 요리를 시작할 수 있습니다!'
          : 'P1과 P2가 모두 준비 완료되면 요리 시작 버튼이 활성화됩니다.'
        : '방장(P1)이 요리를 시작할 때까지 대기 중입니다.');
    const statusBanner = createEl('p', 'oc2-lobby__status-note', statusText);
    statusBanner.setAttribute('role', 'status');
    items.push(statusBanner);

    const actions = createEl('div', 'oc2-lobby__actions');
    const readyBtn = createTabButton(localReady ? '준비 취소' : '준비 완료', {
      disabled: busy || choosingChef,
    });
    readyBtn.setAttribute('aria-pressed', String(localReady));
    readyBtn.addEventListener('click', () => {
      this.emitUiCue('ui.click');
      this.callbacks.onToggleReady?.();
    });
    actions.append(readyBtn);

    if (isHost) {
      const startBtn = createTabButton('요리 시작', {
        disabled: busy || choosingChef || !bothReady,
      });
      startBtn.addEventListener('click', () => {
        if (!bothReady || busy || choosingChef) return;
        this.emitUiCue('ui.confirm');
        this.callbacks.onStartMatch?.();
      });
      actions.append(startBtn);
    }

    const leaveBtn = createTabButton('나가기', {
      subtle: true,
      disabled: busy,
    });
    leaveBtn.addEventListener('click', () => {
      this.emitUiCue('ui.back');
      this.callbacks.onLeaveRoom?.();
    });
    actions.append(leaveBtn);

    items.push(actions, this.buildMenuPreviewStrip());
    return items;
  }

  private buildReconnectingContent(): HTMLElement[] {
    const box = createEl('div', 'oc2-lobby__banner-box');
    box.setAttribute('role', 'status');
    box.setAttribute('aria-live', 'polite');

    const grace = this.state.reconnectGraceSeconds;
    if (typeof grace === 'number' && Number.isFinite(grace)) {
      const remaining = Math.max(0, Math.ceil(grace));
      box.append(
        createEl('strong', 'oc2-lobby__grace-timer', `유예 시간 ${remaining}초 남음`)
      );
    }

    const msg =
      this.state.statusMessage ??
      '연결이 일시적으로 끊어졌습니다. 같은 방으로 재접속을 시도하고 있습니다...';
    box.append(createEl('p', 'oc2-lobby__banner-msg', msg));

    const actions = createEl('div', 'oc2-lobby__actions');
    const leaveBtn = createTabButton('방 나가기', {
      subtle: true,
      disabled: Boolean(this.state.busy),
    });
    leaveBtn.addEventListener('click', () => {
      this.emitUiCue('ui.back');
      this.callbacks.onLeaveRoom?.();
    });
    actions.append(leaveBtn);

    return [box, actions];
  }

  private buildErrorContent(): HTMLElement[] {
    const box = createEl('div', 'oc2-lobby__banner-box oc2-lobby__banner-box--error');
    box.setAttribute('role', 'alert');

    const code = this.state.errorCode ?? 'unknown';
    const message =
      this.state.errorMessage?.trim() ||
      DEFAULT_ERROR_MESSAGES[code] ||
      DEFAULT_ERROR_MESSAGES.unknown;
    box.append(createEl('p', 'oc2-lobby__banner-msg', message));

    const actions = createEl('div', 'oc2-lobby__actions');
    const backBtn = createTabButton('돌아가기');
    backBtn.addEventListener('click', () => {
      this.emitUiCue('ui.back');
      if (this.callbacks.onLeaveRoom) {
        this.callbacks.onLeaveRoom();
      } else {
        this.setState({ mode: 'idle', visible: true });
      }
    });
    actions.append(backBtn);

    return [box, actions];
  }

  private buildSeatCard(seatVm: OnlineLobbySeatViewModel): HTMLElement {
    const isLocal = Boolean(
      seatVm.isLocal ?? (this.state.localSeat !== undefined && this.state.localSeat === seatVm.seat)
    );
    const card = createEl('article', 'oc2-lobby__slot');
    card.setAttribute('role', 'listitem');
    if (isLocal) card.classList.add('oc2-lobby__slot--local');
    if (!seatVm.occupied) card.classList.add('oc2-lobby__slot--empty');

    const art = createEl('div', 'oc2-lobby__slot-art');
    art.setAttribute('aria-hidden', 'true');

    if (seatVm.occupied) {
      const portrait = createEl('div', 'oc2-lobby__portrait');
      const portraitFile =
        seatVm.seat === 1 ? 'results-portrait-blue.png' : 'results-portrait-red.png';
      portrait.append(
        createImg(portraitFile, 'oc2-lobby__portrait-img'),
        createEl('span', 'oc2-lobby__portrait-seat', `P${seatVm.seat}`)
      );
      art.append(portrait);
    } else {
      const emptyStack = createEl('div', 'oc2-lobby__empty-stack');
      emptyStack.append(
        createImg('main-invite-empty-slot.png', 'oc2-lobby__empty-base'),
        createImg('main-invite-plus.png', 'oc2-lobby__empty-plus')
      );
      art.append(emptyStack);
    }

    const info = createEl('div', 'oc2-lobby__slot-info');
    const head = createEl('div', 'oc2-lobby__slot-head');
    const seatPortraitFile =
      seatVm.seat === 1 ? 'results-portrait-blue.png' : 'results-portrait-red.png';
    const seatPortrait = createImg(seatPortraitFile, 'oc2-lobby__seat-portrait-icon');
    seatPortrait.setAttribute('aria-hidden', 'true');
    const tag = createEl(
      'span',
      `oc2-lobby__seat-tag ${seatVm.seat === 1 ? 'oc2-lobby__seat-tag--p1' : 'oc2-lobby__seat-tag--p2'}`,
      seatVm.seat === 1 ? 'P1 · 방장' : 'P2 · 게스트'
    );
    head.append(seatPortrait, tag);
    if (isLocal) {
      head.append(createEl('span', 'oc2-lobby__seat-tag', '나'));
    }

    const fallbackName = seatVm.occupied ? `셰프 ${seatVm.seat}` : '참가자 대기 중';
    const nameEl = createEl(
      'p',
      'oc2-lobby__slot-name',
      seatVm.displayName?.trim() || fallbackName
    );

    const badge = createEl('span', 'oc2-lobby__ready-badge');
    if (!seatVm.occupied) {
      badge.textContent = '빈 자리';
    } else if (seatVm.connected === false) {
      badge.textContent = '연결 끊김';
      badge.classList.add('oc2-lobby__ready-badge--offline');
    } else if (seatVm.ready) {
      badge.textContent = '준비 완료';
      badge.classList.add('oc2-lobby__ready-badge--ready');
    } else {
      badge.textContent = '대기 중';
    }

    if (seatVm.occupied) {
      const selectedChef = parseChefAppearanceId(seatVm.chefId) ?? 'default';
      const chefName = createEl('span', 'oc2-lobby__chef-name oc2-lobby__chef-name--readonly', chefLabelKo(selectedChef));
      chefName.dataset.chefId = selectedChef;
      head.append(chefName);
    }

    info.append(head, nameEl, badge);
    card.append(art, info);
    return card;
  }

  private buildChefPicker(choice: ChefAppearanceId, disabled: boolean): HTMLElement {
    const picker = createEl('div', 'oc2-lobby__chef-picker');
    picker.setAttribute('role', 'group');
    picker.setAttribute('aria-label', '내 셰프 선택');
    const buildStep = (offset: -1 | 1): HTMLButtonElement => {
      const previous = offset < 0;
      const button = createEl('button', 'oc2-lobby__chef-step', previous ? '◀' : '▶');
      button.type = 'button';
      button.disabled = disabled;
      button.dataset.chefStep = previous ? 'prev' : 'next';
      button.setAttribute('aria-label', previous ? '이전 셰프 선택' : '다음 셰프 선택');
      button.addEventListener('click', () => {
        const count = CHEF_APPEARANCE_IDS.length;
        const index = (CHEF_APPEARANCE_IDS.indexOf(choice) + count + offset) % count;
        this.emitUiCue('ui.click');
        this.callbacks.onSelectChef?.(CHEF_APPEARANCE_IDS[index]);
      });
      return button;
    };

    const name = createEl('span', 'oc2-lobby__chef-name', chefLabelKo(choice));
    name.dataset.chefId = choice;
    name.setAttribute('aria-live', 'polite');
    picker.append(buildStep(-1), name, buildStep(1));
    return picker;
  }

  private buildMenuPreviewStrip(): HTMLElement {
    const strip = createEl('aside', 'oc2-lobby__menu-strip');
    strip.setAttribute('aria-label', '스토리 1-6 주요 메뉴 미리보기');

    for (const phase of STORY16_MENU_PREVIEW_PHASES) {
      const group = createEl('div', 'oc2-lobby__menu-group');
      group.append(createEl('span', 'oc2-lobby__menu-label', phase.label));

      const icons = createEl('div', 'oc2-lobby__menu-icons');
      for (const token of phase.tokens) {
        const iconEl = createIngredientIconElement(token, 22, 'online-lobby-ing-sprite');
        if (iconEl) {
          icons.append(iconEl);
        }
      }
      group.append(icons);
      strip.append(group);
    }

    return strip;
  }

  private normalizeSeats(): [OnlineLobbySeatViewModel, OnlineLobbySeatViewModel] {
    const provided = this.state.seats ?? [];
    const findSeat = (seat: OnlineSeatNumber): OnlineLobbySeatViewModel =>
      provided.find((item) => item.seat === seat) ?? {
        seat,
        occupied: false,
      };
    return [findSeat(1), findSeat(2)];
  }

  private resolveLocalSeat(
    seats: readonly [OnlineLobbySeatViewModel, OnlineLobbySeatViewModel]
  ): OnlineSeatNumber | undefined {
    if (this.state.localSeat === 1 || this.state.localSeat === 2) {
      return this.state.localSeat;
    }
    const local = seats.find((s) => s.isLocal);
    if (local) return local.seat;
    return this.state.isHost ? 1 : undefined;
  }

  private copyRoomCode(code: string): void {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(code).catch(() => {
        // Fallback/parent handler may still handle copying.
      });
    }
    this.clearLocalCopyTimer();
    this.localCopied = true;
    this.copyTimerId = setTimeout(() => {
      this.copyTimerId = null;
      this.localCopied = false;
      if (!this.disposed && this.state.mode === 'lobby') {
        this.render();
      }
    }, 1800);
    this.render();
  }

  private clearLocalCopyTimer(): void {
    if (this.copyTimerId !== null) {
      clearTimeout(this.copyTimerId);
      this.copyTimerId = null;
    }
    this.localCopied = false;
  }
}
