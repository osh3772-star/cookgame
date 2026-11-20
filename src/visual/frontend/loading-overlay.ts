/**
 * Mobile Loading Overlay — Initial screen loading barrier for Overcooked! 2
 * Ensures mobile and desktop users see a themed, accessible status banner during
 * backdrop and asset initialization, preventing blank / white screen flashes.
 */

export interface LoadingOverlayHandle {
  /**
   * Schedules dismissal of the overlay on the next animation frame,
   * transitioning opacity to 0 and removing the overlay from the DOM.
   * Safe to call multiple times (idempotent).
   */
  dismiss: () => void;
}

const OVERLAY_ID = 'oc2-mobile-loading-overlay';
const HARD_TIMEOUT_MS = 4000;
const FADEOUT_DURATION_MS = 240;

/**
 * Creates and displays the full-screen loading overlay.
 * Guaranteed safe to call in Node / Vitest environments (no-op guard).
 */
export function showLoadingOverlay(): LoadingOverlayHandle {
  if (typeof document === 'undefined') {
    return { dismiss: () => {} };
  }

  // Idempotent: if already present, return the existing handle behavior
  const existing = document.getElementById(OVERLAY_ID);
  if (existing) {
    let dismissed = false;
    return {
      dismiss: () => {
        if (dismissed) return;
        dismissed = true;
        dismissOverlay(existing);
      }
    };
  }

  const overlay = document.createElement('div');
  overlay.id = OVERLAY_ID;
  overlay.className = 'oc2-loading-overlay';
  overlay.setAttribute('role', 'status');
  overlay.setAttribute('aria-live', 'polite');
  overlay.setAttribute('aria-label', '오버쿡드 2 불러오는 중…');

  const content = document.createElement('div');
  content.className = 'oc2-loading-content';

  const emblem = document.createElement('div');
  emblem.className = 'oc2-loading-emblem';

  const title = document.createElement('h1');
  title.className = 'oc2-loading-title';
  title.textContent = '오버쿡드';

  const numeral = document.createElement('div');
  numeral.className = 'oc2-loading-numeral';
  numeral.setAttribute('aria-hidden', 'true');
  numeral.textContent = '2';

  emblem.appendChild(title);
  emblem.appendChild(numeral);

  const status = document.createElement('p');
  status.className = 'oc2-loading-status';
  status.textContent = '불러오는 중…';

  const dots = document.createElement('div');
  dots.className = 'oc2-loading-dots';
  dots.setAttribute('aria-hidden', 'true');

  for (let i = 0; i < 3; i++) {
    const dot = document.createElement('span');
    dot.className = 'oc2-loading-dot';
    dots.appendChild(dot);
  }

  content.appendChild(emblem);
  content.appendChild(status);
  content.appendChild(dots);
  overlay.appendChild(content);

  // Mount immediately to document.body (covering #game-menu via position: fixed)
  const mountTarget = document.body ?? document.documentElement;
  if (mountTarget) {
    mountTarget.appendChild(overlay);
  }

  let dismissed = false;
  let hardTimeoutId: ReturnType<typeof setTimeout> | null = setTimeout(() => {
    dismiss();
  }, HARD_TIMEOUT_MS);

  function dismiss(): void {
    if (dismissed) return;
    dismissed = true;
    if (hardTimeoutId !== null) {
      clearTimeout(hardTimeoutId);
      hardTimeoutId = null;
    }
    dismissOverlay(overlay);
  }

  return { dismiss };
}

function dismissOverlay(overlay: HTMLElement): void {
  if (!overlay.isConnected) return;

  const performDismiss = (): void => {
    if (!overlay.isConnected) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReducedMotion) {
      overlay.remove();
      return;
    }

    overlay.classList.add('oc2-loading-overlay--dismissing');

    let cleanedUp = false;
    let fallbackTimer: ReturnType<typeof setTimeout> | null = null;

    const cleanUp = (): void => {
      if (cleanedUp) return;
      cleanedUp = true;
      if (fallbackTimer !== null) {
        clearTimeout(fallbackTimer);
        fallbackTimer = null;
      }
      overlay.removeEventListener('transitionend', onTransitionEnd);
      if (overlay.parentNode) {
        overlay.remove();
      }
    };

    const onTransitionEnd = (event: TransitionEvent): void => {
      if (event.target === overlay && event.propertyName === 'opacity') {
        cleanUp();
      }
    };

    overlay.addEventListener('transitionend', onTransitionEnd);

    // Safety fallback timer ensuring removal even if transitionend doesn't fire
    fallbackTimer = setTimeout(cleanUp, FADEOUT_DURATION_MS + 120);
  };

  if (typeof requestAnimationFrame !== 'undefined') {
    requestAnimationFrame(performDismiss);
  } else {
    setTimeout(performDismiss, 16);
  }
}
