import type {
  Story16HeldItem,
  Story16OrderCard,
  Story16PreparedIngredientId,
  Story16StageId,
  Story16StateSnapshot,
  Story16StationSpec
} from './story-1-6-types';

export interface Story16HudCallbacks {
  readonly onStartCountdown: () => void;
  readonly onTransitionStage: (stage: Story16StageId) => void;
  readonly onResetPreset: (
    preset: 'salads_3' | 'ps4_163232' | 'ps4_163240' | 'coexistence_163254'
  ) => void;
  readonly onEnsureSushiCoexistence: () => void;
  readonly onQuickInteract: () => void;
  readonly onQuickChop: () => void;
  readonly onToggleWashMode: () => void;
  readonly onToggleTouchPad: () => void;
  readonly onToggleQualityTier: () => void;
  readonly onRunAutoVerify: () => void;
  /** Local single-play pause (P). Optional so older hosts keep working. */
  readonly onTogglePause?: () => void;
}

const INGREDIENT_BADGE: Readonly<
  Record<Story16PreparedIngredientId, { readonly shortKo: string; readonly bg: string; readonly fg: string }>
> = {
  lettuce: { shortKo: '양상추', bg: '#16a34a', fg: '#ffffff' },
  tomato: { shortKo: '토마토', bg: '#dc2626', fg: '#ffffff' },
  cucumber: { shortKo: '오이', bg: '#059669', fg: '#ffffff' },
  nori: { shortKo: '김', bg: '#1e293b', fg: '#e2e8f0' },
  cooked_rice: { shortKo: '익힌밥🍲', bg: '#f8fafc', fg: '#0f172a' }
};

/** Serve score popup lifetime (ms), counted in render() calls — no setTimeout. */
const SCORE_POPUP_MS = 900;
/** Popup sits this far above the score card's bottom safe margin (card ≈ 56px tall + gap; above the context prompt). */
const SCORE_POPUP_OFFSET_PX = 100;

/** Order bar shows at most this many tickets at once (live first, then failed); the rest become "+N". */
const STORY16_MAX_VISIBLE_TICKETS = 5;

/** Remaining-time thresholds (seconds) for the timer warning states. */
export const STORY16_TIMER_WARN_SECONDS = 30;
export const STORY16_TIMER_CRITICAL_SECONDS = 10;
/**
 * Per-order expiry thresholds (seconds left on the order). Fixed seconds, NOT a ratio of the order
 * lifetime: a lifetime shorter than CRITICAL simply shows critical from the start.
 */
export const STORY16_ORDER_URGENT_SECONDS = 10;
export const STORY16_ORDER_CRITICAL_SECONDS = 4;
/** Wide screens open the developer panel by default; phones keep it collapsed. */
const DEV_PANEL_OPEN_MIN_WIDTH = 900;

/**
 * Order ticket display state: `ready` / `failed` come straight from the engine's
 * `Story16OrderCard.lifecycle` (`ready` / `expired`); `progress` is the HUD's shade for a waiting
 * order whose plate is partly filled.
 */
export type Story16TicketState = 'waiting' | 'progress' | 'ready' | 'failed';

const HUD_STYLE = `
#story16-hud-root {
  position: fixed;
  left: 0;
  top: 0;
  width: 100%;
  height: 100vh;
  height: 100dvh;
  pointer-events: none;
  z-index: 40;
  overflow: hidden;
  font-family: "Segoe UI", system-ui, -apple-system, sans-serif;
}
#story16-hud-root .s16-sr-only {
  position: absolute; width: 1px; height: 1px; margin: -1px; padding: 0;
  overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; border: 0;
}
#story16-hud-root .s16-orders {
  position: fixed;
  top: calc(10px + env(safe-area-inset-top, 0px));
  left: calc(10px + env(safe-area-inset-left, 0px));
  display: flex; gap: 8px; flex-wrap: wrap;
  max-width: min(720px, calc(100vw - 20px - env(safe-area-inset-left, 0px) - env(safe-area-inset-right, 0px)));
  pointer-events: none;
}
#story16-hud-root .s16-ticket {
  box-sizing: border-box; width: 118px;
  background: rgba(248, 250, 252, 0.96);
  border: 2px solid #cbd5e1; border-top-width: 6px; border-top-color: #94a3b8;
  border-radius: 8px; padding: 6px; color: #0f172a;
  box-shadow: 0 4px 12px rgba(0,0,0,0.28);
  display: flex; flex-direction: column; gap: 4px;
}
#story16-hud-root .s16-ticket__head {
  font-size: 10px; color: #475569; font-weight: 700; display: flex; justify-content: space-between;
}
#story16-hud-root .s16-ticket__title { font-size: 11.5px; font-weight: 800; line-height: 1.2; min-height: 26px; }
#story16-hud-root .s16-ticket__ings { display: flex; flex-wrap: wrap; gap: 3px; }
#story16-hud-root .s16-ing {
  font-size: 9.5px; font-weight: 700; padding: 1px 4px; border-radius: 4px;
  border: 1px dashed currentColor; opacity: 0.55;
}
#story16-hud-root .s16-ing--done { border-style: solid; opacity: 1; }
#story16-hud-root .s16-ticket__status {
  display: flex; align-items: center; gap: 4px;
  font-size: 10px; font-weight: 800; border-radius: 4px; padding: 2px 4px;
  background: #e2e8f0; color: #334155;
}
#story16-hud-root .s16-ticket__icon { font-size: 11px; line-height: 1; }
#story16-hud-root .s16-ticket--progress { border-top-color: #f59e0b; }
#story16-hud-root .s16-ticket--progress .s16-ticket__status { background: #fef3c7; color: #92400e; }
#story16-hud-root .s16-ticket--ready { border-color: #16a34a; border-top-color: #16a34a; border-style: solid; }
#story16-hud-root .s16-ticket--ready .s16-ticket__status { background: #16a34a; color: #ffffff; }
#story16-hud-root .s16-ticket--failed { border-color: #dc2626; border-top-color: #dc2626; border-style: dashed; }
#story16-hud-root .s16-ticket--failed .s16-ticket__status { background: #dc2626; color: #ffffff; }
/* Expiry urgency: separate axis (data-urgency) on waiting / progress tickets only. Existing tokens,
   told apart by border weight, background brightness and the remaining-time bar colour. */
/* Remaining order lifetime: a thin bar under the ticket (no seconds text, as in the original). */
#story16-hud-root .s16-ticket__bar {
  height: 3px; border-radius: 2px; overflow: hidden;
  background: #e2e8f0;
}
#story16-hud-root .s16-ticket__bar[hidden] { display: none; }
#story16-hud-root .s16-ticket__bar-fill {
  height: 100%; width: 100%; border-radius: 2px;
  background: #94a3b8;
  transition: width 0.3s linear;
}
#story16-hud-root .s16-ticket[data-urgency="urgent"] {
  border-width: 3px; border-top-width: 7px; border-top-color: #f59e0b;
}
#story16-hud-root .s16-ticket[data-urgency="urgent"] .s16-ticket__bar-fill { background: #f59e0b; }
#story16-hud-root .s16-ticket[data-urgency="critical"] {
  border-width: 3px; border-top-width: 8px; border-color: #dc2626; background: #ffffff;
}
#story16-hud-root .s16-ticket[data-urgency="critical"] .s16-ticket__bar-fill { background: #dc2626; }
@media (prefers-reduced-motion: reduce) {
  #story16-hud-root .s16-ticket__bar-fill { transition: none; }
}
/* "+N" chip after the visible tickets (tickets not drawn: the bar shows at most 5). */
#story16-hud-root .s16-orders__more {
  align-self: flex-start; box-sizing: border-box;
  min-width: 34px; padding: 6px 8px; border-radius: 8px;
  background: rgba(30, 58, 95, 0.92); border: 2px solid #93c5fd; color: #ffffff;
  font-size: 12px; font-weight: 800; line-height: 1.2; text-align: center;
  box-shadow: 0 4px 12px rgba(0,0,0,0.28);
  pointer-events: none;
}
#story16-hud-root .s16-orders__empty {
  padding: 8px 14px; border-radius: 8px; background: rgba(22,163,74,0.92);
  color: #fff; font-weight: 700; font-size: 12px;
}
#story16-hud-root .s16-order-failed-banner {
  position: fixed;
  /* Centre band: the order tickets own the top edge and the score/timer/prompt own the bottom,
     so a transient failure toast sits between them instead of covering either. */
  top: 32vh;
  left: 50%;
  transform: translateX(-50%);
  z-index: 50;
  pointer-events: none;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 16px;
  border-radius: 8px;
  background: rgba(220, 38, 38, 0.92);
  color: #ffffff;
  font-size: 15px;
  font-weight: 800;
  max-width: calc(100vw - 24px - env(safe-area-inset-left, 0px) - env(safe-area-inset-right, 0px));
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  box-shadow: 0 6px 20px rgba(220, 38, 38, 0.55);
  animation: s16-order-failed-pop 0.18s ease-out both;
}
@keyframes s16-order-failed-pop {
  0% { opacity: 0; transform: translateX(-50%) translateY(-8px); }
  100% { opacity: 1; transform: translateX(-50%) translateY(0); }
}
@media (prefers-reduced-motion: reduce) {
  #story16-hud-root .s16-order-failed-banner { animation: none; }
}
#story16-hud-root .s16-score, #story16-hud-root .s16-timer {
  position: fixed;
  bottom: calc(14px + env(safe-area-inset-bottom, 0px));
  box-sizing: border-box; padding: 8px 14px; border-radius: 10px;
  background: rgba(30, 58, 95, 0.92); border: 2px solid #93c5fd; color: #ffffff;
  box-shadow: 0 6px 18px rgba(0,0,0,0.4);
}
#story16-hud-root .s16-score {
  left: calc(14px + env(safe-area-inset-left, 0px));
  display: flex; align-items: center; gap: 10px;
}
/* Score value + tip multiplier badge on one line (badge hidden at x1; no animation). */
#story16-hud-root .s16-score__row { display: flex; align-items: baseline; gap: 6px; min-width: 0; }
#story16-hud-root .s16-score__tip {
  flex: 0 1 auto; min-width: 0;
  font-size: 12px; font-weight: 800; color: #fde68a;
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}
#story16-hud-root .s16-score__tip[hidden] { display: none; }
#story16-hud-root .s16-timer {
  right: calc(14px + env(safe-area-inset-right, 0px));
  min-width: 150px; text-align: center;
}
#story16-hud-root .s16-timer__label { margin-top: 3px; font-size: 9.5px; color: #cbd5e1; }
#story16-hud-root .s16-timer--warn { border-color: #facc15; background: rgba(113, 63, 18, 0.94); }
#story16-hud-root .s16-timer--critical {
  border-color: #ef4444; background: rgba(127, 29, 29, 0.95);
  animation: s16-timer-blink 0.9s steps(2, start) infinite;
}
@keyframes s16-timer-blink { to { border-color: #fecaca; box-shadow: 0 0 0 4px rgba(239, 68, 68, 0.45); } }
@media (prefers-reduced-motion: reduce) {
  #story16-hud-root .s16-timer--critical { animation: none; }
}
#story16-hud-root .s16-ready {
  position: fixed; top: 50%; left: 50%; transform: translate(-50%, -50%);
  pointer-events: auto; display: flex; flex-direction: column; align-items: center; gap: 10px;
  box-sizing: border-box; max-width: calc(100vw - 24px);
  padding: 20px 30px; border-radius: 16px; background: rgba(15, 23, 42, 0.9);
  border: 3px solid #f97316; color: #ffffff; box-shadow: 0 18px 40px rgba(0,0,0,0.55); text-align: center;
}
#story16-hud-root .s16-dev {
  position: fixed;
  top: calc(10px + env(safe-area-inset-top, 0px));
  right: calc(10px + env(safe-area-inset-right, 0px));
  box-sizing: border-box;
  width: min(325px, calc(100vw - 20px - env(safe-area-inset-left, 0px) - env(safe-area-inset-right, 0px)));
  max-height: calc(100vh - 140px);
  max-height: calc(100dvh - 140px);
  overflow-y: auto;
  pointer-events: auto;
  background: rgba(15, 23, 42, 0.88); color: #f8fafc;
  border: 1px solid rgba(148, 163, 184, 0.35); border-radius: 10px; padding: 8px 10px;
  font-size: 11.5px; backdrop-filter: blur(8px);
}
#story16-hud-root .s16-dev:not([open]) { width: auto; }
#story16-hud-root .s16-dev > summary { cursor: pointer; font-weight: 800; min-height: 24px; line-height: 24px; }
#story16-hud-root .s16-dev__body { display: flex; flex-direction: column; gap: 7px; margin-top: 6px; }
#story16-hud-root .s16-btn {
  padding: 5px 8px; border-radius: 6px; border: 1px solid rgba(148,163,184,0.45);
  background: #1e293b; color: #f8fafc; font-size: 11px; cursor: pointer;
}
/* Keyboard focus ring on every interactive HUD element (buttons + the dev panel summary);
   :focus-visible keeps it off for mouse clicks. */
#story16-hud-root .s16-btn:focus-visible,
#story16-hud-root .s16-dev > summary:focus-visible { outline: 3px solid #facc15; outline-offset: 2px; }
#story16-hud-root .s16-btn:focus:not(:focus-visible),
#story16-hud-root .s16-dev > summary:focus:not(:focus-visible) { outline: none; }
#story16-hud-root .s16-btn[aria-pressed="true"] { box-shadow: inset 0 0 0 2px #93c5fd; }
@media (pointer: coarse) {
  #story16-hud-root .s16-btn { min-height: 44px; }
  #story16-hud-root .s16-dev > summary { min-height: 44px; line-height: 44px; }
}
/* Phones (390x844 portrait): smaller tickets so the queue never pushes past the viewport. */
@media (max-width: 600px) {
  #story16-hud-root .s16-orders { gap: 5px; }
  #story16-hud-root .s16-ticket { width: 92px; padding: 4px; }
  #story16-hud-root .s16-ticket__title { font-size: 10.5px; min-height: 0; }
  #story16-hud-root .s16-orders__more { min-width: 30px; padding: 4px 6px; font-size: 11px; }
  #story16-hud-root .s16-timer { min-width: 112px; padding: 6px 10px; }
  #story16-hud-root .s16-score { padding: 6px 10px; }
  /* Narrow screens: the score card (coin + value + TEST note) and the timer card are both
     bottom-anchored and content-sized, so on <=600px widths they grow into each other
     (score ~224px + timer ~154px + margins exceed the viewport). Cap both so they can
     never meet: the timer keeps <=150px (its label ellipsizes) and the score card gets
     the remaining width (its note ellipsizes; the TEST warning leads the note, so it
     stays visible). */
  #story16-hud-root .s16-timer { max-width: 150px; }
  #story16-hud-root .s16-timer__label { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  #story16-hud-root .s16-score {
    max-width: calc(100vw - 192px - env(safe-area-inset-left, 0px) - env(safe-area-inset-right, 0px));
  }
  #story16-hud-root .s16-dev { top: auto; bottom: calc(80px + env(safe-area-inset-bottom, 0px)); }
}
/* Phones in landscape (844x390): keep the HUD in thin bands at the edges. */
@media (max-height: 460px) {
  #story16-hud-root .s16-ticket { width: 96px; padding: 4px; }
  #story16-hud-root .s16-ticket__title { min-height: 0; }
  #story16-hud-root .s16-orders { max-width: calc(60vw - 20px); }
  /* Landscape phones: a 5th ticket (dev fill cap 5) narrows all five to stay on one row
     (5 × 90 + 4 × 8 = 482px ≤ 60vw − 20 at 844px); 4 or fewer keep the 96px layout. */
  #story16-hud-root .s16-orders:has(> .s16-ticket:nth-child(5)) .s16-ticket { width: 90px; }
  #story16-hud-root .s16-timer { min-width: 110px; padding: 5px 10px; }
  #story16-hud-root .s16-dev { max-height: calc(100vh - 90px); max-height: calc(100dvh - 90px); }
}
/* Nearest-station context prompt (bottom centre, above the score / timer cards). */
#story16-hud-root .s16-prompt {
  position: fixed;
  left: 50%;
  bottom: calc(78px + env(safe-area-inset-bottom, 0px));
  transform: translateX(-50%);
  box-sizing: border-box;
  max-width: calc(100vw - 24px - env(safe-area-inset-left, 0px) - env(safe-area-inset-right, 0px));
  padding: 6px 14px;
  border-radius: 10px;
  background: rgba(30, 58, 95, 0.92);
  border: 2px solid #93c5fd;
  color: #ffffff;
  font-size: 14px;
  font-weight: 800;
  line-height: 1.3;
  text-align: center;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  box-shadow: 0 6px 18px rgba(0,0,0,0.4);
  pointer-events: none;
}
#story16-hud-root .s16-prompt[hidden] { display: none; }
#story16-hud-root .s16-prompt__key { color: #fde68a; }
@media (max-width: 600px) {
  #story16-hud-root .s16-prompt { font-size: 12.5px; padding: 5px 10px; }
}
/* Serve score popup (+N): above the score card, score-card tokens, visual only. */
#story16-hud-root .s16-score-pop {
  position: fixed;
  left: calc(14px + env(safe-area-inset-left, 0px));
  box-sizing: border-box;
  max-width: calc(100vw - 28px - env(safe-area-inset-left, 0px) - env(safe-area-inset-right, 0px));
  padding: 4px 12px;
  border-radius: 10px;
  background: rgba(30, 58, 95, 0.92);
  border: 2px solid #93c5fd;
  color: #fde68a;
  font-size: 20px;
  font-weight: 900;
  line-height: 1.1;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  box-shadow: 0 6px 18px rgba(0,0,0,0.4);
  pointer-events: none;
  animation: s16-score-pop 0.9s ease-out both;
}
@keyframes s16-score-pop {
  0% { transform: translateY(8px) scale(0.85); opacity: 0; }
  15% { transform: translateY(0) scale(1.08); opacity: 1; }
  30% { transform: translateY(0) scale(1); opacity: 1; }
  100% { transform: translateY(-14px) scale(1); opacity: 0.85; }
}
@media (prefers-reduced-motion: reduce) {
  #story16-hud-root .s16-score-pop { animation: none; }
}
@media (max-width: 600px) {
  #story16-hud-root .s16-score-pop { font-size: 16px; padding: 3px 9px; }
}
/* First-run controls guide (READY, shown once). */
#story16-hud-root .s16-guide {
  position: fixed;
  left: 0;
  top: 0;
  width: 100%;
  height: 100vh;
  height: 100dvh;
  box-sizing: border-box;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: max(16px, env(safe-area-inset-top, 0px)) max(16px, env(safe-area-inset-right, 0px))
    max(16px, env(safe-area-inset-bottom, 0px)) max(16px, env(safe-area-inset-left, 0px));
  background: rgba(2, 6, 23, 0.6);
  pointer-events: auto;
  z-index: 2;
}
#story16-hud-root .s16-guide__card {
  box-sizing: border-box;
  width: min(420px, 100%);
  max-height: 100%;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 20px;
  border-radius: 16px;
  background: rgba(15, 23, 42, 0.96);
  border: 3px solid #f97316;
  color: #f8fafc;
  box-shadow: 0 18px 40px rgba(0, 0, 0, 0.55);
}
#story16-hud-root .s16-guide__title { margin: 0; font-size: 22px; font-weight: 900; text-align: center; }
#story16-hud-root .s16-guide__list {
  margin: 0; padding: 0; list-style: none;
  display: grid; grid-template-columns: minmax(0, 1fr); gap: 8px;
}
#story16-hud-root .s16-guide__item {
  display: flex; align-items: center; gap: 10px;
  padding: 8px 10px; border-radius: 10px; background: rgba(30, 58, 95, 0.6);
}
#story16-hud-root .s16-guide__keys {
  flex: 0 0 auto; min-width: 92px; font-weight: 900; font-size: 13px; color: #fde68a;
}
#story16-hud-root .s16-guide__desc { font-size: 14px; font-weight: 700; }
#story16-hud-root .s16-guide__actions { display: flex; flex-wrap: wrap; gap: 10px; }
#story16-hud-root .s16-guide__btn {
  flex: 1 1 120px; min-height: 44px; min-width: 44px; padding: 8px 14px;
  border-radius: 10px; border: 2px solid #86efac; background: #16a34a;
  color: #ffffff; font-size: 15px; font-weight: 900; cursor: pointer;
}
#story16-hud-root .s16-guide__btn--secondary { border-color: #93c5fd; background: #1e293b; font-size: 14px; }
#story16-hud-root .s16-guide__btn:focus-visible { outline: 3px solid #facc15; outline-offset: 2px; }
#story16-hud-root .s16-guide__btn:focus:not(:focus-visible) { outline: none; }
@media (max-height: 460px) {
  #story16-hud-root .s16-guide__card { padding: 12px 16px; gap: 8px; }
  #story16-hud-root .s16-guide__title { font-size: 18px; }
  #story16-hud-root .s16-guide__list { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px; }
  #story16-hud-root .s16-guide__item { padding: 6px 8px; }
  #story16-hud-root .s16-guide__keys { min-width: 0; }
}
`;

/**
 * Key labels for the context prompt. Story 1-6 keyboard bindings: interact = Space (or E),
 * chop / wash = C (or F) — `src/visual/input/KeyboardInput.ts` (`case 'Space'` / `case 'KeyC'`).
 */
const PROMPT_KEY_INTERACT = 'Space';
const PROMPT_KEY_CHOP = 'C';

interface StationPromptAction {
  readonly label: string;
  readonly key: string | null;
}

/**
 * "밥 조리 중… NN%": NN = floor(elapsedSec / durationSec × 100) clamped to 0..100. Without a usable
 * duration (≤ 0 / non-finite) or elapsed time, the percent is left out ("밥 조리 중…").
 */
function cookingProgressLabel(elapsedSec: number, durationSec: number): string {
  if (!Number.isFinite(durationSec) || durationSec <= 0 || !Number.isFinite(elapsedSec)) return '밥 조리 중…';
  const percent = Math.max(0, Math.min(100, Math.floor((elapsedSec / durationSec) * 100)));
  return `밥 조리 중… ${percent}%`;
}

/** Raw ingredients the board can chop (engine `rawAfterChop`). */
const CHOPPABLE_RAW = new Set(['lettuce_whole', 'tomato_whole', 'cucumber_whole']);

/**
 * Up to two actions the player can take at `station` right now, derived from the same branches the
 * engine runs on interact (Space) / chop (C). Empty when nothing applies (prompt hidden).
 */
function stationPromptActions(snap: Story16StateSnapshot, station: Story16StationSpec): StationPromptAction[] {
  const held = snap.heldItem;
  const state = snap.stations.find((s) => s.stationId === station.stationId) ?? null;
  const surface = state?.itemOnSurface ?? null;
  const cooking = state?.cookingState ?? null;
  const out: StationPromptAction[] = [];
  const interact = (label: string): void => {
    out.push({ label, key: PROMPT_KEY_INTERACT });
  };
  const chop = (label: string): void => {
    out.push({ label, key: PROMPT_KEY_CHOP });
  };

  switch (station.kind) {
    case 'trash':
      if (held) interact(held.kind === 'plate' ? '접시 비우기' : '버리기');
      break;
    case 'service_pass':
      if (held?.kind === 'plate' && held.ingredients.length > 0) interact('서빙');
      break;
    case 'crate':
      if (!held && station.crateIngredient) interact('재료 꺼내기');
      break;
    case 'stove_pot':
      // Cooking in progress: the only line (nothing else can be done at the pot until it is ready).
      if (cooking && !cooking.ready) {
        return [{ label: cookingProgressLabel(cooking.elapsedSec, cooking.durationSec), key: null }];
      }
      if (held?.kind === 'raw' && held.ingredient === 'rice_raw' && !cooking) interact('밥 조리 시작');
      else if (cooking?.ready && (!held || (held.kind === 'plate' && !held.ingredients.includes('cooked_rice')))) {
        interact('밥 담기');
      }
      break;
    case 'chopping_board':
      if (!surface && held?.kind === 'raw' && CHOPPABLE_RAW.has(held.ingredient)) {
        interact('도마에 올리기');
      } else if (surface?.kind === 'raw') {
        chop('썰기');
        if (!held && surface.chopCount === 0) interact('집기');
      } else if (surface?.kind === 'prepared') {
        if (!held) interact('집기');
        else if (held.kind === 'plate' && !held.ingredients.includes(surface.ingredient)) interact('접시에 담기');
      }
      break;
    case 'counter':
    case 'plate_spawn':
    case 'plate_return':
    case 'sink':
      if (station.kind === 'sink' && surface?.kind === 'dirty_plate') {
        chop('설거지');
      }
      if (station.kind === 'sink' && held?.kind === 'dirty_plate' && !surface) {
        interact('싱크대에 넣기');
      } else if (held?.kind === 'prepared' && surface?.kind === 'plate' && !surface.ingredients.includes(held.ingredient)) {
        interact('접시에 담기');
      } else if (held?.kind === 'plate' && surface?.kind === 'prepared' && !held.ingredients.includes(surface.ingredient)) {
        interact('접시에 담기');
      } else if (!held && surface) {
        if (surface.kind === 'dirty_plate') {
          if (surface.washCount === 0) interact('접시 집기');
        } else if (surface.kind === 'plate') {
          interact('접시 집기');
        } else if (surface.kind === 'prepared') {
          interact('집기');
        }
      } else if (held && !surface && held.kind !== 'raw') {
        interact('내려놓기');
      }
      break;
    default:
      break;
  }
  return out.slice(0, 2);
}

/** One row of the first-run controls guide. */
const FIRST_RUN_GUIDE_ROWS: readonly { readonly keys: string; readonly desc: string }[] = [
  { keys: 'WASD · 방향키', desc: '이동' },
  { keys: 'Space', desc: '집기 · 놓기 (재료 · 접시)' },
  { keys: 'C (도마 앞)', desc: '썰기 — 3번 누르면 손질 끝' },
  { keys: 'Space (배식대)', desc: '완성 접시 서빙' }
];

function multisetCount(items: readonly string[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const item of items) counts.set(item, (counts.get(item) ?? 0) + 1);
  return counts;
}

/** Plates currently assembled anywhere (chef hands + station surfaces). */
function collectPlates(snap: Story16StateSnapshot): (readonly Story16PreparedIngredientId[])[] {
  const plates: (readonly Story16PreparedIngredientId[])[] = [];
  const pushHeld = (item: Story16HeldItem | null | undefined): void => {
    if (item && item.kind === 'plate') plates.push(item.ingredients);
  };
  pushHeld(snap.heldItem);
  for (const item of Object.values(snap.heldItemsByActor)) pushHeld(item);
  for (const station of snap.stations) {
    const surface = station.itemOnSurface;
    if (surface && surface.kind === 'plate') plates.push(surface.ingredients);
  }
  return plates;
}

/**
 * Best progress of an order over the existing plates: a plate counts only when everything on it
 * belongs to the recipe (no extra / wrong ingredient). Returns the per-ingredient filled flags.
 */
function orderProgress(
  card: Story16OrderCard,
  plates: readonly (readonly Story16PreparedIngredientId[])[]
): { readonly filled: readonly boolean[]; readonly complete: boolean } {
  let best: boolean[] = card.requiredIngredients.map(() => false);
  let bestCount = 0;
  let complete = false;
  for (const plate of plates) {
    if (plate.length === 0) continue;
    const need = multisetCount(card.requiredIngredients);
    let fits = true;
    for (const ing of plate) {
      const left = need.get(ing) ?? 0;
      if (left <= 0) {
        fits = false;
        break;
      }
      need.set(ing, left - 1);
    }
    if (!fits) continue;
    const have = multisetCount(plate);
    const filled = card.requiredIngredients.map((ing) => {
      const left = have.get(ing) ?? 0;
      if (left <= 0) return false;
      have.set(ing, left - 1);
      return true;
    });
    const count = filled.filter(Boolean).length;
    if (count > bestCount) {
      best = filled;
      bestCount = count;
    }
    if (plate.length === card.requiredIngredients.length) complete = true;
  }
  return { filled: best, complete };
}

/** Reused DOM of one order ticket plus the last values written into it. */
interface TicketView {
  readonly el: HTMLDivElement;
  readonly recipeKey: string;
  readonly pills: readonly HTMLSpanElement[];
  readonly iconEl: HTMLSpanElement;
  readonly textEl: HTMLSpanElement;
  /** Remaining-lifetime bar (track) under the ticket; shown only when the rules give orders a lifetime. */
  readonly barEl: HTMLDivElement;
  readonly barFillEl: HTMLDivElement;
  lastState: Story16TicketState | null;
  lastUrgency: Story16TicketUrgency;
  /** Last written fill width in whole percent (-1 = hidden), so the bar is written only on change. */
  lastBarPercent: number;
  lastFilled: readonly boolean[];
  lastStatusText: string;
  lastAriaLabel: string;
}

/** Expiry urgency axis, independent of the 4 ticket states (ready / failed suppress it). */
type Story16TicketUrgency = 'none' | 'urgent' | 'critical';

function ticketUrgency(state: Story16TicketState, secondsLeft: number | null): Story16TicketUrgency {
  if (secondsLeft === null || state === 'ready' || state === 'failed') return 'none';
  if (secondsLeft <= STORY16_ORDER_CRITICAL_SECONDS) return 'critical';
  if (secondsLeft <= STORY16_ORDER_URGENT_SECONDS) return 'urgent';
  return 'none';
}

function createTicketView(card: Story16OrderCard, recipeKey: string): TicketView {
  const el = document.createElement('div');
  el.className = 's16-ticket';
  el.dataset.orderId = card.orderId;
  el.dataset.recipeKind = card.recipeKind;
  el.setAttribute('role', 'group');

  const head = document.createElement('div');
  head.className = 's16-ticket__head';
  const idEl = document.createElement('span');
  idEl.textContent = card.orderId;
  const testEl = document.createElement('span');
  testEl.textContent = 'TEST';
  head.append(idEl, testEl);

  const title = document.createElement('div');
  title.className = 's16-ticket__title';
  title.textContent = card.labelKo;

  const ingRow = document.createElement('div');
  ingRow.className = 's16-ticket__ings';
  const pills = card.requiredIngredients.map((ing) => {
    const b = INGREDIENT_BADGE[ing];
    const pill = document.createElement('span');
    pill.className = 's16-ing';
    pill.textContent = b.shortKo;
    pill.style.background = b.bg;
    pill.style.color = b.fg;
    ingRow.appendChild(pill);
    return pill;
  });

  const status = document.createElement('div');
  status.className = 's16-ticket__status';
  const iconEl = document.createElement('span');
  iconEl.className = 's16-ticket__icon';
  iconEl.setAttribute('aria-hidden', 'true');
  const textEl = document.createElement('span');
  status.append(iconEl, textEl);

  // Visual only (the accessible name stays "title · status"): thin remaining-lifetime bar.
  const barEl = document.createElement('div');
  barEl.className = 's16-ticket__bar';
  barEl.setAttribute('aria-hidden', 'true');
  barEl.hidden = true;
  const barFillEl = document.createElement('div');
  barFillEl.className = 's16-ticket__bar-fill';
  barEl.appendChild(barFillEl);

  el.append(head, title, ingRow, status, barEl);
  return {
    el,
    recipeKey,
    pills,
    iconEl,
    textEl,
    barEl,
    barFillEl,
    lastState: null,
    lastUrgency: 'none',
    lastBarPercent: -1,
    lastFilled: card.requiredIngredients.map(() => false),
    lastStatusText: '',
    lastAriaLabel: ''
  };
}

/** Writes only what changed: state class + data-ticket-state, filled pills, status text, aria-label. */
function updateTicketView(
  view: TicketView,
  card: Story16OrderCard,
  filled: readonly boolean[],
  filledCount: number,
  state: Story16TicketState,
  secondsLeft: number | null,
  remainingRatio: number | null
): void {
  if (state !== view.lastState) {
    view.el.className = `s16-ticket s16-ticket--${state}`;
    view.el.dataset.ticketState = state;
    const icon = state === 'ready' ? '✓' : state === 'failed' ? '✕' : state === 'progress' ? '◐' : '○';
    view.iconEl.textContent = icon;
    view.lastState = state;
  }
  card.requiredIngredients.forEach((ing, index) => {
    const done = filled[index] === true;
    if (done === view.lastFilled[index]) return;
    const pill = view.pills[index];
    if (!pill) return;
    const shortKo = INGREDIENT_BADGE[ing].shortKo;
    pill.className = done ? 's16-ing s16-ing--done' : 's16-ing';
    pill.textContent = done ? `✓${shortKo}` : shortKo;
  });
  view.lastFilled = filled.slice();
  const total = card.requiredIngredients.length;
  const statusText =
    state === 'ready'
      ? '서빙 가능'
      : state === 'failed'
        ? '실패 · 시간 초과'
        : state === 'progress'
          ? `담는 중 ${filledCount}/${total}`
          : `대기 0/${total}`;
  if (statusText !== view.lastStatusText) {
    view.textEl.textContent = statusText;
    view.lastStatusText = statusText;
  }
  const urgency = ticketUrgency(state, secondsLeft);
  if (urgency !== view.lastUrgency) {
    if (urgency === 'none') delete view.el.dataset.urgency;
    else view.el.dataset.urgency = urgency;
    view.lastUrgency = urgency;
  }
  // Lifetime bar: hidden without a lifetime and on failed tickets (expiry restarts their clock).
  // Width is quantised to whole percent so it is written only when it visibly changes.
  const barPercent =
    remainingRatio === null || state === 'failed' ? -1 : Math.round(Math.max(0, Math.min(1, remainingRatio)) * 100);
  if (barPercent !== view.lastBarPercent) {
    if (barPercent < 0) {
      view.barEl.hidden = true;
    } else {
      view.barFillEl.style.width = `${barPercent}%`;
      view.barEl.hidden = false;
    }
    view.lastBarPercent = barPercent;
  }
  const ariaLabel = `${card.labelKo} · ${statusText}`;
  if (ariaLabel !== view.lastAriaLabel) {
    view.el.setAttribute('aria-label', ariaLabel);
    view.lastAriaLabel = ariaLabel;
  }
}

/**
 * Story 1-6 Gameplay HUD matching PS4 & Solo reference frames:
 * - Top-Left: Active order tickets (salads + cucumber sushi coexistence) with state —
 *   waiting / in progress (n/m on a plate) / ready to serve / failed (expired) — shown by colour,
 *   border style, icon and text together.
 * - Bottom-Left: Coin score + explicit `[TEST 설정 · 산식 UNMEASURED]` marker
 * - Bottom-Right: Remaining time clock with warn / critical states (blink stops for reduced motion)
 * - Center (when READY): `READY?` banner with start trigger button / Enter shortcut
 * - Top-Right: collapsible developer / stage transition panel (collapsed on phones)
 * Styles are injected once inside the HUD root (scoped to `#story16-hud-root`).
 */
export class Story16HudOverlay {
  private readonly root: HTMLDivElement;
  private readonly ordersBarEl: HTMLDivElement;
  private readonly scoreCardEl: HTMLDivElement;
  private readonly timerCardEl: HTMLDivElement;
  private readonly readyOverlayEl: HTMLDivElement;
  private readonly controlPanelEl: HTMLDetailsElement;
  private readonly statusLineEl: HTMLDivElement;
  private readonly liveRegionEl: HTMLDivElement;
  /** Nearest-station context prompt (aria-hidden: announcements stay with the live region). */
  private readonly promptEl: HTMLDivElement;
  private lastPromptHtml = '';
  /** Serve score popup: one node at a time, removed by render() after SCORE_POPUP_MS (no timers). */
  private scorePopupEl: HTMLDivElement | null = null;
  private scorePopupShownAtMs = 0;
  /** Score seen on the previous render (null until the first render, so no popup on load). */
  private prevRenderedScore: number | null = null;
  private touchSafeBottomPx = 14;

  /** Live ticket nodes by orderId (reused across frames; rebuilt only when the recipe changes). */
  private readonly tickets = new Map<string, TicketView>();
  private emptyOrdersEl: HTMLDivElement | null = null;
  private lastTimerState: 'normal' | 'warn' | 'critical' = 'normal';
  /** Last values written to the DOM; a write happens only when the new value differs. */
  private lastReadyDisplay = '';
  private lastScoreText = '';
  private lastScoreNote = '';
  private lastTimerText = '';
  private lastTimerBarWidth = '';
  private lastTimerBarColor = '';
  private lastTimerLabel = '';
  private lastTimerDataState = '';
  private lastStage = '';
  private lastWashOn: boolean | null = null;
  private lastStatusHtml = '';
  private lastTouchForceVisible: boolean | null = null;
  private lastQualityTier: 'high' | 'low' | null = null;
  /** First-run controls guide (built on first show). */
  private guideEl: HTMLDivElement | null = null;
  private guideStartBtn: HTMLButtonElement | null = null;
  private guideOnStart: (() => void) | null = null;
  private guideOnDismiss: (() => void) | null = null;
  private scoreValueEl!: HTMLDivElement;
  private scoreNoteEl!: HTMLDivElement;
  private tipEl!: HTMLSpanElement;
  private lastTipText = '';
  /** Last multiplier announced (>= 2), so the live region speaks once per change. */
  private lastAnnouncedTip = 1;
  private timerValueEl!: HTMLDivElement;
  private timerBarEl!: HTMLDivElement;
  private timerLabelEl!: HTMLDivElement;
  private readonly announcedReady = new Set<string>();
  /** Failed-order banner state: orderIds already shown (no duplicate display) + timer/node cleanup on dispose. */
  private readonly failedShownOrderIds = new Set<string>();
  private failedBannerEl: HTMLDivElement | null = null;
  private failedBannerTimer: number | null = null;
  /** Per-order `lifecycle` captured during the previous render frame (`card.lifecycle ?? 'waiting'`). */
  private lastTicketLifecycle = new Map<string, string>();
  /** "+N" chip for tickets not drawn (created on first overflow); text written only on change. */
  private ordersMoreEl: HTMLDivElement | null = null;
  private lastOrdersMoreText = '';

  constructor(
    container: HTMLElement,
    private readonly cb: Story16HudCallbacks
  ) {
    this.root = document.createElement('div');
    this.root.id = 'story16-hud-root';
    const style = document.createElement('style');
    style.textContent = HUD_STYLE;

    // Screen-reader announcements for state changes (ticket ready / failed, timer warnings).
    this.liveRegionEl = document.createElement('div');
    this.liveRegionEl.className = 's16-sr-only';
    this.liveRegionEl.setAttribute('aria-live', 'polite');
    this.liveRegionEl.setAttribute('role', 'status');

    // 1. Top-Left Order Tickets Queue (`01_장면별_주문타이머점수.jpg`)
    this.ordersBarEl = document.createElement('div');
    this.ordersBarEl.id = 'story16-orders-bar';
    this.ordersBarEl.className = 's16-orders';
    this.ordersBarEl.setAttribute('role', 'group');
    this.ordersBarEl.setAttribute('aria-label', '주문 목록');

    // 2. Bottom-Left Coin Score + TEST disclosure
    this.scoreCardEl = document.createElement('div');
    this.scoreCardEl.id = 'story16-score-card';
    this.scoreCardEl.className = 's16-score';
    this.scoreCardEl.setAttribute('role', 'group');
    this.scoreCardEl.setAttribute('aria-label', '점수');

    // 3. Bottom-Right Remaining Timer Clock (`04:10` start)
    this.timerCardEl = document.createElement('div');
    this.timerCardEl.id = 'story16-timer-card';
    this.timerCardEl.className = 's16-timer';
    this.timerCardEl.setAttribute('role', 'group');
    this.timerCardEl.setAttribute('aria-label', '남은 시간');

    // 4. Center READY? Banner (`solo-ready-04-10.jpg`)
    this.readyOverlayEl = document.createElement('div');
    this.readyOverlayEl.id = 'story16-ready-banner';
    this.readyOverlayEl.className = 's16-ready';
    this.readyOverlayEl.setAttribute('role', 'group');
    this.readyOverlayEl.setAttribute('aria-label', '라운드 준비');
    const readyTitle = document.createElement('div');
    readyTitle.textContent = 'READY?';
    readyTitle.style.cssText =
      'font-size: 38px; font-weight: 900; letter-spacing: 2px; color: #ffffff; background: #ea580c; padding: 6px 22px; border-radius: 10px; border: 2px solid #ffffff;';
    const readyNote = document.createElement('div');
    readyNote.textContent =
      '초기 HUD 04:10 · 0점 대기 | 정확한 타이머 시작 프레임은 UNMEASURED (시작 신호 분리)';
    readyNote.style.cssText = 'font-size: 12px; color: #cbd5e1; max-width: 340px;';
    const startBtn = this.makeBtn('시작 신호 보내기 (Enter)', () => this.cb.onStartCountdown(), '#16a34a');
    startBtn.id = 'btn-story16-start';
    startBtn.style.minHeight = '44px';
    this.readyOverlayEl.append(readyTitle, readyNote, startBtn);

    // 5. Top-Right Stage & Dev Controls Panel (collapsible; collapsed on phones)
    this.controlPanelEl = document.createElement('details');
    this.controlPanelEl.id = 'story16-control-panel';
    this.controlPanelEl.className = 's16-dev';
    this.controlPanelEl.open =
      typeof window === 'undefined' || window.innerWidth >= DEV_PANEL_OPEN_MIN_WIDTH;
    const summary = document.createElement('summary');
    summary.innerHTML =
      '본편 1-6 프로토타입 (후보 경로) <span style="color:#fbbf24">[TEST 규칙·미측정 분리]</span>';
    const panelBody = document.createElement('div');
    panelBody.className = 's16-dev__body';
    this.controlPanelEl.append(summary, panelBody);

    const stageGrid = document.createElement('div');
    stageGrid.setAttribute('role', 'group');
    stageGrid.setAttribute('aria-label', '단계 전환');
    stageGrid.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:4px;';
    const stageDefs: readonly [Story16StageId, string][] = [
      ['balloon', '1: 열기구 (163232)'],
      ['balloon_storm', '2: 폭풍·화재 (163240)'],
      ['descent', '3: 구름 낙하 (163254)'],
      ['sushi_restaurant_after_crash', '4: 착지 후 식당 (163303)']
    ];
    for (const [id, label] of stageDefs) {
      const btn = this.makeBtn(label, () => this.cb.onTransitionStage(id));
      btn.dataset.stageBtn = id;
      stageGrid.appendChild(btn);
    }
    panelBody.appendChild(stageGrid);

    const actionGrid = document.createElement('div');
    actionGrid.setAttribute('role', 'group');
    actionGrid.setAttribute('aria-label', '테스트 동작');
    actionGrid.style.cssText = 'display:flex;flex-wrap:wrap;gap:4px;';
    const btnSalads = this.makeBtn('샐러드 3종 큐(TEST)', () => this.cb.onResetPreset('salads_3'));
    btnSalads.id = 'btn-story16-reset-salads';
    const btnSushiCoexist = this.makeBtn('오이 초밥 카드 추가', () =>
      this.cb.onEnsureSushiCoexistence()
    );
    btnSushiCoexist.id = 'btn-story16-add-sushi';
    const btnInteract = this.makeBtn('상호작용 (Space)', () => this.cb.onQuickInteract());
    const btnChop = this.makeBtn('썰기·설거지 (C)', () => this.cb.onQuickChop());
    // Toggle buttons: a fixed accessible name + aria-pressed carry the state; the visible text
    // still shows ON/OFF for sighted players.
    const btnWash = this.makeBtn('설거지 모드: OFF', () => this.cb.onToggleWashMode());
    btnWash.id = 'btn-story16-toggle-wash';
    btnWash.setAttribute('aria-label', '설거지 모드');
    btnWash.setAttribute('aria-pressed', 'false');
    const btnTouch = this.makeBtn('터치패드: AUTO', () => this.cb.onToggleTouchPad());
    btnTouch.id = 'btn-story16-toggle-touch';
    btnTouch.setAttribute('aria-label', '터치패드 항상 표시');
    btnTouch.setAttribute('aria-pressed', 'false');
    const btnQuality = this.makeBtn('화질: HIGH', () => this.cb.onToggleQualityTier());
    btnQuality.id = 'btn-story16-toggle-quality';
    btnQuality.setAttribute('aria-label', '저화질 모드');
    btnQuality.setAttribute('aria-pressed', 'false');
    const btnVerify = this.makeBtn('자체 검증 실행', () => this.cb.onRunAutoVerify(), '#0f766e');
    btnVerify.id = 'btn-story16-auto-verify';
    const btnPause = this.makeBtn('일시정지 (P)', () => this.cb.onTogglePause?.(), '#7c2d12');
    btnPause.id = 'btn-story16-pause';
    actionGrid.append(
      btnPause,
      btnSalads,
      btnSushiCoexist,
      btnInteract,
      btnChop,
      btnWash,
      btnTouch,
      btnQuality,
      btnVerify
    );
    panelBody.appendChild(actionGrid);

    this.statusLineEl = document.createElement('div');
    this.statusLineEl.id = 'story16-status-readout';
    this.statusLineEl.style.cssText =
      'background:rgba(2,6,23,0.65);padding:6px 8px;border-radius:6px;font-family:ui-monospace,Consolas,monospace;font-size:10.5px;line-height:1.45;color:#cbd5e1;overflow-wrap:anywhere;';
    panelBody.appendChild(this.statusLineEl);

    const keyHint = document.createElement('div');
    keyHint.textContent = '조작: WASD/방향키 이동 · Space 집기/담기/배식 · C 썰기 · V 셰프 교대 · P 일시정지 · 1~4 단계전환';
    keyHint.style.cssText = 'color:#94a3b8;font-size:10.5px;';
    panelBody.appendChild(keyHint);

    this.buildStaticReadouts();

    this.promptEl = document.createElement('div');
    this.promptEl.className = 's16-prompt';
    this.promptEl.setAttribute('aria-hidden', 'true');
    this.promptEl.hidden = true;

    this.root.append(
      style,
      this.liveRegionEl,
      this.promptEl,
      this.ordersBarEl,
      this.scoreCardEl,
      this.timerCardEl,
      this.readyOverlayEl,
      this.controlPanelEl
    );
    container.appendChild(this.root);
  }

  private makeBtn(text: string, onClick: () => void, bg = '#1e293b'): HTMLButtonElement {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = text;
    btn.className = 's16-btn';
    btn.style.background = bg;
    btn.addEventListener('click', onClick);
    return btn;
  }

  /** Score and timer nodes are created once; render() only updates their text / width. */
  private buildStaticReadouts(): void {
    const coin = document.createElement('span');
    coin.setAttribute('aria-hidden', 'true');
    coin.textContent = '◎';
    coin.style.cssText =
      'display:inline-flex;align-items:center;justify-content:center;width:26px;height:26px;flex:0 0 auto;border-radius:999px;background:#facc15;color:#713f12;font-weight:900;';
    const scoreTexts = document.createElement('div');
    // min-width:0 lets the flex item shrink under the narrow-screen max-width cap so the
    // note ellipsizes instead of pushing the card into the timer card.
    scoreTexts.style.cssText = 'min-width:0;';
    this.scoreValueEl = document.createElement('div');
    this.scoreValueEl.id = 'story16-score-val';
    this.scoreValueEl.style.cssText = 'font-size:24px;font-weight:900;line-height:1;';
    this.scoreNoteEl = document.createElement('div');
    this.scoreNoteEl.style.cssText = 'font-size:9.5px;color:#fde047;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;';
    // Tip multiplier ("팁 ×N") next to the score value; shown only from x2.
    const scoreRow = document.createElement('div');
    scoreRow.className = 's16-score__row';
    this.tipEl = document.createElement('span');
    this.tipEl.id = 'story16-score-tip';
    this.tipEl.className = 's16-score__tip';
    this.tipEl.hidden = true;
    scoreRow.append(this.scoreValueEl, this.tipEl);
    scoreTexts.append(scoreRow, this.scoreNoteEl);
    this.scoreCardEl.append(coin, scoreTexts);

    this.timerValueEl = document.createElement('div');
    this.timerValueEl.id = 'story16-timer-val';
    this.timerValueEl.style.cssText = 'font-size:26px;font-weight:900;line-height:1;font-variant-numeric:tabular-nums;';
    const track = document.createElement('div');
    track.style.cssText = 'margin-top:5px;height:6px;border-radius:999px;background:rgba(15,23,42,0.7);overflow:hidden;';
    this.timerBarEl = document.createElement('div');
    this.timerBarEl.style.cssText = 'width:100%;height:100%;';
    track.appendChild(this.timerBarEl);
    this.timerLabelEl = document.createElement('div');
    this.timerLabelEl.className = 's16-timer__label';
    this.timerCardEl.append(this.timerValueEl, track, this.timerLabelEl);
  }

  private announce(message: string): void {
    // Re-set so identical consecutive messages are still announced.
    this.liveRegionEl.textContent = '';
    this.liveRegionEl.textContent = message;
  }

  private renderOrders(snap: Story16StateSnapshot): void {
    const plates = collectPlates(snap);
    // Older snapshots without the field: no lifetime -> no urgency / seconds.
    const orderLifetime = snap.orderLifetimeSeconds ?? null;
    const ordered: HTMLDivElement[] = [];
    const liveIds = new Set<string>();
    const entries: {
      readonly card: Story16OrderCard;
      readonly state: Story16TicketState;
      readonly progress: ReturnType<typeof orderProgress>;
      readonly filledCount: number;
    }[] = [];

    // Pass 1 — whole queue (drawn or not): ticket state, ready/failed announcements, failed banner,
    // lifecycle memory. A failed ticket that is not drawn still gets its banner exactly once.
    for (const card of snap.orderQueue) {
      liveIds.add(card.orderId);
      const progress = orderProgress(card, plates);
      const filledCount = progress.filled.filter(Boolean).length;
      // Engine lifecycle is the source of truth (absent on old snapshots → `waiting`). The HUD only
      // adds the visual "in progress" shade for a waiting order whose plate is partly filled.
      const lifecycle = card.lifecycle ?? 'waiting';
      const prevLifecycle = this.lastTicketLifecycle.get(card.orderId) ?? 'waiting';
      const state: Story16TicketState =
        lifecycle === 'expired'
          ? 'failed'
          : lifecycle === 'ready'
            ? 'ready'
            : filledCount > 0
              ? 'progress'
              : 'waiting';

      // Announce lifecycle changes once per entry (ready → "서빙 가능", expired → "주문 실패").
      if (state === 'ready' && !this.announcedReady.has(card.orderId)) {
        this.announcedReady.add(card.orderId);
        this.announce(`서빙 가능: ${card.labelKo}`);
      } else if (state !== 'ready') {
        this.announcedReady.delete(card.orderId);
      }
      if (lifecycle === 'expired' && prevLifecycle !== 'expired') {
        // New failure: show center-top banner (1400ms auto-hide; refires restart the timer).
        this.showFailedBanner(card.orderId, card.labelKo);
        this.announce(`주문 실패 — ${card.labelKo}`);
      } else if (lifecycle !== 'expired') {
        // A restarted round reuses the opening order ids; forget the old failure so the banner
        // can show again for the same id.
        this.failedShownOrderIds.delete(card.orderId);
      }
      this.lastTicketLifecycle.set(card.orderId, lifecycle);
      entries.push({ card, state, progress, filledCount });
    }

    // Pass 2 — draw at most STORY16_MAX_VISIBLE_TICKETS: live tickets (waiting / progress / ready)
    // in queue order first, then failed ones in queue order. Hidden tickets keep their cached view
    // (and their lifecycle / banner memory) but their nodes leave the bar.
    const visible = [
      ...entries.filter((e) => e.state !== 'failed'),
      ...entries.filter((e) => e.state === 'failed')
    ].slice(0, STORY16_MAX_VISIBLE_TICKETS);
    const hiddenCount = entries.length - visible.length;
    for (const { card, state, progress, filledCount } of visible) {
      const recipeKey = `${card.recipeKind}|${card.labelKo}|${card.requiredIngredients.join(',')}`;
      let view = this.tickets.get(card.orderId);
      if (!view || view.recipeKey !== recipeKey) {
        view = createTicketView(card, recipeKey);
        this.tickets.set(card.orderId, view);
      }
      // Seconds left = lifetime − time since creation; whole seconds, never below 0 (urgency axis).
      // Remaining ratio = 1 − elapsed / lifetime, clamped to 0..1 (lifetime bar).
      const elapsedSec = card.createdAtRemainingSec - snap.remainingSeconds;
      const secondsLeft =
        orderLifetime === null ? null : Math.max(0, Math.ceil(orderLifetime - elapsedSec));
      const remainingRatio =
        orderLifetime === null || orderLifetime <= 0
          ? null
          : Math.max(0, Math.min(1, 1 - elapsedSec / orderLifetime));
      updateTicketView(view, card, progress.filled, filledCount, state, secondsLeft, remainingRatio);
      ordered.push(view.el);
    }

    for (const id of [...this.tickets.keys()]) {
      if (!liveIds.has(id)) this.tickets.delete(id);
    }
    for (const id of [...this.announcedReady]) if (!liveIds.has(id)) this.announcedReady.delete(id);
    for (const id of [...this.lastTicketLifecycle.keys()]) {
      if (!liveIds.has(id)) this.lastTicketLifecycle.delete(id);
    }

    let desired: HTMLElement[] = ordered;
    if (hiddenCount > 0) {
      if (!this.ordersMoreEl) {
        this.ordersMoreEl = document.createElement('div');
        this.ordersMoreEl.className = 's16-orders__more';
        this.ordersMoreEl.setAttribute('aria-hidden', 'true');
      }
      const moreText = `+${hiddenCount}`;
      if (moreText !== this.lastOrdersMoreText) {
        this.ordersMoreEl.textContent = moreText;
        this.lastOrdersMoreText = moreText;
      }
      desired = [...ordered, this.ordersMoreEl];
    }
    if (ordered.length === 0) {
      if (!this.emptyOrdersEl) {
        this.emptyOrdersEl = document.createElement('div');
        this.emptyOrdersEl.className = 's16-orders__empty';
        this.emptyOrdersEl.textContent = '모든 테스트 주문 완료!';
      }
      desired = [this.emptyOrdersEl];
    }
    // Re-order / add / drop nodes only when the visible sequence actually changed.
    const current = this.ordersBarEl.children;
    let same = current.length === desired.length;
    for (let i = 0; same && i < desired.length; i += 1) same = current[i] === desired[i];
    if (!same) this.ordersBarEl.replaceChildren(...desired);
  }

  private renderTimer(snap: Story16StateSnapshot): void {
    const playing = snap.phase === 'PLAYING';
    const timerState: 'normal' | 'warn' | 'critical' = !playing
      ? 'normal'
      : snap.remainingSeconds <= STORY16_TIMER_CRITICAL_SECONDS
        ? 'critical'
        : snap.remainingSeconds <= STORY16_TIMER_WARN_SECONDS
          ? 'warn'
          : 'normal';
    if (timerState !== this.lastTimerDataState) {
      this.timerCardEl.classList.toggle('s16-timer--warn', timerState === 'warn');
      this.timerCardEl.classList.toggle('s16-timer--critical', timerState === 'critical');
      this.timerCardEl.dataset.timerState = timerState;
      this.lastTimerDataState = timerState;
    }
    if (timerState !== this.lastTimerState) {
      if (timerState === 'warn') this.announce(`남은 시간 ${STORY16_TIMER_WARN_SECONDS}초 이하`);
      else if (timerState === 'critical') this.announce(`남은 시간 ${STORY16_TIMER_CRITICAL_SECONDS}초 이하`);
      this.lastTimerState = timerState;
    }

    const warnIcon = timerState === 'critical' ? '⚠ ' : timerState === 'warn' ? '⏳ ' : '';
    const timerText = `${warnIcon}${snap.formattedTime}`;
    if (timerText !== this.lastTimerText) {
      this.timerValueEl.textContent = timerText;
      this.lastTimerText = timerText;
    }

    // Bar width follows the whole second shown on the clock (throttled to display units).
    const shownSeconds = Math.max(0, Math.ceil(snap.remainingSeconds));
    const ratio = Math.max(0, Math.min(1, shownSeconds / 250));
    const barWidth = `${(ratio * 100).toFixed(1)}%`;
    if (barWidth !== this.lastTimerBarWidth) {
      this.timerBarEl.style.width = barWidth;
      this.lastTimerBarWidth = barWidth;
    }
    const barColor = ratio > 0.5 ? '#22c55e' : ratio > 0.25 ? '#eab308' : '#ef4444';
    if (barColor !== this.lastTimerBarColor) {
      this.timerBarEl.style.background = barColor;
      this.lastTimerBarColor = barColor;
    }

    const label =
      snap.phase === 'READY'
        ? 'READY 정지'
        : snap.phase === 'ENDED'
          ? '라운드 종료'
          : timerState === 'critical'
            ? '곧 종료!'
            : timerState === 'warn'
              ? '시간이 얼마 남지 않음'
              : '진행 중 (첫 배식 전 감소)';
    if (label !== this.lastTimerLabel) {
      this.timerLabelEl.textContent = label;
      this.lastTimerLabel = label;
    }
  }

  /** Context prompt: 1–2 possible actions at the nearest station; hidden when none (memoized write). */
  private renderStationPrompt(snap: Story16StateSnapshot, nearestStation: Story16StationSpec | null): void {
    const actions = nearestStation && snap.phase !== 'ENDED' ? stationPromptActions(snap, nearestStation) : [];
    const html = actions
      .map((a) => (a.key ? `${a.label} <span class="s16-prompt__key">(${a.key})</span>` : a.label))
      .join(' · ');
    if (html === this.lastPromptHtml) return;
    this.lastPromptHtml = html;
    if (html === '') {
      this.promptEl.hidden = true;
      this.promptEl.textContent = '';
    } else {
      this.promptEl.innerHTML = html;
      this.promptEl.hidden = false;
    }
  }

  private removeScorePopup(): void {
    if (!this.scorePopupEl) return;
    this.scorePopupEl.remove();
    this.scorePopupEl = null;
  }

  /** +N popup when the score rose since the last render (serve); gone after SCORE_POPUP_MS or on ENDED. */
  private renderScorePopup(snap: Story16StateSnapshot): void {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const prev = this.prevRenderedScore;
    this.prevRenderedScore = snap.score;
    if (snap.phase === 'ENDED') {
      this.removeScorePopup();
      return;
    }
    const delta = prev === null ? 0 : snap.score - prev;
    if (delta > 0 && Number.isFinite(delta)) {
      // A newer serve replaces the current popup (fresh node restarts the CSS animation).
      this.removeScorePopup();
      const el = document.createElement('div');
      el.className = 's16-score-pop';
      el.setAttribute('aria-hidden', 'true');
      el.textContent = `+${delta}`;
      el.style.bottom = `calc(${this.touchSafeBottomPx + SCORE_POPUP_OFFSET_PX}px + env(safe-area-inset-bottom, 0px))`;
      this.root.appendChild(el);
      this.scorePopupEl = el;
      this.scorePopupShownAtMs = now;
      return;
    }
    if (delta < 0) {
      // Penalty / restart: no popup for decreases, and drop a stale +N.
      this.removeScorePopup();
      return;
    }
    if (this.scorePopupEl && now - this.scorePopupShownAtMs >= SCORE_POPUP_MS) this.removeScorePopup();
  }

  /**
   * Order-failed banner (center top, 1400ms auto-hide; a same-orderId refire just refreshes the
   * text and restarts the timer). Only entered from `renderOrders` on a `lifecycle` transition
   * into `expired` — old snapshots without `lifecycle` are treated as `waiting` and never throw.
   */
  private showFailedBanner(orderId: string, labelKo: string): void {
    if (this.failedShownOrderIds.has(orderId)) return;
    const text = `주문 실패 — ${labelKo}`;
    if (!this.failedBannerEl) {
      this.failedBannerEl = document.createElement('div');
      this.failedBannerEl.className = 's16-order-failed-banner';
      this.root.appendChild(this.failedBannerEl);
    }
    this.failedBannerEl.textContent = text;
    // Track displayed orderIds so the same orderId is not displayed twice in parallel.
    this.failedShownOrderIds.add(orderId);
    if (this.failedBannerTimer !== null) {
      window.clearTimeout(this.failedBannerTimer);
    }
    this.failedBannerTimer = window.setTimeout(() => {
      this.failedBannerTimer = null;
      this.failedBannerEl?.remove();
      this.failedBannerEl = null;
    }, 1400);
  }

  public render(snap: Story16StateSnapshot, nearestStation: Story16StationSpec | null): void {
    this.renderStationPrompt(snap, nearestStation);
    const readyDisplay = snap.phase === 'READY' ? 'flex' : 'none';
    if (readyDisplay !== this.lastReadyDisplay) {
      this.readyOverlayEl.style.display = readyDisplay;
      this.lastReadyDisplay = readyDisplay;
    }

    this.renderOrders(snap);

    this.renderScorePopup(snap);

    // Score card (`TEST` warning always visible)
    const scoreText = String(snap.score);
    if (scoreText !== this.lastScoreText) {
      this.scoreValueEl.textContent = scoreText;
      this.lastScoreText = scoreText;
    }
    const tipMultiplier = Number.isFinite(snap.tipMultiplier) ? Math.max(1, Math.floor(snap.tipMultiplier)) : 1;
    const tipText = tipMultiplier > 1 ? `팁 ×${tipMultiplier}` : '';
    if (tipText !== this.lastTipText) {
      this.tipEl.textContent = tipText;
      this.tipEl.hidden = tipText === '';
      this.lastTipText = tipText;
    }
    if (tipMultiplier !== this.lastAnnouncedTip) {
      if (tipMultiplier > 1) this.announce(`팁 ${tipMultiplier}배`);
      this.lastAnnouncedTip = tipMultiplier;
    }
    // The combo count is already shown as the `팁 ×N` badge, so the note stays a single label.
    const scoreNote = snap.isTestConfigOnly ? 'TEST 점수(산식 UNMEASURED)' : '외부 규칙 점수';
    if (scoreNote !== this.lastScoreNote) {
      this.scoreNoteEl.textContent = scoreNote;
      this.lastScoreNote = scoreNote;
    }

    this.renderTimer(snap);

    // Highlight active stage button (only when the stage changes)
    if (snap.stage !== this.lastStage) {
      this.lastStage = snap.stage;
      for (const btn of this.controlPanelEl.querySelectorAll<HTMLButtonElement>('button[data-stage-btn]')) {
        const active = btn.dataset.stageBtn === snap.stage;
        btn.style.background = active ? '#2563eb' : '#1e293b';
        btn.style.borderColor = active ? '#93c5fd' : 'rgba(148,163,184,0.45)';
        // Current stage is a selection, not a toggle: expose it with aria-current.
        if (active) btn.setAttribute('aria-current', 'step');
        else btn.removeAttribute('aria-current');
      }
    }

    const washOn = snap.plateReturnMode === 'dirty';
    if (washOn !== this.lastWashOn) {
      const washBtn = document.getElementById('btn-story16-toggle-wash');
      if (washBtn) {
        washBtn.textContent = washOn ? '설거지 모드: ON' : '설거지 모드: OFF';
        washBtn.style.background = washOn ? '#0284c7' : '#1e293b';
        washBtn.setAttribute('aria-pressed', washOn ? 'true' : 'false');
        this.lastWashOn = washOn;
      }
    }

    const heldText = !snap.heldItem
      ? '없음'
      : snap.heldItem.kind === 'dirty_plate'
        ? '오염 접시 (싱크대 C 2타)'
        : snap.heldItem.kind === 'plate'
          ? `접시 [${snap.heldItem.ingredients.join('+') || '빈 접시'}]`
          : `${snap.heldItem.kind}:${snap.heldItem.ingredient}`;

    const otherChefs = Object.entries(snap.heldItemsByActor)
      .filter(([id]) => id !== snap.activeActorId)
      .map(([id, item]) => `${id} ${item ? (item.kind === 'plate' ? '접시' : item.kind === 'dirty_plate' ? '더러운 접시' : item.ingredient) : '빈손'}`)
      .join(' · ');
    const statusHtml = [
      `단계: <b>${snap.stage}</b> · 공존(샐러드+초밥): <b>${snap.hasUnfinishedSaladAndSushiCoexistence ? 'YES' : 'NO'}</b>`,
      `셰프: <b>${snap.activeActorId}</b> 조작 중 (V 교대)${otherChefs ? ` · 대기 ${otherChefs}` : ''}`,
      `손: ${heldText} · 규칙: ${snap.ruleModuleId} (콤보 ${snap.comboStreak} · 만료 ${snap.expiredOrderCount})`,
      `근접 작업대: ${nearestStation ? `${nearestStation.labelKo} (${nearestStation.stationId})` : '없음'}`,
      `안내: ${snap.lastActionMessage}`,
      `<span style="color:#94a3b8;">UNMEASURED: 추락시점·주문주기RNG·생선초밥·팁/배수/벌점</span>`
    ].join('<br>');
    // The dev readout only re-parses when its text actually changed (and never while collapsed-and-unchanged).
    if (statusHtml !== this.lastStatusHtml) {
      this.statusLineEl.innerHTML = statusHtml;
      this.lastStatusHtml = statusHtml;
    }
  }

  public setTouchSafeBottomMargin(bottomPx: number): void {
    this.touchSafeBottomPx = Math.max(14, Math.round(bottomPx));
    const px = `calc(${this.touchSafeBottomPx}px + env(safe-area-inset-bottom, 0px))`;
    this.scoreCardEl.style.bottom = px;
    this.timerCardEl.style.bottom = px;
    // Context prompt sits one card-height above the same safe margin (never under the touch pad).
    this.promptEl.style.bottom = `calc(${this.touchSafeBottomPx + 64}px + env(safe-area-inset-bottom, 0px))`;
  }

  public syncDeviceControls(touchForceVisible: boolean, qualityTier: 'high' | 'low'): void {
    const touchBtn =
      touchForceVisible !== this.lastTouchForceVisible ? document.getElementById('btn-story16-toggle-touch') : null;
    if (touchBtn) {
      this.lastTouchForceVisible = touchForceVisible;
      touchBtn.textContent = touchForceVisible ? '터치패드: ON' : '터치패드: AUTO';
      touchBtn.style.background = touchForceVisible ? '#0284c7' : '#1e293b';
      touchBtn.setAttribute('aria-pressed', touchForceVisible ? 'true' : 'false');
    }
    const qualBtn =
      qualityTier !== this.lastQualityTier ? document.getElementById('btn-story16-toggle-quality') : null;
    if (qualBtn) {
      this.lastQualityTier = qualityTier;
      qualBtn.textContent = qualityTier === 'low' ? '화질: LOW' : '화질: HIGH';
      qualBtn.style.background = qualityTier === 'low' ? '#b45309' : '#1e293b';
      qualBtn.setAttribute('aria-pressed', qualityTier === 'low' ? 'true' : 'false');
    }
  }

  /**
   * First-run controls guide (move / pick up · put down / chop / serve) as a modal dialog over the
   * READY banner. `onStart` runs for the "시작" button, `onDismiss` for "안내 닫기"; the host decides
   * what they do (record "seen", start the countdown). Opening focuses "시작".
   */
  public showFirstRunGuide(onStart: () => void, onDismiss: () => void): void {
    this.guideOnStart = onStart;
    this.guideOnDismiss = onDismiss;
    if (!this.guideEl) this.buildFirstRunGuide();
    if (!this.guideEl) return;
    this.guideEl.hidden = false;
    this.guideEl.style.display = 'flex';
    this.guideStartBtn?.focus({ preventScroll: true });
  }

  /** Hides the guide and hands focus back to the game canvas (`#canvas-stage`). */
  public hideFirstRunGuide(): void {
    if (!this.guideEl || this.guideEl.hidden) return;
    const active = document.activeElement;
    if (active instanceof HTMLElement && this.guideEl.contains(active)) active.blur();
    this.guideEl.hidden = true;
    this.guideEl.style.display = 'none';
    const stage = document.getElementById('canvas-stage');
    if (stage instanceof HTMLElement) stage.focus({ preventScroll: true });
  }

  public isFirstRunGuideVisible(): boolean {
    return this.guideEl !== null && !this.guideEl.hidden;
  }

  private buildFirstRunGuide(): void {
    const backdrop = document.createElement('div');
    backdrop.className = 's16-guide';
    backdrop.setAttribute('role', 'dialog');
    backdrop.setAttribute('aria-modal', 'true');
    backdrop.setAttribute('aria-labelledby', 'story16-guide-title');
    backdrop.hidden = true;
    backdrop.style.display = 'none';

    const card = document.createElement('div');
    card.className = 's16-guide__card';
    const title = document.createElement('h2');
    title.id = 'story16-guide-title';
    title.className = 's16-guide__title';
    title.textContent = '조작 안내';

    const list = document.createElement('ul');
    list.className = 's16-guide__list';
    list.setAttribute('role', 'list');
    for (const row of FIRST_RUN_GUIDE_ROWS) {
      const item = document.createElement('li');
      item.className = 's16-guide__item';
      const keys = document.createElement('span');
      keys.className = 's16-guide__keys';
      keys.textContent = row.keys;
      const desc = document.createElement('span');
      desc.className = 's16-guide__desc';
      desc.textContent = row.desc;
      item.append(keys, desc);
      list.appendChild(item);
    }

    const actions = document.createElement('div');
    actions.className = 's16-guide__actions';
    actions.setAttribute('role', 'group');
    actions.setAttribute('aria-label', '조작 안내 버튼');
    const startBtn = document.createElement('button');
    startBtn.type = 'button';
    startBtn.className = 's16-guide__btn';
    startBtn.textContent = '시작 (Enter)';
    startBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.guideOnStart?.();
    });
    const dismissBtn = document.createElement('button');
    dismissBtn.type = 'button';
    dismissBtn.className = 's16-guide__btn s16-guide__btn--secondary';
    dismissBtn.textContent = '안내 닫기 (Esc)';
    dismissBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.guideOnDismiss?.();
    });
    actions.append(startBtn, dismissBtn);

    card.append(title, list, actions);
    backdrop.appendChild(card);
    // Pointer events on the guide never reach the canvas underneath.
    for (const type of ['pointerdown', 'mousedown', 'touchstart', 'click'] as const) {
      backdrop.addEventListener(type, (e) => e.stopPropagation());
    }
    this.root.appendChild(backdrop);
    this.guideEl = backdrop;
    this.guideStartBtn = startBtn;
  }

  public dispose(): void {
    this.guideOnStart = null;
    this.guideOnDismiss = null;
    this.promptEl.remove();
    this.lastPromptHtml = '';
    this.removeScorePopup();
    if (this.failedBannerTimer !== null) {
      window.clearTimeout(this.failedBannerTimer);
      this.failedBannerTimer = null;
    }
    this.failedShownOrderIds.clear();
    if (this.failedBannerEl) {
      this.failedBannerEl.remove();
      this.failedBannerEl = null;
    }
    this.prevRenderedScore = null;
    this.root.remove();
  }
}
