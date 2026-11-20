import './map-select.css';
import { getAllCampaignLevels, type CampaignLevelEntry } from '../campaign/CampaignLevelCatalog';
import { CampaignProgressStore, type CampaignStorage } from '../campaign/CampaignProgressStore';
import { parseChefAppearanceId, type ChefAppearanceId } from '../chef/ChefVisual';
import { createIngredientIconElement, resolveIngredientIcon } from './ingredient-icon-atlas';

const ASSETS_FRONTEND = '/assets/frontend/';
const CHEF_SEAT_KEYS = ['chef2', 'chef3', 'chef4'] as const;
const ONLINE_STORY16_PATH = '/fixtures/web/online-1-6/';

/** Max sprites in the selected stage's menu preview strip. */
const STAGE_MENU_MAX_SPRITES = 5;
const STAGE_MENU_SPRITE_PX = 26;

/**
 * Signature ingredients / stations per stage, taken from each course's recipe ids and crate
 * ingredients (Kitchen34 course presets). Listed in priority order with spares: tokens the icon
 * atlas does not have (potato, pasta, mushroom …) drop out and the next one fills the slot.
 */
const STAGE_MENU_TOKENS: Readonly<Record<string, readonly string[]>> = {
  'story-1-1': ['fish', 'shrimp', 'knife', 'board', 'plate'],
  'story-1-2': ['fish', 'rice', 'nori', 'pot', 'board', 'plate'],
  'story-1-3': ['shrimp', 'rice', 'nori', 'cucumber', 'sink', 'pot'],
  'story-1-4': ['fish', 'rice', 'nori', 'cucumber', 'pot', 'plate'],
  'story-1-5': ['pasta', 'tomato', 'pot', 'board', 'plate'],
  'story-1-6': ['lettuce', 'tomato', 'cucumber', 'fish', 'rice', 'nori'],
  'story-2-1': ['chicken', 'potato', 'knife', 'board', 'plate'],
  'story-2-2': ['pasta', 'beef', 'shrimp', 'fish', 'tomato', 'pot'],
  'story-2-3': ['pasta', 'mushroom', 'beef', 'tomato', 'pot', 'plate'],
  'story-2-4': ['tortilla', 'beef', 'chicken', 'rice', 'pan', 'pot'],
  'story-2-5': ['tortilla', 'beef', 'chicken', 'rice', 'pan', 'pot'],
  'story-2-6': ['bun', 'beef_patty', 'cheese', 'pan', 'board'],
  'story-3-1': ['dough', 'tomato', 'cheese', 'oven', 'board'],
  'story-3-2': ['bun', 'beef_patty', 'lettuce', 'cheese', 'pan'],
  'story-3-3': ['dough', 'tomato', 'cheese', 'pepperoni', 'oven', 'board'],
  'story-3-4': ['bun', 'beef_patty', 'cheese', 'lettuce', 'tomato', 'pan'],
  'story-3-5': ['chicken', 'potato', 'knife', 'board', 'plate'],
  'story-3-6': ['tortilla', 'rice', 'beef', 'chicken', 'pot', 'pan'],
  'story-4-1': ['fish', 'shrimp', 'rice', 'nori', 'cucumber'],
  'story-4-2': ['lettuce', 'tomato', 'chicken', 'potato', 'knife', 'plate'],
  'story-4-3': ['bun', 'beef_patty', 'cheese', 'lettuce', 'pan'],
  'story-4-4': ['chicken', 'potato', 'knife', 'board', 'plate'],
  'story-4-5': ['fish', 'shrimp', 'rice', 'nori', 'cucumber'],
  'story-4-6': ['bun', 'beef_patty', 'cheese', 'lettuce', 'tomato'],
  'story-5-1': ['bun', 'beef_patty', 'fish', 'rice', 'nori', 'cucumber'],
  'story-5-2': ['bun', 'beef_patty', 'cheese', 'tomato', 'lettuce', 'pan'],
  'story-5-3': ['steamer', 'mixer', 'flour', 'beef', 'carrot', 'shrimp', 'fish'],
  'story-5-4': ['mixer', 'pan', 'flour', 'egg', 'chocolate'],
  'story-5-5': ['pot', 'pan', 'tomato', 'beef', 'fish', 'shrimp', 'rice', 'nori'],
  'story-5-6': ['oven', 'pan', 'dough', 'tomato', 'cheese', 'tortilla', 'beef', 'chicken'],
  'story-6-1': ['oven', 'mixer', 'flour', 'egg', 'honey', 'chocolate', 'carrot'],
  'story-6-2': ['oven', 'pan', 'mixer', 'flour', 'egg', 'honey', 'chocolate'],
  'story-6-3': ['pot', 'pan', 'bun', 'beef_patty', 'cheese', 'lettuce', 'tomato'],
  'story-6-4': ['oven', 'steamer', 'mixer', 'dough', 'tomato', 'cheese', 'flour', 'beef'],
  'story-6-5': ['oven', 'pan', 'mixer', 'tortilla', 'rice', 'beef', 'flour', 'honey'],
  'story-6-6': ['oven', 'pot', 'pan', 'mixer', 'bun', 'dough', 'flour', 'carrot'],
  'kevin-1': ['fish', 'shrimp', 'rice', 'nori', 'cucumber', 'pot'],
  'kevin-2': ['bun', 'beef_patty', 'cheese', 'chicken', 'pan', 'plate'],
  'kevin-3': ['oven', 'pot', 'pan', 'dough', 'tomato', 'cheese', 'shrimp'],
  'kevin-4': ['mixer', 'pan', 'tortilla', 'rice', 'beef', 'flour', 'egg'],
  'kevin-5': ['steamer', 'mixer', 'flour', 'beef', 'carrot', 'shrimp', 'fish'],
  'kevin-6': ['oven', 'steamer', 'mixer', 'flour', 'egg', 'honey', 'beef'],
  'kevin-7': ['pan', 'bun', 'beef_patty', 'cheese', 'lettuce', 'tomato', 'cucumber'],
  'kevin-8': ['oven', 'pot', 'pan', 'mixer', 'fish', 'dough', 'chocolate'],
  tutorial: ['lettuce', 'tomato', 'board', 'plate'],
  'surf-3-4': ['chicken', 'tomato', 'pineapple', 'banana', 'strawberry', 'pan', 'plate'],
  'surf-kevin-1': ['steamer', 'mixer', 'flour', 'beef', 'carrot', 'fish'],
  'horde-1-1': ['pot', 'carrot', 'potato', 'onion', 'leek', 'tomato'],
  'horde-1-2': ['oven', 'chicken', 'beef', 'carrot', 'board', 'plate'],
};

/** Keyword fallback for stages without an explicit list (matched on title + id). */
const STAGE_MENU_KEYWORDS: readonly { readonly pattern: RegExp; readonly tokens: readonly string[] }[] = [
  { pattern: /사시미|초밥|스시|sushi|sashimi/i, tokens: ['fish', 'shrimp', 'rice', 'nori', 'cucumber'] },
  { pattern: /샐러드|salad/i, tokens: ['lettuce', 'tomato', 'cucumber', 'plate'] },
  { pattern: /버거|burger/i, tokens: ['bun', 'beef_patty', 'cheese', 'lettuce', 'tomato'] },
  { pattern: /피자|pizza/i, tokens: ['dough', 'tomato', 'cheese', 'oven'] },
  { pattern: /부리토|랩|burrito|wrap/i, tokens: ['tortilla', 'chicken', 'beef', 'rice'] },
  { pattern: /만두|딤섬|dim ?sum|dumpling|steam/i, tokens: ['steamer', 'fish', 'shrimp', 'carrot', 'flour'] },
  {
    pattern: /케이크|팬케이크|cake|pancake|bak/i,
    tokens: ['flour', 'egg', 'honey', 'chocolate', 'mixer', 'oven'],
  },
  { pattern: /파스타|수프|pasta|soup/i, tokens: ['pot', 'tomato', 'beef', 'carrot'] },
  { pattern: /튀김|그릴|fish ?& ?chips|fry|grill/i, tokens: ['fish', 'pan', 'knife', 'plate'] },
];

export interface MapSelectOptions {
  readonly onOpenMenu?: () => void;
  readonly onOpenChef?: () => void;
  readonly slotStorageKey?: string;
}

function createEl<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
  text?: string
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function createImg(name: string, className: string): HTMLImageElement {
  const img = new Image();
  img.alt = '';
  img.src = ASSETS_FRONTEND + name;
  img.className = className;
  img.draggable = false;
  return img;
}

function areaName(entry: CampaignLevelEntry): string {
  if (entry.kind === 'story') return '월드 ' + entry.world;
  if (entry.kind === 'kevin') return '케빈';
  if (entry.kind === 'tutorial') return '튜토리얼';
  if (entry.campaign === 'surf_n_turf') return '서프 앤 터프';
  return '배고픈 무리의 밤';
}

function stageCode(entry: CampaignLevelEntry): string {
  if (entry.kind === 'tutorial') return '튜토리얼';
  if (entry.kind === 'kevin' || entry.world === null) return 'Kevin ' + entry.number;
  return entry.world + '-' + entry.number;
}

function stageName(entry: CampaignLevelEntry): string {
  const [, name] = entry.title.split(' · ');
  if (name) return name;
  if (entry.id === 'story-1-6') return '열기구 주방';
  return entry.title;
}

function statusLabel(entry: CampaignLevelEntry): string {
  if (entry.implementation === 'available') return '플레이 가능';
  if (entry.implementation === 'candidate') return '미리 플레이';
  return '준비 중';
}

function normalizeChefQueryId(raw: string | null): ChefAppearanceId | null {
  return parseChefAppearanceId(raw);
}

function gameUrl(entry: CampaignLevelEntry, chef: string): string | null {
  if (!entry.launchPath || entry.implementation === 'planned') return null;
  const url = new URL(entry.launchPath, window.location.origin);
  const options = new URLSearchParams(window.location.search);
  for (const key of ['quality', 'players', 'coop', 'touch', 'pack', 'activeSet']) {
    const value = options.get(key);
    if (value !== null) url.searchParams.set(key, value);
  }
  url.searchParams.set('chef', normalizeChefQueryId(chef) ?? 'default');
  for (const seatKey of CHEF_SEAT_KEYS) {
    const seatChef = normalizeChefQueryId(options.get(seatKey));
    if (seatChef !== null) url.searchParams.set(seatKey, seatChef);
  }
  return url.href;
}

function onlineCoopUrl(chef: string): string {
  const url = new URL(ONLINE_STORY16_PATH, window.location.origin);
  const options = new URLSearchParams(window.location.search);
  url.searchParams.set('chef', normalizeChefQueryId(chef) ?? 'default');
  const quality = options.get('quality');
  if (quality === 'low' || quality === 'high') {
    url.searchParams.set('quality', quality);
  }
  return url.href;
}

function resolveBrowserStorage(): CampaignStorage | null {
  try {
    if (typeof window === 'undefined' || !('localStorage' in window)) return null;
    const local = window.localStorage;
    if (!local || typeof local.getItem !== 'function' || typeof local.setItem !== 'function') {
      return null;
    }
    return {
      getItem: (key: string) => local.getItem(key),
      setItem: (key: string, value: string) => local.setItem(key, value),
    };
  } catch {
    return null;
  }
}

function readTotalEarnedStars(progress: CampaignProgressStore): number | null {
  const status = progress.getLoadStatus();
  if (status !== 'loaded' && status !== 'empty') return null;
  let total = 0;
  for (const entry of progress.getAll()) {
    if (typeof entry.bestStars === 'number' && Number.isInteger(entry.bestStars) && entry.bestStars > 0) {
      total += entry.bestStars;
    }
  }
  return total >= 0 ? total : null;
}

function createStarRow(earnedStars: number | null, totalSlots = 3): HTMLElement {
  const safeEarned = earnedStars === null ? 0 : Math.max(0, earnedStars);
  const count = Math.max(totalSlots, safeEarned);
  const row = createEl('div', 'stage-map__stars');
  row.setAttribute('role', 'img');
  row.setAttribute('aria-label', `별 ${safeEarned}개 / ${count}개`);
  for (let i = 0; i < count; i += 1) {
    const star = createEl(
      'span',
      i < safeEarned ? 'stage-map__star stage-map__star--earned' : 'stage-map__star stage-map__star--unearned'
    );
    star.setAttribute('aria-hidden', 'true');
    row.append(star);
  }
  return row;
}

function stageMenuTokens(entry: CampaignLevelEntry): readonly string[] {
  const explicit = STAGE_MENU_TOKENS[entry.id];
  if (explicit) return explicit;
  const haystack = `${entry.title} ${entry.id}`;
  return STAGE_MENU_KEYWORDS.find((rule) => rule.pattern.test(haystack))?.tokens ?? [];
}

/**
 * Selected stage's menu preview: up to 5 transparent ingredient / station sprites. Returns null when
 * none resolve in the icon atlas so the card carries no empty strip.
 */
function createStageMenuStrip(entry: CampaignLevelEntry): HTMLElement | null {
  const icons = createEl('div', 'stage-map__menu-icons');
  const seen = new Set<string>();
  const labels: string[] = [];
  for (const token of stageMenuTokens(entry)) {
    if (labels.length >= STAGE_MENU_MAX_SPRITES) break;
    const rect = resolveIngredientIcon(token);
    if (!rect || seen.has(rect.id)) continue;
    const sprite = createIngredientIconElement(token, STAGE_MENU_SPRITE_PX, 'map-stage-menu-sprite');
    if (!sprite) continue;
    seen.add(rect.id);
    labels.push(rect.labelKo);
    const item = createEl('span', 'stage-map__menu-item');
    item.append(sprite);
    icons.append(item);
  }
  if (labels.length === 0) return null;

  const strip = createEl('div', 'stage-map__menu-strip');
  strip.setAttribute('role', 'group');
  strip.setAttribute('aria-label', `대표 재료: ${labels.join(', ')}`);
  strip.append(createEl('span', 'stage-map__menu-label', '대표 재료'), icons);
  return strip;
}

function createUiTabLink(
  href: string,
  label: string,
  variant: 'primary' | 'secondary'
): HTMLAnchorElement {
  const link = createEl(
    'a',
    `stage-map__play ${variant === 'secondary' ? 'stage-map__play--online' : ''}`.trim()
  );
  link.href = href;
  link.append(createEl('span', 'stage-map__play-label', label));
  return link;
}

export function renderMapSelect(
  root: HTMLElement,
  chef: string,
  back: () => void,
  options?: MapSelectOptions
): () => void {
  const progress = new CampaignProgressStore(resolveBrowserStorage(), options?.slotStorageKey);
  const loadStatus = progress.getLoadStatus();
  const canReadProgress = loadStatus === 'loaded' || loadStatus === 'empty';

  const levels = getAllCampaignLevels();
  const areas = [...new Set([...levels.filter((e) => e.kind === 'story'), ...levels].map(areaName))];
  let selected = levels.find((e) => e.id === 'story-1-6') ?? levels[0];
  let activeArea = areaName(selected);

  const openMenu = options?.onOpenMenu ?? back;
  const openChef = options?.onOpenChef ?? back;

  const screen = createEl('section', 'stage-map');

  // --- Top HUD (Left: Compass + Quick Nav | Right: Story Ribbon + Total Stars) ---
  const hud = createEl('header', 'stage-map__hud');
  const hudLeft = createEl('div', 'stage-map__hud-left');

  const compass = createEl('span', 'stage-map__compass');
  compass.setAttribute('aria-hidden', 'true');
  const compassNeedle = createImg('map-compass-needle.png', 'stage-map__compass-needle');
  compass.append(createImg('map-compass-base.png', 'stage-map__compass-base'), compassNeedle);
  /** Accumulated needle heading (deg, 0 = up); unwrapped so the CSS transition takes the short way. */
  let needleAngle = 0;

  const quickNav = createEl('nav', 'stage-map__quick-nav');
  quickNav.setAttribute('aria-label', '메뉴 이동');
  const menuBtn = createEl('button', 'stage-map__nav-btn', '메인 메뉴');
  menuBtn.type = 'button';
  const chefBtn = createEl('button', 'stage-map__nav-btn', '셰프 변경');
  chefBtn.type = 'button';
  quickNav.append(menuBtn, chefBtn);
  hudLeft.append(compass, quickNav);

  const hudRight = createEl('div', 'stage-map__hud-right');
  const storyRibbon = createEl('div', 'stage-map__story-ribbon');
  storyRibbon.append(createEl('h1', 'stage-map__story-title', '스토리'));
  hudRight.append(storyRibbon);

  const totalStars = readTotalEarnedStars(progress);
  if (totalStars !== null) {
    const starBadge = createEl('div', 'stage-map__total-stars');
    starBadge.setAttribute('aria-label', `누적 획득 별 ${totalStars}개`);
    const starIcon = createEl('span', 'stage-map__total-stars-icon');
    starIcon.setAttribute('aria-hidden', 'true');
    const starCount = createEl(
      'span',
      'stage-map__total-stars-count',
      String(totalStars).padStart(3, '0')
    );
    starBadge.append(starIcon, starCount);
    hudRight.append(starBadge);
  }

  hud.append(hudLeft, hudRight);

  // --- World Filter Tabs ---
  const worldBar = createEl('div', 'stage-map__world-tabs');
  worldBar.setAttribute('role', 'tablist');
  worldBar.setAttribute('aria-label', '월드 및 캠페인 선택');

  // --- Overland Map + Selected Stage Card ---
  const body = createEl('div', 'stage-map__body');
  const board = createEl('section', 'stage-map__board');
  const boardHead = createEl('div', 'stage-map__board-head');
  const boardTitle = createEl('h2', 'stage-map__board-title', activeArea);
  const boardCount = createEl('span', 'stage-map__board-count');
  boardHead.append(boardTitle, boardCount);

  const grid = createEl('div', 'stage-map__grid');
  grid.setAttribute('role', 'group');
  board.append(boardHead, grid);

  const detailCard = createEl('aside', 'stage-map__detail-card');
  detailCard.setAttribute('aria-live', 'polite');

  body.append(board, detailCard);
  screen.append(hud, worldBar, body);
  root.append(screen);

  const tabButtons: HTMLButtonElement[] = [];

  function drawWorldTabs(): void {
    worldBar.replaceChildren();
    tabButtons.length = 0;
    for (const area of areas) {
      const tab = createEl('button', 'stage-map__world-tab', area);
      tab.type = 'button';
      tab.setAttribute('role', 'tab');
      tab.setAttribute('aria-selected', String(area === activeArea));
      tab.dataset.active = String(area === activeArea);
      tab.addEventListener('click', () => {
        if (activeArea === area) return;
        activeArea = area;
        const firstInArea = levels.find((entry) => areaName(entry) === area);
        if (firstInArea) selected = firstInArea;
        drawWorldTabs();
        drawStageNodes();
      });
      worldBar.append(tab);
      tabButtons.push(tab);
    }
  }

  function drawDetailCard(): void {
    const record = progress.getLevel(selected.id);
    const header = createEl('div', 'stage-map__detail-head');
    const codeBadge = createEl('div', 'stage-map__badge');
    codeBadge.append(createEl('span', 'stage-map__badge-text', stageCode(selected)));
    const titleWrap = createEl('div', 'stage-map__detail-titles');
    const areaTag = createEl(
      'span',
      'stage-map__detail-meta',
      `${areaName(selected)} · ${statusLabel(selected)}`
    );
    const nameEl = createEl('h2', 'stage-map__detail-name', stageName(selected));
    titleWrap.append(areaTag, nameEl);
    header.append(codeBadge, titleWrap);

    const scoreboard = createEl('div', 'stage-map__scoreboard');
    if (canReadProgress) {
      scoreboard.append(createStarRow(record?.bestStars ?? 0));
    }

    const scoreRow = createEl('div', 'stage-map__score-row');
    if (record) {
      scoreRow.append(
        createEl('span', 'stage-map__score-label', '최고 점수'),
        createEl('strong', 'stage-map__score-value', `${Math.round(record.bestScore)}점`)
      );
    } else if (!canReadProgress) {
      scoreRow.append(
        createEl('span', 'stage-map__score-label', '플레이 기록'),
        createEl('strong', 'stage-map__score-value', '기록 불가')
      );
    } else {
      scoreRow.append(
        createEl('span', 'stage-map__score-label', '최고 점수'),
        createEl('strong', 'stage-map__score-value', '기록 없음')
      );
    }
    scoreboard.append(scoreRow);

    const actions = createEl('div', 'stage-map__detail-actions');
    const address = gameUrl(selected, chef);
    if (address) {
      actions.append(createUiTabLink(address, '요리 시작', 'primary'));
      if (selected.id === 'story-1-6') {
        actions.append(createUiTabLink(onlineCoopUrl(chef), '온라인 2인', 'secondary'));
      }
    } else {
      const locked = createEl('button', 'stage-map__play');
      locked.type = 'button';
      locked.disabled = true;
      locked.append(createEl('span', 'stage-map__play-label', '준비 중'));
      actions.append(locked);
    }

    const menuStrip = createStageMenuStrip(selected);
    if (menuStrip) {
      detailCard.replaceChildren(header, menuStrip, scoreboard, actions);
    } else {
      detailCard.replaceChildren(header, scoreboard, actions);
    }
  }

  /**
   * Turns the HUD compass needle toward the selected stage node, measured from the centre of the
   * stage map. Event-driven only (selection / tab change / resize); the motion is a CSS transition.
   */
  function pointCompassAtSelected(): void {
    const nodes = [...grid.querySelectorAll<HTMLButtonElement>('.stage-map__node')];
    const index = nodes.findIndex((node) => node.dataset.level === selected.id);
    if (index < 0) return;
    const mapRect = grid.getBoundingClientRect();
    const nodeRect = nodes[index].getBoundingClientRect();
    let target: number;
    if (mapRect.width > 0 && nodeRect.width > 0) {
      const dx = nodeRect.left + nodeRect.width / 2 - (mapRect.left + mapRect.width / 2);
      const dy = nodeRect.top + nodeRect.height / 2 - (mapRect.top + mapRect.height / 2);
      if (Math.hypot(dx, dy) < 4) {
        target = 0;
      } else {
        target = (Math.atan2(dx, -dy) * 180) / Math.PI;
      }
    } else {
      // Not laid out (hidden / detached): spread the stages around the dial by order.
      target = nodes.length > 1 ? (index / nodes.length) * 360 : 0;
    }
    const current = ((needleAngle % 360) + 360) % 360;
    const delta = ((((target - current) % 360) + 540) % 360) - 180;
    needleAngle += delta;
    compassNeedle.style.setProperty('--stage-map-needle-angle', `${needleAngle.toFixed(1)}deg`);
  }

  function drawStageNodes(): void {
    const entries = levels.filter((entry) => areaName(entry) === activeArea);
    boardTitle.textContent = activeArea;
    const playableCount = entries.filter((entry) => entry.implementation !== 'planned').length;
    boardCount.textContent = `${entries.length}개 스테이지 · ${playableCount}개 플레이 가능`;

    grid.replaceChildren();
    grid.setAttribute('aria-label', `${activeArea} 스테이지 목록`);

    for (const entry of entries) {
      const isSelected = entry.id === selected.id;
      const record = progress.getLevel(entry.id);

      const node = createEl('button', 'stage-map__node');
      node.type = 'button';
      node.dataset.level = entry.id;
      node.dataset.state = entry.implementation;
      node.setAttribute('aria-pressed', String(isSelected));
      node.setAttribute(
        'aria-label',
        `${stageCode(entry)} ${stageName(entry)} (${statusLabel(entry)})`
      );

      const flagRow = createEl('div', 'stage-map__node-top');
      const flag = createEl('span', 'stage-map__flag');
      flag.setAttribute('aria-hidden', 'true');
      const badge = createEl('span', 'stage-map__node-badge');
      badge.append(createEl('span', 'stage-map__node-code', stageCode(entry)));
      flagRow.append(flag, badge);

      const title = createEl('span', 'stage-map__node-name', stageName(entry));

      node.append(flagRow, title);
      if (canReadProgress) {
        node.append(createStarRow(record?.bestStars ?? 0));
      } else {
        node.append(createEl('span', 'stage-map__node-status', statusLabel(entry)));
      }

      node.addEventListener('click', () => {
        selected = entry;
        for (const other of grid.querySelectorAll<HTMLButtonElement>('.stage-map__node')) {
          other.setAttribute('aria-pressed', String(other === node));
        }
        drawDetailCard();
        pointCompassAtSelected();
      });

      grid.append(node);
    }

    drawDetailCard();
    pointCompassAtSelected();
  }

  const onWindowResize = (): void => pointCompassAtSelected();
  window.addEventListener('resize', onWindowResize);

  const onMenuClick = (): void => openMenu();
  const onChefClick = (): void => openChef();
  menuBtn.addEventListener('click', onMenuClick);
  chefBtn.addEventListener('click', onChefClick);

  const onGridKeyDown = (event: KeyboardEvent): void => {
    const buttons = [...grid.querySelectorAll<HTMLButtonElement>('.stage-map__node')];
    const active = document.activeElement as HTMLButtonElement | null;
    const index = active ? buttons.indexOf(active) : -1;
    if (index < 0) return;

    if (event.key === 'Enter') {
      if (active?.getAttribute('aria-pressed') === 'true') {
        const primaryLaunch = detailCard.querySelector<HTMLAnchorElement>(
          '.stage-map__play[href]:not(.stage-map__play--online)'
        );
        if (primaryLaunch) {
          event.preventDefault();
          primaryLaunch.click();
        }
      }
      return;
    }

    const templateCols = getComputedStyle(grid).gridTemplateColumns.trim();
    const columns = templateCols ? templateCols.split(/\s+/).length : 1;
    const offsets: Record<string, number> = {
      ArrowLeft: -1,
      ArrowRight: 1,
      ArrowUp: -columns,
      ArrowDown: columns,
    };
    const offset = offsets[event.key];
    if (offset === undefined) return;
    event.preventDefault();
    const target = buttons[Math.min(buttons.length - 1, Math.max(0, index + offset))];
    if (target) {
      target.focus();
      target.click();
    }
  };
  grid.addEventListener('keydown', onGridKeyDown);

  const onWorldBarKeyDown = (event: KeyboardEvent): void => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    const active = document.activeElement as HTMLButtonElement | null;
    const index = active ? tabButtons.indexOf(active) : -1;
    if (index < 0 || tabButtons.length === 0) return;
    event.preventDefault();
    const delta = event.key === 'ArrowRight' ? 1 : -1;
    const nextIdx = (index + delta + tabButtons.length) % tabButtons.length;
    const nextTab = tabButtons[nextIdx];
    nextTab.click();
    tabButtons[nextIdx]?.focus();
  };
  worldBar.addEventListener('keydown', onWorldBarKeyDown);

  const onScreenKeyDown = (event: KeyboardEvent): void => {
    if (event.defaultPrevented || event.repeat || event.key !== 'Escape') return;
    event.preventDefault();
    openChef();
  };
  screen.addEventListener('keydown', onScreenKeyDown);

  drawWorldTabs();
  drawStageNodes();

  return () => {
    menuBtn.removeEventListener('click', onMenuClick);
    chefBtn.removeEventListener('click', onChefClick);
    worldBar.removeEventListener('keydown', onWorldBarKeyDown);
    grid.removeEventListener('keydown', onGridKeyDown);
    screen.removeEventListener('keydown', onScreenKeyDown);
    window.removeEventListener('resize', onWindowResize);
  };
}
