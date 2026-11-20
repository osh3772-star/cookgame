import './title.css';
import {
  mountFoodTruckBackdrop,
  type FoodTruckBackdropHandle,
  type FoodTruckSeat
} from './food-truck-backdrop';
import { parseChefAppearanceId } from '../chef/ChefVisual';

const SHUTTER_OPEN_MS = 260;
const SEAT_INDEXES = [0, 1, 2, 3] as const;
const SEAT_QUERY_KEYS = ['chef', 'chef2', 'chef3', 'chef4'] as const;

const BUNTING_COLORS: readonly string[] = [
  '#2fa8d8',
  '#f2c531',
  '#57b04a',
  '#e04a3c',
  '#2f7fc4',
  '#f29a3c',
  '#66c2e6'
];

function create<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  return node;
}

function prefersReducedMotion(): boolean {
  if (typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Seats for the 3D kitchen behind the window: `?players=1..4` with the same `chef` / `chef2..4`
 * keys the game uses. Missing values fall back to the default chef, so the backdrop always has
 * at least one cook behind the counter.
 */
function readSeats(): readonly FoodTruckSeat[] {
  const seats: FoodTruckSeat[] = [{ seatIndex: 0, chef: 'default' }];
  if (typeof window === 'undefined' || typeof window.location === 'undefined') return seats;

  let params: URLSearchParams;
  try {
    params = new URL(window.location.href).searchParams;
  } catch {
    return seats;
  }

  const rawPlayers = params.get('players');
  const count =
    rawPlayers === '2' || rawPlayers === '3' || rawPlayers === '4' ? Number(rawPlayers) : 1;

  seats.length = 0;
  for (let index = 0; index < count; index += 1) {
    seats.push({
      seatIndex: SEAT_INDEXES[index],
      chef: parseChefAppearanceId(params.get(SEAT_QUERY_KEYS[index])) ?? 'default'
    });
  }
  return seats;
}

/**
 * Renders the Overcooked! 2 title screen into `root`.
 *
 * Layout follows the original `press-buttons-to-continue` composition: a warm orange food-truck
 * window frame over a real 3D kitchen backdrop (the project's own chef GLBs behind a counter,
 * rendered by `food-truck-backdrop.ts`), a silver corrugated roller shutter with rivets, the
 * `OVERCOOKED! 2` wordmark on the shutter, the 4.8:1 `게임 시작` ui-tab button and the shoulder
 * keycap hints. Clicking the button (or pressing Enter / Space / L / R) rolls the shutter up and
 * then calls `next()` exactly once.
 *
 * Background art is drawn with CSS plus the live 3D scene; no reference capture is used.
 */
export function renderTitle(root: HTMLElement, next: () => void): void {
  let started = false;

  const screen = create('section', 'oc2-title');
  screen.setAttribute('aria-label', '오버쿡드 2 타이틀 화면');

  const stage = create('div', 'oc2-title-stage');
  const frame = create('div', 'oc2-truck-frame');
  const windowEl = create('div', 'oc2-truck-window');

  // Live 3D kitchen seen through the window; the shutter sits in front of it.
  const sceneEl = create('div', 'oc2-truck-scene');

  // Roller shutter: the moving panel that hides the menu while the game loads.
  const shutter = create('div', 'oc2-shutter');
  const inner = create('div', 'oc2-shutter-inner');

  const emblem = create('div', 'oc2-title-emblem');
  const wordmarkWrap = create('div', 'oc2-title-wordmark-wrap');
  const wordmark = create('h1', 'oc2-title-wordmark');
  wordmark.textContent = 'OVERCOOKED!';
  const numeral = create('span', 'oc2-title-numeral');
  numeral.setAttribute('aria-label', '2');
  numeral.textContent = '2';
  wordmarkWrap.append(wordmark, numeral);

  const subtitle = create('p', 'oc2-title-subtitle');
  subtitle.textContent = '오버쿡드 2';
  emblem.append(wordmarkWrap, subtitle);

  const actions = create('div', 'oc2-title-actions');
  const startButton = create('button', 'oc2-ui-tab');
  startButton.type = 'button';
  startButton.dataset.actionId = 'start';
  const startLabel = create('span', 'oc2-ui-tab-label');
  startLabel.textContent = '게임 시작';
  startButton.append(startLabel);
  startButton.addEventListener('click', () => triggerStart());
  actions.append(startButton);

  // Desktop shoulder hints (blank keycap art from the original title capture).
  const keyhints = create('div', 'oc2-title-keyhints');
  keyhints.setAttribute('aria-hidden', 'true');
  for (const [side, letter] of [['left', 'L'], ['right', 'R']] as const) {
    const keycap = create('span', `oc2-title-keycap oc2-title-keycap--${side}`);
    const letterEl = document.createElement('b');
    letterEl.textContent = letter;
    keycap.append(letterEl);
    keyhints.append(keycap);
  }
  const keyhintsText = document.createElement('span');
  keyhintsText.className = 'oc2-title-keyhints-text';
  keyhintsText.textContent = '버튼으로 시작';
  keyhints.append(keyhintsText);

  inner.append(emblem, actions, keyhints);
  shutter.append(inner);
  windowEl.append(sceneEl, shutter);

  // Bunting rope strung along the bottom of the truck window.
  const bunting = create('div', 'oc2-bunting');
  bunting.setAttribute('aria-hidden', 'true');
  BUNTING_COLORS.forEach((color, index) => {
    const flag = create('span', 'oc2-bunting-flag');
    flag.style.left = `${3 + index * 13.5}%`;
    flag.style.setProperty('--flag', color);
    bunting.append(flag);
  });

  frame.append(windowEl, bunting);
  stage.append(frame);

  const footer = create('footer', 'oc2-title-footer');
  const ribbon = create('div', 'oc2-controls-ribbon');
  ribbon.setAttribute('aria-label', '조작 안내');
  const keycap = create('kbd', 'oc2-keycap');
  keycap.textContent = 'Enter';
  const hintText = document.createElement('span');
  hintText.textContent = '시작';
  ribbon.append(keycap, hintText);
  footer.append(ribbon);

  screen.append(stage, footer);

  let backdrop: FoodTruckBackdropHandle | null = null;

  /** Rolls the shutter up, then hands control over exactly once. */
  function triggerStart(): void {
    if (started) return;
    started = true;
    screen.classList.add('oc2-title--opening');
    startButton.disabled = true;
    const finish = (): void => {
      if (!screen.isConnected) return;
      // Release the WebGL context before the screen is replaced by the next one.
      backdrop?.dispose();
      backdrop = null;
      next();
    };
    if (prefersReducedMotion()) {
      finish();
      return;
    }
    window.setTimeout(finish, SHUTTER_OPEN_MS);
  }

  screen.addEventListener('keydown', (event: KeyboardEvent) => {
    if (event.defaultPrevented || event.repeat) return;
    const key = event.key;
    // The original prompt reads "L / R buttons to continue"; both start the game here too.
    if (key === 'l' || key === 'L' || key === 'r' || key === 'R') {
      event.preventDefault();
      triggerStart();
      return;
    }
    if ((key === 'Enter' || key === ' ') && event.target !== startButton) {
      event.preventDefault();
      triggerStart();
    }
  });

  root.replaceChildren(screen);
  backdrop = mountFoodTruckBackdrop(sceneEl, readSeats());
  startButton.focus({ preventScroll: true });
}
