import './title.css';

/**
 * Renders the Overcooked! 2 title screen into `root`.
 * Uses the original capture background `/assets/frontend/main/original-capture-road-kitchen.jpg`
 * and `/assets/frontend/*.png` UI assets.
 * Primary action "게임 시작" invokes `next()`.
 */
export function renderTitle(root: HTMLElement, next: () => void): void {
  let started = false;
  const triggerStart = (): void => {
    if (started) return;
    started = true;
    next();
  };

  const screen = document.createElement('section');
  screen.className = 'oc2-title';
  screen.setAttribute('aria-label', '오버쿡드 2 타이틀 화면');

  // Center emblem + single working primary action
  const center = document.createElement('div');
  center.className = 'oc2-title-center';

  const emblem = document.createElement('div');
  emblem.className = 'oc2-title-emblem';

  const wordmarkWrap = document.createElement('div');
  wordmarkWrap.className = 'oc2-title-wordmark-wrap';

  const wordmark = document.createElement('h1');
  wordmark.className = 'oc2-title-wordmark';
  wordmark.textContent = 'OVERCOOKED!';

  const numeral = document.createElement('span');
  numeral.className = 'oc2-title-numeral';
  numeral.setAttribute('aria-label', '2');
  numeral.textContent = '2';

  wordmarkWrap.append(wordmark, numeral);

  const subtitle = document.createElement('p');
  subtitle.className = 'oc2-title-subtitle';
  subtitle.textContent = '오버쿡드 2';

  emblem.append(wordmarkWrap, subtitle);

  const actions = document.createElement('div');
  actions.className = 'oc2-title-actions';

  const startButton = document.createElement('button');
  startButton.type = 'button';
  startButton.className = 'oc2-ui-tab';
  startButton.dataset.actionId = 'start';
  const startLabel = document.createElement('span');
  startLabel.className = 'oc2-ui-tab-label';
  startLabel.textContent = '게임 시작';
  startButton.append(startLabel);
  startButton.addEventListener('click', triggerStart);

  actions.append(startButton);
  center.append(emblem, actions);

  // Single bottom-left controls hint
  const footer = document.createElement('footer');
  footer.className = 'oc2-title-footer';

  const ribbon = document.createElement('div');
  ribbon.className = 'oc2-controls-ribbon';
  ribbon.setAttribute('aria-label', '조작 안내');

  const keycap = document.createElement('span');
  keycap.className = 'oc2-keycap';
  keycap.textContent = 'Enter';

  const hintText = document.createElement('span');
  hintText.textContent = '시작';

  ribbon.append(keycap, hintText);
  footer.append(ribbon);

  screen.append(center, footer);

  screen.addEventListener('keydown', (event: KeyboardEvent) => {
    if (event.defaultPrevented || event.repeat) return;
    if ((event.key === 'Enter' || event.key === ' ') && event.target !== startButton) {
      event.preventDefault();
      triggerStart();
    }
  });

  root.replaceChildren(screen);
  startButton.focus({ preventScroll: true });
}
