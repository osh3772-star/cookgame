// Online two-player Story 1-6 page bootstrap.
//
// Query:
//   ?server=<origin>        room server origin (default: this host on :8787)
//   ?room=<CODE>            join (or resume) this room right after boot
//   ?chef=default|glasses   local chef look
//   ?quality=low|high       render quality
//
// The boot bar only advances when a real boot step completes (init → assets → scene → lobby);
// it is revealed from the left by clipping, never with an invented percentage.

import { parseChefAppearanceId } from '../../../src/visual/chef/ChefVisual';
import {
  Story16OnlineClientApp,
  type Story16OnlineBootProgress
} from '../../../src/online/Story16OnlineClientApp';

declare global {
  interface Window {
    __ONLINE_1_6__?: Story16OnlineClientApp;
  }
}

function setBootProgress(ratio: number, message: string): void {
  const clamped = Math.max(0, Math.min(1, ratio));
  const fill = document.getElementById('online16-boot-fill');
  const track = document.getElementById('online16-boot-progress');
  const text = document.getElementById('online16-boot-message');
  if (fill) fill.style.clipPath = `inset(0 ${((1 - clamped) * 100).toFixed(2)}% 0 0)`;
  if (track) track.setAttribute('aria-valuenow', clamped.toFixed(2));
  if (text) text.textContent = message;
}

function hideBootStatus(): void {
  const overlay = document.getElementById('online16-boot-status');
  if (overlay) overlay.hidden = true;
}

/** Error recovery card inside the boot card: message + retry (reload) + back to the map. */
function showBootError(error: unknown): void {
  const overlay = document.getElementById('online16-boot-status');
  const title = document.getElementById('online16-boot-title');
  const text = document.getElementById('online16-boot-message');
  const track = document.getElementById('online16-boot-progress');
  if (overlay) overlay.hidden = false;
  if (title) title.textContent = '온라인 주방을 열지 못했습니다';
  const detail = error instanceof Error && error.message ? error.message : String(error ?? '');
  if (text) {
    text.textContent = detail
      ? `불러오는 중 문제가 생겼습니다: ${detail}`
      : '불러오는 중 문제가 생겼습니다.';
    text.setAttribute('role', 'alert');
  }
  if (track) track.hidden = true;
  const card = text?.closest('.online16-boot-card');
  if (!card || card.querySelector('[data-online16-recovery]')) return;
  const actions = document.createElement('div');
  actions.dataset.online16Recovery = 'true';
  actions.style.cssText = 'display:flex;gap:10px;flex-wrap:wrap;justify-content:center;';
  const button = (label: string, onClick: () => void): HTMLButtonElement => {
    const el = document.createElement('button');
    el.type = 'button';
    el.textContent = label;
    el.style.cssText =
      'min-width:120px;padding:10px 16px;border:1px solid #966644;border-radius:10px;' +
      'background:#ecae52;color:#3c2214;font:800 14px/1.2 inherit;cursor:pointer;';
    el.addEventListener('click', onClick, { once: true });
    return el;
  };
  actions.append(
    button('다시 시도', () => window.location.reload()),
    button('맵 선택으로', () => {
      window.location.href = '/#map';
    })
  );
  card.append(actions);
  actions.querySelector('button')?.focus();
}

async function bootstrapOnline16(): Promise<void> {
  const stage = document.getElementById('online16-stage');
  const ui = document.getElementById('online16-ui');
  if (!stage || !ui) throw new Error('#online16-stage / #online16-ui 컨테이너가 없습니다.');

  const params = new URLSearchParams(window.location.search);
  const server = params.get('server')?.trim() || undefined;
  const room = params.get('room')?.trim().toUpperCase() || null;
  const chefAppearance = parseChefAppearanceId(params.get('chef')?.trim().toLowerCase()) ?? 'default';
  const quality = params.get('quality') === 'low' ? 'low' : 'high';

  const app = new Story16OnlineClientApp({
    stageContainer: stage,
    uiContainer: ui,
    serverBaseUrl: server,
    initialRoomCode: room,
    chefAppearance,
    qualityTier: quality
  });
  window.__ONLINE_1_6__ = app;

  let disposed = false;
  window.addEventListener('pagehide', (event) => {
    // A page kept in the back/forward cache is restored as-is; only a real unload disposes.
    if (event.persisted || disposed) return;
    disposed = true;
    app.dispose();
  });

  setBootProgress(0, '온라인 주방을 준비하는 중…');
  await app.init((progress: Story16OnlineBootProgress) => {
    setBootProgress(progress.ratio, progress.message);
  });
  if (disposed) return;
  hideBootStatus();
  stage.focus({ preventScroll: true });
}

void bootstrapOnline16().catch((error: unknown) => {
  console.error('[Online16] Bootstrap failed:', error);
  showBootError(error);
});
