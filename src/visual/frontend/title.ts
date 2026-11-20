import './title.css';

const SHUTTER_OPEN_MS = 260;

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
 * Renders the Overcooked! 2 title screen into `root`.
 *
 * Layout follows the original `press-buttons-to-continue` capture: the approved road-kitchen
 * background behind an orange food-truck window frame, a silver corrugated roller shutter with
 * rivets, the `OVERCOOKED! 2` wordmark on the shutter, the 4.8:1 `게임 시작` ui-tab button and the
 * shoulder keycap hints. Clicking the button (or pressing Enter / Space / L / R) rolls the shutter
 * up and then calls `next()` exactly once.
 *
 * Uses `/assets/frontend/main/original-capture-road-kitchen.jpg` and `/assets/frontend/*.png`.
 */
export function renderTitle(root: HTMLElement, next: () => void): void {
  let started = false;

  const screen = create('section', 'oc2-title');
  screen.setAttribute('aria-label', '오버쿡드 2 타이틀 화면');

  const stage = create('div', 'oc2-title-stage');
  const frame = create('div', 'oc2-truck-frame');
  const windowEl = create('div', 'oc2-truck-window');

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
  windowEl.append(shutter);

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

  /** Rolls the shutter up, then hands control over exactly once. */
  function triggerStart(): void {
    if (started) return;
    started = true;
    screen.classList.add('oc2-title--opening');
    startButton.disabled = true;
    const finish = (): void => {
      if (!screen.isConnected) return;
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
  startButton.focus({ preventScroll: true });
}
