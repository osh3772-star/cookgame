import './chef-select.css';
import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { CHEF_VARIANT_HEX } from '../assets/chef-instancing';
import {
  CHEF_APPEARANCE_IDS,
  STATIC_CHEF_GLB_BY_ID,
  parseChefAppearanceId,
  type ChefAppearanceId
} from '../chef/ChefVisual';
import {
  disposeFrontendModelResources,
  fitFrontendChefModel,
  frontendChefGlbUrl,
  isFrontendChefCoat,
  tintFrontendChefCoat
} from './food-truck-backdrop';
import { KitchenLighting } from '../lighting/KitchenLighting';
import { loadFrontendPrefs, saveFrontendPrefs, type FrontendPrefs } from './frontend-prefs';
import { playUi, setScreenBgm } from './frontend-audio';

export type ChefId = ChefAppearanceId;

interface ChefOption {
  readonly id: ChefId;
  readonly label: string;
  readonly caption: string;
}

interface PreparedChefModel {
  readonly root: THREE.Group;
  readonly mixer: THREE.AnimationMixer | null;
  readonly coatMaterials: ReadonlyMap<THREE.MeshStandardMaterial, THREE.Color>;
}

const CHEF_CAPTIONS: Readonly<Record<ChefId, string>> = {
  default: '파란 조리복과 하얀 셰프 모자',
  glasses: '동그란 안경과 주황빛 앞머리',
  squirrel: '동글게 말린 꼬리와 빨간 스카프',
  human_green: '라임색 조리복과 짙은 곱슬머리',
  alien: '뾰족한 귀와 두 개의 더듬이',
  panda: '둥근 귀와 해바라기색 조리복',
  cat: '짧은 수염과 줄무늬 이마',
  grandma: '동그란 안경과 돌돌 말린 흰 머리',
  monkey: '갈색 털·꼬리와 빨간 셰프복',
  walrus: '왼눈 단안경과 두 개의 송곳니',
  unicorn: '무지개 갈기·나선 뿔과 선글라스'
};

const CHEF_OPTIONS: readonly ChefOption[] = CHEF_APPEARANCE_IDS.map((id) => ({
  id,
  label: id === 'default' ? '블루 셰프' : STATIC_CHEF_GLB_BY_ID[id].labelKo,
  caption: CHEF_CAPTIONS[id]
}));

const SEATS = [
  { number: 1, queryKey: 'chef', variant: 'blue' },
  { number: 2, queryKey: 'chef2', variant: 'red' },
  { number: 3, queryKey: 'chef3', variant: 'yellow' },
  { number: 4, queryKey: 'chef4', variant: 'green' }
] as const;

type SeatVariant = (typeof SEATS)[number]['variant'];
type ArrowDirection = 'prev' | 'next';

const ARROW_SPRITES = {
  blue: {
    prev: { file: 'chef-arrow-prev.png', sourceRect: [405, 182, 640, 727] },
    next: { file: 'chef-arrow-next.png', sourceRect: [396, 181, 627, 731] }
  },
  red: {
    prev: { file: 'chef-arrow-red-prev.png', sourceRect: [401, 180, 648, 739] },
    next: { file: 'chef-arrow-red-next.png', sourceRect: [391, 178, 630, 738] }
  }
} as const;

const DEFAULT_PREVIEW_YAW_RAD = 0.28;
const activeCleanups = new WeakMap<HTMLElement, () => void>();

function normalizeChefId(raw: string | null): ChefId {
  return parseChefAppearanceId(raw) ?? 'default';
}

function getChefOption(id: ChefId): ChefOption {
  return CHEF_OPTIONS.find((item) => item.id === id) ?? CHEF_OPTIONS[0];
}

function makeElement<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
  label?: string
): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  element.className = className;
  if (label !== undefined) element.textContent = label;
  return element;
}

function makeButton(className: string, label?: string): HTMLButtonElement {
  const button = makeElement('button', className, label);
  button.type = 'button';
  return button;
}

function prepareLoadedChefModel(chef: ChefId, gltf: GLTF): PreparedChefModel {
  const container = new THREE.Group();
  container.name = `FrontendChefPreview_${chef}`;
  container.add(fitFrontendChefModel(gltf.scene));

  const coatMaterials = new Map<THREE.MeshStandardMaterial, THREE.Color>();
  gltf.scene.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return;
    node.castShadow = true;
    node.receiveShadow = true;
    for (const material of Array.isArray(node.material) ? node.material : [node.material]) {
      if (isFrontendChefCoat(material, chef) && !coatMaterials.has(material)) {
        coatMaterials.set(material, material.color.clone());
      }
    }
  });

  let mixer: THREE.AnimationMixer | null = null;
  if (gltf.animations.length > 0) {
    mixer = new THREE.AnimationMixer(gltf.scene);
    const clip = THREE.AnimationClip.findByName(gltf.animations, 'idle') ?? gltf.animations[0];
    mixer.clipAction(clip).play();
    mixer.update(0.01);
  }

  return { root: container, mixer, coatMaterials };
}

function buildArrowButton(direction: ArrowDirection, seat: number, variant: SeatVariant): HTMLButtonElement {
  const button = makeButton('cs-arrow-btn');
  button.setAttribute('aria-label', `${seat}P ${direction === 'prev' ? '이전' : '다음'} 셰프`);
  const icon = makeElement('span', 'cs-arrow-icon');
  icon.setAttribute('aria-hidden', 'true');
  button.append(icon);

  if (variant === 'blue' || variant === 'red') {
    const { file, sourceRect: [x, y, width, height] } = ARROW_SPRITES[variant][direction];
    const scale = Math.min(24 / width, 28 / height);
    const crop = makeElement('span', 'cs-arrow-crop');
    crop.style.width = `${width * scale}px`;
    crop.style.height = `${height * scale}px`;

    const img = makeElement('img', 'cs-arrow-image');
    img.src = `/assets/frontend/${file}`;
    img.alt = '';
    img.draggable = false;
    img.style.width = `${1448 / width * 100}%`;
    img.style.height = `${1086 / height * 100}%`;
    img.style.left = `${-x / width * 100}%`;
    img.style.top = `${-y / height * 100}%`;
    crop.append(img);
    icon.append(crop);
  } else {
    icon.append(makeElement('span', `cs-arrow-mark cs-arrow-mark--${direction}`));
  }
  return button;
}

export function renderChefSelect(
  root: HTMLElement,
  initialChef: string,
  onConfirm: (chef: string) => void,
  onBack: () => void
): () => void {
  activeCleanups.get(root)?.();
  const query = new URLSearchParams(window.location.search);
  const requestedCount = query.get('players');
  let playerCount: FrontendPrefs['players'] =
    SEATS.find((seat) => String(seat.number) === requestedCount)?.number ?? 1;
  const choices = SEATS.map(({ queryKey }, index) =>
    normalizeChefId(query.get(queryKey) ?? (index === 0 ? initialChef : null))
  );
  let activeSeat = 0;
  let disposed = false;
  let confirming = false;
  const listeners = new AbortController();
  const listenerOptions = { signal: listeners.signal };

  const screen = makeElement('section', 'cs-screen');
  screen.setAttribute('aria-labelledby', 'cs-heading');
  const shell = makeElement('div', 'cs-shell');

  const header = makeElement('header', 'cs-header');
  const heading = makeElement('h1', 'cs-title', '셰프 선택');
  heading.id = 'cs-heading';
  const countControls = makeElement('div', 'cs-count');
  countControls.setAttribute('role', 'group');
  countControls.setAttribute('aria-label', '플레이 인원');
  header.append(heading, countControls);

  const layout = makeElement('div', 'cs-layout');
  const preview = makeElement('div', 'cs-preview');
  const stage = makeElement('div', 'cs-stage');
  const canvas = makeElement('canvas', 'cs-canvas');
  canvas.tabIndex = 0;
  const previewSeat = makeElement('span', 'cs-badge cs-preview-seat');
  previewSeat.setAttribute('aria-hidden', 'true');
  const stageFallback = makeElement('img', 'cs-stage-fallback');
  stageFallback.src = '/assets/frontend/chef/placeholder-portrait.svg';
  stageFallback.alt = '';
  const stageStatus = makeElement('span', 'cs-stage-status');
  stageStatus.setAttribute('role', 'status');
  const resetView = makeButton('cs-reset-view', '시점 재설정');
  const stageControls = makeElement('div', 'cs-stage-controls');
  stageControls.append(stageStatus, resetView);
  stage.append(canvas, stageFallback, previewSeat, stageControls);

  const modelInfo = makeElement('div', 'cs-model-info');
  modelInfo.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:6px;font-size:0.82rem;';
  const modelCaption = makeElement('span', 'cs-model-caption');
  const modelIndex = makeElement('span', 'cs-model-index');
  modelIndex.style.cssText = 'flex:none;color:var(--cs-gold);font-variant-numeric:tabular-nums;';
  modelInfo.append(modelCaption, modelIndex);

  const modelControls = makeElement('div', 'cs-models');
  modelControls.setAttribute('role', 'group');
  preview.append(stage, modelInfo, modelControls);

  const rail = makeElement('div', 'cs-rail');
  rail.setAttribute('role', 'group');
  rail.setAttribute('aria-label', '셰프 좌석');
  layout.append(preview, rail);

  const footer = makeElement('footer', 'cs-footer');
  const hints = makeElement('p', 'cs-hints', '←/→ 셰프 변경 · Enter 확정 · Esc 뒤로');
  const actions = makeElement('div', 'cs-actions');
  const backButton = makeButton('cs-btn', '뒤로');
  const confirmButton = makeButton('cs-btn cs-btn--confirm');
  confirmButton.append(makeElement('span', 'cs-confirm-label', '이 셰프로 진행'));
  actions.append(backButton, confirmButton);
  footer.append(hints, actions);

  const countButtons = SEATS.map(({ number: count }) => {
    const button = makeButton('cs-count-button', `${count}인`);
    button.addEventListener('click', () => {
      if (playerCount !== count) playUi('ui.click');
      playerCount = count;
      if (activeSeat >= count) activeSeat = count - 1;
      updateSelection();
    }, listenerOptions);
    countControls.append(button);
    return button;
  });

  const modelTiles = CHEF_OPTIONS.map(({ id, label }) => {
    const button = makeButton('cs-model');
    button.dataset.chef = id;

    const swatch = makeElement('span', 'cs-model-swatch');
    swatch.setAttribute('aria-hidden', 'true');
    const name = makeElement('span', 'cs-model-label', label);
    const occupants = makeElement('span', 'cs-model-seats');
    occupants.setAttribute('aria-hidden', 'true');
    const badges = SEATS.map(({ number, variant }) => {
      const badge = makeElement('span', 'cs-model-seat', `P${number}`);
      badge.dataset.variant = variant;
      badge.style.setProperty('--cs-seat-color', CHEF_VARIANT_HEX[variant]);
      occupants.append(badge);
      return badge;
    });

    button.append(swatch, name, occupants);
    button.addEventListener('click', () => selectChef(id), listenerOptions);
    modelControls.append(button);
    return { id, label, button, badges };
  });

  const seatCards = SEATS.map(({ number: seat, variant }, index) => {
    const card = makeElement('div', 'cs-seat');
    card.dataset.seat = String(seat);
    card.style.setProperty('--cs-seat-color', CHEF_VARIANT_HEX[variant]);
    const pick = makeButton('cs-seat-pick');
    const badge = makeElement('span', 'cs-badge', `${seat}P`);
    badge.dataset.variant = variant;
    const name = makeElement('span', 'cs-seat-name');
    pick.append(badge, name);
    const previous = buildArrowButton('prev', seat, variant);
    const following = buildArrowButton('next', seat, variant);
    card.append(pick, previous, following);
    card.addEventListener('focusin', () => selectSeat(index), listenerOptions);
    card.addEventListener('click', () => selectSeat(index), listenerOptions);
    previous.addEventListener('click', () => stepChef(-1, index), listenerOptions);
    following.addEventListener('click', () => stepChef(1, index), listenerOptions);
    rail.append(card);
    return { card, pick, name };
  });

  shell.append(header, layout, footer);
  screen.append(shell);
  root.replaceChildren(screen);

  let renderer: THREE.WebGLRenderer | null = null;
  let lighting: KitchenLighting | null = null;
  const previewScene = new THREE.Scene();
  const pivotGroup = new THREE.Group();
  pivotGroup.rotation.y = DEFAULT_PREVIEW_YAW_RAD;
  previewScene.add(pivotGroup);

  const camera = new THREE.PerspectiveCamera(32, 4 / 3, 0.1, 30);
  camera.position.set(0, 0.94, 3.35);
  camera.lookAt(0, 0.68, 0);
  const gltfLoader = new GLTFLoader();
  const preparedModels = new Map<ChefId, PreparedChefModel>();
  const failedModels = new Set<ChefId>();
  const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  let shownModel: PreparedChefModel | undefined;
  let rafId: number | null = null;
  let lastFrameMs: number | null = null;
  let pointerId: number | null = null;
  let dragStartX = 0;
  let dragStartYaw = DEFAULT_PREVIEW_YAW_RAD;

  function syncRendererSize(): void {
    if (!renderer || disposed || stage.clientWidth === 0 || stage.clientHeight === 0) return;
    camera.aspect = stage.clientWidth / stage.clientHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(stage.clientWidth, stage.clientHeight, false);
  }

  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
      powerPreference: 'high-performance'
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    KitchenLighting.configureRenderer(renderer);
    renderer.setClearColor(0x000000, 0);
    lighting = new KitchenLighting();
    previewScene.add(lighting.group);
    syncRendererSize();
  } catch {
    lighting?.dispose();
    lighting = null;
    renderer?.dispose();
    renderer?.forceContextLoss();
    renderer = null;
  }

  function syncPreview(): void {
    const requested = choices[activeSeat];
    const shownId: ChefId = failedModels.has(requested) ? 'default' : requested;
    shownModel = preparedModels.get(shownId);
    for (const [id, model] of preparedModels) model.root.visible = id === shownId;
    for (const [material, base] of shownModel?.coatMaterials ?? []) {
      tintFrontendChefCoat(material.color, base, shownId, SEATS[activeSeat].variant);
    }

    stageFallback.hidden = Boolean(shownModel);
    resetView.hidden = !shownModel;
    if (shownModel) {
      stageStatus.textContent = shownId === requested ? '' : '기본 셰프를 대신 표시합니다.';
    } else {
      stageStatus.textContent = !renderer || failedModels.has(shownId)
        ? '셰프를 화면에 표시할 수 없습니다.'
        : '셰프 불러오는 중…';
    }
  }

  async function loadModel(chef: ChefId): Promise<void> {
    let gltf: GLTF | undefined;
    try {
      gltf = await gltfLoader.loadAsync(frontendChefGlbUrl(chef));
      if (disposed) {
        disposeFrontendModelResources(gltf.scene);
        return;
      }
      const model = prepareLoadedChefModel(chef, gltf);
      preparedModels.set(chef, model);
      pivotGroup.add(model.root);
    } catch {
      if (disposed) return;
      if (gltf) disposeFrontendModelResources(gltf.scene);
      failedModels.add(chef);
    }
    syncPreview();
  }

  function updateSelection(): void {
    rail.style.setProperty('--cs-seat-count', String(playerCount));
    rail.dataset.count = String(playerCount);
    for (const [index, button] of countButtons.entries()) {
      button.setAttribute('aria-pressed', String(index + 1 === playerCount));
    }
    for (const [index, { card, pick, name }] of seatCards.entries()) {
      card.hidden = index >= playerCount;
      card.dataset.active = String(index === activeSeat);
      pick.setAttribute('aria-pressed', String(index === activeSeat));
      name.textContent = getChefOption(choices[index]).label;
    }

    const seatLabel = `${activeSeat + 1}P`;
    previewSeat.textContent = seatLabel;
    previewSeat.dataset.variant = SEATS[activeSeat].variant;
    previewSeat.style.setProperty('--cs-seat-color', CHEF_VARIANT_HEX[SEATS[activeSeat].variant]);
    modelCaption.textContent = getChefOption(choices[activeSeat]).caption;
    modelIndex.textContent = `${CHEF_APPEARANCE_IDS.indexOf(choices[activeSeat]) + 1} / ${CHEF_OPTIONS.length}`;
    modelControls.setAttribute('aria-label', `${seatLabel} 셰프`);
    canvas.setAttribute('aria-label', `${seatLabel} ${getChefOption(choices[activeSeat]).label}. 좌우로 드래그해 돌려보세요.`);
    modelControls.dataset.party = String(playerCount > 1);
    for (const { id, label, button, badges } of modelTiles) {
      const selected = id === choices[activeSeat];
      button.setAttribute('aria-pressed', String(selected));
      button.tabIndex = selected ? 0 : -1;
      const otherSeats: string[] = [];
      for (const [index, badge] of badges.entries()) {
        badge.hidden = index >= playerCount || index === activeSeat || choices[index] !== id;
        if (!badge.hidden) otherSeats.push(`P${SEATS[index].number}`);
      }
      button.setAttribute('aria-label', otherSeats.length ? `${label}, ${otherSeats.join(', ')} 선택` : label);
    }
    syncPreview();
  }

  function selectSeat(index: number): void {
    if (index === activeSeat || index >= playerCount) return;
    activeSeat = index;
    playUi('player.switch');
    updateSelection();
  }

  function selectChef(id: ChefId): void {
    if (choices[activeSeat] !== id) playUi('player.switch');
    choices[activeSeat] = id;
    updateSelection();
  }

  function stepChef(delta: -1 | 1, seat = activeSeat): void {
    if (seat >= playerCount) return;
    activeSeat = seat;
    const index = CHEF_OPTIONS.findIndex(({ id }) => id === choices[seat]);
    selectChef(CHEF_OPTIONS[(index + delta + CHEF_OPTIONS.length) % CHEF_OPTIONS.length].id);
  }

  function confirmSelection(): void {
    if (disposed || confirming) return;
    confirming = true;
    playUi('ui.confirm');
    const url = new URL(window.location.href);
    if (playerCount > 1) url.searchParams.set('players', String(playerCount));
    else url.searchParams.delete('players');
    for (const [index, { queryKey }] of SEATS.entries()) {
      if (index < playerCount) url.searchParams.set(queryKey, choices[index]);
      else url.searchParams.delete(queryKey);
    }
    try {
      // The menu reloads prefs when an absent players query denotes solo play.
      saveFrontendPrefs({ ...loadFrontendPrefs(), players: playerCount });
    } catch {
      // History still carries the current selection if storage is unavailable.
    }
    window.history.replaceState(window.history.state, '', url);
    confirmButton.disabled = true;
    onConfirm(choices[0]);
  }

  function renderLoop(nowMs: number): void {
    if (disposed || !screen.isConnected) {
      dispose();
      return;
    }
    const dtSec = lastFrameMs === null ? 1 / 60 : Math.min(0.1, Math.max(0, (nowMs - lastFrameMs) / 1000));
    lastFrameMs = nowMs;
    if (!reducedMotion && shownModel) {
      if (shownModel.mixer) {
        shownModel.mixer.update(dtSec);
      } else {
        const seconds = nowMs / 1000;
        shownModel.root.scale.y = 1 + Math.sin(seconds * 1.4) * 0.008;
        shownModel.root.rotation.y = pointerId === null ? Math.sin(seconds * 0.7) * 0.14 : 0;
      }
    }
    renderer?.render(previewScene, camera);
    rafId = requestAnimationFrame(renderLoop);
  }

  function endDrag(): void {
    const captured = pointerId;
    pointerId = null;
    delete canvas.dataset.dragging;
    if (captured !== null && canvas.hasPointerCapture?.(captured)) canvas.releasePointerCapture(captured);
  }

  canvas.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || pointerId !== null || !shownModel) return;
    pointerId = event.pointerId;
    dragStartX = event.clientX;
    dragStartYaw = pivotGroup.rotation.y;
    canvas.dataset.dragging = 'true';
    canvas.setPointerCapture?.(event.pointerId);
  }, listenerOptions);
  canvas.addEventListener('pointermove', (event) => {
    if (pointerId !== event.pointerId) return;
    pivotGroup.rotation.y = dragStartYaw + (event.clientX - dragStartX) * 0.01;
  }, listenerOptions);
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
    canvas.addEventListener(type, (event) => {
      if (pointerId === event.pointerId) endDrag();
    }, listenerOptions);
  }

  resetView.addEventListener('click', () => {
    pivotGroup.rotation.y = DEFAULT_PREVIEW_YAW_RAD;
  }, listenerOptions);
  backButton.addEventListener('click', () => {
    playUi('ui.back');
    onBack();
  }, listenerOptions);
  confirmButton.addEventListener('click', confirmSelection, listenerOptions);

  window.addEventListener('keydown', (event) => {
    if (disposed || event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
    const target = event.target instanceof HTMLElement ? event.target : null;
    if (target && !root.contains(target) && target !== document.body) return;

    if (event.key === 'Escape') {
      event.preventDefault();
      playUi('ui.back');
      onBack();
      return;
    }
    const isHorizontal = event.key === 'ArrowLeft' || event.key === 'ArrowRight';
    if (isHorizontal && target?.closest('.cs-actions')) {
      event.preventDefault();
      (target === backButton ? confirmButton : backButton).focus({ preventScroll: true });
      return;
    }
    if (isHorizontal && target?.closest('.cs-count')) {
      event.preventDefault();
      const previous = countButtons.indexOf(target as HTMLButtonElement);
      const delta = event.key === 'ArrowLeft' ? -1 : 1;
      const button = countButtons[(previous + delta + SEATS.length) % SEATS.length];
      button.click();
      button.focus({ preventScroll: true });
      return;
    }

    const previousChef = ['ArrowLeft', 'ArrowUp'].includes(event.key) || ['KeyA', 'KeyW'].includes(event.code);
    const nextChef = ['ArrowRight', 'ArrowDown'].includes(event.key) || ['KeyD', 'KeyS'].includes(event.code);
    if (previousChef || nextChef || event.key === 'Home' || event.key === 'End') {
      event.preventDefault();
      if (event.key === 'Home' || event.key === 'End') {
        selectChef(CHEF_OPTIONS[event.key === 'Home' ? 0 : CHEF_OPTIONS.length - 1].id);
      } else {
        stepChef(previousChef ? -1 : 1);
      }
      if (target?.closest('.cs-models')) {
        modelTiles.find(({ id }) => id === choices[activeSeat])?.button.focus({ preventScroll: true });
      }
      return;
    }
    if (event.key === 'Enter' && (!target?.closest('button') || target.dataset.chef === choices[activeSeat])) {
      event.preventDefault();
      confirmSelection();
    }
  }, listenerOptions);

  const resizeObserver = typeof ResizeObserver === 'function' ? new ResizeObserver(syncRendererSize) : null;
  resizeObserver?.observe(stage);
  window.addEventListener('resize', syncRendererSize, listenerOptions);
  const mutationObserver = typeof MutationObserver === 'function'
    ? new MutationObserver(() => { if (!screen.isConnected) dispose(); })
    : null;
  mutationObserver?.observe(root, { childList: true });

  function dispose(): void {
    if (disposed) return;
    disposed = true;
    activeCleanups.delete(root);
    listeners.abort();
    endDrag();
    if (rafId !== null) cancelAnimationFrame(rafId);
    resizeObserver?.disconnect();
    mutationObserver?.disconnect();

    for (const model of preparedModels.values()) {
      model.mixer?.stopAllAction();
      if (model.mixer) model.mixer.uncacheRoot(model.mixer.getRoot());
      disposeFrontendModelResources(model.root);
    }
    preparedModels.clear();
    shownModel = undefined;
    pivotGroup.clear();
    lighting?.dispose();
    lighting = null;
    previewScene.clear();
    renderer?.dispose();
    renderer?.forceContextLoss();
    renderer = null;
  }

  activeCleanups.set(root, dispose);
  setScreenBgm('bgm.menu');
  updateSelection();
  if (renderer) {
    // Start the current squad and its fallback first, then preload the rest of the carousel.
    const preloadOrder = new Set<ChefId>([
      choices[activeSeat],
      'default',
      ...choices.slice(0, playerCount),
      ...CHEF_APPEARANCE_IDS
    ]);
    for (const chef of preloadOrder) void loadModel(chef);
    if (typeof requestAnimationFrame === 'function') rafId = requestAnimationFrame(renderLoop);
  }
  return dispose;
}
