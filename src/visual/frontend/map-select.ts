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
  parseWorldMapAtlasId,
  resolveCampaignEntryForWorldMapStage,
  stepDriveControls,
  updateStageSelection,
  WORLD_MAP_ATLAS_ORDER,
  WORLD_MAP_V026_DATA,
  type WorldMapAtlasId,
  type WorldMapAtlasSpec,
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
  const initialAtlas = parseWorldMapAtlasId(new URLSearchParams(window.location.search).get('atlas'));
  let activeAtlasId: WorldMapAtlasId = initialAtlas;
  let followCamera = false;
  let drawerOpen = false;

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

  // --- Top HUD (Compass + Nav + Atlas Switcher + Total Stars) ---
  const hud = createEl('header', 'stage-map__hud');
  const hudLeft = createEl('div', 'stage-map__hud-left');

  const compass = createEl('span', 'stage-map__compass');
  compass.setAttribute('aria-hidden', 'true');
  const compassNeedle = createImg('map-compass-needle.png', 'stage-map__compass-needle');
  compass.append(createImg('map-compass-base.png', 'stage-map__compass-base'), compassNeedle);

  const quickNav = createEl('nav', 'stage-map__quick-nav');
  quickNav.setAttribute('aria-label', '메뉴 이동');
  const menuBtn = createEl('button', 'stage-map__nav-btn', '메인 메뉴');
  menuBtn.type = 'button';
  const chefBtn = createEl('button', 'stage-map__nav-btn', '셰프 변경');
  chefBtn.type = 'button';
  const listToggleBtn = createEl('button', 'stage-map__nav-btn', '스테이지 빠른 이동');
  listToggleBtn.type = 'button';
  const camBtn = createEl('button', 'stage-map__nav-btn', '카메라: 전체 고정 (C)');
  camBtn.type = 'button';
  quickNav.append(menuBtn, chefBtn, listToggleBtn, camBtn);
  hudLeft.append(compass, quickNav);

  const hudCenter = createEl('div', 'worldmap-atlas-tabs');
  hudCenter.setAttribute('role', 'tablist');
  hudCenter.setAttribute('aria-label', '아틀라스 전환');

  const hudRight = createEl('div', 'stage-map__hud-right');
  const totalStars = readTotalEarnedStars(progress);
  const starBadge = createEl('div', 'stage-map__total-stars');
  starBadge.setAttribute('aria-label', `누적 획득 별 ${totalStars}개`);
  const starIcon = createEl('span', 'stage-map__total-stars-icon');
  starIcon.setAttribute('aria-hidden', 'true');
  const starCount = createEl('span', 'stage-map__total-stars-count', String(totalStars).padStart(3, '0'));
  starBadge.append(starIcon, starCount);
  hudRight.append(starBadge);

  hud.append(hudLeft, hudCenter, hudRight);

  // --- Proximity Stage Detail Card (auto-opens on stage approach, closes on leave) ---
  const cardWrap = createEl('aside', 'worldmap-proximity-card');
  cardWrap.setAttribute('aria-live', 'polite');
  cardWrap.hidden = true;

  // --- Quick-jump / playable stage list drawer ---
  const drawer = createEl('aside', 'worldmap-drawer');
  drawer.hidden = true;
  drawer.setAttribute('aria-label', '빠른 스테이지 목록');

  // --- Bottom Direct-Drive Status & Keycaps Bar (matches v02.6 driving_hud.py) ---
  const driveBar = createEl('footer', 'worldmap-drive-bar');
  const driveLed = createEl('span', 'worldmap-drive-bar__led');
  const driveStatus = createEl('span', 'worldmap-drive-bar__status', 'DIRECT DRIVE · 스테이지에 접근하세요');
  const driveKeys = createEl('div', 'worldmap-drive-bar__keys');
  for (const [k, label] of [
    ['W / S', '주행'],
    ['A / D', '조향'],
    ['SPACE', '브레이크'],
    ['C', '카메라'],
    ['R', '복귀'],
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
  let atlas: WorldMapAtlasSpec = WORLD_MAP_V026_DATA.atlases[activeAtlasId];
  let truckX = atlas.spawn.x;
  let truckZ = atlas.spawn.z;
  let truckYaw = atlas.spawn.yaw;
  let truckSpeed = 0;
  let travelDistance = 0;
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
  let wheelMeshes: THREE.Object3D[] = [];
  let highlightRing: THREE.Mesh | null = null;
  let rafId = 0;
  let lastFrameMs = 0;
  let camFocusX = atlas.camera.lookAt[0];
  let camFocusZ = atlas.camera.lookAt[2];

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
      driveStatus.textContent = 'DIRECT DRIVE · 스테이지로 주행하세요';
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
    driveStatus.textContent = `STAGE CARD OPEN · ${activeStage.label} (${titleText})`;
  }

  function updateHighlightRing(): void {
    if (!highlightRing) return;
    if (!activeStage) {
      highlightRing.visible = false;
      return;
    }
    highlightRing.visible = true;
    highlightRing.position.set(activeStage.pos[0], atlas.groundY + 0.04, activeStage.pos[2]);
    const ringScale = Math.max(0.55, atlas.enterRadius * 0.9);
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
      ? Math.max(7.5, atlas.camera.orthoScale * 0.36)
      : atlas.camera.orthoScale;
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
    const halfW = Math.abs(camera.right - camera.left) * 0.5;
    const halfH = Math.abs(camera.top - camera.bottom) * 0.5;
    const halfZ = halfH / Math.max(0.45, Math.cos(atlas.camera.rotationX));
    const margin = Math.min(1.5, (maxX - minX) * 0.04);
    const loX = minX - margin + halfW;
    const hiX = maxX + margin - halfW;
    const loZ = minZ - margin + halfZ;
    const hiZ = maxZ + margin - halfZ;
    const cx = loX <= hiX ? Math.min(hiX, Math.max(loX, rawX)) : (minX + maxX) * 0.5;
    const cz = loZ <= hiZ ? Math.min(hiZ, Math.max(loZ, rawZ)) : (minZ + maxZ) * 0.5;
    return [cx, cz];
  }

  function applyCameraTransform(): void {
    if (!camera) return;
    const baseCam = atlas.camera;
    const offsetX = baseCam.position[0] - baseCam.lookAt[0];
    const offsetY = baseCam.position[1] - baseCam.lookAt[1];
    const offsetZ = baseCam.position[2] - baseCam.lookAt[2];
    camera.position.set(camFocusX + offsetX, atlas.groundY + offsetY, camFocusZ + offsetZ);
    camera.lookAt(camFocusX, atlas.groundY, camFocusZ);
  }

  function syncTruckTransform(): void {
    if (truckGroup) {
      truckGroup.position.set(truckX, atlas.groundY, truckZ);
      truckGroup.rotation.y = truckYaw;
      truckGroup.scale.setScalar(atlas.truckScale);
      const wheelAngle = travelDistance / Math.max(0.01, atlas.wheelRadius);
      for (const w of wheelMeshes) {
        w.rotation.x = wheelAngle;
      }
    }
    syncCompassHeading();
  }

  function resetTruckToSpawn(): void {
    truckX = atlas.spawn.x;
    truckZ = atlas.spawn.z;
    truckYaw = atlas.spawn.yaw;
    truckSpeed = 0;
    travelDistance = 0;
    if (followCamera) {
      const [fx, fz] = clampFollowFocus(truckX, truckZ);
      camFocusX = fx;
      camFocusZ = fz;
    } else {
      camFocusX = atlas.camera.lookAt[0];
      camFocusZ = atlas.camera.lookAt[2];
    }
    syncTruckTransform();
    applyCameraTransform();
    activeStage = updateStageSelection(null, atlas.stages, truckX, truckZ, atlas.enterRadius, atlas.exitRadius);
    updateHighlightRing();
    renderProximityCard();
  }

  function moveTruckToStage(stage: WorldMapStagePoint): void {
    truckX = stage.pos[0];
    truckZ = stage.pos[2];
    truckSpeed = 0;
    activeStage = stage;
    if (followCamera) {
      const [fx, fz] = clampFollowFocus(truckX, truckZ);
      camFocusX = fx;
      camFocusZ = fz;
    }
    syncTruckTransform();
    applyCameraTransform();
    updateHighlightRing();
    renderProximityCard();
  }

  function renderDrawer(): void {
    const head = createEl('div', 'worldmap-drawer__head');
    head.append(
      createEl('h3', 'worldmap-drawer__title', `${atlas.title}`),
      createEl('span', 'worldmap-drawer__hint', '클릭 시 트럭 즉시 이동')
    );
    const list = createEl('div', 'worldmap-drawer__list');
    for (const s of atlas.stages) {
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

  async function loadAtlasSceneGlb(spec: WorldMapAtlasSpec): Promise<void> {
    if (!scene || typeof window === 'undefined' || typeof fetch !== 'function') return;
    const token = ++mapLoadToken;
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
        fallbackBanner.textContent = `월드맵 3D 로드 실패 (${err instanceof Error ? err.message : '오류'}) — 우측 빠른 이동을 이용해 주세요.`;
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
      scene.add(truckGroup);
      syncTruckTransform();
    } catch {
      // Non-fatal: placeholder cube created when WebGL initializes
    }
  }

  function switchAtlas(nextId: WorldMapAtlasId): void {
    activeAtlasId = nextId;
    atlas = WORLD_MAP_V026_DATA.atlases[nextId];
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

  for (const id of WORLD_MAP_ATLAS_ORDER) {
    const spec = WORLD_MAP_V026_DATA.atlases[id];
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
      renderer.setSize(
        Math.max(1, viewport.clientWidth || window.innerWidth),
        Math.max(1, viewport.clientHeight || window.innerHeight),
        false
      );

      scene = new THREE.Scene();
      scene.background = new THREE.Color('#27688c');

      const hemi = new THREE.HemisphereLight('#fff8eb', '#3b5a4a', 1.35);
      const dir = new THREE.DirectionalLight('#fff5de', 1.25);
      dir.position.set(16, 36, 18);
      scene.add(hemi, dir);

      camera = new THREE.OrthographicCamera(-20, 20, 12, -12, 0.1, 220);
      syncCameraProjection();
      applyCameraTransform();

      // Ground proximity selection ring around active stage
      const ringGeo = new THREE.RingGeometry(0.75, 1.0, 32);
      const ringMat = new THREE.MeshBasicMaterial({
        color: '#ffe074',
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.9,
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
        const dt = Math.min(0.075, Math.max(0.001, (nowMs - lastFrameMs) / 1000));
        lastFrameMs = nowMs;

        const throttle =
          (heldKeys.has('KeyW') || heldKeys.has('ArrowUp') ? 1 : 0) -
          (heldKeys.has('KeyS') || heldKeys.has('ArrowDown') ? 1 : 0);
        const steer =
          (heldKeys.has('KeyA') || heldKeys.has('ArrowLeft') ? 1 : 0) -
          (heldKeys.has('KeyD') || heldKeys.has('ArrowRight') ? 1 : 0);
        const brake = heldKeys.has('Space');

        if (throttle !== 0 || steer !== 0 || Math.abs(truckSpeed) > 1e-4) {
          const step = stepDriveControls(
            truckSpeed,
            truckYaw,
            throttle,
            steer,
            brake,
            dt,
            atlas.topSpeed
          );
          truckSpeed = step.speed;
          truckYaw = step.yaw;
          const prevX = truckX;
          const prevZ = truckZ;
          const [cx, cz] = clampToAtlasBounds(truckX + step.dx, truckZ + step.dz, atlas.boundsXZ);
          truckX = cx;
          truckZ = cz;
          const moved = Math.hypot(cx - prevX, cz - prevZ);
          travelDistance += moved * (truckSpeed >= 0 ? 1 : -1);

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
        setWorldMapDriving(Math.abs(truckSpeed) > 0.05 || throttle !== 0);

        const [targetX, targetZ] = followCamera
          ? clampFollowFocus(truckX, truckZ)
          : [atlas.camera.lookAt[0], atlas.camera.lookAt[2]];
        const lerpAlpha = 1 - Math.exp((-Math.LN2 * dt) / 0.22);
        camFocusX += (targetX - camFocusX) * lerpAlpha;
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

  // Click on 3D canvas to teleport/drive directly to nearest stage under pointer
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
    groundPlane.constant = -atlas.groundY;
    if (!raycaster.ray.intersectPlane(groundPlane, hitPoint)) return;

    const [cx, cz] = clampToAtlasBounds(hitPoint.x, hitPoint.z, atlas.boundsXZ);
    const nearest = updateStageSelection(
      null,
      atlas.stages,
      cx,
      cz,
      atlas.enterRadius * 2.4,
      atlas.exitRadius * 2.5
    );
    if (nearest) {
      moveTruckToStage(nearest);
    } else {
      truckX = cx;
      truckZ = cz;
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
  };
  canvas.addEventListener('click', onCanvasClick);

  const toggleFollowCamera = (): void => {
    followCamera = !followCamera;
    camBtn.textContent = followCamera ? '카메라: 트럭 추적 (C)' : '카메라: 전체 고정 (C)';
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
        event.code === 'ArrowRight' || event.code === 'Space') {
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
