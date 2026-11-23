import './title.css';
import { playUi, setScreenBgm } from './frontend-audio';

const SHUTTER_OPEN_MS = 380;
const TITLE_ASSET_BASE = '/assets/frontend/title-v2/';

function create<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  return node;
}

function createImg(file: string, className: string, alt = ''): HTMLImageElement {
  const img = new Image();
  img.src = TITLE_ASSET_BASE + file;
  img.className = className;
  img.alt = alt;
  img.draggable = false;
  if (!alt) img.setAttribute('aria-hidden', 'true');
  return img;
}

function prefersReducedMotion(): boolean {
  if (typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Renders the Overcooked! 2 title screen (`OVERCOOKED! 2` + `A / 스페이스바를 눌러서 계속합니다`)
 * using the clean food-truck backdrop and separated shutter/logo/prompt layers from `title-v2`.
 * Pressing Space / Enter / A / L / R or clicking rolls only the inner shutter upward inside the
 * yellow window frame before transitioning to the main menu (`next()`).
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
  const bg = createImg('title_screen_clean.png', 'oc2-title-bg');

  const win = create('div', 'oc2-title-window');
  win.setAttribute('aria-hidden', 'true');
  const shutter = create('div', 'oc2-title-shutter');
  const shutterPanel = createImg('shutter_panel_blank.png', 'oc2-title-shutter-panel');
  const logo = createImg('logo_complete.png', 'oc2-title-logo', 'OVERCOOKED! 2');
  const prompt = createImg(
    'start_prompt_full.png',
    'oc2-title-prompt',
    'A / 스페이스바를 눌러서 계속합니다'
  );
  shutter.append(shutterPanel, logo, prompt);
  win.append(shutter);

  const pulseHint = create('span', 'oc2-title-sr-hint');
  pulseHint.textContent = '스페이스바, Enter 또는 클릭으로 메인 메뉴 입장';

  frame.append(bg, win, pulseHint);
  action.append(frame);
  screen.append(action);

  function triggerStart(): void {
    if (started) return;
    started = true;
    playUi('ui.confirm');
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
  setScreenBgm('bgm.menu');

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
