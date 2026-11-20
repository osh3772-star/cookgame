import './base.css';
import { renderTitle } from './title';
import { renderChefSelect } from './chef-select';
import { renderMapSelect } from './map-select';

type Screen = 'title' | 'chef' | 'map';
type Chef = 'default' | 'glasses';
type ScreenCleanup = void | (() => void);

const menu = document.querySelector<HTMLElement>('#game-menu')!;
const previousScreen: Record<Exclude<Screen, 'title'>, Screen> = { chef: 'title', map: 'chef' };
const screenNames: Record<Screen, string> = {
  title: '오버쿡드 2',
  chef: '셰프 선택',
  map: '맵 선택'
};
const selectedChefKey = 'overcook.frontend.chef';
let cleanup: ScreenCleanup;
let currentRoute = '';
let goingBack = false;

function isChef(value: string | null): value is Chef {
  return value === 'default' || value === 'glasses';
}

function selectedChef(url: URL): Chef {
  const requested = url.searchParams.get('chef');
  if (isChef(requested)) return requested;
  try {
    const saved = sessionStorage.getItem(selectedChefKey);
    if (isChef(saved)) return saved;
  } catch {
    // The URL carries the selection when browser storage is unavailable.
  }
  return 'default';
}

function currentScreen(url: URL): Screen {
  if (url.hash === '#chef') return 'chef';
  if (url.hash === '#map') return 'map';
  return 'title';
}

function navigate(screen: Screen, chef: Chef, replace = false): void {
  const url = new URL(location.href);
  const from = currentScreen(url);
  url.hash = screen === 'title' ? '' : screen;
  if (screen !== 'title' || url.searchParams.has('chef')) url.searchParams.set('chef', chef);
  const state = { frontendScreen: screen, previous: replace ? null : from };
  if (replace) history.replaceState(state, '', url);
  else history.pushState(state, '', url);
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

function display(): void {
  goingBack = false;
  if (currentRoute === location.href) return;
  currentRoute = location.href;
  const url = new URL(currentRoute);
  const screen = currentScreen(url);
  const chef = selectedChef(url);
  if (typeof cleanup === 'function') cleanup();
  cleanup = undefined;
  menu.replaceChildren();
  menu.dataset.screen = screen;
  menu.setAttribute('aria-label', screenNames[screen]);
  document.title = screen === 'title' ? screenNames.title : `${screenNames[screen]} · 오버쿡드 2`;
  menu.focus({ preventScroll: true });

  if (screen === 'title') {
    cleanup = renderTitle(menu, () => navigate('chef', chef));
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
    cleanup = renderMapSelect(menu, chef, () => back('map'));
  }
}

const legacySections = ['#main-content', '#courses', '#campfire-flow', '#controls'];
if (legacySections.includes(location.hash)) {
  const legacy = new URL('/prototype.html', location.origin);
  legacy.search = location.search;
  legacy.hash = location.hash;
  location.replace(legacy);
} else {
  window.addEventListener('popstate', display);
  window.addEventListener('hashchange', display);
  window.addEventListener('keydown', (event) => {
    if (event.defaultPrevented || event.repeat || event.key !== 'Escape') return;
    const screen = currentScreen(new URL(location.href));
    if (screen === 'title') return;
    event.preventDefault();
    back(screen);
  });
  display();
}
