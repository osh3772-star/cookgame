import './story16-hud.css';
import { createIngredientIconElement } from '../frontend/ingredient-icon-atlas';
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
  Record<
    Story16PreparedIngredientId | 'fish' | 'shrimp' | 'rice',
    { readonly shortKo: string; readonly bg: string; readonly fg: string }
  >
> = {
  lettuce: { shortKo: '양상추', bg: '#16a34a', fg: '#ffffff' },
  tomato: { shortKo: '토마토', bg: '#dc2626', fg: '#ffffff' },
  cucumber: { shortKo: '오이', bg: '#059669', fg: '#ffffff' },
  nori: { shortKo: '김', bg: '#1e293b', fg: '#e2e8f0' },
  rice: { shortKo: '쌀', bg: '#f8fafc', fg: '#0f172a' },
  cooked_rice: { shortKo: '익힌밥🍲', bg: '#f8fafc', fg: '#0f172a' },
  fish: { shortKo: '생선', bg: '#0369a1', fg: '#ffffff' },
  shrimp: { shortKo: '새우', bg: '#be185d', fg: '#ffffff' }
};

const CHOPPED_ORDER_INGREDIENTS = new Set<string>(['lettuce', 'tomato', 'cucumber', 'fish', 'shrimp']);

/** Serve score popup lifetime (ms), counted in render() calls — no setTimeout. */
const SCORE_POPUP_MS = 900;
/** Popup sits this far above the score card's bottom safe margin (plaque + meta line ≈ 76px + gap). */
const SCORE_POPUP_OFFSET_PX = 96;
/** The context prompt sits this far above the same safe margin (never under the touch pad). */
const PROMPT_TOUCH_OFFSET_PX = 128;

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

/**
 * Order ticket display state: `ready` / `failed` come straight from the engine's
 * `Story16OrderCard.lifecycle` (`ready` / `expired`); `progress` is the HUD's shade for a waiting
 * order whose plate is partly filled.
 */
export type Story16TicketState = 'waiting' | 'progress' | 'ready' | 'failed';

/**
 * Styles for the order-lifecycle / urgency / banner / prompt / guide pieces that sit on top of the
 * sprite-based HUD in `story16-hud.css`. Injected once inside the HUD root (scoped to `#story16-hud-root`).
 */
const HUD_EXTRA_STYLE = `
#story16-hud-root .s16-sr-only {
  position: absolute; width: 1px; height: 1px; margin: -1px; padding: 0;
  overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; border: 0;
}
/* Ticket slot = paper ticket + thin remaining-lifetime bar + optional status chip underneath. */
#story16-hud-root .story16-order-slot {
  display: flex; flex-direction: column; align-items: stretch; gap: 3px;
  min-width: 0;
}
#story16-hud-root .story16-order-ticket__tags { display: inline-flex; align-items: center; gap: 4px; }
#story16-hud-root .story16-order-ticket__icon { font-size: 10px; line-height: 1; font-weight: 900; }
#story16-hud-root .story16-order-slot[data-ticket-state="waiting"] .story16-order-ticket__safe { border-top-color: #94a3b8; }
#story16-hud-root .story16-order-slot[data-ticket-state="progress"] .story16-order-ticket__safe { border-top-color: #f59e0b; }
#story16-hud-root .story16-order-slot[data-ticket-state="ready"] .story16-order-ticket__safe { border-top-color: #16a34a; }
#story16-hud-root .story16-order-slot[data-ticket-state="ready"] .story16-order-ticket {
  filter: drop-shadow(0 0 7px rgba(34, 197, 94, 0.85)) drop-shadow(0 5px 10px rgba(15, 23, 42, 0.34));
}
#story16-hud-root .story16-order-slot[data-ticket-state="failed"] .story16-order-ticket__safe { border-top-color: #dc2626; }
#story16-hud-root .story16-order-slot[data-ticket-state="failed"] .story16-order-ticket {
  filter: grayscale(0.75) drop-shadow(0 5px 10px rgba(15, 23, 42, 0.34));
  opacity: 0.82;
}
/* Expiry urgency: separate axis (data-urgency) on waiting / progress tickets only. */
#story16-hud-root .story16-order-slot[data-urgency="urgent"] .story16-order-ticket {
  filter: drop-shadow(0 0 6px rgba(245, 158, 11, 0.95)) drop-shadow(0 5px 10px rgba(15, 23, 42, 0.34));
}
#story16-hud-root .story16-order-slot[data-urgency="critical"] .story16-order-ticket {
  filter: drop-shadow(0 0 7px rgba(239, 68, 68, 1)) drop-shadow(0 5px 10px rgba(15, 23, 42, 0.34));
}
#story16-hud-root .story16-order-ticket__pill--done { position: relative; }
#story16-hud-root .story16-order-ticket__pill--sprite.story16-order-ticket__pill--done::after {
  content: '✓'; position: absolute; right: -2px; bottom: -2px;
  width: 11px; height: 11px; border-radius: 50%;
  display: grid; place-items: center;
  background: #16a34a; color: #ffffff; font-size: 8px; font-weight: 900; line-height: 1;
}
/* Remaining order lifetime: a thin bar under the ticket (no seconds text, as in the original). */
#story16-hud-root .story16-order-ticket__bar {
  height: 4px; border-radius: 2px; overflow: hidden;
  background: rgba(15, 23, 42, 0.55);
}
#story16-hud-root .story16-order-ticket__bar-fill {
  height: 100%; width: 100%; border-radius: 2px;
  background: #22c55e;
  transition: width 0.3s linear;
}
#story16-hud-root .story16-order-slot[data-urgency="urgent"] .story16-order-ticket__bar-fill { background: #f59e0b; }
#story16-hud-root .story16-order-slot[data-urgency="critical"] .story16-order-ticket__bar-fill { background: #ef4444; }
#story16-hud-root .story16-order-ticket__status {
  align-self: flex-start; max-width: 100%;
  padding: 1px 6px; border-radius: 4px;
  font-size: 9.5px; font-weight: 800; line-height: 1.25;
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
  background: rgba(15, 23, 42, 0.78); color: #e2e8f0;
}
#story16-hud-root .story16-order-slot[data-ticket-state="progress"] .story16-order-ticket__status { background: #fef3c7; color: #92400e; }
#story16-hud-root .story16-order-slot[data-ticket-state="ready"] .story16-order-ticket__status { background: #16a34a; color: #ffffff; }
#story16-hud-root .story16-order-slot[data-ticket-state="failed"] .story16-order-ticket__status { background: #dc2626; color: #ffffff; }
/* "+N" chip after the visible tickets (tickets not drawn: the bar shows at most 5). */
#story16-hud-root .story16-orders__more {
  align-self: flex-start; box-sizing: border-box;
  min-width: 34px; padding: 6px 8px; border-radius: 8px;
  background: rgba(30, 58, 95, 0.92); border: 2px solid #93c5fd; color: #ffffff;
  font-size: 12px; font-weight: 800; line-height: 1.2; text-align: center;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.28);
  pointer-events: none;
}
#story16-hud-root .story16-order-failed-banner {
  position: fixed;
  /* Centre band: the order tickets own the top edge and the score/timer/prompt own the bottom,
     so a transient failure toast sits between them instead of covering either. */
  top: 32vh; left: 50%; transform: translateX(-50%); z-index: 50;
  pointer-events: none; display: flex; align-items: center; gap: 8px;
  padding: 8px 16px; border-radius: 8px;
  background: rgba(220, 38, 38, 0.92); color: #ffffff;
  font-size: 15px; font-weight: 800;
  max-width: calc(100vw - 24px - env(safe-area-inset-left, 0px) - env(safe-area-inset-right, 0px));
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
  box-shadow: 0 6px 20px rgba(220, 38, 38, 0.55);
  animation: story16-order-failed-pop 0.18s ease-out both;
}
@keyframes story16-order-failed-pop {
  0% { opacity: 0; transform: translateX(-50%) translateY(-8px); }
  100% { opacity: 1; transform: translateX(-50%) translateY(0); }
}
/* Tip multiplier badge next to the score value (hidden at x1). */
#story16-hud-root .story16-score__tip {
  flex: 0 1 auto; min-width: 0;
  font-size: clamp(9px, 1vw, 11.5px); font-weight: 900; color: #fde68a;
  text-shadow: 0 1px 0 rgba(15, 23, 42, 0.8);
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}
/* Timer warn (<=30s) / critical (<=10s) urgency effects: shaking hourglass, red↔normal pulse, red gauge. */
#story16-hud-root .story16-timer-plaque::before {
  content: '';
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 0;
  opacity: 0;
  background: linear-gradient(180deg, rgba(248, 113, 113, 0.9), rgba(220, 38, 38, 0.94));
  -webkit-mask-image: url('/assets/frontend/hud-timer-panel.png');
  mask-image: url('/assets/frontend/hud-timer-panel.png');
  -webkit-mask-repeat: no-repeat;
  mask-repeat: no-repeat;
  -webkit-mask-size: 107.578% 140.0387%;
  mask-size: 107.578% 140.0387%;
  -webkit-mask-position: 50.3268% 50.2415%;
  mask-position: 50.3268% 50.2415%;
}
#story16-hud-root .story16-timer-safe { z-index: 1; }
#story16-hud-root .story16-timer-hourglass { z-index: 2; transform-origin: center center; }
#story16-hud-root .story16-timer-hourglass::after {
  content: '';
  position: absolute;
  inset: 0;
  pointer-events: none;
  opacity: 0;
  background: rgba(239, 68, 68, 0.85);
  -webkit-mask-image: url('/assets/frontend/hud-timer-hourglass.png');
  mask-image: url('/assets/frontend/hud-timer-hourglass.png');
  -webkit-mask-repeat: no-repeat;
  mask-repeat: no-repeat;
  -webkit-mask-size: 546.1538% 361.7647%;
  mask-size: 546.1538% 361.7647%;
  -webkit-mask-position: 49.7126% 53.2584%;
  mask-position: 49.7126% 53.2584%;
}
#story16-hud-root #story16-timer-card[data-timer-state="warn"] .story16-timer-plaque {
  animation: story16-timer-plaque-pulse 1.0s ease-in-out infinite;
}
#story16-hud-root #story16-timer-card[data-timer-state="warn"] .story16-timer-plaque::before,
#story16-hud-root #story16-timer-card[data-timer-state="warn"] .story16-timer-hourglass::after {
  animation: story16-timer-red-flash 1.0s ease-in-out infinite;
}
#story16-hud-root #story16-timer-card[data-timer-state="warn"] .story16-timer-hourglass {
  animation: story16-hourglass-shake-warn 0.72s ease-in-out infinite;
}
#story16-hud-root #story16-timer-card[data-timer-state="warn"] #story16-timer-val {
  animation: story16-timer-text-flash 1.0s ease-in-out infinite;
}
#story16-hud-root #story16-timer-card[data-timer-state="critical"] .story16-timer-plaque {
  animation: story16-timer-plaque-pulse-crit 0.48s ease-in-out infinite;
}
#story16-hud-root #story16-timer-card[data-timer-state="critical"] .story16-timer-plaque::before,
#story16-hud-root #story16-timer-card[data-timer-state="critical"] .story16-timer-hourglass::after {
  animation: story16-timer-red-flash-crit 0.48s ease-in-out infinite;
}
#story16-hud-root #story16-timer-card[data-timer-state="critical"] .story16-timer-hourglass {
  animation: story16-hourglass-shake-crit 0.36s ease-in-out infinite;
}
#story16-hud-root #story16-timer-card[data-timer-state="critical"] #story16-timer-val {
  animation: story16-timer-text-flash 0.48s ease-in-out infinite;
}
#story16-hud-root #story16-timer-card[data-timer-state="warn"] .story16-timer-track,
#story16-hud-root #story16-timer-card[data-timer-state="critical"] .story16-timer-track {
  background: rgba(69, 10, 10, 0.85);
  box-shadow: 0 0 0 1px rgba(248, 113, 113, 0.55);
}
#story16-hud-root #story16-timer-card[data-timer-state="warn"] .story16-timer-fill,
#story16-hud-root #story16-timer-card[data-timer-state="critical"] .story16-timer-fill {
  background: linear-gradient(90deg, #dc2626, #ef4444 65%, #f87171) !important;
  box-shadow: 0 0 8px rgba(239, 68, 68, 0.95);
}
@keyframes story16-timer-plaque-pulse {
  0%, 100% {
    transform: scale(1);
    filter: drop-shadow(0 6px 14px rgba(15, 23, 42, 0.42));
  }
  50% {
    transform: scale(1.03);
    filter: drop-shadow(0 0 12px rgba(239, 68, 68, 0.95)) drop-shadow(0 6px 14px rgba(15, 23, 42, 0.48));
  }
}
@keyframes story16-timer-plaque-pulse-crit {
  0%, 100% {
    transform: scale(1);
    filter: drop-shadow(0 0 4px rgba(239, 68, 68, 0.45)) drop-shadow(0 6px 14px rgba(15, 23, 42, 0.42));
  }
  50% {
    transform: scale(1.055);
    filter: drop-shadow(0 0 16px rgba(239, 68, 68, 1)) drop-shadow(0 0 6px rgba(254, 202, 202, 0.95)) drop-shadow(0 6px 14px rgba(15, 23, 42, 0.5));
  }
}
@keyframes story16-timer-red-flash {
  0%, 100% { opacity: 0; }
  50% { opacity: 0.78; }
}
@keyframes story16-timer-red-flash-crit {
  0%, 100% { opacity: 0.08; }
  50% { opacity: 0.92; }
}
@keyframes story16-timer-text-flash {
  0%, 100% {
    color: #ffffff;
    text-shadow: 0 2px 0 rgba(15, 23, 42, 0.72);
  }
  50% {
    color: #fee2e2;
    text-shadow: 0 0 10px rgba(239, 68, 68, 0.95), 0 2px 0 rgba(127, 29, 29, 0.92);
  }
}
@keyframes story16-hourglass-shake-warn {
  0%, 100% { transform: translate(50%, -50%) rotate(0deg) scale(1); }
  15% { transform: translate(calc(50% - 1.5px), -50%) rotate(-10deg) scale(1.06); }
  30% { transform: translate(calc(50% + 1.5px), -50%) rotate(10deg) scale(1.06); }
  45% { transform: translate(calc(50% - 1px), -50%) rotate(-7deg) scale(1.04); }
  60% { transform: translate(calc(50% + 1px), -50%) rotate(6deg) scale(1.02); }
  75% { transform: translate(50%, -50%) rotate(-3deg) scale(1); }
}
@keyframes story16-hourglass-shake-crit {
  0%, 100% { transform: translate(50%, -50%) rotate(0deg) scale(1.04); }
  20% { transform: translate(calc(50% - 2.5px), calc(-50% - 1px)) rotate(-15deg) scale(1.12); }
  40% { transform: translate(calc(50% + 2.5px), calc(-50% + 1px)) rotate(15deg) scale(1.12); }
  60% { transform: translate(calc(50% - 2px), calc(-50% + 1px)) rotate(-12deg) scale(1.1); }
  80% { transform: translate(calc(50% + 2px), calc(-50% - 1px)) rotate(12deg) scale(1.1); }
}
/* Nearest-station context prompt (bottom centre, above the score / timer cards). */
#story16-hud-root .story16-prompt {
  position: fixed; left: 50%;
  bottom: calc(98px + env(safe-area-inset-bottom, 0px));
  transform: translateX(-50%);
  box-sizing: border-box;
  max-width: calc(100vw - 24px - env(safe-area-inset-left, 0px) - env(safe-area-inset-right, 0px));
  padding: 6px 14px; border-radius: 10px;
  background: rgba(30, 58, 95, 0.92); border: 2px solid #93c5fd; color: #ffffff;
  font-size: 14px; font-weight: 800; line-height: 1.3; text-align: center;
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.4);
  pointer-events: none;
}
#story16-hud-root .story16-prompt__key { color: #fde68a; }
/* Serve score popup (+N): above the score card, score-card tokens, visual only. */
#story16-hud-root .story16-score-pop {
  position: fixed; left: 34px; box-sizing: border-box;
  max-width: calc(100vw - 28px - env(safe-area-inset-left, 0px) - env(safe-area-inset-right, 0px));
  padding: 4px 12px; border-radius: 10px;
  background: rgba(15, 23, 42, 0.86); border: 2px solid #f5c542; color: #fde68a;
  font-size: 20px; font-weight: 900; line-height: 1.1;
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.4);
  pointer-events: none;
  animation: story16-score-pop 0.9s ease-out both;
}
@keyframes story16-score-pop {
  0% { transform: translateY(8px) scale(0.85); opacity: 0; }
  15% { transform: translateY(0) scale(1.08); opacity: 1; }
  30% { transform: translateY(0) scale(1); opacity: 1; }
  100% { transform: translateY(-14px) scale(1); opacity: 0.85; }
}
/* First-run controls guide (READY, shown once). */
#story16-hud-root .story16-guide {
  position: fixed; left: 0; top: 0; width: 100%; height: 100vh; height: 100dvh;
  box-sizing: border-box; display: flex; align-items: center; justify-content: center;
  padding: max(16px, env(safe-area-inset-top, 0px)) max(16px, env(safe-area-inset-right, 0px))
    max(16px, env(safe-area-inset-bottom, 0px)) max(16px, env(safe-area-inset-left, 0px));
  background: rgba(2, 6, 23, 0.6);
  pointer-events: auto;
  z-index: 2;
}
#story16-hud-root .story16-guide__card {
  box-sizing: border-box; width: min(420px, 100%); max-height: 100%; overflow-y: auto;
  display: flex; flex-direction: column; gap: 12px; padding: 20px; border-radius: 16px;
  background: rgba(15, 23, 42, 0.96); border: 3px solid #f97316; color: #f8fafc;
  box-shadow: 0 18px 40px rgba(0, 0, 0, 0.55);
}
#story16-hud-root .story16-guide__title { margin: 0; font-size: 22px; font-weight: 900; text-align: center; }
#story16-hud-root .story16-guide__list {
  margin: 0; padding: 0; list-style: none;
  display: grid; grid-template-columns: minmax(0, 1fr); gap: 8px;
}
#story16-hud-root .story16-guide__item {
  display: flex; align-items: center; gap: 10px;
  padding: 8px 10px; border-radius: 10px; background: rgba(30, 58, 95, 0.6);
}
#story16-hud-root .story16-guide__keys { flex: 0 0 auto; min-width: 92px; font-weight: 900; font-size: 13px; color: #fde68a; }
#story16-hud-root .story16-guide__desc { font-size: 14px; font-weight: 700; }
#story16-hud-root .story16-guide__actions { display: flex; flex-wrap: wrap; justify-content: center; gap: 10px; }
#story16-hud-root .story16-guide__btn {
  flex: 1 1 150px; min-width: 150px; min-height: 44px; aspect-ratio: 4.8 / 1;
  padding: 0 14px; font-size: 14px;
}
@media (prefers-reduced-motion: reduce) {
  #story16-hud-root .story16-order-ticket__bar-fill { transition: none; }
  #story16-hud-root .story16-order-failed-banner { animation: none; }
  #story16-hud-root #story16-timer-card[data-timer-state="warn"] .story16-timer-plaque,
  #story16-hud-root #story16-timer-card[data-timer-state="critical"] .story16-timer-plaque,
  #story16-hud-root #story16-timer-card[data-timer-state="warn"] .story16-timer-hourglass,
  #story16-hud-root #story16-timer-card[data-timer-state="critical"] .story16-timer-hourglass,
  #story16-hud-root #story16-timer-card[data-timer-state="warn"] #story16-timer-val,
  #story16-hud-root #story16-timer-card[data-timer-state="critical"] #story16-timer-val {
    animation: none;
  }
  #story16-hud-root #story16-timer-card[data-timer-state="warn"] .story16-timer-plaque::before,
  #story16-hud-root #story16-timer-card[data-timer-state="critical"] .story16-timer-plaque::before,
  #story16-hud-root #story16-timer-card[data-timer-state="warn"] .story16-timer-hourglass::after,
  #story16-hud-root #story16-timer-card[data-timer-state="critical"] .story16-timer-hourglass::after {
    animation: none;
    opacity: 0.45;
  }
  #story16-hud-root #story16-timer-card[data-timer-state="warn"] .story16-timer-plaque,
  #story16-hud-root #story16-timer-card[data-timer-state="critical"] .story16-timer-plaque {
    filter: drop-shadow(0 0 10px rgba(239, 68, 68, 0.9)) drop-shadow(0 6px 14px rgba(15, 23, 42, 0.42));
  }
  #story16-hud-root .story16-score-pop { animation: none; }
}
@media (pointer: coarse) {
  #story16-hud-root .story16-ctrl-btn { min-height: 44px; }
}
@media (max-width: 960px) {
  #story16-hud-root .story16-prompt { bottom: calc(140px + env(safe-area-inset-bottom, 0px)); }
}
@media (max-width: 640px) {
  #story16-hud-root .story16-order-ticket__status { font-size: 8.5px; padding: 1px 4px; }
  #story16-hud-root .story16-orders__more { min-width: 30px; padding: 4px 6px; font-size: 11px; }
  #story16-hud-root .story16-prompt { font-size: 12.5px; padding: 5px 10px; bottom: calc(124px + env(safe-area-inset-bottom, 0px)); }
  #story16-hud-root .story16-score-pop { left: 22px; font-size: 16px; padding: 3px 9px; }
}
/* Phones in landscape (844x390): a 5th ticket (dev fill cap 5) narrows all five to stay on one row. */
@media (max-height: 460px) {
  #story16-hud-root #story16-orders-bar:has(> .story16-order-slot:nth-child(5)) .story16-order-ticket { width: 90px; }
  #story16-hud-root .story16-guide__card { padding: 12px 16px; gap: 8px; }
  #story16-hud-root .story16-guide__title { font-size: 18px; }
  #story16-hud-root .story16-guide__list { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px; }
  #story16-hud-root .story16-guide__item { padding: 6px 8px; }
  #story16-hud-root .story16-guide__keys { min-width: 0; }
}
`;

function addTicketIcon(slot: HTMLElement, token: string, label: string, size: number, className: string): boolean {
  const icon = createIngredientIconElement(token, size, className)
    ?? (token === 'cooked_rice' ? createIngredientIconElement('rice', size, className) : null);
  if (!icon) return false;

  icon.setAttribute('aria-hidden', 'true');
  slot.setAttribute('role', 'img');
  slot.setAttribute('aria-label', label);
  slot.title = label;
  slot.append(icon);
  return true;
}

function hasFubukiQueryFlag(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const params = new URLSearchParams(window.location.search);
    return params.get('fubuki') === '1' || params.get('debug') === '1';
  } catch {
    return false;
  }
}

function appendBoldLine(parent: HTMLElement, parts: readonly (string | { readonly bold: string })[]): void {
  const line = document.createElement('div');
  for (const part of parts) {
    if (typeof part === 'string') {
      line.append(document.createTextNode(part));
    } else {
      const strong = document.createElement('b');
      strong.textContent = part.bold;
      line.append(strong);
    }
  }
  parent.append(line);
}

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

/** One ingredient pill of a ticket (sprite icon or text fallback). */
interface TicketPill {
  readonly el: HTMLSpanElement;
  readonly sprite: boolean;
  readonly shortKo: string;
}

/** Reused DOM of one order ticket plus the last values written into it. */
interface TicketView {
  /** Slot wrapper: paper ticket + lifetime bar + status chip. */
  readonly el: HTMLDivElement;
  readonly paperEl: HTMLDivElement;
  readonly recipeKey: string;
  readonly pills: readonly TicketPill[];
  readonly iconEl: HTMLSpanElement;
  readonly statusEl: HTMLDivElement;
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
  const slot = document.createElement('div');
  slot.className = 'story16-order-slot';
  slot.setAttribute('role', 'group');

  const ticket = document.createElement('div');
  ticket.className = 'story16-order-ticket';
  ticket.dataset.orderId = card.orderId;
  ticket.dataset.recipeKind = card.recipeKind;

  const safe = document.createElement('div');
  safe.className = 'story16-order-ticket__safe';

  const head = document.createElement('div');
  head.className = 'story16-order-ticket__head';
  const idSpan = document.createElement('span');
  idSpan.textContent = card.orderId;
  const tags = document.createElement('span');
  tags.className = 'story16-order-ticket__tags';
  const tagSpan = document.createElement('span');
  tagSpan.textContent = 'TEST';
  const iconEl = document.createElement('span');
  iconEl.className = 'story16-order-ticket__icon';
  iconEl.setAttribute('aria-hidden', 'true');
  tags.append(tagSpan, iconEl);
  head.append(idSpan, tags);

  const title = document.createElement('div');
  title.className = 'story16-order-ticket__title';
  title.textContent = card.labelKo;

  const ingRow = document.createElement('div');
  ingRow.className = 'story16-order-ticket__ingredients';
  const pills: TicketPill[] = card.requiredIngredients.map((ing) => {
    const badge = INGREDIENT_BADGE[ing];
    const pill = document.createElement('span');
    pill.className = 'story16-order-ticket__pill';
    let sprite = false;
    if (addTicketIcon(pill, ing, badge.shortKo, 26, 's16-ing-sprite')) {
      pill.classList.add('story16-order-ticket__pill--sprite');
      sprite = true;
    } else {
      pill.textContent = badge.shortKo;
      pill.style.background = badge.bg;
      pill.style.color = badge.fg;
    }
    ingRow.appendChild(pill);
    return { el: pill, sprite, shortKo: badge.shortKo };
  });

  const prepRow = document.createElement('div');
  prepRow.className = 'story16-order-ticket__prep';
  const tools: [string, string][] = [];
  if (card.requiredIngredients.some((id) => CHOPPED_ORDER_INGREDIENTS.has(id))) {
    tools.push(['knife', '썰기']);
  }
  if (card.requiredIngredients.some((id: string) => id === 'cooked_rice' || id === 'rice')) {
    tools.push(['pot', '밥 짓기']);
  }
  tools.push(['plate', '접시에 담기']);
  for (const [token, label] of tools) {
    const cue = document.createElement('span');
    cue.className = 'story16-order-ticket__cue';
    if (!addTicketIcon(cue, token, label, 16, 's16-prep-sprite')) {
      cue.textContent = label;
    }
    prepRow.append(cue);
  }

  safe.append(head, title, ingRow, prepRow);
  ticket.appendChild(safe);

  // Visual only (the accessible name stays "title · status"): thin remaining-lifetime bar.
  const barEl = document.createElement('div');
  barEl.className = 'story16-order-ticket__bar';
  barEl.setAttribute('aria-hidden', 'true');
  barEl.hidden = true;
  const barFillEl = document.createElement('div');
  barFillEl.className = 'story16-order-ticket__bar-fill';
  barEl.appendChild(barFillEl);

  const statusEl = document.createElement('div');
  statusEl.className = 'story16-order-ticket__status';
  statusEl.setAttribute('aria-hidden', 'true');
  statusEl.hidden = true;

  slot.append(ticket, barEl, statusEl);
  return {
    el: slot,
    paperEl: ticket,
    recipeKey,
    pills,
    iconEl,
    statusEl,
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

/** Writes only what changed: state attrs, filled pills, status text, urgency, lifetime bar, aria-label. */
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
    view.el.dataset.ticketState = state;
    view.paperEl.dataset.ticketState = state;
    view.iconEl.textContent = state === 'ready' ? '✓' : state === 'failed' ? '✕' : state === 'progress' ? '◐' : '○';
    view.lastState = state;
  }
  card.requiredIngredients.forEach((_, index) => {
    const done = filled[index] === true;
    if (done === view.lastFilled[index]) return;
    const pill = view.pills[index];
    if (!pill) return;
    pill.el.classList.toggle('story16-order-ticket__pill--done', done);
    if (!pill.sprite) pill.el.textContent = done ? `✓${pill.shortKo}` : pill.shortKo;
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
    // Waiting tickets keep the chip hidden (the paper alone says "waiting"); the text still feeds aria-label.
    view.statusEl.textContent = statusText;
    view.statusEl.hidden = state === 'waiting';
    view.lastStatusText = statusText;
  }
  const urgency = ticketUrgency(state, secondsLeft);
  if (urgency !== view.lastUrgency) {
    if (urgency === 'none') {
      delete view.el.dataset.urgency;
      delete view.paperEl.dataset.urgency;
    } else {
      view.el.dataset.urgency = urgency;
      view.paperEl.dataset.urgency = urgency;
    }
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
 * Story 1-6 Gameplay HUD matching shipped Overcooked HUD assets and PS4/Solo reference anchors:
 * - Top-Left: Active order ticket queue (`hud-order-ticket-paper.png`) with state — waiting / in
 *   progress (n/m on a plate) / ready to serve / failed (expired) — shown by colour, icon and text
 *   together, a thin remaining-lifetime bar, urgency glow and a "+N" chip past 5 tickets
 * - Bottom-Left: Coin + score plaque (`hud-score-panel.png` + `hud-score-gold-coin.png`) with the tip multiplier
 * - Bottom-Right: Remaining time plaque + hourglass (`hud-timer-panel.png` + `hud-timer-hourglass.png`)
 *   with warn / critical states (blink stops for reduced motion)
 * - Bottom-Centre: nearest-station context prompt; transient serve score popup and order-failed banner
 * - Center (when READY): `READY?` plaque (`round-ready-plaque.png`) + `ui-tab-*` start button, plus a one-time controls guide
 * - Top-Right: Compact pause + collapsible dev/QA drawer (auto-expanded only when `fubuki=1`)
 */
export class Story16HudOverlay {
  private readonly root: HTMLDivElement;
  private readonly ordersBarEl: HTMLDivElement;
  private readonly scoreCardEl: HTMLDivElement;
  private readonly scoreValEl: HTMLDivElement;
  private readonly scoreMetaEl: HTMLDivElement;
  private readonly tipEl: HTMLSpanElement;
  private readonly timerCardEl: HTMLDivElement;
  private readonly timerValEl: HTMLDivElement;
  private readonly timerFillEl: HTMLDivElement;
  private readonly timerPhaseEl: HTMLDivElement;
  private readonly readyOverlayEl: HTMLDivElement;
  private readonly controlPanelEl: HTMLDivElement;
  private readonly toggleControlsBtn: HTMLButtonElement;
  private readonly controlDrawerEl: HTMLDivElement;
  private readonly statusLineEl: HTMLDivElement;
  private readonly washBtn: HTMLButtonElement;
  private readonly touchBtn: HTMLButtonElement;
  private readonly qualityBtn: HTMLButtonElement;
  private readonly liveRegionEl: HTMLDivElement;
  /** Nearest-station context prompt (aria-hidden: announcements stay with the live region). */
  private readonly promptEl: HTMLDivElement;
  private readonly stageButtons: HTMLButtonElement[] = [];

  private controlsExpanded: boolean;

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
  private lastTipText = '';
  /** Last multiplier announced (>= 2), so the live region speaks once per change. */
  private lastAnnouncedTip = 1;
  private lastTimerText = '';
  private lastTimerBarWidth = '';
  private lastTimerBarColor = '';
  private lastTimerLabel = '';
  private lastTimerDataState = '';
  private lastStage = '';
  private lastWashOn: boolean | null = null;
  private lastStatusSig = '';
  private lastTouchForceVisible: boolean | null = null;
  private lastQualityTier: 'high' | 'low' | null = null;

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

  /** First-run controls guide (built on first show). */
  private guideEl: HTMLDivElement | null = null;
  private guideStartBtn: HTMLButtonElement | null = null;
  private guideOnStart: (() => void) | null = null;
  private guideOnDismiss: (() => void) | null = null;

  constructor(
    container: HTMLElement,
    private readonly cb: Story16HudCallbacks
  ) {
    this.controlsExpanded = hasFubukiQueryFlag();

    this.root = document.createElement('div');
    this.root.id = 'story16-hud-root';
    const style = document.createElement('style');
    style.textContent = HUD_EXTRA_STYLE;

    // Screen-reader announcements for state changes (ticket ready / failed, timer warnings, tip).
    this.liveRegionEl = document.createElement('div');
    this.liveRegionEl.className = 's16-sr-only';
    this.liveRegionEl.setAttribute('aria-live', 'polite');
    this.liveRegionEl.setAttribute('role', 'status');

    // 1. Top-Left Order Cards Queue
    this.ordersBarEl = document.createElement('div');
    this.ordersBarEl.id = 'story16-orders-bar';
    this.ordersBarEl.setAttribute('role', 'group');
    this.ordersBarEl.setAttribute('aria-label', '주문 목록');

    // 2. Bottom-Left Coin + Score Card
    this.scoreCardEl = document.createElement('div');
    this.scoreCardEl.id = 'story16-score-card';
    this.scoreCardEl.setAttribute('role', 'group');
    this.scoreCardEl.setAttribute('aria-label', '점수');

    const scorePlaque = document.createElement('div');
    scorePlaque.className = 'story16-score-plaque';
    const scoreCoin = document.createElement('div');
    scoreCoin.className = 'story16-score-coin';
    scoreCoin.setAttribute('aria-hidden', 'true');
    const scoreSafe = document.createElement('div');
    scoreSafe.className = 'story16-score-safe';
    this.scoreValEl = document.createElement('div');
    this.scoreValEl.id = 'story16-score-val';
    this.scoreValEl.textContent = '0';
    // Tip multiplier ("팁 ×N") next to the score value; shown only from x2.
    this.tipEl = document.createElement('span');
    this.tipEl.id = 'story16-score-tip';
    this.tipEl.className = 'story16-score__tip';
    this.tipEl.hidden = true;
    scoreSafe.append(this.tipEl, this.scoreValEl);
    scorePlaque.append(scoreCoin, scoreSafe);

    this.scoreMetaEl = document.createElement('div');
    this.scoreMetaEl.className = 'story16-score-meta';
    this.scoreMetaEl.textContent = 'TEST 점수(산식 UNMEASURED)';
    this.scoreCardEl.append(scorePlaque, this.scoreMetaEl);

    // 3. Bottom-Right Timer Card + Hourglass
    this.timerCardEl = document.createElement('div');
    this.timerCardEl.id = 'story16-timer-card';
    this.timerCardEl.setAttribute('role', 'group');
    this.timerCardEl.setAttribute('aria-label', '남은 시간');

    const timerPlaque = document.createElement('div');
    timerPlaque.className = 'story16-timer-plaque';
    const timerHourglass = document.createElement('div');
    timerHourglass.className = 'story16-timer-hourglass';
    timerHourglass.setAttribute('aria-hidden', 'true');
    const timerSafe = document.createElement('div');
    timerSafe.className = 'story16-timer-safe';
    this.timerValEl = document.createElement('div');
    this.timerValEl.id = 'story16-timer-val';
    this.timerValEl.textContent = '04:10';
    const timerTrack = document.createElement('div');
    timerTrack.className = 'story16-timer-track';
    this.timerFillEl = document.createElement('div');
    this.timerFillEl.className = 'story16-timer-fill';
    timerTrack.append(this.timerFillEl);
    timerSafe.append(this.timerValEl, timerTrack);
    timerPlaque.append(timerHourglass, timerSafe);

    this.timerPhaseEl = document.createElement('div');
    this.timerPhaseEl.className = 'story16-timer-phase';
    this.timerPhaseEl.textContent = 'READY 정지';
    this.timerCardEl.append(timerPlaque, this.timerPhaseEl);

    // 4. Center READY? Banner (`round-ready-plaque.png` + `ui-tab-*` start CTA)
    this.readyOverlayEl = document.createElement('div');
    this.readyOverlayEl.id = 'story16-ready-banner';
    this.readyOverlayEl.setAttribute('role', 'group');
    this.readyOverlayEl.setAttribute('aria-label', '라운드 준비');

    const readyPlaque = document.createElement('div');
    readyPlaque.className = 'story16-ready-plaque';
    const readySafe = document.createElement('div');
    readySafe.className = 'story16-ready-plaque__safe';
    const readyTitle = document.createElement('div');
    readyTitle.className = 'story16-ready-title';
    readyTitle.textContent = 'READY?';
    readySafe.append(readyTitle);
    readyPlaque.append(readySafe);

    const readySubcard = document.createElement('div');
    readySubcard.className = 'story16-ready-subcard';
    const readyNote = document.createElement('div');
    readyNote.className = 'story16-ready-note';
    readyNote.textContent =
      '초기 HUD 04:10 · 0점 대기 | 정확한 타이머 시작 프레임은 UNMEASURED (시작 신호 분리)';
    const startBtn = document.createElement('button');
    startBtn.type = 'button';
    startBtn.id = 'btn-story16-start';
    startBtn.className = 'story16-ui-tab';
    startBtn.textContent = '시작 신호 보내기 (Enter)';
    startBtn.addEventListener('click', () => this.cb.onStartCountdown());
    readySubcard.append(readyNote, startBtn);
    this.readyOverlayEl.append(readyPlaque, readySubcard);

    // 5. Top-Right Compact Bar + Collapsible Stage/QA Control Drawer
    this.controlPanelEl = document.createElement('div');
    this.controlPanelEl.id = 'story16-control-panel';
    this.controlPanelEl.dataset.expanded = String(this.controlsExpanded);

    const controlBar = document.createElement('div');
    controlBar.className = 'story16-control-bar';

    const btnPause = document.createElement('button');
    btnPause.type = 'button';
    btnPause.id = 'btn-story16-pause';
    btnPause.className = 'story16-ui-tab story16-ui-tab--compact';
    btnPause.textContent = '일시정지 (P)';
    btnPause.addEventListener('click', () => this.cb.onTogglePause?.());

    this.toggleControlsBtn = document.createElement('button');
    this.toggleControlsBtn.type = 'button';
    this.toggleControlsBtn.id = 'btn-story16-toggle-controls';
    this.toggleControlsBtn.className = 'story16-ui-tab story16-ui-tab--compact';
    this.toggleControlsBtn.setAttribute('aria-controls', 'story16-control-drawer');
    this.toggleControlsBtn.hidden = !hasFubukiQueryFlag();
    this.syncDrawerToggleState();
    this.toggleControlsBtn.addEventListener('click', (ev) => {
      this.controlsExpanded = !this.controlsExpanded;
      this.controlPanelEl.dataset.expanded = String(this.controlsExpanded);
      this.syncDrawerToggleState();
      if (ev.detail > 0) this.toggleControlsBtn.blur();
    });

    controlBar.append(btnPause, this.toggleControlsBtn);

    this.controlDrawerEl = document.createElement('div');
    this.controlDrawerEl.id = 'story16-control-drawer';
    this.controlDrawerEl.className = 'story16-control-drawer';

    const title = document.createElement('div');
    const titleStrong = document.createElement('strong');
    titleStrong.textContent = '본편 1-6 프로토타입 (후보 경로) ';
    const titleTag = document.createElement('span');
    titleTag.style.color = '#fbbf24';
    titleTag.textContent = '[TEST 규칙·미측정 분리]';
    title.append(titleStrong, titleTag);
    this.controlDrawerEl.appendChild(title);

    const stageGrid = document.createElement('div');
    stageGrid.className = 'story16-stage-grid';
    stageGrid.setAttribute('role', 'group');
    stageGrid.setAttribute('aria-label', '단계 전환');
    const stageDefs: readonly [Story16StageId, string][] = [
      ['balloon', '1: 열기구 (163232)'],
      ['balloon_storm', '2: 폭풍·화재 (163240)'],
      ['descent', '3: 구름 낙하 (163254)'],
      ['sushi_restaurant_after_crash', '4: 착지 후 식당 (163303)']
    ];
    for (const [id, label] of stageDefs) {
      const btn = this.makeControlBtn(label, () => this.cb.onTransitionStage(id));
      btn.dataset.stageBtn = id;
      this.stageButtons.push(btn);
      stageGrid.appendChild(btn);
    }
    this.controlDrawerEl.appendChild(stageGrid);

    const actionGrid = document.createElement('div');
    actionGrid.className = 'story16-action-grid';
    actionGrid.setAttribute('role', 'group');
    actionGrid.setAttribute('aria-label', '테스트 동작');
    const btnSalads = this.makeControlBtn('샐러드 3종 큐(TEST)', () =>
      this.cb.onResetPreset('salads_3')
    );
    btnSalads.id = 'btn-story16-reset-salads';
    const btnSushiCoexist = this.makeControlBtn('오이 초밥 카드 추가', () =>
      this.cb.onEnsureSushiCoexistence()
    );
    btnSushiCoexist.id = 'btn-story16-add-sushi';
    const btnInteract = this.makeControlBtn('상호작용 (Space)', () => this.cb.onQuickInteract());
    const btnChop = this.makeControlBtn('썰기·설거지 (C)', () => this.cb.onQuickChop());
    // Toggle buttons: a fixed accessible name + aria-pressed carry the state; the visible text
    // still shows ON/OFF for sighted players.
    this.washBtn = this.makeControlBtn('설거지 모드: OFF', () => this.cb.onToggleWashMode());
    this.washBtn.id = 'btn-story16-toggle-wash';
    this.washBtn.dataset.tone = 'info';
    this.washBtn.setAttribute('aria-label', '설거지 모드');
    this.washBtn.setAttribute('aria-pressed', 'false');
    this.touchBtn = this.makeControlBtn('터치패드: AUTO', () => this.cb.onToggleTouchPad());
    this.touchBtn.id = 'btn-story16-toggle-touch';
    this.touchBtn.dataset.tone = 'info';
    this.touchBtn.setAttribute('aria-label', '터치패드 항상 표시');
    this.touchBtn.setAttribute('aria-pressed', 'false');
    this.qualityBtn = this.makeControlBtn('화질: HIGH', () => this.cb.onToggleQualityTier());
    this.qualityBtn.id = 'btn-story16-toggle-quality';
    this.qualityBtn.dataset.tone = 'warn';
    this.qualityBtn.setAttribute('aria-label', '저화질 모드');
    this.qualityBtn.setAttribute('aria-pressed', 'false');
    const btnVerify = this.makeControlBtn('자체 검증 실행', () => this.cb.onRunAutoVerify());
    btnVerify.id = 'btn-story16-auto-verify';
    btnVerify.dataset.tone = 'verify';

    actionGrid.append(
      btnSalads,
      btnSushiCoexist,
      btnInteract,
      btnChop,
      this.washBtn,
      this.touchBtn,
      this.qualityBtn,
      btnVerify
    );
    this.controlDrawerEl.appendChild(actionGrid);

    this.statusLineEl = document.createElement('div');
    this.statusLineEl.id = 'story16-status-readout';
    this.controlDrawerEl.appendChild(this.statusLineEl);

    const keyHint = document.createElement('div');
    keyHint.className = 'story16-key-hint';
    keyHint.textContent =
      '조작: WASD/방향키 이동 · Space 집기/담기/배식 · C 썰기 · V 셰프 교대 · P 일시정지 · 1~4 단계전환';
    this.controlDrawerEl.appendChild(keyHint);

    this.controlPanelEl.append(controlBar, this.controlDrawerEl);

    this.promptEl = document.createElement('div');
    this.promptEl.className = 'story16-prompt';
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

  private syncDrawerToggleState(): void {
    this.toggleControlsBtn.setAttribute('aria-expanded', String(this.controlsExpanded));
    this.toggleControlsBtn.textContent = this.controlsExpanded ? '개발 도구 ▴' : '개발 도구 ▾';
  }

  private makeControlBtn(text: string, onClick: () => void): HTMLButtonElement {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'story16-ctrl-btn';
    btn.textContent = text;
    btn.addEventListener('click', onClick);
    return btn;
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
        // New failure: show center banner (1400ms auto-hide; refires restart the timer).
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
        this.ordersMoreEl.className = 'story16-orders__more';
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
        this.emptyOrdersEl.className = 'story16-orders-empty';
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
      this.timerValEl.textContent = timerText;
      this.lastTimerText = timerText;
    }

    // Bar width follows the whole second shown on the clock (throttled to display units).
    const shownSeconds = Math.max(0, Math.ceil(snap.remainingSeconds));
    const ratio = Math.max(0, Math.min(1, shownSeconds / 250));
    const barWidth = `${(ratio * 100).toFixed(1)}%`;
    if (barWidth !== this.lastTimerBarWidth) {
      this.timerFillEl.style.width = barWidth;
      this.lastTimerBarWidth = barWidth;
    }
    const barColor =
      timerState !== 'normal' ? '#ef4444' : ratio > 0.5 ? '#22c55e' : ratio > 0.25 ? '#eab308' : '#ef4444';
    if (barColor !== this.lastTimerBarColor) {
      this.timerFillEl.style.background = barColor;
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
      this.timerPhaseEl.textContent = label;
      this.lastTimerLabel = label;
    }
  }

  /** Context prompt: 1–2 possible actions at the nearest station; hidden when none (memoized write). */
  private renderStationPrompt(snap: Story16StateSnapshot, nearestStation: Story16StationSpec | null): void {
    const actions = nearestStation && snap.phase !== 'ENDED' ? stationPromptActions(snap, nearestStation) : [];
    // Labels are fixed strings from this file (no user input), so innerHTML is safe here.
    const html = actions
      .map((a) => (a.key ? `${a.label} <span class="story16-prompt__key">(${a.key})</span>` : a.label))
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
      el.className = 'story16-score-pop';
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
   * Order-failed banner (center band, 1400ms auto-hide; a same-orderId refire just refreshes the
   * text and restarts the timer). Only entered from `renderOrders` on a `lifecycle` transition
   * into `expired` — old snapshots without `lifecycle` are treated as `waiting` and never throw.
   */
  private showFailedBanner(orderId: string, labelKo: string): void {
    if (this.failedShownOrderIds.has(orderId)) return;
    const text = `주문 실패 — ${labelKo}`;
    if (!this.failedBannerEl) {
      this.failedBannerEl = document.createElement('div');
      this.failedBannerEl.className = 'story16-order-failed-banner';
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

    // Score update (real state only; never generate synthetic stars or score)
    const scoreText = String(snap.score);
    if (scoreText !== this.lastScoreText) {
      this.scoreValEl.textContent = scoreText;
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
      this.scoreMetaEl.textContent = scoreNote;
      this.lastScoreNote = scoreNote;
    }

    this.renderTimer(snap);

    // Highlight active stage button (only when the stage changes)
    if (snap.stage !== this.lastStage) {
      this.lastStage = snap.stage;
      for (const btn of this.stageButtons) {
        const active = btn.dataset.stageBtn === snap.stage;
        btn.dataset.active = String(active);
        // Current stage is a selection, not a toggle: expose it with aria-current.
        if (active) btn.setAttribute('aria-current', 'step');
        else btn.removeAttribute('aria-current');
      }
    }

    const washOn = snap.plateReturnMode === 'dirty';
    if (washOn !== this.lastWashOn) {
      this.lastWashOn = washOn;
      this.washBtn.textContent = washOn ? '설거지 모드: ON' : '설거지 모드: OFF';
      this.washBtn.dataset.active = String(washOn);
      this.washBtn.setAttribute('aria-pressed', washOn ? 'true' : 'false');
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
      .map(
        ([id, item]) =>
          `${id} ${item ? (item.kind === 'plate' ? '접시' : item.kind === 'dirty_plate' ? '더러운 접시' : item.ingredient) : '빈손'}`
      )
      .join(' · ');

    const nearestText = nearestStation ? `${nearestStation.labelKo} (${nearestStation.stationId})` : '없음';
    // The dev readout only rebuilds when its text actually changed.
    const statusSig = [
      snap.stage,
      snap.hasUnfinishedSaladAndSushiCoexistence ? 'Y' : 'N',
      snap.activeActorId,
      otherChefs,
      heldText,
      snap.ruleModuleId,
      snap.comboStreak,
      snap.expiredOrderCount,
      nearestText,
      snap.lastActionMessage
    ].join('\u0001');
    if (statusSig !== this.lastStatusSig) {
      this.lastStatusSig = statusSig;
      this.statusLineEl.replaceChildren();
      appendBoldLine(this.statusLineEl, [
        '단계: ',
        { bold: snap.stage },
        ' · 공존(샐러드+초밥): ',
        { bold: snap.hasUnfinishedSaladAndSushiCoexistence ? 'YES' : 'NO' }
      ]);
      appendBoldLine(this.statusLineEl, [
        '셰프: ',
        { bold: snap.activeActorId },
        ' 조작 중 (V 교대)',
        otherChefs ? ` · 대기 ${otherChefs}` : ''
      ]);
      appendBoldLine(this.statusLineEl, [
        `손: ${heldText} · 규칙: ${snap.ruleModuleId} (콤보 ${snap.comboStreak} · 만료 ${snap.expiredOrderCount})`
      ]);
      appendBoldLine(this.statusLineEl, [`근접 작업대: ${nearestText}`]);
      appendBoldLine(this.statusLineEl, [`안내: ${snap.lastActionMessage}`]);

      const unmeasuredLine = document.createElement('div');
      unmeasuredLine.style.color = '#94a3b8';
      unmeasuredLine.textContent = 'UNMEASURED: 추락시점·주문주기RNG·생선초밥·팁/배수/벌점';
      this.statusLineEl.append(unmeasuredLine);
    }
  }

  public setTouchSafeBottomMargin(bottomPx: number): void {
    this.touchSafeBottomPx = Math.max(14, Math.round(bottomPx));
    const px = `calc(${this.touchSafeBottomPx}px + env(safe-area-inset-bottom, 0px))`;
    this.scoreCardEl.style.bottom = px;
    this.timerCardEl.style.bottom = px;
    // Context prompt sits above the cards (and above the campaign status bar on touch/narrow layouts).
    if (this.touchSafeBottomPx > 14) {
      this.promptEl.style.bottom = `calc(${this.touchSafeBottomPx + PROMPT_TOUCH_OFFSET_PX}px + env(safe-area-inset-bottom, 0px))`;
    } else {
      this.promptEl.style.bottom = '';
    }
  }

  public syncDeviceControls(touchForceVisible: boolean, qualityTier: 'high' | 'low'): void {
    if (touchForceVisible !== this.lastTouchForceVisible) {
      this.lastTouchForceVisible = touchForceVisible;
      this.touchBtn.textContent = touchForceVisible ? '터치패드: ON' : '터치패드: AUTO';
      this.touchBtn.dataset.active = String(touchForceVisible);
      this.touchBtn.setAttribute('aria-pressed', touchForceVisible ? 'true' : 'false');
    }
    if (qualityTier !== this.lastQualityTier) {
      this.lastQualityTier = qualityTier;
      const isLowQuality = qualityTier === 'low';
      this.qualityBtn.textContent = isLowQuality ? '화질: LOW' : '화질: HIGH';
      this.qualityBtn.dataset.active = String(isLowQuality);
      this.qualityBtn.setAttribute('aria-pressed', isLowQuality ? 'true' : 'false');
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
    backdrop.className = 'story16-guide';
    backdrop.setAttribute('role', 'dialog');
    backdrop.setAttribute('aria-modal', 'true');
    backdrop.setAttribute('aria-labelledby', 'story16-guide-title');
    backdrop.hidden = true;
    backdrop.style.display = 'none';

    const card = document.createElement('div');
    card.className = 'story16-guide__card';
    const title = document.createElement('h2');
    title.id = 'story16-guide-title';
    title.className = 'story16-guide__title';
    title.textContent = '조작 안내';

    const list = document.createElement('ul');
    list.className = 'story16-guide__list';
    list.setAttribute('role', 'list');
    for (const row of FIRST_RUN_GUIDE_ROWS) {
      const item = document.createElement('li');
      item.className = 'story16-guide__item';
      const keys = document.createElement('span');
      keys.className = 'story16-guide__keys';
      keys.textContent = row.keys;
      const desc = document.createElement('span');
      desc.className = 'story16-guide__desc';
      desc.textContent = row.desc;
      item.append(keys, desc);
      list.appendChild(item);
    }

    const actions = document.createElement('div');
    actions.className = 'story16-guide__actions';
    actions.setAttribute('role', 'group');
    actions.setAttribute('aria-label', '조작 안내 버튼');
    const startBtn = document.createElement('button');
    startBtn.type = 'button';
    startBtn.className = 'story16-ui-tab story16-guide__btn';
    startBtn.textContent = '시작 (Enter)';
    startBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.guideOnStart?.();
    });
    const dismissBtn = document.createElement('button');
    dismissBtn.type = 'button';
    dismissBtn.className = 'story16-ui-tab story16-guide__btn';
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
