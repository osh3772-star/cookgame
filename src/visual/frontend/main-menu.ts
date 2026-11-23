import './main-menu.css';
import type { FrontendPrefs } from './frontend-prefs';
import { playUi, setScreenBgm } from './frontend-audio';

export type MainMenuPlayers = 1 | 2 | 3 | 4;

export interface MainMenuOptions {
  readonly prefs: FrontendPrefs;
  readonly hasSlotProgress: boolean;
  readonly activeSlot: 1 | 2 | 3;
  readonly onContinue: () => void;
  readonly onNewGame: () => void;
  readonly onOpenSlots: () => void;
  readonly onOpenExtrasMap: () => void;
  readonly onOpenStageList: () => void;
  readonly onOpenOnline: () => void;
  readonly onOpenChef: () => void;
  readonly onOpenSettings: () => void;
  readonly onPlayersChange: (players: MainMenuPlayers) => void;
}

export interface MainMenuHandle {
  setPrefs(prefs: FrontendPrefs): void;
  focusTabs(): void;
  dispose(): void;
}

type TabId = 'story' | 'arcade' | 'versus' | 'chefs' | 'settings';
type ChefDuoMode = 'cats' | 'panda_croc';

const MENU_MEDIA = '/assets/frontend/menu-v05/';
const COARSE_POINTER = '(hover: none) and (pointer: coarse)';
const SEAT_COLORS = ['blue', 'red', 'yellow', 'green'] as const;

interface LayerDef {
  readonly file: string;
  readonly cls: string;
  readonly z: number;
}

/**
 * Exact Blender VSE composition from Overcooked2_Menu_00-15.blend (1260x710 canvas):
 * outdoor/road -> truck shell & kitchen interior -> chefs -> serving frame -> foreground props.
 */
const WORLD_LAYERS: readonly LayerDef[] = [
  { file: 'outdoor_background.png', cls: 'oc2-mm-layer', z: 1 },
  { file: 'road_ground.png', cls: 'oc2-mm-layer', z: 2 },
  { file: 'tree_left.png', cls: 'oc2-mm-layer oc2-mm-layer--sway-slow', z: 3 },
  { file: 'tree_right.png', cls: 'oc2-mm-layer oc2-mm-layer--sway-slow', z: 4 },
  { file: 'truck_shell.png', cls: 'oc2-mm-layer', z: 5 },
  { file: 'kitchen_header_fill.png', cls: 'oc2-mm-layer', z: 6 },
  { file: 'kitchen_backdrop.png', cls: 'oc2-mm-layer', z: 7 },
  { file: 'window_left_inferred.png', cls: 'oc2-mm-layer', z: 8 },
  { file: 'kitchen_hood.png', cls: 'oc2-mm-layer', z: 9 },
  { file: 'refrigerator.png', cls: 'oc2-mm-layer', z: 10 },
  { file: 'refrigerator_notes.png', cls: 'oc2-mm-layer', z: 11 },
  { file: 'kitchen_window.png', cls: 'oc2-mm-layer', z: 12 },
  { file: 'stove_under_pot.png', cls: 'oc2-mm-layer', z: 13 },
  { file: 'pot.png', cls: 'oc2-mm-layer oc2-mm-layer--simmer', z: 14 },
  { file: 'cooking_device_right.png', cls: 'oc2-mm-layer', z: 15 },
  { file: 'cooking_device_left.png', cls: 'oc2-mm-layer', z: 16 },
  { file: 'small_red_kitchen_item.png', cls: 'oc2-mm-layer', z: 17 },
  { file: 'serving_window_frame.png', cls: 'oc2-mm-layer', z: 24 },
  { file: 'tomato_sticker.png', cls: 'oc2-mm-layer', z: 25 },
  { file: 'burger_sticker.png', cls: 'oc2-mm-layer', z: 26 },
  { file: 'side_mirror.png', cls: 'oc2-mm-layer', z: 27 },
  { file: 'bunting_complete.png', cls: 'oc2-mm-layer oc2-mm-layer--bunting', z: 28 },
  { file: 'wooden_foreground.png', cls: 'oc2-mm-layer', z: 29 },
  { file: 'food_crate_yellow_tubes.png', cls: 'oc2-mm-layer', z: 30 },
  { file: 'tomatoes_foreground.png', cls: 'oc2-mm-layer', z: 31 },
  { file: 'pigeon.png', cls: 'oc2-mm-layer oc2-mm-layer--pigeon', z: 32 },
  { file: 'dog_bowl_food.png', cls: 'oc2-mm-layer', z: 33 },
  { file: 'dog_back.png', cls: 'oc2-mm-layer oc2-mm-layer--dog', z: 34 },
  { file: 'plant_leaves.png', cls: 'oc2-mm-layer', z: 35 },
];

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

function imgLayer(file: string, className: string, zIndex: number): HTMLImageElement {
  const img = new Image();
  img.src = MENU_MEDIA + file;
  img.alt = '';
  img.className = className;
  img.style.zIndex = String(zIndex);
  img.draggable = false;
  img.setAttribute('aria-hidden', 'true');
  return img;
}

function clampPlayers(value: number): MainMenuPlayers {
  return Math.max(1, Math.min(4, Math.round(value))) as MainMenuPlayers;
}

export function renderMainMenu(root: HTMLElement, options: MainMenuOptions): MainMenuHandle {
  let players: MainMenuPlayers = clampPlayers(options.prefs.players);
  let coop = options.prefs.coop;
  let disposed = false;
  let storyOpen = true;
  let chefDuo: ChefDuoMode = 'cats';
  let chefsZoomed = false;

  const screen = el('section', 'oc2-mm');
  screen.setAttribute('aria-label', '메인 메뉴');

  // Fixed 1260:710 stage matching Overcooked2_Menu_00-15.blend so UI buttons lock cleanly to art rects
  const stage = el('div', 'oc2-mm-stage');
  const world = el('div', 'oc2-mm-world');

  const kitchenBackfill = el('div', 'oc2-mm-kitchen-backfill');
  kitchenBackfill.setAttribute('aria-hidden', 'true');

  for (const def of WORLD_LAYERS) {
    world.append(imgLayer(def.file, def.cls, def.z));
    if (def.file === 'tree_right.png') {
      world.append(kitchenBackfill);
    }
  }

  // Chef duos inside the serving window (z 19..23, toggled smoothly when previewing chefs)
  const catsGroup = el('div', 'oc2-mm-chefs-group oc2-mm-chefs-group--cats');
  catsGroup.style.zIndex = '20';
  catsGroup.append(
    imgLayer('chef_orange_cat.png', 'oc2-mm-layer oc2-mm-layer--chef-l', 20),
    imgLayer('chef_black_cat.png', 'oc2-mm-layer oc2-mm-layer--chef-r', 21)
  );

  const pandaGroup = el('div', 'oc2-mm-chefs-group oc2-mm-chefs-group--panda');
  pandaGroup.style.zIndex = '20';
  pandaGroup.append(
    imgLayer('chef_panda_approx.png', 'oc2-mm-layer oc2-mm-layer--chef-l', 20),
    imgLayer('chef_green_approx.png', 'oc2-mm-layer oc2-mm-layer--chef-r', 21),
    imgLayer('pan_action_inferred.png', 'oc2-mm-layer oc2-mm-layer--pan', 22)
  );
  world.append(catsGroup, pandaGroup);

  const syncChefDuo = (): void => {
    world.dataset.chefDuo = chefDuo;
    catsGroup.classList.toggle('is-active', chefDuo === 'cats');
    pandaGroup.classList.toggle('is-active', chefDuo === 'panda_croc');
  };
  syncChefDuo();

  // ---- Interactive Top Bar (5 tabs positioned over the 1260x710 truck serving window) --------
  const uiLayer = el('div', 'oc2-mm-ui');

  const tabBar = el('nav', 'oc2-mm-tabs');
  tabBar.setAttribute('role', 'menubar');
  tabBar.setAttribute('aria-label', '메인 메뉴 탭');

  const tabDefs: readonly { id: TabId; label: string }[] = [
    { id: 'story', label: '스토리' },
    { id: 'arcade', label: '아케이드' },
    { id: 'versus', label: '대전' },
    { id: 'chefs', label: '요리사' },
    { id: 'settings', label: '설정' }
  ];

  const tabs: HTMLButtonElement[] = [];
  const storyWrap = el('div', 'oc2-mm-tab-wrap oc2-mm-tab-wrap--story');
  const storyButtons: HTMLButtonElement[] = [];

  for (const def of tabDefs) {
    const wrap = def.id === 'story' ? storyWrap : el('div', `oc2-mm-tab-wrap oc2-mm-tab-wrap--${def.id}`);
    const tab = el('button', `oc2-mm-tab oc2-mm-tab--${def.id}`);
    tab.type = 'button';
    tab.dataset.tab = def.id;
    tab.setAttribute('role', 'menuitem');
    tab.tabIndex = def.id === 'story' ? 0 : -1;
    tab.append(el('span', 'oc2-mm-tab__label', def.label));
    if (def.id === 'story') {
      tab.setAttribute('aria-haspopup', 'menu');
      tab.setAttribute('aria-expanded', 'true');
      tab.setAttribute('aria-controls', 'oc2-mm-story-menu');
    }
    tab.addEventListener('pointerenter', () => playUi('ui.hover'));
    tab.addEventListener('focus', () => playUi('ui.hover'));
    wrap.append(tab);
    tabBar.append(wrap);
    tabs.push(tab);
  }

  // Story dropdown under the 스토리 tab (matched to ui_story_dropdown.png bbox [391,120..553,275])
  const storyMenu = el('div', 'oc2-mm-story');
  storyMenu.id = 'oc2-mm-story-menu';
  storyMenu.setAttribute('role', 'menu');
  storyMenu.setAttribute('aria-label', '스토리 메뉴');

  const storyItemDefs = [
    {
      id: 'continue',
      label: options.hasSlotProgress ? '이어하기' : '계속하기',
      action: () => options.onContinue()
    },
    { id: 'new', label: '새 게임', action: () => options.onNewGame() },
    { id: 'slots', label: '게임 불러오기', action: () => options.onOpenSlots() },
    { id: 'extras', label: '엑스트라', action: () => options.onOpenExtrasMap() }
  ] as const;

  storyItemDefs.forEach((item, index) => {
    const btn = el('button', 'oc2-mm-story__item');
    btn.type = 'button';
    btn.setAttribute('role', 'menuitem');
    btn.dataset.item = item.id;
    btn.tabIndex = index === 0 ? 0 : -1;
    btn.append(el('span', 'oc2-mm-story__label', item.label));
    btn.addEventListener('pointerenter', () => playUi('ui.hover'));
    btn.addEventListener('focus', () => playUi('ui.hover'));
    btn.addEventListener('click', () => {
      playUi('ui.confirm');
      item.action();
    });
    storyMenu.append(btn);
    storyButtons.push(btn);
  });
  const slotBadge = el('div', 'oc2-mm-story__slot', `슬롯 0${options.activeSlot}`);
  slotBadge.setAttribute('aria-hidden', 'true');
  storyMenu.append(slotBadge);
  storyWrap.append(storyMenu);

  const setStoryOpen = (open: boolean, focusFirst = false): void => {
    storyOpen = open;
    storyMenu.hidden = !open;
    tabs[0].setAttribute('aria-expanded', String(open));
    screen.dataset.storyOpen = String(open);
    if (open && focusFirst) storyButtons[0]?.focus({ preventScroll: true });
  };

  // Chef zoom overlay bar shown when "요리사" zooms into the truck window (v05 5s-10s beat)
  const chefZoomBar = el('div', 'oc2-mm-chef-zoom-bar');
  chefZoomBar.hidden = true;
  const swapDuoBtn = el('button', 'oc2-mm-zoom-btn', '셰프 콤비 전환 (고양이 / 판다)');
  swapDuoBtn.type = 'button';
  swapDuoBtn.addEventListener('click', () => {
    playUi('player.switch');
    chefDuo = chefDuo === 'cats' ? 'panda_croc' : 'cats';
    syncChefDuo();
  });
  const openFullChefBtn = el('button', 'oc2-mm-zoom-btn oc2-mm-zoom-btn--primary', '3D 전체 8셰프 선택 →');
  openFullChefBtn.type = 'button';
  openFullChefBtn.addEventListener('click', () => {
    playUi('ui.confirm');
    options.onOpenChef();
  });
  const closeZoomBtn = el('button', 'oc2-mm-zoom-btn', '메뉴 복귀 (Esc)');
  closeZoomBtn.type = 'button';
  const setChefsZoomed = (zoomed: boolean, restoreStory = true): void => {
    const wasZoomed = chefsZoomed;
    chefsZoomed = zoomed;
    screen.dataset.view = zoomed ? 'chefs-zoom' : 'wide';
    chefZoomBar.hidden = !zoomed;
    tabBar.classList.toggle('is-dimmed', zoomed);
    if (zoomed) {
      setStoryOpen(false, false);
      chefDuo = 'panda_croc';
      syncChefDuo();
      openFullChefBtn.focus({ preventScroll: true });
    } else if (wasZoomed) {
      chefDuo = 'cats';
      syncChefDuo();
      if (restoreStory) setStoryOpen(true, false);
    }
  };
  closeZoomBtn.addEventListener('click', () => {
    playUi('ui.back');
    setChefsZoomed(false);
  });
  chefZoomBar.append(swapDuoBtn, openFullChefBtn, closeZoomBtn);

  const focusTab = (index: number): void => {
    const next = (index + tabs.length) % tabs.length;
    tabs.forEach((tab, i) => {
      tab.tabIndex = i === next ? 0 : -1;
    });
    tabs[next].focus({ preventScroll: true });
  };

  const activateTab = (id: TabId): void => {
    if (id === 'story') {
      playUi('ui.click');
      if (chefsZoomed) {
        setChefsZoomed(false, true);
        return;
      }
      setStoryOpen(!storyOpen, !storyOpen);
      return;
    }
    setStoryOpen(false, false);
    if (id === 'arcade') {
      playUi('ui.confirm');
      options.onOpenOnline();
    } else if (id === 'versus') {
      playUi('ui.confirm');
      options.onOpenStageList();
    } else if (id === 'chefs') {
      playUi('ui.click');
      setChefsZoomed(!chefsZoomed);
    } else {
      playUi('ui.click');
      options.onOpenSettings();
    }
  };

  tabs.forEach((tab) => {
    tab.addEventListener('click', () => activateTab(tab.dataset.tab as TabId));
  });

  // ---- Invite Board Chalkboard Overlay (mapped to ui_invite_board_full bbox [930,379..1336,704]) ----
  const party = el('aside', 'oc2-mm-party');
  party.setAttribute('aria-label', '친구 초대');
  const boardArt = imgLayer('ui_invite_board_full.png', 'oc2-mm-party__art', 1);
  const partyContent = el('div', 'oc2-mm-party__safe');
  const partyTitle = el('h2', 'oc2-mm-party__title', '친구 초대');
  const seatRow = el('div', 'oc2-mm-party__seats');
  const partySub = el('p', 'oc2-mm-party__note');
  const partyFooter = el('div', 'oc2-mm-party__links');
  const onlineBtn = el('button', 'oc2-mm-party__online', '온라인 2인 방 열기 →');
  onlineBtn.type = 'button';
  onlineBtn.addEventListener('pointerenter', () => playUi('ui.hover'));
  onlineBtn.addEventListener('click', () => {
    playUi('ui.confirm');
    options.onOpenOnline();
  });
  partyFooter.append(onlineBtn);
  partyContent.append(partyTitle, seatRow, partySub, partyFooter);
  party.append(boardArt, partyContent);

  const coopLabel = (): string =>
    coop === 'pad_pad' ? '패드 + 패드' : coop === 'keyboard_keyboard' ? '키보드 분할' : '키보드 + 패드';

  const renderSeats = (): void => {
    seatRow.replaceChildren();
    for (let seat = 1; seat <= 4; seat += 1) {
      const active = seat <= players;
      const btn = el('button', `oc2-mm-seat-slot${active ? ' is-active' : ''}`);
      btn.type = 'button';
      btn.dataset.seat = String(seat);
      const badge = el(
        'span',
        `oc2-mm-seat-slot__badge oc2-mm-seat-slot__badge--${active ? SEAT_COLORS[seat - 1] : 'empty'}`,
        active ? `P${seat}` : '+'
      );
      const lbl = el(
        'span',
        'oc2-mm-seat-slot__label',
        active ? (seat === 1 ? '나' : `P${seat}`) : seat === players + 1 ? '추가' : ''
      );
      btn.append(badge, lbl);
      btn.setAttribute(
        'aria-label',
        seat === 1
          ? 'P1 · 나 (항상 참가)'
          : active
            ? `P${seat} 빼기`
            : `로컬 플레이어 P${players + 1} 추가`
      );
      btn.addEventListener('click', () => {
        if (seat === 1) {
          playUi('ui.invalid');
          return;
        }
        const next = clampPlayers(active ? players - 1 : players + 1);
        if (next === players) {
          playUi('ui.invalid');
          return;
        }
        playUi('ui.click');
        players = next;
        renderSeats();
        options.onPlayersChange(players);
      });
      seatRow.append(btn);
    }
    partySub.textContent =
      players > 1
        ? `로컬 ${players}인 참여 중 (${coopLabel()})`
        : '플레이어를 추가해 로컬로 함께 요리하기';
  };
  renderSeats();

  // ---- Controls Ribbon (bottom-left over footer area) ----
  const footer = el('footer', 'oc2-mm-footer');
  const ribbon = el('div', 'oc2-mm-ribbon');
  ribbon.setAttribute('aria-label', '조작 안내');
  const hint = (keyText: string, descText: string): HTMLSpanElement => {
    const item = el('span', 'oc2-mm-ribbon__item');
    item.append(el('kbd', 'oc2-mm-keycap', keyText), el('span', '', descText));
    return item;
  };
  ribbon.append(
    hint('Enter', '수락 / 월드맵'),
    hint('← →', '메뉴 전환'),
    hint('Esc', '뒤로 / 타이틀')
  );
  footer.append(ribbon);
  const coarse = typeof window.matchMedia === 'function' ? window.matchMedia(COARSE_POINTER) : null;
  const syncRibbon = (): void => {
    footer.hidden = coarse?.matches === true;
  };
  syncRibbon();
  coarse?.addEventListener?.('change', syncRibbon);

  uiLayer.append(tabBar, party, chefZoomBar, footer);
  stage.append(world, uiLayer);
  screen.append(stage);

  // ---- Keyboard navigation ----
  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.defaultPrevented) return;
    if (event.key === 'Escape' && chefsZoomed) {
      event.preventDefault();
      playUi('ui.back');
      setChefsZoomed(false);
      tabs[3]?.focus({ preventScroll: true });
      return;
    }
    const target = event.target as HTMLElement | null;
    const tabIndex = tabs.indexOf(target as HTMLButtonElement);
    const storyIndex = storyButtons.indexOf(target as HTMLButtonElement);

    if (tabIndex >= 0) {
      if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
        event.preventDefault();
        focusTab(tabIndex + (event.key === 'ArrowRight' ? 1 : -1));
      } else if (event.key === 'ArrowDown' && tabIndex === 0) {
        event.preventDefault();
        setStoryOpen(true, true);
      } else if ((event.key === 'Enter' || event.key === ' ') && !event.repeat) {
        event.preventDefault();
        if (tabIndex === 0) {
          if (!storyOpen) {
            setStoryOpen(true, true);
          } else {
            options.onContinue();
          }
        } else {
          activateTab(tabs[tabIndex].dataset.tab as TabId);
        }
      }
      return;
    }

    if (storyIndex >= 0) {
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        const next = (storyIndex + (event.key === 'ArrowDown' ? 1 : -1) + storyButtons.length) % storyButtons.length;
        storyButtons.forEach((b, i) => {
          b.tabIndex = i === next ? 0 : -1;
        });
        storyButtons[next].focus({ preventScroll: true });
      } else if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
        event.preventDefault();
        focusTab(event.key === 'ArrowRight' ? 1 : tabs.length - 1);
      }
    }
  };
  screen.addEventListener('keydown', onKeyDown);

  root.replaceChildren(screen);
  setStoryOpen(true, false);
  storyButtons[0]?.focus({ preventScroll: true });
  setScreenBgm('bgm.menu');

  return {
    setPrefs(nextPrefs: FrontendPrefs): void {
      if (disposed) return;
      coop = nextPrefs.coop;
      players = clampPlayers(nextPrefs.players);
      renderSeats();
    },
    focusTabs(): void {
      if (disposed) return;
      const idx = tabs.findIndex((t) => t.tabIndex === 0);
      focusTab(idx >= 0 ? idx : 0);
    },
    dispose(): void {
      if (disposed) return;
      disposed = true;
      screen.removeEventListener('keydown', onKeyDown);
      coarse?.removeEventListener?.('change', syncRibbon);
      screen.remove();
    }
  };
}
