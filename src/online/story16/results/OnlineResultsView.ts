/**
 * Story 1-6 online two-seat co-op: the end-of-round result screen, driven only by the
 * authoritative server state.
 *
 * - Reuses the existing `Story16RoundEndOverlay` (same dialog, stat boxes, buttons and DEV score
 *   badge as local Story 1-6). No new assets or 3D.
 * - The numbers come from the server's engine snapshot (`Story16RoomSnapshotDto.engine`, or the
 *   tick-merged engine state): shared score, delivered count (`deliveredHistory.length`, the same
 *   rule as `Story16StateEngine.getRoundSummary()`), expired count, TEST flag. The client never
 *   computes or predicts a score.
 * - Stars stay hidden (`stars: null`): no star thresholds are measured (DEV).
 * - One presentation per round: keyed by `matchEpoch` (the room bumps it on every restart). A
 *   reconnect snapshot or a repeated tick carrying the same round and totals causes no DOM write,
 *   no re-focus and no second dialog.
 *
 * Contract for the browser presenter (owner: Story16OnlineStagePresenter):
 *   const view = new OnlineResultsView(overlayRoot, {
 *     onRetryRequested: () => options.onRoundEndRetryRequested?.(),
 *     onLeaveRequested: () => options.onRoundEndLeaveRequested?.(),
 *   });
 *   view.syncFromServer({ roomPhase, matchEpoch, engine, seats }, localSeatId); // every snapshot/tick
 *   view.notifyActionDenied('…');  // retry refused (P2, or host_control_result rejected)
 *   view.dispose();
 * `syncFromServer` mounts on first use and shows/hides by itself; `mount()` / `update()` remain for
 * callers that already derive the summary.
 */
import type { Story16RoundEndView } from '../../../visual/story16/Story16RoundEndOverlay';
import { Story16RoundEndOverlay } from '../../../visual/story16/Story16RoundEndOverlay';
import type { Story16StateSnapshot } from '../../../visual/story16/story-1-6-types';
import type { Story16RoomPhase, Story16SeatDto, Story16SeatId } from '../protocol';

// ───────────────────────────── types ─────────────────────────────

/** Button wiring. Each button fires at most once per shown result until re-armed. */
export interface OnlineResultsCallbacks {
  /** "다시 하기". The app decides who may restart (the room accepts `restart_round` from P1 only). */
  readonly onRetryRequested?: () => void;
  /** "코스 선택". Online: leave the room and return to the lobby. */
  readonly onLeaveRequested?: () => void;
}

/** Authoritative round totals, as the room's engine reports them. */
export interface OnlineResultsViewUpdate {
  readonly score: number;
  readonly deliveredCount: number;
  readonly expiredOrderCount: number;
  /** Rule module is a TEST config: the DEV score badge stays visible. */
  readonly isTestScore: boolean;
  /** Round identity. Online this is the room's `matchEpoch`. */
  readonly roundEndSeq: number;
  /** Optional seat strip (both players' names and connection state). */
  readonly seats?: readonly Story16SeatDto[];
  /** Local seat, for the host-only retry hint. */
  readonly localSeatId?: Story16SeatId | null;
}

/**
 * The part of the server state the result screen needs. Both a full `Story16RoomSnapshotDto` and
 * the presenter's tick-merged state (tick `roomPhase`/`matchEpoch`/`seats` + engine snapshot) fit.
 */
export interface OnlineResultsServerState {
  readonly roomPhase: Story16RoomPhase;
  readonly matchEpoch: number;
  readonly engine: Story16StateSnapshot;
  readonly seats?: readonly Story16SeatDto[];
}

// ───────────────────────────── pure derivation ─────────────────────────────

/**
 * Result-screen payload for the given authoritative state, or `null` while the round is not over
 * (lobby, playing, or no match yet).
 */
export function deriveOnlineRoundResult(
  state: OnlineResultsServerState,
  localSeatId: Story16SeatId | null = null
): OnlineResultsViewUpdate | null {
  if (state.roomPhase === 'LOBBY' || state.engine.phase !== 'ENDED') return null;
  if (!Number.isInteger(state.matchEpoch) || state.matchEpoch <= 0) return null;
  return {
    score: state.engine.score,
    deliveredCount: state.engine.deliveredHistory.length,
    expiredOrderCount: state.engine.expiredOrderCount,
    isTestScore: state.engine.isTestConfigOnly,
    roundEndSeq: state.matchEpoch,
    seats: state.seats,
    localSeatId
  };
}

const PRESENCE_LABEL: Readonly<Record<Story16SeatDto['presence'], string>> = {
  connected: '접속 중',
  provisional: '재접속 대기',
  empty: '빈 좌석'
};

function seatStripText(seats: readonly Story16SeatDto[] | undefined): string {
  if (!seats || seats.length === 0) return '';
  return seats
    .map((s) => {
      const name = s.displayName && s.displayName.trim() !== '' ? s.displayName.trim() : '이름 없음';
      return `${s.seatId} ${name} · ${PRESENCE_LABEL[s.presence] ?? s.presence}`;
    })
    .join('   /   ');
}

function hintText(update: OnlineResultsViewUpdate): string {
  if (update.localSeatId === undefined || update.localSeatId === null) {
    return '두 좌석 공동 결과입니다.';
  }
  if (update.localSeatId !== 'P1') {
    return '두 좌석 공동 결과입니다. 다시 하기는 호스트(P1)가 선택합니다.';
  }
  return '두 좌석 공동 결과입니다. 다시 하기를 누르면 두 좌석 모두 대기실에서 다시 준비합니다.';
}

function signature(update: OnlineResultsViewUpdate): string {
  return [
    update.roundEndSeq,
    update.score,
    update.deliveredCount,
    update.expiredOrderCount,
    update.isTestScore ? 1 : 0,
    update.localSeatId ?? '-',
    seatStripText(update.seats)
  ].join('|');
}

// ───────────────────────────── view ─────────────────────────────

export class OnlineResultsView {
  private readonly mountRoot: HTMLElement;
  /** Layout-neutral host for the overlay's fixed backdrop (no extra box, no second dialog role). */
  private readonly hostEl: HTMLDivElement;
  private readonly infoEl: HTMLDivElement;
  private readonly seatsEl: HTMLDivElement;
  private readonly hintEl: HTMLDivElement;
  private readonly noticeEl: HTMLDivElement;

  private callbacks: OnlineResultsCallbacks;
  private overlay: Story16RoundEndOverlay | null = null;
  private isMounted = false;
  private disposed = false;
  /** False only in the fallback layout, where the strip must follow the dialog's visibility. */
  private infoInDialog = false;

  private lastSignature: string | null = null;
  private lastView: Story16RoundEndView | null = null;
  private lastUpdate: OnlineResultsViewUpdate | null = null;

  public constructor(mountRoot: HTMLElement, callbacks: OnlineResultsCallbacks = {}) {
    this.mountRoot = mountRoot;
    this.callbacks = callbacks;

    this.hostEl = document.createElement('div');
    this.hostEl.dataset.story16OnlineResults = 'true';
    this.hostEl.style.display = 'contents';

    this.infoEl = document.createElement('div');
    this.infoEl.style.cssText = `
      display: flex;
      flex-direction: column;
      gap: 4px;
      padding: 8px 10px;
      border-radius: 10px;
      background: rgba(30, 41, 59, 0.78);
      border: 1px solid rgba(148, 163, 184, 0.45);
      font-size: 12px;
      line-height: 1.4;
      color: #e2e8f0;
      text-align: center;
    `;
    this.seatsEl = document.createElement('div');
    this.seatsEl.style.cssText = 'font-weight: 800; color: #ffffff;';
    this.hintEl = document.createElement('div');
    this.noticeEl = document.createElement('div');
    this.noticeEl.setAttribute('role', 'status');
    this.noticeEl.setAttribute('aria-live', 'polite');
    this.noticeEl.hidden = true;
    this.noticeEl.style.cssText = 'display: none; font-weight: 800; color: #fbbf24;';
    this.infoEl.append(this.seatsEl, this.hintEl, this.noticeEl);
  }

  // ── lifecycle ──

  /** Attach to the mount root. Idempotent; a disposed view stays disposed. */
  public mount(): void {
    if (this.disposed || this.isMounted) return;
    this.isMounted = true;
    this.mountRoot.appendChild(this.hostEl);
    this.overlay = new Story16RoundEndOverlay(this.hostEl, {
      onRetry: () => this.handleRetry(),
      onMenu: () => this.callbacks.onLeaveRequested?.()
    });
    this.attachInfoPanel();
  }

  /** Replace the button wiring (e.g. after the app object is rebuilt). */
  public setCallbacks(callbacks: OnlineResultsCallbacks): void {
    this.callbacks = callbacks;
  }

  /**
   * Show/hide from the authoritative server state. Call it for every applied room snapshot and
   * tick. Returns whether the result screen is visible afterwards.
   */
  public syncFromServer(state: OnlineResultsServerState, localSeatId: Story16SeatId | null = null): boolean {
    if (this.disposed) return false;
    const result = deriveOnlineRoundResult(state, localSeatId);
    if (!result) {
      this.hide();
      return false;
    }
    this.update(result);
    return this.isVisible();
  }

  /**
   * Show the given authoritative totals. A payload identical to the one on screen (same round,
   * same totals, same seats) is ignored, so reconnect snapshots and repeated ticks never re-present.
   */
  public update(payload: OnlineResultsViewUpdate): void {
    if (this.disposed) return;
    if (!this.isMounted) this.mount();
    const overlay = this.overlay;
    if (!overlay) return;

    const sig = signature(payload);
    if (sig === this.lastSignature && overlay.isVisible()) return;

    const roundChanged = this.lastUpdate?.roundEndSeq !== payload.roundEndSeq;
    if (roundChanged) this.setNotice(null);

    const view: Story16RoundEndView = {
      score: payload.score,
      deliveredCount: payload.deliveredCount,
      expiredOrderCount: payload.expiredOrderCount,
      isTestScore: payload.isTestScore,
      stars: null
    };

    this.seatsEl.textContent = seatStripText(payload.seats);
    this.seatsEl.hidden = this.seatsEl.textContent === '';
    this.seatsEl.style.display = this.seatsEl.hidden ? 'none' : 'block';
    this.hintEl.textContent = hintText(payload);

    const sameRoundOnScreen = !roundChanged && overlay.isVisible() && this.lastView !== null;
    const totalsChanged =
      !sameRoundOnScreen ||
      this.lastView?.score !== view.score ||
      this.lastView?.deliveredCount !== view.deliveredCount ||
      this.lastView?.expiredOrderCount !== view.expiredOrderCount ||
      this.lastView?.isTestScore !== view.isTestScore;

    this.lastSignature = sig;
    this.lastUpdate = payload;
    this.lastView = view;

    // Seat-strip-only changes (a seat dropping or returning) update text in place: no re-show,
    // so a pending button press is not re-armed and focus is not moved.
    if (totalsChanged) overlay.show(view);
    if (!this.infoInDialog) this.infoEl.style.display = 'flex';
  }

  /**
   * The retry/leave request was refused (P2 pressed retry, or `host_control_result` came back
   * rejected). Shows the reason and re-arms the buttons without changing the totals.
   */
  public notifyActionDenied(message: string): void {
    if (this.disposed || !this.overlay || !this.lastView) return;
    this.setNotice(message);
    this.overlay.show(this.lastView);
  }

  public isVisible(): boolean {
    return !this.disposed && (this.overlay?.isVisible() ?? false);
  }

  /** Hide without disposing; the next round end shows again. */
  public hide(): void {
    if (this.disposed) return;
    this.overlay?.hide();
    if (!this.infoInDialog) this.infoEl.style.display = 'none';
    this.lastSignature = null;
    this.lastView = null;
    this.lastUpdate = null;
    this.setNotice(null);
  }

  /** Remove listeners and DOM. Safe to call more than once. */
  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.isMounted = false;
    this.overlay?.dispose();
    this.overlay = null;
    this.infoEl.remove();
    this.hostEl.remove();
    this.lastSignature = null;
    this.lastView = null;
    this.lastUpdate = null;
  }

  // ── helpers ──

  private handleRetry(): void {
    this.callbacks.onRetryRequested?.();
    // A non-host press is refused by the room; re-arm locally so the dialog does not go dead even
    // if the app gives no denial feedback.
    const local = this.lastUpdate?.localSeatId;
    if (local !== undefined && local !== null && local !== 'P1' && !this.disposed) {
      this.notifyActionDenied('다시 하기는 호스트(P1)만 요청할 수 있습니다. P1의 선택을 기다리는 중입니다.');
    }
  }

  private setNotice(message: string | null): void {
    const text = message?.trim() ?? '';
    this.noticeEl.textContent = text;
    this.noticeEl.hidden = text === '';
    this.noticeEl.style.display = text === '' ? 'none' : 'block';
  }

  /**
   * Put the seat/hint strip inside the existing dialog, above its buttons. Falls back to a fixed
   * strip under the dialog if the overlay's DOM ever changes shape.
   */
  private attachInfoPanel(): void {
    const dialog = this.hostEl.querySelector<HTMLElement>('[role="dialog"]');
    const actions = dialog?.lastElementChild ?? null;
    if (dialog && actions) {
      dialog.insertBefore(this.infoEl, actions);
      this.infoInDialog = true;
      return;
    }
    this.infoEl.style.position = 'fixed';
    this.infoEl.style.left = '50%';
    this.infoEl.style.bottom = '16px';
    this.infoEl.style.transform = 'translateX(-50%)';
    this.infoEl.style.zIndex = '61';
    this.infoEl.style.maxWidth = 'calc(100vw - 32px)';
    this.infoEl.style.display = 'none';
    this.hostEl.appendChild(this.infoEl);
  }
}
