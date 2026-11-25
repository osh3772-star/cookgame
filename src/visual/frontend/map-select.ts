import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import './map-select.css';
import { type CampaignLevelEntry } from '../campaign/CampaignLevelCatalog';
import { CampaignProgressStore, type CampaignStorage } from '../campaign/CampaignProgressStore';
import { parseChefAppearanceId, type ChefAppearanceId } from '../chef/ChefVisual';
import { createIngredientIconElement, resolveIngredientIcon } from './ingredient-icon-atlas';
import { playUi, setScreenBgm, setWorldMapDriving, stopAllForStageLaunch } from './frontend-audio';
import {
  clampToAtlasBounds,
  getWorldMapRuntimeAtlasSpec,
  moveTruckOnWorldMapTerrain,
  normalizeVisibleWorldMapAtlasId,
  resolveCampaignEntryForWorldMapStage,
  sampleTerrainGrid,
  stepDirectionalDrive,
  updateStageSelection,
  VISIBLE_WORLD_MAP_ATLAS_ORDER,
  WORLD_MAP_V026_DATA,
  type VisibleWorldMapAtlasId,
  type WorldMapRuntimeAtlasSpec,
  type WorldMapStagePoint
} from './world-map-drive';

const ASSETS_FRONTEND = '/assets/frontend/';
const CHEF_SEAT_KEYS = ['chef2', 'chef3', 'chef4'] as const;
const ONLINE_STORY16_PATH = '/fixtures/web/online-1-6/';
const STAGE_MENU_MAX_SPRITES = 5;
const STAGE_MENU_SPRITE_PX = 26;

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

const STAGE_MENU_KEYWORDS: readonly { readonly pattern: RegExp; readonly tokens: readonly string[] }[] = [
  { pattern: /사시미|초밥|스시|sushi|sashimi/i, tokens: ['fish', 'shrimp', 'rice', 'nori', 'cucumber'] },
  { pattern: /샐러드|salad/i, tokens: ['lettuce', 'tomato', 'cucumber', 'plate'] },
  { pattern: /버거|burger/i, tokens: ['bun', 'beef_patty', 'cheese', 'lettuce', 'tomato'] },
  { pattern: /피자|pizza/i, tokens: ['dough', 'tomato', 'cheese', 'oven'] },
  { pattern: /부리토|랩|burrito|wrap/i, tokens: ['tortilla', 'chicken', 'beef', 'rice'] },
  { pattern: /만두|딤섬|dim ?sum|dumpling|steam/i, tokens: ['steamer', 'fish', 'shrimp', 'carrot', 'flour'] },
  { pattern: /케이크|팬케이크|cake|pancake|bak/i, tokens: ['flour', 'egg', 'honey', 'chocolate', 'mixer', 'oven'] },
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

function readTotalEarnedStars(progress: CampaignProgressStore): number {
  const status = progress.getLoadStatus();
  if (status !== 'loaded' && status !== 'empty') return 0;
  let total = 0;
  for (const entry of progress.getAll()) {
    if (typeof entry.bestStars === 'number' && Number.isInteger(entry.bestStars) && entry.bestStars > 0) {
      total += entry.bestStars;
    }
  }
  return total;
}

function createStarRow(earnedStars: number, totalSlots = 3): HTMLElement {
  const safeEarned = Math.max(0, earnedStars);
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

function stageMenuTokens(stage: WorldMapStagePoint, entry: CampaignLevelEntry | null): readonly string[] {
  const id = entry?.id ?? stage.id;
  const explicit = STAGE_MENU_TOKENS[id];
  if (explicit) return explicit;
  const haystack = `${entry?.title ?? ''} ${stage.label} ${id}`;
  return STAGE_MENU_KEYWORDS.find((rule) => rule.pattern.test(haystack))?.tokens ?? [];
}

function createStageMenuStrip(stage: WorldMapStagePoint, entry: CampaignLevelEntry | null): HTMLElement | null {
  const icons = createEl('div', 'stage-map__menu-icons');
  const seen = new Set<string>();
  const labels: string[] = [];
  for (const token of stageMenuTokens(stage, entry)) {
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

function disposeObjectSubtree(root: THREE.Object3D): void {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    if (mesh.geometry) geometries.add(mesh.geometry);
    const list = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const m of list) {
      if (m) materials.add(m);
    }
  });
  for (const m of materials) m.dispose();
  for (const g of geometries) g.dispose();
}

export function renderMapSelect(
  root: HTMLElement,
  chef: string,
  back: () => void,
  options?: MapSelectOptions
): () => void {
  let disposed = false;
  const progress = new CampaignProgressStore(resolveBrowserStorage(), options?.slotStorageKey);
  const initialAtlas = normalizeVisibleWorldMapAtlasId(new URLSearchParams(window.location.search).get('atlas'));
  let activeAtlasId: VisibleWorldMapAtlasId = initialAtlas;
  // Default to tilted close-up 3/4 follow camera around the food truck (never 90 deg satellite!).
  let followCamera = true;
  let followZoomMultiplier = 1.0;
  let drawerOpen = false;
  let drawerWorldFilter = 'all';

  const openMenu = options?.onOpenMenu ?? back;
  const openChef = options?.onOpenChef ?? back;

  const screen = createEl('section', 'stage-map stage-map--drive');
  screen.setAttribute('aria-label', '월드맵 직접 조종 맵 선택');

  // --- Fullscreen WebGL 3D Direct-Drive Canvas ---
  const viewport = createEl('div', 'worldmap-viewport');
  const canvas = createEl('canvas', 'worldmap-canvas');
  canvas.setAttribute('aria-label', '푸드트럭 월드맵 3D 화면');
  const fallbackBanner = createEl('div', 'worldmap-fallback-note');
  fallbackBanner.hidden = true;
  viewport.append(canvas, fallbackBanner);

  // --- Top HUD (Grid layout: Nav | 3 Atlas Tabs | Camera Toggle & Stars — never overlaps) ---
  const hud = createEl('header', 'stage-map__hud');
  const hudLeft = createEl('div', 'stage-map__hud-left');

  const compass = createEl('span', 'stage-map__compass');
  compass.setAttribute('aria-hidden', 'true');
  const compassNeedle = createImg('map-compass-needle.png', 'stage-map__compass-needle');
  compass.append(createImg('map-compass-base.png', 'stage-map__compass-base'), compassNeedle);

  const quickNav = createEl('nav', 'stage-map__quick-nav');
  quickNav.setAttribute('aria-label', '메뉴 이동');
  const menuBtn = createEl('button', 'stage-map__nav-btn');
  menuBtn.type = 'button';
  menuBtn.append(
    createImg('worldmap/oc2-ui-worldmap-home-marker-v01.png', 'stage-map__nav-icon'),
    document.createTextNode('메인 메뉴')
  );
  const chefBtn = createEl('button', 'stage-map__nav-btn', '셰프 변경');
  chefBtn.type = 'button';
  const listToggleBtn = createEl('button', 'stage-map__nav-btn');
  listToggleBtn.type = 'button';
  listToggleBtn.append(
    createImg('worldmap/oc2-ui-worldmap-mode-badge-v01.png', 'stage-map__nav-icon'),
    document.createTextNode('스테이지 목록')
  );
  quickNav.append(menuBtn, chefBtn, listToggleBtn);
  hudLeft.append(compass, quickNav);

  const hudCenter = createEl('div', 'worldmap-atlas-tabs');
  hudCenter.setAttribute('role', 'tablist');
  hudCenter.setAttribute('aria-label', '월드맵 전환');

  const hudRight = createEl('div', 'stage-map__hud-right');
  const camBtn = createEl('button', 'stage-map__nav-btn', '시점: 트럭 추적 (C)');
  camBtn.type = 'button';
  const totalStars = readTotalEarnedStars(progress);
  const starBadge = createEl('div', 'stage-map__total-stars');
  starBadge.setAttribute('aria-label', `누적 획득 별 ${totalStars}개`);
  const starIcon = createEl('span', 'stage-map__total-stars-icon');
  starIcon.setAttribute('aria-hidden', 'true');
  const starCount = createEl('span', 'stage-map__total-stars-count', String(totalStars).padStart(3, '0'));
  starBadge.append(starIcon, starCount);
  hudRight.append(camBtn, starBadge);

  hud.append(hudLeft, hudCenter, hudRight);

  // --- Proximity Stage Detail Card (auto-opens on stage approach, closes on leave) ---
  const cardWrap = createEl('aside', 'worldmap-proximity-card');
  cardWrap.setAttribute('aria-live', 'polite');
  cardWrap.hidden = true;

  // --- Quick-jump / playable stage list drawer ---
  const drawer = createEl('aside', 'worldmap-drawer');
  drawer.hidden = true;
  drawer.setAttribute('aria-label', '빠른 스테이지 목록');

  // --- Bottom Direct-Drive Status & Keycaps Bar ---
  const driveBar = createEl('footer', 'worldmap-drive-bar');
  const driveLed = createEl('span', 'worldmap-drive-bar__led');
  const driveStatus = createEl('span', 'worldmap-drive-bar__status', 'DIRECT DRIVE · 방향키/WASD로 자유 이동');
  const driveKeys = createEl('div', 'worldmap-drive-bar__keys');
  for (const [k, label] of [
    ['WASD / 방향키', '이동'],
    ['SHIFT', '가속'],
    ['휠 / C', '줌·시점'],
    ['R', '출발지'],
    ['ENTER', '입장'],
    ['ESC', '메뉴'],
  ] as const) {
    const item = createEl('span', 'worldmap-drive-bar__key-item');
    item.append(createEl('kbd', 'worldmap-drive-bar__kbd', k), createEl('span', '', label));
    driveKeys.append(item);
  }
  driveBar.append(driveLed, driveStatus, driveKeys);

  screen.append(viewport, hud, cardWrap, drawer, driveBar);
  root.replaceChildren(screen);

  // --- Simulation & Selection State ---
  let atlas: WorldMapRuntimeAtlasSpec = getWorldMapRuntimeAtlasSpec(activeAtlasId);
  let truckX = atlas.spawn.x;
  let truckY = atlas.spawn.y;
  let truckZ = atlas.spawn.z;
  let truckYaw = atlas.spawn.yaw;
  let headingX = -Math.sin(truckYaw);
  let headingZ = -Math.cos(truckYaw);
  let truckSpeed = 0;
  let travelDistance = 0;
  let onWaterLane = false;
  let activeStage: WorldMapStagePoint | null = null;
  let activeCampaignEntry: CampaignLevelEntry | null = null;
  let lastRenderedStageKey = '__init__';

  const heldKeys = new Set<string>();
  const atlasButtons: HTMLButtonElement[] = [];

  // --- Three.js Scene State ---
  let renderer: THREE.WebGLRenderer | null = null;
  let scene: THREE.Scene | null = null;
  let camera: THREE.OrthographicCamera | null = null;
  let mapGroup: THREE.Group | null = null;
  let truckGroup: THREE.Group | null = null;
  let pontoonGroup: THREE.Group | null = null;
  let wheelMeshes: THREE.Object3D[] = [];
  let highlightRing: THREE.Mesh | null = null;
  let rafId = 0;
  let lastFrameMs = 0;
  let camFocusX = truckX;
  let camFocusY = truckY;
  let camFocusZ = truckZ;

  const gltfLoader = new GLTFLoader();
  let truckLoadToken = 0;
  let mapLoadToken = 0;

  function renderProximityCard(): void {
    const nextKey = activeStage ? `${atlas.id}:${activeStage.id}` : '';
    if (nextKey === lastRenderedStageKey) return;
    lastRenderedStageKey = nextKey;

    if (!activeStage) {
      cardWrap.hidden = true;
      cardWrap.replaceChildren();
      driveLed.classList.remove('is-open');
      driveStatus.textContent = 'DIRECT DRIVE · WASD/방향키로 스테이지로 주행하세요';
      return;
    }

    const entry = resolveCampaignEntryForWorldMapStage(activeStage);
    activeCampaignEntry = entry;
    const record = entry ? progress.getLevel(entry.id) : null;

    const card = createEl('div', 'stage-map__detail-card');
    const header = createEl('div', 'stage-map__detail-head');
    const badge = createEl('div', 'stage-map__badge');
    badge.append(createEl('span', 'stage-map__badge-text', activeStage.label));
    const titles = createEl('div', 'stage-map__detail-titles');
    const metaText = entry
      ? `${entry.campaign === 'base' ? '본편' : entry.campaign === 'surf_n_turf' ? 'Surf’n’Turf' : 'Hangry Horde'} · ${entry.implementation === 'planned' ? '준비 중' : '플레이 가능'}`
      : `${activeStage.world || atlas.title} · 아틀라스 위치`;
    const titleText = entry
      ? entry.title.split(' · ')[1] ?? entry.title
      : `${activeStage.id}`;
    titles.append(
      createEl('span', 'stage-map__detail-meta', metaText),
      createEl('h2', 'stage-map__detail-name', titleText)
    );
    header.append(badge, titles);

    const scoreboard = createEl('div', 'stage-map__scoreboard');
    scoreboard.append(createStarRow(record?.bestStars ?? 0));
    const scoreRow = createEl('div', 'stage-map__score-row');
    scoreRow.append(
      createEl('span', 'stage-map__score-label', '최고 점수'),
      createEl('strong', 'stage-map__score-value', record ? `${Math.round(record.bestScore)}점` : '기록 없음')
    );
    scoreboard.append(scoreRow);
    if (entry?.starScoreThresholds) {
      const [s1, s2, s3] = entry.starScoreThresholds;
      const bandRow = createEl('div', 'stage-map__star-bands', `★1 ${s1} · ★2 ${s2} · ★3 ${s3}`);
      scoreboard.append(bandRow);
    }

    const actions = createEl('div', 'stage-map__detail-actions');
    const launchHref = entry ? gameUrl(entry, chef) : null;
    if (launchHref) {
      const playLink = createEl('a', 'stage-map__play');
      playLink.href = launchHref;
      playLink.append(createEl('span', 'stage-map__play-label', '요리 시작 (Enter)'));
      playLink.addEventListener('click', () => {
        playUi('worldmap.select');
        stopAllForStageLaunch();
      });
      actions.append(playLink);
      if (entry?.id === 'story-1-6') {
        const onlineLink = createEl('a', 'stage-map__play stage-map__play--online');
        onlineLink.href = onlineCoopUrl(chef);
        onlineLink.append(createEl('span', 'stage-map__play-label', '온라인 2인'));
        onlineLink.addEventListener('click', () => {
          playUi('worldmap.select');
          stopAllForStageLaunch();
        });
        actions.append(onlineLink);
      }
    } else {
      const disabledBtn = createEl('button', 'stage-map__play');
      disabledBtn.type = 'button';
      disabledBtn.disabled = true;
      disabledBtn.append(
        createEl('span', 'stage-map__play-label', entry ? '구현 예정 (직접 조종 전용)' : '맵 아틀라스 노드')
      );
      actions.append(disabledBtn);
    }

    const menuStrip = createStageMenuStrip(activeStage, entry);
    if (menuStrip) card.append(header, menuStrip, scoreboard, actions);
    else card.append(header, scoreboard, actions);

    cardWrap.replaceChildren(card);
    cardWrap.hidden = false;
    driveLed.classList.add('is-open');
    driveStatus.textContent = `STAGE READY · ${activeStage.label} (${titleText})`;
  }

  function updateHighlightRing(): void {
    if (!highlightRing) return;
    if (!activeStage) {
      highlightRing.visible = false;
      return;
    }
    highlightRing.visible = true;
    const ry = activeStage.pos[1] ?? atlas.groundY;
    highlightRing.position.set(activeStage.pos[0], ry + 0.12, activeStage.pos[2]);
    const ringScale = Math.max(0.6, atlas.enterRadius * 0.72);
    highlightRing.scale.set(ringScale, ringScale, ringScale);
  }

  function syncCompassHeading(): void {
    const deg = (-truckYaw * 180) / Math.PI;
    compassNeedle.style.setProperty('--stage-map-needle-angle', `${deg.toFixed(1)}deg`);
  }

  function syncCameraProjection(): void {
    if (!camera) return;
    const width = Math.max(1, viewport.clientWidth || window.innerWidth);
    const height = Math.max(1, viewport.clientHeight || window.innerHeight);
    const aspect = width / height;
    const fullSpanX = followCamera
      ? THREE.MathUtils.clamp(atlas.camera.followSpanX * followZoomMultiplier, 8.5, 42.0)
      : atlas.camera.overviewSpanX;
    const halfW = fullSpanX * 0.5;
    const halfH = halfW / aspect;
    camera.left = -halfW;
    camera.right = halfW;
    camera.top = halfH;
    camera.bottom = -halfH;
    camera.updateProjectionMatrix();
  }

  function clampFollowFocus(rawX: number, rawZ: number): [number, number] {
    if (!camera) return [rawX, rawZ];
    const [minX, maxX, minZ, maxZ] = atlas.boundsXZ;
    const halfW = Math.abs(camera.right - camera.left) * 0.45;
    const halfH = Math.abs(camera.top - camera.bottom) * 0.45;
    const halfZ = halfH / Math.max(0.45, Math.cos(atlas.camera.rotationX));
    const margin = Math.min(3.5, (maxX - minX) * 0.06);
    const loX = minX - margin + halfW * 0.5;
    const hiX = maxX + margin - halfW * 0.5;
    const loZ = minZ - margin + halfZ * 0.5;
    const hiZ = maxZ + margin - halfZ * 0.5;
    const cx = loX <= hiX ? Math.min(hiX, Math.max(loX, rawX)) : (minX + maxX) * 0.5;
    const cz = loZ <= hiZ ? Math.min(hiZ, Math.max(loZ, rawZ)) : (minZ + maxZ) * 0.5;
    return [cx, cz];
  }

  function applyCameraTransform(): void {
    if (!camera) return;
    const [ox, oy, oz] = atlas.camera.offset;
    const zoomRatio = followCamera ? followZoomMultiplier : Math.min(3.0, atlas.camera.overviewSpanX / Math.max(10, atlas.camera.followSpanX));
    const distScale = followCamera ? 1.0 : Math.max(1.8, zoomRatio * 0.72);
    camera.position.set(
      camFocusX + ox * distScale,
      camFocusY + oy * distScale,
      camFocusZ + oz * distScale
    );
    camera.lookAt(camFocusX, camFocusY, camFocusZ);
  }

  function syncTruckTransform(): void {
    if (truckGroup) {
      truckGroup.position.set(truckX, truckY, truckZ);
      truckGroup.rotation.y = truckYaw;
      truckGroup.scale.setScalar(atlas.truckScale);
      const wheelAngle = travelDistance / Math.max(0.01, atlas.wheelRadius);
      for (const w of wheelMeshes) {
        w.rotation.x = wheelAngle;
      }
      if (pontoonGroup) {
        pontoonGroup.visible = onWaterLane;
      }
    }
    syncCompassHeading();
  }

  function resetTruckToSpawn(): void {
    const startSample = sampleTerrainGrid(atlas.terrainGrid, atlas.spawn.x, atlas.spawn.z);
    truckX = atlas.spawn.x;
    truckZ = atlas.spawn.z;
    truckY = atlas.terrainGrid && startSample.kind > 0 ? startSample.y : atlas.spawn.y;
    truckYaw = atlas.spawn.yaw;
    headingX = -Math.sin(truckYaw);
    headingZ = -Math.cos(truckYaw);
    truckSpeed = 0;
    travelDistance = 0;
    onWaterLane = startSample.kind === 3;
    if (followCamera) {
      const [fx, fz] = clampFollowFocus(truckX, truckZ);
      camFocusX = fx;
      camFocusY = truckY;
      camFocusZ = fz;
    } else {
      camFocusX = atlas.camera.overviewLookAt[0];
      camFocusY = atlas.camera.overviewLookAt[1];
      camFocusZ = atlas.camera.overviewLookAt[2];
    }
    syncTruckTransform();
    applyCameraTransform();
    activeStage = updateStageSelection(null, atlas.stages, truckX, truckZ, atlas.enterRadius, atlas.exitRadius);
    if (!activeStage) {
      activeStage = atlas.stages.find((s) => s.id === 'story-1-1') ?? atlas.stages[0] ?? null;
    }
    updateHighlightRing();
    renderProximityCard();
  }

  function moveTruckToStage(stage: WorldMapStagePoint): void {
    const destSample = sampleTerrainGrid(atlas.terrainGrid, stage.pos[0], stage.pos[2]);
    const prevX = truckX;
    const prevZ = truckZ;
    truckX = stage.pos[0];
    truckZ = stage.pos[2];
    truckY = atlas.terrainGrid && destSample.kind > 0 ? destSample.y : stage.pos[1];
    const dist = Math.hypot(truckX - prevX, truckZ - prevZ);
    if (dist > 0.15) {
      const dx = truckX - prevX;
      const dz = truckZ - prevZ;
      truckYaw = Math.atan2(-dx, -dz);
      headingX = dx / dist;
      headingZ = dz / dist;
    }
    truckSpeed = 0;
    onWaterLane = destSample.kind === 3;
    activeStage = stage;
    if (followCamera) {
      const [fx, fz] = clampFollowFocus(truckX, truckZ);
      camFocusX = fx;
      camFocusY = truckY;
      camFocusZ = fz;
    }
    syncTruckTransform();
    applyCameraTransform();
    updateHighlightRing();
    renderProximityCard();
  }

  function drawerFilterMatches(s: WorldMapStagePoint): boolean {
    if (drawerWorldFilter === 'all') return true;
    if (activeAtlasId === 'base') {
      if (drawerWorldFilter === 'kevin') return s.kind === 'kevin';
      if (drawerWorldFilter === 'w1') return s.id === 'tutorial' || s.world === 'World 1';
      return s.world === `World ${drawerWorldFilter.slice(1)}`;
    }
    if (activeAtlasId === 'dlc') {
      return drawerWorldFilter === 'surf' ? s.id.startsWith('surf-') : s.id.startsWith('horde-');
    }
    return true;
  }

  function renderDrawer(): void {
    const head = createEl('div', 'worldmap-drawer__head');
    head.append(
      createEl('h3', 'worldmap-drawer__title', `${atlas.title}`),
      createEl('span', 'worldmap-drawer__hint', '클릭 시 푸드트럭 즉시 이동')
    );

    const filterRow = createEl('div', 'worldmap-drawer__filters');
    const filterOpts: readonly [string, string][] =
      activeAtlasId === 'base'
        ? [['all', '전체'], ['w1', 'W1'], ['w2', 'W2'], ['w3', 'W3'], ['w4', 'W4'], ['w5', 'W5'], ['w6', 'W6'], ['kevin', '케빈']]
        : activeAtlasId === 'dlc'
          ? [['all', '전체'], ['surf', '서프'], ['horde', '호드']]
          : [['all', '전체']];
    if (filterOpts.length > 1) {
      for (const [key, label] of filterOpts) {
        const pill = createEl('button', `worldmap-drawer__filter${drawerWorldFilter === key ? ' is-active' : ''}`, label);
        pill.type = 'button';
        pill.addEventListener('click', () => {
          drawerWorldFilter = key;
          renderDrawer();
        });
        filterRow.append(pill);
      }
      head.append(filterRow);
    }

    const list = createEl('div', 'worldmap-drawer__list');
    for (const s of atlas.stages) {
      if (!drawerFilterMatches(s)) continue;
      const entry = resolveCampaignEntryForWorldMapStage(s);
      const playable = entry !== null && entry.implementation !== 'planned' && entry.launchPath !== null;
      const btn = createEl('button', `worldmap-drawer__item${playable ? ' is-playable' : ''}`);
      btn.type = 'button';
      btn.dataset.stageId = s.id;
      const code = createEl('strong', 'worldmap-drawer__code', s.label);
      const name = createEl(
        'span',
        'worldmap-drawer__name',
        entry ? (entry.title.split(' · ')[1] ?? entry.title) : s.id
      );
      const tag = createEl('em', 'worldmap-drawer__tag', playable ? '입장 가능' : '아틀라스');
      btn.append(code, name, tag);
      btn.addEventListener('click', () => {
        playUi('ui.click');
        moveTruckToStage(s);
      });
      list.append(btn);
    }
    drawer.replaceChildren(head, list);
  }

  async function loadAtlasSceneGlb(spec: WorldMapRuntimeAtlasSpec): Promise<void> {
    if (!scene || typeof window === 'undefined' || typeof fetch !== 'function') return;
    const token = ++mapLoadToken;
    fallbackBanner.hidden = true;
    try {
      const gltf = await gltfLoader.loadAsync(spec.glbUrl);
      if (disposed || token !== mapLoadToken || !scene) {
        disposeObjectSubtree(gltf.scene);
        return;
      }
      if (mapGroup) {
        scene.remove(mapGroup);
        disposeObjectSubtree(mapGroup);
      }
      mapGroup = gltf.scene;
      mapGroup.name = `WorldMapAtlas_${spec.id}`;
      mapGroup.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.isMesh) {
          mesh.receiveShadow = true;
          mesh.castShadow = true;
        }
      });
      scene.add(mapGroup);
    } catch (err) {
      if (!disposed) {
        fallbackBanner.hidden = false;
        fallbackBanner.textContent = `월드맵 3D 로드 실패 (${err instanceof Error ? err.message : '오류'}) — 좌측 스테이지 목록을 이용해 주세요.`;
      }
    }
  }

  async function loadTruckGlb(): Promise<void> {
    if (!scene || typeof window === 'undefined' || typeof fetch !== 'function') return;
    const token = ++truckLoadToken;
    try {
      const gltf = await gltfLoader.loadAsync(WORLD_MAP_V026_DATA.truckGlbUrl);
      if (disposed || token !== truckLoadToken || !scene) {
        disposeObjectSubtree(gltf.scene);
        return;
      }
      if (truckGroup) {
        scene.remove(truckGroup);
        disposeObjectSubtree(truckGroup);
      }
      truckGroup = gltf.scene;
      truckGroup.name = 'WorldMapPlayerTruck';
      wheelMeshes = [];
      truckGroup.traverse((obj) => {
        if (obj.name.startsWith('Wheel_')) {
          wheelMeshes.push(obj);
        }
        const mesh = obj as THREE.Mesh;
        if (mesh.isMesh) {
          mesh.castShadow = true;
          mesh.receiveShadow = true;
        }
      });

      if (atlas.pontoonsGlbUrl) {
        try {
          const pGltf = await gltfLoader.loadAsync(atlas.pontoonsGlbUrl);
          if (!disposed && token === truckLoadToken) {
            pontoonGroup = pGltf.scene;
            pontoonGroup.name = 'TruckFlotationPontoons';
            pontoonGroup.visible = onWaterLane;
            truckGroup.add(pontoonGroup);
          } else {
            disposeObjectSubtree(pGltf.scene);
          }
        } catch {
          // Optional pontoons
        }
      }
      scene.add(truckGroup);
      syncTruckTransform();
    } catch {
      // Non-fatal
    }
  }

  function switchAtlas(nextId: VisibleWorldMapAtlasId): void {
    activeAtlasId = nextId;
    drawerWorldFilter = 'all';
    followZoomMultiplier = 1.0;
    atlas = getWorldMapRuntimeAtlasSpec(nextId);
    for (const btn of atlasButtons) {
      const isSelected = btn.dataset.atlas === nextId;
      btn.setAttribute('aria-selected', String(isSelected));
      btn.classList.toggle('is-active', isSelected);
    }
    const url = new URL(location.href);
    url.searchParams.set('atlas', nextId);
    history.replaceState(history.state, '', url);
    resetTruckToSpawn();
    syncCameraProjection();
    applyCameraTransform();
    renderDrawer();
    void loadAtlasSceneGlb(atlas);
  }

  for (const id of VISIBLE_WORLD_MAP_ATLAS_ORDER) {
    const spec = getWorldMapRuntimeAtlasSpec(id);
    const tab = createEl('button', `worldmap-atlas-tab${id === activeAtlasId ? ' is-active' : ''}`, spec.title);
    tab.type = 'button';
    tab.role = 'tab';
    tab.dataset.atlas = id;
    tab.setAttribute('aria-selected', String(id === activeAtlasId));
    tab.addEventListener('click', () => {
      if (activeAtlasId !== id) playUi('ui.tab');
      switchAtlas(id);
    });
    hudCenter.append(tab);
    atlasButtons.push(tab);
  }

  // --- Initialize WebGLRenderer & Loop (safe fallback if headless/no-WebGL) ---
  function initThreeWorld(): void {
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.04;
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFShadowMap;
      renderer.setSize(
        Math.max(1, viewport.clientWidth || window.innerWidth),
        Math.max(1, viewport.clientHeight || window.innerHeight),
        false
      );

      scene = new THREE.Scene();
      scene.background = new THREE.Color('#256991');

      const hemi = new THREE.HemisphereLight('#fff9ed', '#3c6152', 1.45);
      const dir = new THREE.DirectionalLight('#fff5de', 1.75);
      dir.position.set(18, 34, 20);
      scene.add(hemi, dir);

      camera = new THREE.OrthographicCamera(-20, 20, 12, -12, 0.1, 260);
      syncCameraProjection();
      applyCameraTransform();

      // Ground proximity selection ring around active stage
      const ringGeo = new THREE.RingGeometry(0.75, 1.0, 32);
      const ringMat = new THREE.MeshBasicMaterial({
        color: '#ffe074',
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.92,
      });
      highlightRing = new THREE.Mesh(ringGeo, ringMat);
      highlightRing.rotation.x = -Math.PI / 2;
      highlightRing.visible = false;
      scene.add(highlightRing);

      void loadTruckGlb();
      void loadAtlasSceneGlb(atlas);

      lastFrameMs = performance.now();
      const tick = (nowMs: number): void => {
        if (disposed) return;
        const dt = Math.min(0.06, Math.max(0.001, (nowMs - lastFrameMs) / 1000));
        lastFrameMs = nowMs;

        // Direct 8-way screen-space directional driving:
        // W / ArrowUp = -Z (North / Up), S / ArrowDown = +Z, A / ArrowLeft = -X, D / ArrowRight = +X
        const inputZ =
          (heldKeys.has('KeyS') || heldKeys.has('ArrowDown') ? 1 : 0) -
          (heldKeys.has('KeyW') || heldKeys.has('ArrowUp') ? 1 : 0);
        const inputX =
          (heldKeys.has('KeyD') || heldKeys.has('ArrowRight') ? 1 : 0) -
          (heldKeys.has('KeyA') || heldKeys.has('ArrowLeft') ? 1 : 0);
        const brake = heldKeys.has('Space');
        const boost = heldKeys.has('ShiftLeft') || heldKeys.has('ShiftRight');

        let velX = 0;
        let velZ = 0;
        if (inputX !== 0 || inputZ !== 0 || truckSpeed > 1e-4) {
          const step = stepDirectionalDrive(
            truckSpeed,
            truckYaw,
            headingX,
            headingZ,
            inputX,
            inputZ,
            brake,
            boost,
            dt,
            atlas.topSpeed
          );
          truckSpeed = step.speed;
          truckYaw = step.yaw;
          headingX = step.headingX;
          headingZ = step.headingZ;

          const prevX = truckX;
          const prevZ = truckZ;
          const movedRes = moveTruckOnWorldMapTerrain(
            atlas.terrainGrid,
            prevX,
            truckY,
            prevZ,
            step.dx,
            step.dz,
            atlas.boundsXZ,
            atlas.groundY
          );
          truckX = movedRes.x;
          truckZ = movedRes.z;
          const yAlpha = 1 - Math.exp(-14.0 * dt);
          truckY += (movedRes.y - truckY) * yAlpha;
          onWaterLane = movedRes.onWaterLane;

          const movedDist = Math.hypot(truckX - prevX, truckZ - prevZ);
          if (movedRes.blocked && movedDist < 0.001) {
            truckSpeed = 0;
          }
          velX = movedDist > 0 ? (truckX - prevX) / dt : 0;
          velZ = movedDist > 0 ? (truckZ - prevZ) / dt : 0;
          travelDistance += movedDist;

          activeStage = updateStageSelection(
            activeStage?.id ?? null,
            atlas.stages,
            truckX,
            truckZ,
            atlas.enterRadius,
            atlas.exitRadius
          );
          updateHighlightRing();
          renderProximityCard();
          syncTruckTransform();
        }
        setWorldMapDriving(truckSpeed > 0.08 || inputX !== 0 || inputZ !== 0);

        const leadX = THREE.MathUtils.clamp(velX * 0.12, -0.65, 0.65);
        const leadZ = THREE.MathUtils.clamp(velZ * 0.12, -0.65, 0.65);
        const [targetX, targetZ] = followCamera
          ? clampFollowFocus(truckX + leadX, truckZ + leadZ)
          : [atlas.camera.overviewLookAt[0], atlas.camera.overviewLookAt[2]];
        const targetY = followCamera ? truckY : atlas.camera.overviewLookAt[1];

        const camRate = followCamera ? 8.2 : 5.5;
        const lerpAlpha = 1 - Math.exp(-camRate * dt);
        camFocusX += (targetX - camFocusX) * lerpAlpha;
        camFocusY += (targetY - camFocusY) * lerpAlpha;
        camFocusZ += (targetZ - camFocusZ) * lerpAlpha;
        applyCameraTransform();

        if (renderer && scene && camera) {
          renderer.render(scene, camera);
        }
        rafId = window.requestAnimationFrame(tick);
      };
      rafId = window.requestAnimationFrame(tick);
    } catch {
      drawerOpen = true;
      drawer.hidden = false;
      fallbackBanner.hidden = false;
      fallbackBanner.textContent = 'WebGL 3D 가속이 비활성화된 환경입니다 — 스테이지 목록으로 선택할 수 있습니다.';
    }
  }

  // Click on 3D canvas to drive/move directly to clicked stage or spot
  const raycaster = new THREE.Raycaster();
  const pointerNdc = new THREE.Vector2();
  const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -atlas.groundY);
  const hitPoint = new THREE.Vector3();

  const onCanvasClick = (event: MouseEvent): void => {
    if (!camera || !renderer) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    pointerNdc.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    pointerNdc.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointerNdc, camera);

    let landed = false;
    if (mapGroup) {
      const hits = raycaster.intersectObject(mapGroup, true);
      if (hits.length > 0) {
        hitPoint.copy(hits[0].point);
        landed = true;
      }
    }
    if (!landed) {
      groundPlane.constant = -truckY;
      if (!raycaster.ray.intersectPlane(groundPlane, hitPoint)) return;
    }

    const [cx, cz] = clampToAtlasBounds(hitPoint.x, hitPoint.z, atlas.boundsXZ);
    const nearest = updateStageSelection(
      null,
      atlas.stages,
      cx,
      cz,
      atlas.enterRadius * 2.4,
      atlas.exitRadius * 2.6
    );
    if (nearest) {
      moveTruckToStage(nearest);
    } else {
      const movedRes = moveTruckOnWorldMapTerrain(
        atlas.terrainGrid,
        cx,
        truckY,
        cz,
        0,
        0,
        atlas.boundsXZ,
        atlas.groundY
      );
      if (!movedRes.blocked) {
        const dx = movedRes.x - truckX;
        const dz = movedRes.z - truckZ;
        if (Math.hypot(dx, dz) > 0.15) {
          truckYaw = Math.atan2(-dx, -dz);
          headingX = dx / Math.hypot(dx, dz);
          headingZ = dz / Math.hypot(dx, dz);
        }
        truckX = movedRes.x;
        truckY = movedRes.y;
        truckZ = movedRes.z;
        onWaterLane = movedRes.onWaterLane;
        truckSpeed = 0;
        activeStage = updateStageSelection(
          null,
          atlas.stages,
          truckX,
          truckZ,
          atlas.enterRadius,
          atlas.exitRadius
        );
        updateHighlightRing();
        renderProximityCard();
        syncTruckTransform();
      }
    }
  };
  canvas.addEventListener('click', onCanvasClick);

  const onCanvasWheel = (event: WheelEvent): void => {
    event.preventDefault();
    if (!followCamera) {
      followCamera = true;
      camBtn.textContent = '시점: 트럭 추적 (C)';
    }
    const factor = event.deltaY > 0 ? 1.12 : 0.89;
    followZoomMultiplier = THREE.MathUtils.clamp(followZoomMultiplier * factor, 0.65, 2.8);
    syncCameraProjection();
  };
  canvas.addEventListener('wheel', onCanvasWheel, { passive: false });

  const toggleFollowCamera = (): void => {
    followCamera = !followCamera;
    camBtn.textContent = followCamera ? '시점: 트럭 추적 (C)' : '시점: 전체 지도 (C)';
    syncCameraProjection();
  };

  const onMenuClick = (): void => {
    playUi('ui.back');
    setWorldMapDriving(false);
    openMenu();
  };
  const onChefClick = (): void => {
    playUi('ui.back');
    setWorldMapDriving(false);
    openChef();
  };
  const onCamClick = (): void => {
    playUi('ui.click');
    toggleFollowCamera();
  };
  const onDrawerToggle = (): void => {
    playUi('ui.click');
    drawerOpen = !drawerOpen;
    drawer.hidden = !drawerOpen;
    listToggleBtn.classList.toggle('is-active', drawerOpen);
  };
  menuBtn.addEventListener('click', onMenuClick);
  chefBtn.addEventListener('click', onChefClick);
  camBtn.addEventListener('click', onCamClick);
  listToggleBtn.addEventListener('click', onDrawerToggle);

  const onResize = (): void => {
    if (!renderer || !camera) return;
    const w = Math.max(1, viewport.clientWidth || window.innerWidth);
    const h = Math.max(1, viewport.clientHeight || window.innerHeight);
    renderer.setSize(w, h, false);
    syncCameraProjection();
  };
  window.addEventListener('resize', onResize);

  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.defaultPrevented) return;
    if (event.code === 'KeyW' || event.code === 'KeyS' || event.code === 'KeyA' || event.code === 'KeyD' ||
        event.code === 'ArrowUp' || event.code === 'ArrowDown' || event.code === 'ArrowLeft' ||
        event.code === 'ArrowRight' || event.code === 'Space' ||
        event.code === 'ShiftLeft' || event.code === 'ShiftRight') {
      heldKeys.add(event.code);
      if (event.code === 'Space' || event.code.startsWith('Arrow')) {
        event.preventDefault();
      }
      return;
    }
    if (!event.repeat && event.code === 'KeyC') {
      event.preventDefault();
      toggleFollowCamera();
      return;
    }
    if (!event.repeat && event.code === 'KeyR') {
      event.preventDefault();
      resetTruckToSpawn();
      return;
    }
    if (!event.repeat && event.key === 'Enter' && activeStage) {
      const href = activeCampaignEntry ? gameUrl(activeCampaignEntry, chef) : null;
      if (href) {
        event.preventDefault();
        playUi('worldmap.select');
        stopAllForStageLaunch();
        window.location.href = href;
      } else {
        playUi('ui.invalid');
      }
      return;
    }
    if (!event.repeat && event.key === 'Escape') {
      event.preventDefault();
      playUi('ui.back');
      setWorldMapDriving(false);
      openMenu();
    }
  };
  const onKeyUp = (event: KeyboardEvent): void => {
    heldKeys.delete(event.code);
  };
  const onBlur = (): void => {
    heldKeys.clear();
    setWorldMapDriving(false);
  };

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);

  setScreenBgm('bgm.worldmap');
  resetTruckToSpawn();
  renderDrawer();
  initThreeWorld();

  return () => {
    if (disposed) return;
    disposed = true;
    setWorldMapDriving(false);
    if (rafId) window.cancelAnimationFrame(rafId);
    canvas.removeEventListener('click', onCanvasClick);
    canvas.removeEventListener('wheel', onCanvasWheel);
    menuBtn.removeEventListener('click', onMenuClick);
    chefBtn.removeEventListener('click', onChefClick);
    camBtn.removeEventListener('click', onCamClick);
    listToggleBtn.removeEventListener('click', onDrawerToggle);
    window.removeEventListener('resize', onResize);
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    window.removeEventListener('blur', onBlur);
    if (mapGroup) disposeObjectSubtree(mapGroup);
    if (truckGroup) disposeObjectSubtree(truckGroup);
    if (highlightRing) {
      highlightRing.geometry.dispose();
      (highlightRing.material as THREE.Material).dispose();
    }
    renderer?.dispose();
    renderer = null;
    scene = null;
    camera = null;
    screen.remove();
  };
}
