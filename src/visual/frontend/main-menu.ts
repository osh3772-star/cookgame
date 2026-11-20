import './main-menu.css';
import {
  mountFoodTruckBackdrop,
  type FoodTruckBackdropHandle,
  type FoodTruckSeat
} from './food-truck-backdrop';
import type { FrontendPrefs } from './frontend-prefs';
import { parseChefAppearanceId, type ChefAppearanceId } from '../chef/ChefVisual';

/**
 * Overcooked! 2 style main menu (reference: originals/main-menu.jpg).
 *
 * Stylized food-truck frame hosting a live Three.js 3D kitchen + chef backdrop (`FoodTruckBackdrop`),
 * a 4.8:1 `ui-tab` bar, a blue/orange Story drop-down under its tab, the bunting rope, the bottom-right
 * party chalkboard (`main-invite-*` PNGs) and the bottom-left controls ribbon. Only modes that really
 * work are shown: Story, Online 2P, Chef and Settings — no disabled placeholders for unbuilt modes.
 *
 * Keyboard: ←/→ move between tabs, ↓/↑ move inside the Story menu (↓ on Story opens it),
 * Enter activates, Esc closes the menu (otherwise the caller's Esc handler returns to the title).
 */

export type MainMenuPlayers = 1 | 2 | 3 | 4;

export interface MainMenuOptions {
  readonly prefs: FrontendPrefs;
  /** True when the active save slot has stored progress ("이어하기" becomes the first entry). */
  readonly hasSlotProgress: boolean;
  readonly activeSlot: 1 | 2 | 3;
  readonly onContinue: () => void;
  readonly onNewGame: () => void;
  readonly onOpenSlots: () => void;
  readonly onOpenStageList: () => void;
  readonly onOpenOnline: () => void;
  readonly onOpenChef: () => void;
  readonly onOpenSettings: () => void;
  /** Local party size changed from the chalkboard (+ adds the next seat, an active P2–P4 removes one). */
  readonly onPlayersChange: (players: MainMenuPlayers) => void;
}

export interface MainMenuHandle {
  /** Re-reads prefs (e.g. after the settings modal) without rebuilding the screen. */
  setPrefs(prefs: FrontendPrefs): void;
  /** Focuses the first tab again (after a modal closes). */
  focusTabs(): void;
  dispose(): void;
}

type TabId = 'story' | 'online' | 'chef' | 'settings';

interface StoryItem {
  readonly id: 'continue' | 'new' | 'slots' | 'stages';
  readonly label: string;
  readonly hint: string;
  readonly run: () => void;
}

const SEAT_COLORS = ['blue', 'red', 'yellow', 'green'] as const;
const SEAT_QUERY_KEYS = ['chef', 'chef2', 'chef3', 'chef4'] as const;
const COARSE_POINTER = '(hover: none) and (pointer: coarse)';

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
  text?: string
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function clampPlayers(value: number): MainMenuPlayers {
  return (Math.max(1, Math.min(4, Math.round(value))) as MainMenuPlayers);
}

function parseSeatChefAppearance(raw: string | null): ChefAppearanceId {
  return parseChefAppearanceId(raw) ?? 'default';
}

function buildFoodTruckSeats(playerCount: MainMenuPlayers): FoodTruckSeat[] {
  let params: URLSearchParams | null = null;
  try {
    params = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
  } catch {
    params = null;
  }
  const seats: FoodTruckSeat[] = [];
  for (let i = 0; i < playerCount; i += 1) {
    const seatIndex = i as 0 | 1 | 2 | 3;
    const chef = parseSeatChefAppearance(params?.get(SEAT_QUERY_KEYS[i]) ?? null);
    seats.push({ seatIndex, chef });
  }
  return seats;
}

export function renderMainMenu(root: HTMLElement, options: MainMenuOptions): MainMenuHandle {
  let players: MainMenuPlayers = clampPlayers(options.prefs.players);
  let coop = options.prefs.coop;
  let disposed = false;
  let storyOpen = false;
  let backdropHandle: FoodTruckBackdropHandle | null = null;

  const screen = el('section', 'oc2-mm');
  screen.setAttribute('aria-label', '메인 메뉴');

  // ---- Food truck window + 3D backdrop stage + tab bar --------------------------------------
  const truck = el('div', 'oc2-mm-truck');
  const roof = el('div', 'oc2-mm-truck__roof');
  roof.setAttribute('aria-hidden', 'true');
  const frame = el('div', 'oc2-mm-truck__frame');
  const windowEl = el('div', 'oc2-mm-truck__window');
  const truckStage = el('div', 'oc2-mm-truck__stage');
  truckStage.setAttribute('aria-hidden', 'true');

  const tabBar = el('nav', 'oc2-mm-tabs');
  tabBar.setAttribute('role', 'menubar');
  tabBar.setAttribute('aria-label', '메인 메뉴');

  const tabDefs: readonly { id: TabId; label: string }[] = [
    { id: 'story', label: '스토리' },
    { id: 'online', label: '온라인 2인' },
    { id: 'chef', label: '셰프' },
    { id: 'settings', label: '설정' }
  ];
  const tabs: HTMLButtonElement[] = [];
  const storyWrap = el('div', 'oc2-mm-tab-wrap oc2-mm-tab-wrap--story');
  let storyMenu: HTMLDivElement | null = null;
  let storyButtons: HTMLButtonElement[] = [];

  for (const def of tabDefs) {
    const wrap = def.id === 'story' ? storyWrap : el('div', 'oc2-mm-tab-wrap');
    const tab = el('button', 'oc2-mm-tab');
    tab.type = 'button';
    tab.dataset.tab = def.id;
    tab.setAttribute('role', 'menuitem');
    tab.tabIndex = tabs.length === 0 ? 0 : -1;
    tab.append(el('span', 'oc2-mm-tab__label', def.label));
    if (def.id === 'story') {
      tab.setAttribute('aria-haspopup', 'menu');
      tab.setAttribute('aria-expanded', 'false');
    }
    wrap.append(tab);
    tabBar.append(wrap);
    tabs.push(tab);
  }

  const storyItems = (): StoryItem[] => {
    const items: StoryItem[] = [];
    if (options.hasSlotProgress) {
      items.push({ id: 'continue', label: '이어하기', hint: `슬롯 ${options.activeSlot}`, run: options.onContinue });
    } else {
      items.push({ id: 'new', label: '새로 시작', hint: `슬롯 ${options.activeSlot}`, run: options.onNewGame });
    }
    items.push({ id: 'slots', label: '세이브 슬롯 선택', hint: '1 · 2 · 3', run: options.onOpenSlots });
    items.push({ id: 'stages', label: '스테이지 전체 목록', hint: '캠페인', run: options.onOpenStageList });
    return items;
  };

  const buildStoryMenu = (): HTMLDivElement => {
    const menu = el('div', 'oc2-mm-story');
    menu.id = 'oc2-mm-story-menu';
    menu.setAttribute('role', 'menu');
    menu.setAttribute('aria-label', '스토리');
    storyButtons = storyItems().map((item, index) => {
      const button = el('button', 'oc2-mm-story__item');
      button.type = 'button';
      button.setAttribute('role', 'menuitem');
      button.tabIndex = index === 0 ? 0 : -1;
      button.dataset.item = item.id;
      button.append(el('span', 'oc2-mm-story__label', item.label), el('span', 'oc2-mm-story__hint', item.hint));
      button.addEventListener('click', () => {
        closeStory(false);
        item.run();
      });
      menu.append(button);
      return button;
    });
    const foot = el('div', 'oc2-mm-story__slot', `0${options.activeSlot}`);
    foot.setAttribute('aria-hidden', 'true');
    menu.append(foot);
    return menu;
  };

  const openStory = (focusFirst: boolean): void => {
    if (!storyOpen) {
      storyOpen = true;
      storyMenu = buildStoryMenu();
      storyWrap.append(storyMenu);
      tabs[0].setAttribute('aria-expanded', 'true');
      tabs[0].setAttribute('aria-controls', storyMenu.id);
      screen.dataset.storyOpen = 'true';
    }
    if (focusFirst) storyButtons[0]?.focus({ preventScroll: true });
  };

  const closeStory = (refocus: boolean): void => {
    if (!storyOpen) return;
    storyOpen = false;
    storyMenu?.remove();
    storyMenu = null;
    storyButtons = [];
    tabs[0].setAttribute('aria-expanded', 'false');
    tabs[0].removeAttribute('aria-controls');
    delete screen.dataset.storyOpen;
    if (refocus) tabs[0].focus({ preventScroll: true });
  };

  const focusTab = (index: number): void => {
    const next = (index + tabs.length) % tabs.length;
    tabs.forEach((tab, i) => {
      tab.tabIndex = i === next ? 0 : -1;
    });
    tabs[next].focus({ preventScroll: true });
  };

  const activateTab = (id: TabId): void => {
    if (id === 'story') {
      if (storyOpen) closeStory(true);
      else openStory(true);
      return;
    }
    closeStory(false);
    if (id === 'online') options.onOpenOnline();
    else if (id === 'chef') options.onOpenChef();
    else options.onOpenSettings();
  };

  tabs.forEach((tab) => {
    tab.addEventListener('click', () => activateTab(tab.dataset.tab as TabId));
  });

  frame.append(windowEl);
  windowEl.append(truckStage, tabBar);
  try {
    backdropHandle = mountFoodTruckBackdrop(truckStage, buildFoodTruckSeats(players));
  } catch {
    // Non-WebGL / test environments keep the stylized CSS truck window fallback.
    backdropHandle = null;
  }
  const bunting = el('div', 'oc2-mm-bunting');
  bunting.setAttribute('aria-hidden', 'true');
  bunting.append(el('span', 'oc2-mm-bunting__rope'));
  for (const color of ['blue', 'green', 'red', 'blue', 'green', 'orange']) {
    bunting.append(el('span', `oc2-mm-bunting__flag oc2-mm-bunting__flag--${color}`));
  }
  truck.append(roof, frame, bunting);

  // ---- Party chalkboard (bottom right) -------------------------------------------------------
  const party = el('aside', 'oc2-mm-party');
  party.setAttribute('aria-label', '함께 요리하기');
  const burst = el('div', 'oc2-mm-party__burst');
  burst.setAttribute('aria-hidden', 'true');
  burst.append(el('span', 'oc2-mm-party__burst-text', '+'));
  const safe = el('div', 'oc2-mm-party__safe');
  const heading = el('h2', 'oc2-mm-party__title', '함께 요리하기');
  const seatList = el('ol', 'oc2-mm-party__seats');
  const coopNote = el('p', 'oc2-mm-party__note');
  const onlineLink = el('a', 'oc2-mm-party__online', '온라인 2인 방 열기 →');
  onlineLink.href = '#';
  onlineLink.addEventListener('click', (event) => {
    event.preventDefault();
    options.onOpenOnline();
  });
  safe.append(heading, seatList, coopNote, onlineLink);
  party.append(safe, burst);

  const coopLabel = (): string =>
    coop === 'pad_pad' ? '패드 + 패드' : coop === 'keyboard_keyboard' ? '키보드 둘로 나누기' : '키보드 + 패드';

  const renderSeats = (focusSeat: number | null = null): void => {
    seatList.replaceChildren();
    const buttons: HTMLButtonElement[] = [];
    for (let seat = 1; seat <= 4; seat += 1) {
      const active = seat <= players;
      const row = el('li', `oc2-mm-seat${active ? ' oc2-mm-seat--active' : ''}`);
      const button = el('button', 'oc2-mm-seat__button');
      button.type = 'button';
      button.dataset.seat = String(seat);
      const icon = el('span', `oc2-mm-seat__icon oc2-mm-seat__icon--${active ? SEAT_COLORS[seat - 1] : 'empty'}`);
      icon.setAttribute('aria-hidden', 'true');
      if (active) {
        icon.append(el('span', 'oc2-mm-seat__badge', `P${seat}`));
      } else {
        icon.append(el('span', 'oc2-mm-seat__plus'));
      }
      const bar = el('span', 'oc2-mm-seat__bar');
      if (active) {
        bar.append(el('span', `oc2-mm-seat__name oc2-mm-seat__name--${SEAT_COLORS[seat - 1]}`, seat === 1 ? 'P1 · 나' : `P${seat} · 로컬 플레이어`));
      } else if (seat === players + 1) {
        bar.append(el('span', 'oc2-mm-seat__name oc2-mm-seat__name--empty', '+ 로컬 플레이어 추가'));
      } else {
        bar.append(el('span', 'oc2-mm-seat__name oc2-mm-seat__name--empty', ''));
      }
      button.append(icon, bar);

      if (seat === 1) {
        button.setAttribute('aria-label', 'P1 · 나 (항상 참가)');
        button.setAttribute('aria-disabled', 'true');
      } else if (active) {
        button.setAttribute('aria-label', `P${seat} 빼기 (현재 ${players}명)`);
      } else {
        button.setAttribute('aria-label', `로컬 플레이어 추가 (P${players + 1})`);
      }
      button.addEventListener('click', () => {
        if (seat === 1) return;
        // Seats stay contiguous: + always adds the next seat, an active seat removes one player.
        const next = clampPlayers(active ? players - 1 : players + 1);
        if (next === players) return;
        players = next;
        renderSeats(Math.min(seat, 4));
        backdropHandle?.updateSeats(buildFoodTruckSeats(players));
        options.onPlayersChange(players);
      });
      row.append(button);
      seatList.append(row);
      buttons.push(button);
    }
    coopNote.textContent = players > 1 ? `로컬 ${players}인 · ${coopLabel()}` : '혼자 플레이 · + 를 눌러 로컬 플레이어 추가';
    if (focusSeat !== null) buttons[focusSeat - 1]?.focus({ preventScroll: true });
  };
  renderSeats();

  seatList.addEventListener('keydown', (event) => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    const buttons = [...seatList.querySelectorAll<HTMLButtonElement>('.oc2-mm-seat__button')];
    const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
    if (index < 0) return;
    event.preventDefault();
    const next = (index + (event.key === 'ArrowDown' ? 1 : -1) + buttons.length) % buttons.length;
    buttons[next].focus({ preventScroll: true });
  });

  // ---- Controls ribbon (bottom left; hidden on touch devices) --------------------------------
  const footer = el('footer', 'oc2-mm-footer');
  const ribbon = el('div', 'oc2-mm-ribbon');
  ribbon.setAttribute('aria-label', '조작 안내');
  const hint = (keys: string, text: string, side: 'left' | 'right' = 'left'): HTMLSpanElement => {
    const group = el('span', 'oc2-mm-ribbon__item');
    group.append(el('kbd', `oc2-mm-keycap oc2-mm-keycap--${side}`, keys), el('span', '', text));
    return group;
  };
  ribbon.append(hint('← →', '메뉴'), hint('Enter', '선택'), hint('Esc', '뒤로', 'right'));
  footer.append(ribbon);
  const coarse = typeof window.matchMedia === 'function' ? window.matchMedia(COARSE_POINTER) : null;
  const syncRibbon = (): void => {
    footer.hidden = coarse?.matches === true;
  };
  syncRibbon();
  coarse?.addEventListener?.('change', syncRibbon);

  screen.append(truck, party, footer);

  // ---- Keyboard ------------------------------------------------------------------------------
  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.defaultPrevented) return;
    const target = event.target as HTMLElement | null;
    const tabIndex = tabs.indexOf(target as HTMLButtonElement);
    const storyIndex = storyButtons.indexOf(target as HTMLButtonElement);

    if (event.key === 'Escape' && storyOpen) {
      event.preventDefault();
      closeStory(true);
      return;
    }
    if (tabIndex >= 0) {
      if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
        event.preventDefault();
        closeStory(false);
        focusTab(tabIndex + (event.key === 'ArrowRight' ? 1 : -1));
      } else if (event.key === 'Home' || event.key === 'End') {
        event.preventDefault();
        closeStory(false);
        focusTab(event.key === 'Home' ? 0 : tabs.length - 1);
      } else if (event.key === 'ArrowDown' && tabIndex === 0) {
        event.preventDefault();
        openStory(true);
      } else if ((event.key === 'Enter' || event.key === ' ') && !event.repeat) {
        event.preventDefault();
        activateTab(tabs[tabIndex].dataset.tab as TabId);
      }
      return;
    }
    if (storyIndex >= 0) {
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        const next = (storyIndex + (event.key === 'ArrowDown' ? 1 : -1) + storyButtons.length) % storyButtons.length;
        storyButtons.forEach((button, i) => {
          button.tabIndex = i === next ? 0 : -1;
        });
        storyButtons[next].focus({ preventScroll: true });
      } else if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
        event.preventDefault();
        closeStory(false);
        focusTab(event.key === 'ArrowRight' ? 1 : tabs.length - 1);
      } else if (event.key === 'Tab') {
        closeStory(false);
      }
    }
  };
  screen.addEventListener('keydown', onKeyDown);

  // Clicking outside the drop-down closes it.
  const onPointerDown = (event: PointerEvent): void => {
    if (!storyOpen) return;
    const target = event.target as Node | null;
    if (target && storyWrap.contains(target)) return;
    closeStory(false);
  };
  document.addEventListener('pointerdown', onPointerDown, true);

  root.replaceChildren(screen);
  tabs[0].focus({ preventScroll: true });

  return {
    setPrefs(prefs: FrontendPrefs): void {
      if (disposed) return;
      coop = prefs.coop;
      const nextPlayers = clampPlayers(prefs.players);
      if (nextPlayers !== players) {
        players = nextPlayers;
        backdropHandle?.updateSeats(buildFoodTruckSeats(players));
      }
      renderSeats();
    },
    focusTabs(): void {
      if (disposed) return;
      const current = tabs.findIndex((tab) => tab.tabIndex === 0);
      focusTab(current >= 0 ? current : 0);
    },
    dispose(): void {
      if (disposed) return;
      disposed = true;
      closeStory(false);
      backdropHandle?.dispose();
      backdropHandle = null;
      screen.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('pointerdown', onPointerDown, true);
      coarse?.removeEventListener?.('change', syncRibbon);
      screen.remove();
    }
  };
}
