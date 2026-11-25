import './base.css';
import './loading-overlay.css';
import { showLoadingOverlay } from './loading-overlay';
import { renderTitle } from './title';
import { renderMainMenu, type MainMenuHandle } from './main-menu';
import { renderChefSelect } from './chef-select';
import { renderMapSelect } from './map-select';
import { renderSaveSlots } from './save-slots';
import { openSettingsModal } from './settings-modal';
import {
  getSlotStorageKey,
  loadFrontendPrefs,
  saveFrontendPrefs,
  type FrontendCoopLayout,
  type FrontendPrefs,
  type FrontendSaveSlotId
} from './frontend-prefs';
import { parseChefAppearanceId, type ChefAppearanceId } from '../chef/ChefVisual';
import { playUi, setScreenBgm, stopAllForStageLaunch } from './frontend-audio';

type Screen = 'title' | 'menu' | 'slots' | 'chef' | 'map';
type Chef = ChefAppearanceId;
type ScreenCleanup = void | (() => void);

const menu = document.querySelector<HTMLElement>('#game-menu')!;
/** Back targets; the history built for deep links follows the same chain. */
const previousScreen: Record<Exclude<Screen, 'title'>, Screen> = {
  menu: 'title',
  slots: 'menu',
  chef: 'menu',
  map: 'menu'
};
const screenNames: Record<Screen, string> = {
  title: '오버쿡드 2',
  menu: '메인 메뉴',
  slots: '세이브 슬롯',
  chef: '셰프 선택',
  map: '맵 선택'
};
const loading = showLoadingOverlay();

const ONLINE_URL = '/fixtures/web/online-1-6/';
const STAGE_LIST_URL = '/fixtures/web/campaign/';
const selectedChefKey = 'overcook.frontend.chef';
/** Query keys carried between menu screens and into the game. */
const playQueryKeys = ['chef', 'chef2', 'chef3', 'chef4', 'players', 'coop', 'quality', 'slot'];
let cleanup: ScreenCleanup;
let currentRoute = '';
let goingBack = false;
let prefs: FrontendPrefs = loadFrontendPrefs();
let settingsHandle: { close: () => void } | null = null;
/** When the settings modal last closed (an Esc that closed it must not also leave the menu). */
let settingsClosedAtMs = -Infinity;

function isChef(value: string | null): value is Chef {
  return parseChefAppearanceId(value) !== null;
}

function selectedChef(url: URL): Chef {
  const requested = parseChefAppearanceId(url.searchParams.get('chef'));
  if (requested) return requested;
  try {
    const saved = parseChefAppearanceId(sessionStorage.getItem(selectedChefKey));
    if (saved) return saved;
  } catch {
    // The URL carries the selection when browser storage is unavailable.
  }
  return 'default';
}

function currentScreen(url: URL): Screen {
  if (url.hash === '#menu') return 'menu';
  if (url.hash === '#slots') return 'slots';
  if (url.hash === '#chef') return 'chef';
  if (url.hash === '#map') return 'map';
  return 'title';
}

// ---------------------------------------------------------------------------------------------
// Prefs ⇄ URL (game query format: players=1..4, coop=pads|keys, quality=low|high, slot=1..3)
// ---------------------------------------------------------------------------------------------

function coopFromQuery(value: string | null): FrontendCoopLayout | null {
  if (value === 'pads' || value === 'pad_pad') return 'pad_pad';
  if (value === 'keys' || value === 'keyboard_keyboard') return 'keyboard_keyboard';
  if (value === 'keyboard_pad') return 'keyboard_pad';
  return null;
}

/** Only keys explicitly present (and valid) in the URL; these win over stored prefs. */
function prefsPatchFromUrl(url: URL): Partial<FrontendPrefs> {
  const patch: {
    players?: FrontendPrefs['players'];
    coop?: FrontendCoopLayout;
    quality?: FrontendPrefs['quality'];
    activeSlot?: FrontendSaveSlotId;
  } = {};
  const players = url.searchParams.get('players');
  if (players === '1' || players === '2' || players === '3' || players === '4') {
    patch.players = Number(players) as FrontendPrefs['players'];
  }
  const coop = coopFromQuery(url.searchParams.get('coop'));
  if (coop) patch.coop = coop;
  const quality = url.searchParams.get('quality');
  if (quality === 'low' || quality === 'high') patch.quality = quality;
  const slot = url.searchParams.get('slot');
  if (slot === '1' || slot === '2' || slot === '3') patch.activeSlot = Number(slot) as FrontendSaveSlotId;
  return patch;
}

/** Writes prefs into the query in the format the game reads (CoopLaunchOptions). */
function writePrefsToUrl(url: URL, value: FrontendPrefs): void {
  url.searchParams.set('players', String(value.players));
  if (value.players > 1 && value.coop === 'pad_pad') url.searchParams.set('coop', 'pads');
  else if (value.players > 1 && value.coop === 'keyboard_keyboard') url.searchParams.set('coop', 'keys');
  else url.searchParams.delete('coop');
  url.searchParams.set('quality', value.quality);
  url.searchParams.set('slot', String(value.activeSlot));
}

/**
 * Merges a patch over the stored prefs and persists the full object (works with both the
 * `saveFrontendPrefs(patch)` contract and the delivered full-object `saveFrontendPrefs(last)`).
 */
function persistPrefs(patch: Partial<FrontendPrefs>): FrontendPrefs {
  return saveFrontendPrefs({ ...loadFrontendPrefs(), ...patch });
}

/** URL first (explicit keys are saved), then the merged prefs are reflected back into the URL. */
function syncPrefsWithUrl(): void {
  const url = new URL(location.href);
  const patch = prefsPatchFromUrl(url);
  prefs = Object.keys(patch).length > 0 ? persistPrefs(patch) : loadFrontendPrefs();
  writePrefsToUrl(url, prefs);
  if (url.href !== location.href) history.replaceState(history.state, '', url);
}

/** Settings / chalkboard / slot changes: save, update the URL in place, keep the screen. */
function updatePrefs(patch: Partial<FrontendPrefs>): FrontendPrefs {
  prefs = persistPrefs(patch);
  const url = new URL(location.href);
  writePrefsToUrl(url, prefs);
  if (url.href !== location.href) {
    history.replaceState(history.state, '', url);
    currentRoute = location.href;
  }
  return prefs;
}

/** Real progress = the slot's campaign file holds at least one played level. */
function slotHasProgress(slot: FrontendSaveSlotId): boolean {
  try {
    const raw = localStorage.getItem(getSlotStorageKey(slot));
    if (!raw) return false;
    const parsed = JSON.parse(raw) as { levels?: unknown };
    return Array.isArray(parsed?.levels) && parsed.levels.length > 0;
  } catch {
    return false;
  }
}

/** Page outside this menu (online / stage list) with the current play setup. */
function outsideUrl(path: string, chef: Chef): string {
  const target = new URL(path, location.origin);
  const current = new URL(location.href);
  for (const key of playQueryKeys) {
    const value = current.searchParams.get(key);
    if (value !== null) target.searchParams.set(key, value);
  }
  target.searchParams.set('chef', chef);
  return `${target.pathname}${target.search}${target.hash}`;
}

// ---------------------------------------------------------------------------------------------
// Navigation & history
// ---------------------------------------------------------------------------------------------

function screenUrl(source: URL, screen: Screen, chef: Chef, extraParams?: Record<string, string | null>): URL {
  const url = new URL(source);
  url.hash = screen === 'title' ? '' : screen;
  if (screen !== 'title' || url.searchParams.has('chef')) url.searchParams.set('chef', chef);
  if (screen !== 'map') url.searchParams.delete('atlas');
  if (extraParams) {
    for (const [k, v] of Object.entries(extraParams)) {
      if (v === null) url.searchParams.delete(k);
      else url.searchParams.set(k, v);
    }
  }
  return url;
}

function navigate(screen: Screen, chef: Chef, replace = false, extraParams?: Record<string, string | null>): void {
  const source = new URL(location.href);
  const url = screenUrl(source, screen, chef, extraParams);
  const state = { frontendScreen: screen, previous: replace ? null : currentScreen(source) };
  if (replace) history.replaceState(state, '', url);
  else history.pushState(state, '', url);
  display();
}

/** Chain of screens leading to `screen` (title → menu → chef → map, title → menu → slots). */
function historyChain(screen: Screen): Screen[] {
  const chain: Screen[] = [screen];
  let cursor: Screen = screen;
  while (cursor !== 'title') {
    cursor = previousScreen[cursor];
    chain.unshift(cursor);
  }
  return chain;
}

function initializeMenuHistory(): void {
  const url = new URL(location.href);
  const screen = currentScreen(url);
  const previous = screen === 'title' ? null : previousScreen[screen];
  if (history.state?.frontendScreen === screen && history.state?.previous === previous) return;

  // Game exits and direct links open a fresh document at #menu / #slots / #chef / #map:
  // rebuild the back chain so Back walks map → chef → menu → title with the same query.
  const chef = selectedChef(url);
  const chain = historyChain(screen);
  chain.forEach((step, index) => {
    const stepUrl = step === screen ? url : screenUrl(url, step, chef);
    const state = { frontendScreen: step, previous: index === 0 ? null : chain[index - 1] };
    if (index === 0) history.replaceState(state, '', stepUrl);
    else history.pushState(state, '', stepUrl);
  });
}

function restoreMenuRoute(): void {
  const url = new URL(location.href);
  if (currentRoute && history.state?.frontendScreen === currentScreen(url)) {
    // Older menu entries pick up the current play setup after going back.
    const previousUrl = new URL(currentRoute);
    for (const key of playQueryKeys) {
      const value = previousUrl.searchParams.get(key);
      if (value !== null && url.searchParams.get(key) !== value) url.searchParams.set(key, value);
    }
    if (url.href !== location.href) history.replaceState(history.state, '', url);
  }
  display();
}

function back(from: Exclude<Screen, 'title'>): void {
  if (goingBack || currentScreen(new URL(location.href)) !== from) return;
  const previous = previousScreen[from];
  if (history.state?.frontendScreen === from && history.state?.previous === previous) {
    goingBack = true;
    history.back();
  } else {
    navigate(previous, selectedChef(new URL(location.href)), true);
  }
}

function closeSettings(): boolean {
  if (!settingsHandle) return false;
  const handle = settingsHandle;
  settingsHandle = null;
  handle.close();
  return true;
}

// ---------------------------------------------------------------------------------------------
// Screens
// ---------------------------------------------------------------------------------------------

function renderMenuScreen(chef: Chef): ScreenCleanup {
  let handle: MainMenuHandle | null = null;
  const openSettings = (): void => {
    if (settingsHandle) return;
    settingsHandle = openSettingsModal(document.body, {
      prefs,
      onChange: (next) => {
        updatePrefs(next);
        handle?.setPrefs(prefs);
      },
      onClose: () => {
        settingsHandle = null;
        settingsClosedAtMs = performance.now();
        handle?.focusTabs();
      }
    });
  };
  handle = renderMainMenu(menu, {
    prefs,
    activeSlot: prefs.activeSlot,
    hasSlotProgress: slotHasProgress(prefs.activeSlot),
    onContinue: () => navigate('map', chef),
    onNewGame: () => navigate('map', chef),
    onOpenSlots: () => navigate('slots', chef),
    onOpenExtrasMap: () => navigate('map', chef, false, { atlas: 'dlc' }),
    onOpenStageList: () => {
      stopAllForStageLaunch();
      window.location.href = outsideUrl(STAGE_LIST_URL, chef);
    },
    onOpenOnline: () => {
      stopAllForStageLaunch();
      window.location.href = outsideUrl(ONLINE_URL, chef);
    },
    onOpenChef: () => navigate('chef', chef),
    onOpenSettings: openSettings,
    onPlayersChange: (players) => {
      updatePrefs({ players });
    }
  });
  return () => {
    closeSettings();
    handle?.dispose();
    handle = null;
  };
}

function display(): void {
  goingBack = false;
  syncPrefsWithUrl();
  if (currentRoute === location.href) return;
  currentRoute = location.href;
  const url = new URL(currentRoute);
  const screen = currentScreen(url);
  const chef = selectedChef(url);
  if (typeof cleanup === 'function') cleanup();
  cleanup = undefined;
  closeSettings();
  menu.replaceChildren();
  menu.dataset.screen = screen;
  menu.setAttribute('aria-label', screenNames[screen]);
  document.title = screen === 'title' ? screenNames.title : `${screenNames[screen]} · 오버쿡드 2`;
  menu.focus({ preventScroll: true });

  if (screen === 'title') {
    cleanup = renderTitle(menu, () => navigate('menu', chef));
    loading.dismiss();
  } else if (screen === 'menu') {
    cleanup = renderMenuScreen(chef);
  } else if (screen === 'slots') {
    setScreenBgm('bgm.menu');
    cleanup = renderSaveSlots(menu, {
      activeSlot: prefs.activeSlot,
      onSelectSlot: (slot, mode) => {
        playUi('ui.confirm');
        updatePrefs({ activeSlot: slot });
        navigate(mode === 'continue' ? 'map' : 'chef', chef);
      },
      onBack: () => {
        playUi('ui.back');
        back('slots');
      }
    });
  } else if (screen === 'chef') {
    cleanup = renderChefSelect(menu, chef, (choice) => {
      if (!isChef(choice)) return;
      try {
        sessionStorage.setItem(selectedChefKey, choice);
      } catch {
        // A confirmed choice is also persisted in history.
      }
      const chefUrl = new URL(location.href);
      chefUrl.searchParams.set('chef', choice);
      history.replaceState(history.state, '', chefUrl);
      navigate('map', choice);
    }, () => back('chef'));
  } else {
    cleanup = renderMapSelect(menu, chef, () => back('map'), {
      onOpenMenu: () => navigate('menu', chef),
      onOpenChef: () => navigate('chef', chef),
      slotStorageKey: getSlotStorageKey(prefs.activeSlot)
    });
  }

  if (screen !== 'title') {
    window.setTimeout(() => loading.dismiss(), 350);
  }

  menu.scrollTo(0, 0);
  window.scrollTo(0, 0);
}

const legacySections = ['#main-content', '#courses', '#campfire-flow', '#controls'];
if (legacySections.includes(location.hash)) {
  const legacy = new URL('/prototype.html', location.origin);
  legacy.search = location.search;
  legacy.hash = location.hash;
  location.replace(legacy);
} else {
  history.scrollRestoration = 'manual';
  syncPrefsWithUrl();
  initializeMenuHistory();
  window.addEventListener('popstate', restoreMenuRoute);
  window.addEventListener('hashchange', display);
  window.addEventListener('keydown', (event) => {
    if (event.defaultPrevented || event.repeat || event.key !== 'Escape') return;
    // An open settings modal takes Esc first.
    if (closeSettings() || performance.now() - settingsClosedAtMs < 80) {
      event.preventDefault();
      return;
    }
    const screen = currentScreen(new URL(location.href));
    if (screen === 'title') return;
    event.preventDefault();
    back(screen);
  });
  display();
}

