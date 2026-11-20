import './save-slots.css';
import { getCampaignLevel } from '../campaign/CampaignLevelCatalog';
import {
  CampaignProgressStore,
  type CampaignLevelProgress
} from '../campaign/CampaignProgressStore';

/**
 * Save-slot screen for the frontend menu (original `new-game` layout).
 *
 * Each slot reads its own campaign progress file:
 *   slot 1 → `oc2.campaign.progress.v1`
 *   slot 2 → `oc2.campaign.progress.v1.slot2`
 *   slot 3 → `oc2.campaign.progress.v1.slot3`
 *
 * A slot with real records shows the accumulated stars and the highest (falling back to the most
 * recently played) stage plus `이어하기` / `슬롯 초기화`. A slot without records, or a browser where
 * storage is unavailable, shows `비어 있음` and `새로 시작` — never invented numbers.
 */

export interface SaveSlotsOptions {
  readonly activeSlot: 1 | 2 | 3;
  readonly onSelectSlot: (slot: 1 | 2 | 3, mode: 'continue' | 'new') => void;
  readonly onBack: () => void;
}

type SlotIndex = 1 | 2 | 3;

const SLOT_INDEXES: readonly SlotIndex[] = [1, 2, 3];
const BASE_STORAGE_KEY = 'oc2.campaign.progress.v1';

function slotStorageKey(slot: SlotIndex): string {
  return slot === 1 ? BASE_STORAGE_KEY : `${BASE_STORAGE_KEY}.slot${slot}`;
}

interface SlotSummary {
  readonly hasRecord: boolean;
  readonly stars: number;
  readonly stage: string | null;
}

function stageLabel(levelId: string): string {
  const entry = getCampaignLevel(levelId);
  if (!entry) return levelId;
  if (entry.kind === 'tutorial') return '튜토리얼';
  if (entry.kind === 'kevin') return `Kevin ${entry.number}`;
  if (typeof entry.world === 'number') return `${entry.world}-${entry.number}`;
  return entry.title;
}

function stageRank(levelId: string): number {
  const entry = getCampaignLevel(levelId);
  if (!entry || typeof entry.world !== 'number') return -1;
  return entry.world * 100 + entry.number;
}

/** Real accumulated stars plus the highest stage (most recent when nothing is rankable). */
function summarize(records: readonly CampaignLevelProgress[]): SlotSummary {
  let stars = 0;
  let bestRank = -1;
  let bestLabel: string | null = null;
  let latestLabel: string | null = null;
  let latestAt = '';

  for (const record of records) {
    if (typeof record.bestStars === 'number' && Number.isFinite(record.bestStars)) {
      stars += Math.max(0, Math.round(record.bestStars));
    }
    const rank = stageRank(record.levelId);
    if (rank > bestRank) {
      bestRank = rank;
      bestLabel = stageLabel(record.levelId);
    }
    if (record.lastPlayedAt > latestAt) {
      latestAt = record.lastPlayedAt;
      latestLabel = stageLabel(record.levelId);
    }
  }

  return {
    hasRecord: records.length > 0,
    stars,
    stage: bestLabel ?? latestLabel
  };
}

function readSlot(storage: Storage | null, slot: SlotIndex): SlotSummary {
  if (storage === null) return { hasRecord: false, stars: 0, stage: null };
  const store = new CampaignProgressStore(storage, slotStorageKey(slot));
  if (store.getLoadStatus() !== 'loaded') return { hasRecord: false, stars: 0, stage: null };
  return summarize(store.getAll());
}

function create<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
  text?: string
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

export function renderSaveSlots(root: HTMLElement, options: SaveSlotsOptions): () => void {
  let storage: Storage | null = null;
  try {
    storage = window.localStorage;
  } catch {
    // Private sessions can deny access; every slot then reads as empty.
    storage = null;
  }

  let active: SlotIndex = options.activeSlot;
  let pendingReset: SlotIndex | null = null;
  let focusAfterDraw = false;

  const screen = create('section', 'oc2-slots');
  screen.setAttribute('aria-label', '세이브 슬롯 선택');

  const head = create('header', 'oc2-slots-head');
  const ribbon = create('h1', 'oc2-slots-ribbon');
  ribbon.append(create('span', 'oc2-slots-ribbon-label', '세이브 슬롯 선택'));
  head.append(ribbon);

  const band = create('div', 'oc2-slots-band');
  const grid = create('div', 'oc2-slots-grid');
  grid.setAttribute('role', 'group');
  grid.setAttribute('aria-label', '세이브 슬롯 3개');
  band.append(grid);

  const footer = create('footer', 'oc2-slots-footer');
  const hint = create('div', 'oc2-slots-hint');
  hint.setAttribute('aria-label', '조작 안내');
  const escKey = create('kbd', 'oc2-slots-keycap', 'Esc');
  const hintText = document.createElement('span');
  hintText.textContent = '뒤로';
  hint.append(escKey, hintText);

  const backButton = create('button', 'oc2-slots-btn oc2-slots-btn--back');
  backButton.type = 'button';
  backButton.append(create('span', 'oc2-slots-btn-label', '뒤로'));
  backButton.addEventListener('click', () => options.onBack());

  footer.append(hint, backButton);
  screen.append(head, band, footer);

  function buildConfirm(slot: SlotIndex): HTMLElement {
    const confirm = create('div', 'oc2-slot-confirm');
    confirm.append(create('span', 'oc2-slot-confirm-text', '이 슬롯만 초기화할까요?'));

    const row = create('div', 'oc2-slot-confirm-row');
    const yes = create('button', 'oc2-slot-confirm-yes', '초기화');
    yes.type = 'button';
    yes.addEventListener('click', () => resetSlot(slot));
    const no = create('button', 'oc2-slot-confirm-no', '취소');
    no.type = 'button';
    no.addEventListener('click', () => {
      pendingReset = null;
      focusAfterDraw = true;
      draw();
    });
    row.append(yes, no);
    confirm.append(row);
    return confirm;
  }

  function buildCard(slot: SlotIndex): HTMLElement {
    const summary = readSlot(storage, slot);
    const card = create('article', 'oc2-slot-card');
    card.dataset.slot = String(slot);
    card.dataset.state = summary.hasRecord ? 'saved' : 'empty';
    card.setAttribute(
      'aria-label',
      `슬롯 ${String(slot).padStart(2, '0')} ${summary.hasRecord ? '저장 기록 있음' : '비어 있음'}`
    );

    const title = create('h2', 'oc2-slot-title', `SLOT ${String(slot).padStart(2, '0')}`);

    const body = create('div', 'oc2-slot-body');
    if (summary.hasRecord) {
      const stage = create('p', 'oc2-slot-stage');
      stage.append(
        create('span', 'oc2-slot-stage-label', '스테이지'),
        create('strong', 'oc2-slot-stage-value', summary.stage ?? '-')
      );
      const stars = create('div', 'oc2-slot-stars');
      stars.setAttribute('role', 'img');
      stars.setAttribute('aria-label', `누적 별 ${summary.stars}개`);
      stars.append(
        create('span', 'oc2-slot-star'),
        create('strong', 'oc2-slot-star-count', String(summary.stars))
      );
      body.append(stage, stars);
    } else {
      body.append(create('p', 'oc2-slot-empty', '비어 있음'));
    }

    const actions = create('div', 'oc2-slot-actions');
    if (pendingReset === slot) {
      actions.append(buildConfirm(slot));
    } else {
      const primary = create('button', 'oc2-slots-btn oc2-slots-btn--primary');
      primary.type = 'button';
      primary.dataset.primary = 'true';
      primary.append(
        create('span', 'oc2-slots-btn-label', summary.hasRecord ? '이어하기' : '새로 시작')
      );
      primary.addEventListener('click', () => {
        options.onSelectSlot(slot, summary.hasRecord ? 'continue' : 'new');
      });
      actions.append(primary);

      if (summary.hasRecord) {
        const reset = create('button', 'oc2-slot-reset', '슬롯 초기화');
        reset.type = 'button';
        reset.addEventListener('click', () => {
          pendingReset = slot;
          focusAfterDraw = true;
          draw();
        });
        actions.append(reset);
      }
    }

    card.append(title, body, actions);
    card.addEventListener('focusin', () => {
      if (active === slot) return;
      active = slot;
      syncActive();
    });
    return card;
  }

  function primaryOf(slot: SlotIndex): HTMLButtonElement | null {
    return grid.querySelector<HTMLButtonElement>(
      `.oc2-slot-card[data-slot="${slot}"] [data-primary]`
    );
  }

  function syncActive(): void {
    const cards = grid.querySelectorAll<HTMLElement>('.oc2-slot-card');
    cards.forEach((card) => {
      const isActive = card.dataset.slot === String(active);
      card.dataset.active = String(isActive);
      card.setAttribute('aria-current', isActive ? 'true' : 'false');
      const primary = card.querySelector<HTMLButtonElement>('[data-primary]');
      if (primary) primary.tabIndex = isActive ? 0 : -1;
    });
  }

  function draw(): void {
    grid.replaceChildren();
    for (const slot of SLOT_INDEXES) grid.append(buildCard(slot));
    syncActive();
    if (!focusAfterDraw) return;
    focusAfterDraw = false;
    // The confirm step replaces the primary button, so focus the safe "cancel" action instead.
    const target =
      pendingReset === null
        ? primaryOf(active)
        : grid.querySelector<HTMLButtonElement>(
            `.oc2-slot-card[data-slot="${pendingReset}"] .oc2-slot-confirm-no`
          );
    target?.focus({ preventScroll: true });
  }

  function resetSlot(slot: SlotIndex): void {
    try {
      storage?.removeItem(slotStorageKey(slot));
    } catch {
      // Nothing else can be done when storage rejects the write; the slot still renders as empty.
    }
    pendingReset = null;
    focusAfterDraw = true;
    draw();
  }

  function moveActive(step: number): void {
    const index = (active - 1 + step + SLOT_INDEXES.length) % SLOT_INDEXES.length;
    active = SLOT_INDEXES[index];
    // Leaving a slot cancels its pending reset so the row returns to its normal buttons.
    if (pendingReset !== null) {
      pendingReset = null;
      draw();
    } else {
      syncActive();
    }
    primaryOf(active)?.focus({ preventScroll: true });
  }

  function onKeyDown(event: KeyboardEvent): void {
    if (event.defaultPrevented || event.repeat) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      options.onBack();
      return;
    }
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      moveActive(event.key === 'ArrowRight' ? 1 : -1);
    }
  }

  screen.addEventListener('keydown', onKeyDown);

  draw();
  root.replaceChildren(screen);
  syncActive();
  primaryOf(active)?.focus({ preventScroll: true });

  return () => {
    screen.removeEventListener('keydown', onKeyDown);
    pendingReset = null;
  };
}
