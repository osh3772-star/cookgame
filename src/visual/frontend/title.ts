import './title.css';

const SHUTTER_OPEN_MS = 300;
const TITLE_IMAGE_URL = '/assets/frontend/title-shutter-screen.jpg';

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
 * Renders the Overcooked! 2 title screen (`OVERCOOKED! 2` + `A / 스페이스바를 눌러서 계속합니다`)
 * using the delivered corrugated-shutter artwork as the full entry screen. Clicking or pressing
 * Space / Enter / A / L / R rolls the shutter up and transitions to the main menu (`next()`).
 */
export function renderTitle(root: HTMLElement, next: () => void): () => void {
  let started = false;
  let timerId: number | null = null;

  const screen = create('section', 'oc2-title');
  screen.setAttribute('aria-label', '오버쿡드 2 타이틀 화면');

  const action = create('button', 'oc2-title-canvas-btn');
  action.type = 'button';
  action.dataset.actionId = 'start';
  action.setAttribute('aria-label', '스페이스바 또는 클릭으로 계속하기');

  const frame = create('div', 'oc2-title-frame');
  const artwork = create('img', 'oc2-title-artwork');
  artwork.src = TITLE_IMAGE_URL;
  artwork.alt = 'OVERCOOKED! 2 — 스페이스바를 눌러서 계속합니다';
  artwork.draggable = false;

  const pulseHint = create('span', 'oc2-title-sr-hint');
  pulseHint.textContent = '스페이스바, Enter 또는 클릭으로 메인 메뉴 입장';

  frame.append(artwork, pulseHint);
  action.append(frame);
  screen.append(action);

  function triggerStart(): void {
    if (started) return;
    started = true;
    screen.classList.add('oc2-title--opening');
    action.disabled = true;
    const finish = (): void => {
      if (!screen.isConnected) return;
      next();
    };
    if (prefersReducedMotion()) {
      finish();
      return;
    }
    timerId = window.setTimeout(finish, SHUTTER_OPEN_MS);
  }

  const onClick = (): void => triggerStart();
  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.defaultPrevented || event.repeat) return;
    const key = event.key;
    if (
      key === ' ' ||
      key === 'Enter' ||
      key === 'a' ||
      key === 'A' ||
      key === 'l' ||
      key === 'L' ||
      key === 'r' ||
      key === 'R'
    ) {
      event.preventDefault();
      triggerStart();
    }
  };

  action.addEventListener('click', onClick);
  window.addEventListener('keydown', onKeyDown);

  root.replaceChildren(screen);
  action.focus({ preventScroll: true });

  return () => {
    if (timerId !== null) {
      window.clearTimeout(timerId);
      timerId = null;
    }
    action.removeEventListener('click', onClick);
    window.removeEventListener('keydown', onKeyDown);
    screen.remove();
  };
}
