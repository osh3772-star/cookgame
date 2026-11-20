import './chef-select.css';
import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { CHEF_VARIANT_HEX } from '../assets/chef-instancing';
import { KitchenLighting } from '../lighting/KitchenLighting';

export type ChefId = 'default' | 'glasses';

interface ChefOption {
  readonly id: ChefId;
  readonly label: string;
  readonly roleLabel: string;
  readonly description: string;
  readonly glbUrl: string;
}

interface PreparedChefModel {
  readonly option: ChefOption;
  readonly root: THREE.Group;
  readonly mixer: THREE.AnimationMixer | null;
}

const CHEF_OPTIONS: readonly ChefOption[] = [
  {
    id: 'default',
    label: '기본 셰프',
    roleLabel: '플레이 기본 모델 · 파랑',
    description: '현재 게임 플레이에서 사용하는 리깅·8종 클립 포함 기본 셰프입니다.',
    glbUrl: '/assets/sets/pilot-e-m-v0.1/chef.glb'
  },
  {
    id: 'glasses',
    label: '안경 셰프',
    roleLabel: '후부키 경량 모델 · 정적',
    description: '제공된 안경 셰프 GLB(/assets/frontend/glasses.glb) 미리보기 모델입니다.',
    glbUrl: '/assets/frontend/glasses.glb'
  }
];

const ASSET_PATHS = {
  playerP1: '/assets/frontend/chef/player-p1.svg',
  placeholderPortrait: '/assets/frontend/chef/placeholder-portrait.svg',
  playerRail: '/assets/frontend/chef-player-rail.png',
  actionStrip: '/assets/frontend/chef-action-strip.png',
  arrowPrev: '/assets/frontend/chef-arrow-prev.png',
  arrowNext: '/assets/frontend/chef-arrow-next.png'
} as const;

const PREVIEW_TARGET_HEIGHT_U = 1.36;
const DEFAULT_PREVIEW_YAW_RAD = 0.28;
const activeCleanups = new WeakMap<HTMLElement, () => void>();

function normalizeChefId(raw: string): ChefId {
  return raw === 'glasses' ? 'glasses' : 'default';
}

function getChefOption(id: ChefId): ChefOption {
  return CHEF_OPTIONS.find((item) => item.id === id) ?? CHEF_OPTIONS[0];
}

function computeVisibleBounds(root: THREE.Object3D): THREE.Box3 {
  const bounds = new THREE.Box3();
  const vertexPos = new THREE.Vector3();
  root.updateMatrixWorld(true);
  root.traverseVisible((node) => {
    if (!(node instanceof THREE.Mesh)) return;
    const position = node.geometry.getAttribute('position');
    if (!position || position.count === 0) return;
    const step = position.count > 12000 ? Math.ceil(position.count / 12000) : 1;
    for (let i = 0; i < position.count; i += step) {
      node.getVertexPosition(i, vertexPos).applyMatrix4(node.matrixWorld);
      bounds.expandByPoint(vertexPos);
    }
  });
  return bounds;
}

function prepareLoadedChefModel(option: ChefOption, gltf: GLTF): PreparedChefModel {
  const container = new THREE.Group();
  container.name = `FrontendChefPreview_${option.id}`;

  const arrow = gltf.scene.getObjectByName('forward_arrow_gizmo');
  if (arrow) arrow.visible = false;

  gltf.scene.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return;
    node.castShadow = true;
    node.receiveShadow = true;
    const mat = node.material;
    if (mat instanceof THREE.MeshStandardMaterial && mat.name === 'mat_chef_cloth_tint') {
      mat.color.set(CHEF_VARIANT_HEX.blue);
    }
  });

  container.add(gltf.scene);
  const bounds = computeVisibleBounds(gltf.scene);
  if (!bounds.isEmpty()) {
    const size = bounds.getSize(new THREE.Vector3());
    const center = bounds.getCenter(new THREE.Vector3());
    const scale = size.y > 1e-4 ? PREVIEW_TARGET_HEIGHT_U / size.y : 1;
    gltf.scene.scale.multiplyScalar(scale);
    gltf.scene.position.x -= center.x * scale;
    gltf.scene.position.z -= center.z * scale;
    gltf.scene.position.y -= bounds.min.y * scale;
  }

  let mixer: THREE.AnimationMixer | null = null;
  if (gltf.animations.length > 0) {
    mixer = new THREE.AnimationMixer(gltf.scene);
    const clip = THREE.AnimationClip.findByName(gltf.animations, 'idle') ?? gltf.animations[0];
    mixer.clipAction(clip).play();
    mixer.update(0.01);
  }

  return { option, root: container, mixer };
}

function disposeObjectResources(root: THREE.Object3D): void {
  const disposedGeometries = new Set<THREE.BufferGeometry>();
  const disposedMaterials = new Set<THREE.Material>();
  const disposedTextures = new Set<THREE.Texture>();

  root.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return;
    if (node.geometry && !disposedGeometries.has(node.geometry)) {
      disposedGeometries.add(node.geometry);
      node.geometry.dispose();
    }
    const materials = Array.isArray(node.material) ? node.material : [node.material];
    for (const material of materials) {
      if (!material || disposedMaterials.has(material)) continue;
      disposedMaterials.add(material);
      for (const value of Object.values(material)) {
        if (value instanceof THREE.Texture && !disposedTextures.has(value)) {
          disposedTextures.add(value);
          value.dispose();
        }
      }
      material.dispose();
    }
  });
}

function captureSquareSnapshot(sourceCanvas: HTMLCanvasElement): string | null {
  if (sourceCanvas.width <= 0 || sourceCanvas.height <= 0) return null;
  try {
    const thumbCanvas = document.createElement('canvas');
    thumbCanvas.width = 192;
    thumbCanvas.height = 152;
    const ctx = thumbCanvas.getContext('2d');
    if (!ctx) return null;

    const side = Math.min(sourceCanvas.width, sourceCanvas.height);
    const sx = Math.max(0, Math.round((sourceCanvas.width - side) * 0.5));
    const sy = Math.max(0, Math.round((sourceCanvas.height - side) * 0.5));
    ctx.drawImage(sourceCanvas, sx, sy, side, side, 0, 0, thumbCanvas.width, thumbCanvas.height);
    return thumbCanvas.toDataURL('image/png');
  } catch {
    return null;
  }
}

function buildArrowButton(direction: 'prev' | 'next', ariaLabel: string): HTMLButtonElement {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'cs-arrow-btn';
  btn.dataset.dir = direction;
  btn.setAttribute('aria-label', ariaLabel);

  const crop = document.createElement('span');
  crop.className = `cs-arrow-crop cs-arrow-crop--${direction}`;
  crop.setAttribute('aria-hidden', 'true');

  const img = document.createElement('img');
  img.src = direction === 'prev' ? ASSET_PATHS.arrowPrev : ASSET_PATHS.arrowNext;
  img.alt = '';
  img.draggable = false;
  crop.appendChild(img);
  btn.appendChild(crop);
  return btn;
}

/**
 * Renders the frontend chef selection screen backed solely by shipped W26 assets
 * and selectable character GLB models (`default` and `glasses`).
 * Returns a cleanup callback that cancels RAF and removes all listeners/WebGL state.
 */
export function renderChefSelect(
  root: HTMLElement,
  selected: string,
  next: (chef: string) => void,
  back: () => void
): () => void {
  const prevCleanup = activeCleanups.get(root);
  if (prevCleanup) {
    prevCleanup();
    activeCleanups.delete(root);
  }

  let activeChef: ChefId = normalizeChefId(selected);
  let focusedChef: ChefId = activeChef;
  let disposed = false;

  const screen = document.createElement('section');
  screen.className = 'cs-screen';
  screen.setAttribute('aria-labelledby', 'cs-heading');

  const shell = document.createElement('div');
  shell.className = 'cs-shell';

  // Header
  const header = document.createElement('header');
  header.className = 'cs-header';
  const headerPortrait = document.createElement('img');
  headerPortrait.className = 'cs-header-portrait';
  headerPortrait.src = ASSET_PATHS.placeholderPortrait;
  headerPortrait.alt = '';
  headerPortrait.width = 52;
  headerPortrait.height = 48;

  const headerText = document.createElement('div');
  headerText.className = 'cs-header-text';
  const eyebrow = document.createElement('p');
  eyebrow.className = 'cs-eyebrow';
  eyebrow.textContent = 'KITCHEN CREW · CHEF SELECT';
  const heading = document.createElement('h1');
  heading.id = 'cs-heading';
  heading.className = 'cs-title';
  heading.textContent = '셰프 선택';
  headerText.append(eyebrow, heading);

  const slotPill = document.createElement('div');
  slotPill.className = 'cs-slot-pill';
  const p1HeaderBadge = document.createElement('img');
  p1HeaderBadge.className = 'cs-p1-badge';
  p1HeaderBadge.src = ASSET_PATHS.playerP1;
  p1HeaderBadge.alt = 'P1';
  const slotPillText = document.createElement('span');
  slotPill.append(p1HeaderBadge, slotPillText);
  header.append(headerPortrait, headerText, slotPill);

  // Two-column body: real roster + 3D GLB preview stage
  const layout = document.createElement('div');
  layout.className = 'cs-layout';

  // Left: roster panel
  const rosterPanel = document.createElement('section');
  rosterPanel.className = 'cs-panel cs-roster-panel';
  rosterPanel.setAttribute('aria-labelledby', 'cs-roster-title');

  const rosterHead = document.createElement('div');
  rosterHead.className = 'cs-panel-head';
  const rosterTitle = document.createElement('h2');
  rosterTitle.id = 'cs-roster-title';
  rosterTitle.textContent = '선택 가능한 셰프';
  const rosterCount = document.createElement('span');
  rosterCount.className = 'cs-count-badge';
  rosterCount.textContent = `${CHEF_OPTIONS.length}종`;
  rosterHead.append(rosterTitle, rosterCount);

  const rosterHelp = document.createElement('p');
  rosterHelp.className = 'cs-muted';
  rosterHelp.id = 'cs-roster-help';
  rosterHelp.textContent = '방향키(←/→) 또는 클릭으로 고르고, Enter로 확정합니다.';

  const rosterGrid = document.createElement('div');
  rosterGrid.className = 'cs-roster';
  rosterGrid.setAttribute('role', 'radiogroup');
  rosterGrid.setAttribute('aria-labelledby', 'cs-roster-title');
  rosterGrid.setAttribute('aria-describedby', 'cs-roster-help');

  const tileRefs = new Map<
    ChefId,
    {
      button: HTMLButtonElement;
      badge: HTMLImageElement;
      thumb: HTMLImageElement;
      thumbUpgraded: boolean;
    }
  >();

  for (const option of CHEF_OPTIONS) {
    const tile = document.createElement('button');
    tile.type = 'button';
    tile.className = 'cs-tile';
    tile.dataset.chef = option.id;
    tile.setAttribute('role', 'radio');

    const badge = document.createElement('img');
    badge.className = 'cs-tile-badge';
    badge.src = ASSET_PATHS.playerP1;
    badge.alt = '';

    const art = document.createElement('span');
    art.className = 'cs-tile-art';
    const thumb = document.createElement('img');
    thumb.className = 'cs-tile-img';
    thumb.src = ASSET_PATHS.placeholderPortrait;
    thumb.alt = `${option.label} 미리보기`;
    art.appendChild(thumb);

    const meta = document.createElement('span');
    meta.className = 'cs-tile-meta';
    const nameEl = document.createElement('span');
    nameEl.className = 'cs-tile-name';
    nameEl.textContent = option.label;
    const idEl = document.createElement('span');
    idEl.className = 'cs-tile-id';
    idEl.textContent = option.id;
    meta.append(nameEl, idEl);

    tile.append(badge, art, meta);
    rosterGrid.appendChild(tile);
    tileRefs.set(option.id, { button: tile, badge, thumb, thumbUpgraded: false });
  }

  rosterPanel.append(rosterHead, rosterHelp, rosterGrid);

  // Right: P1 rail + 3D GLB hero preview + verified specs
  const heroPanel = document.createElement('section');
  heroPanel.className = 'cs-panel';
  heroPanel.setAttribute('aria-labelledby', 'cs-preview-title');

  const rail = document.createElement('div');
  rail.className = 'cs-rail';
  const railBg = document.createElement('div');
  railBg.className = 'cs-rail-bg';
  railBg.setAttribute('aria-hidden', 'true');
  const railBgImg = document.createElement('img');
  railBgImg.src = ASSET_PATHS.playerRail;
  railBgImg.alt = '';
  railBg.appendChild(railBgImg);

  const prevBtn = buildArrowButton('prev', '이전 셰프');
  const nextBtn = buildArrowButton('next', '다음 셰프');

  const railCenter = document.createElement('div');
  railCenter.className = 'cs-rail-center';
  const railP1 = document.createElement('img');
  railP1.className = 'cs-p1-badge';
  railP1.src = ASSET_PATHS.playerP1;
  railP1.alt = 'P1';
  const railName = document.createElement('strong');
  railName.id = 'cs-preview-title';
  railName.className = 'cs-rail-name';
  railCenter.append(railP1, railName);

  rail.append(railBg, prevBtn, railCenter, nextBtn);

  const stage = document.createElement('div');
  stage.className = 'cs-stage';

  const canvas = document.createElement('canvas');
  canvas.className = 'cs-canvas';
  canvas.tabIndex = 0;
  canvas.setAttribute('aria-label', '선택한 셰프 3D GLB 미리보기 (좌우 드래그로 회전)');

  const stageFallback = document.createElement('div');
  stageFallback.className = 'cs-stage-fallback';
  const fallbackImg = document.createElement('img');
  fallbackImg.src = ASSET_PATHS.placeholderPortrait;
  fallbackImg.alt = '';
  stageFallback.appendChild(fallbackImg);

  const stageOverlay = document.createElement('div');
  stageOverlay.className = 'cs-stage-overlay';
  const stageStatus = document.createElement('span');
  stageStatus.className = 'cs-stage-status';
  stageStatus.setAttribute('role', 'status');
  stageStatus.setAttribute('aria-live', 'polite');
  const resetViewBtn = document.createElement('button');
  resetViewBtn.type = 'button';
  resetViewBtn.className = 'cs-reset-view';
  resetViewBtn.textContent = '정면 보기';
  stageOverlay.append(stageStatus, resetViewBtn);

  stage.append(canvas, stageFallback, stageOverlay);

  const specCard = document.createElement('div');
  specCard.className = 'cs-spec-card';
  const specTitleRow = document.createElement('div');
  specTitleRow.className = 'cs-spec-title';
  const specRole = document.createElement('strong');
  const specIdCode = document.createElement('code');
  specTitleRow.append(specRole, specIdCode);
  const specDesc = document.createElement('p');
  specDesc.className = 'cs-spec-desc';
  const specSource = document.createElement('p');
  specSource.className = 'cs-spec-source';
  specCard.append(specTitleRow, specDesc, specSource);

  heroPanel.append(rail, stage, specCard);
  layout.append(rosterPanel, heroPanel);

  // Footer action strip
  const footer = document.createElement('footer');
  footer.className = 'cs-footer';
  const footerBg = document.createElement('div');
  footerBg.className = 'cs-footer-bg';
  footerBg.setAttribute('aria-hidden', 'true');
  const footerBgImg = document.createElement('img');
  footerBgImg.src = ASSET_PATHS.actionStrip;
  footerBgImg.alt = '';
  footerBg.appendChild(footerBgImg);

  const hints = document.createElement('p');
  hints.className = 'cs-hints';
  hints.textContent = '←/→ 선택 · 드래그 회전 · Enter 다음 · Esc 뒤로';

  const actions = document.createElement('div');
  actions.className = 'cs-actions';
  const backBtn = document.createElement('button');
  backBtn.type = 'button';
  backBtn.className = 'cs-btn';
  backBtn.textContent = '뒤로 (Esc)';
  const confirmBtn = document.createElement('button');
  confirmBtn.type = 'button';
  confirmBtn.className = 'cs-btn cs-btn--confirm';
  confirmBtn.textContent = '이 셰프로 진행';
  actions.append(backBtn, confirmBtn);

  footer.append(footerBg, hints, actions);
  shell.append(header, layout, footer);
  screen.appendChild(shell);

  root.replaceChildren(screen);

  // 3D Preview State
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
  const modelCache = new Map<ChefId, Promise<PreparedChefModel>>();
  const preparedModels = new Map<ChefId, PreparedChefModel>();
  const failedModels = new Set<ChefId>();
  let webglAvailable = false;
  let rafId: number | null = null;
  let lastFrameMs: number | null = null;
  let dragging = false;
  let dragStartX = 0;
  let dragStartYaw = DEFAULT_PREVIEW_YAW_RAD;
  let resizeObserver: ResizeObserver | null = null;
  let mutationObserver: MutationObserver | null = null;

  const syncRendererSize = (): void => {
    if (!renderer || disposed) return;
    const width = Math.max(1, Math.round(stage.clientWidth || 420));
    const height = Math.max(1, Math.round(stage.clientHeight || 300));
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
  };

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
    webglAvailable = true;
    stageFallback.hidden = true;
    syncRendererSize();
  } catch {
    renderer = null;
    lighting = null;
    webglAvailable = false;
    stageFallback.hidden = false;
    stageStatus.textContent = '3D 미리보기를 지원하지 않는 환경입니다 (기본 초상화 표시).';
  }

  const getPreviewDisplayId = (): ChefId => {
    if (failedModels.has(activeChef) && activeChef !== 'default') {
      return 'default';
    }
    return activeChef;
  };

  const syncActiveModelVisibility = (): void => {
    const displayId = getPreviewDisplayId();
    for (const [id, prepared] of preparedModels) {
      prepared.root.visible = id === displayId;
    }
  };

  const updateStageFeedback = (): void => {
    const displayId = getPreviewDisplayId();
    const isFallbackToDefault = activeChef !== displayId && displayId === 'default';

    if (!webglAvailable) {
      stageFallback.hidden = false;
      stageStatus.textContent = '3D 미리보기를 지원하지 않는 환경입니다 (기본 초상화 표시).';
      return;
    }

    if (preparedModels.has(displayId)) {
      stageFallback.hidden = true;
      stageStatus.textContent = isFallbackToDefault
        ? `${getChefOption(activeChef).label} GLB 로드 실패 · 기본 셰프 모델로 대체 표시 (드래그 회전)`
        : `${getChefOption(displayId).label} GLB 미리보기 (드래그 회전)`;
      return;
    }

    stageFallback.hidden = false;
    if (failedModels.has(displayId)) {
      stageStatus.textContent = `${getChefOption(activeChef).label} GLB를 불러오지 못해 초상화로 표시합니다.`;
    } else if (isFallbackToDefault) {
      stageStatus.textContent = `${getChefOption(activeChef).label} GLB 로드 실패 · 기본 셰프 모델 불러오는 중...`;
    } else {
      stageStatus.textContent = `${getChefOption(displayId).label} GLB 불러오는 중...`;
    }
  };

  const ensureModelLoaded = (id: ChefId): void => {
    if (!webglAvailable || !renderer || disposed) return;
    if (failedModels.has(id)) {
      if (id !== 'default') {
        ensureModelLoaded('default');
        return;
      }
      syncActiveModelVisibility();
      updateStageFeedback();
      return;
    }

    syncActiveModelVisibility();
    updateStageFeedback();
    if (preparedModels.has(id)) {
      return;
    }

    let pending = modelCache.get(id);
    if (!pending) {
      const option = getChefOption(id);
      pending = gltfLoader.loadAsync(option.glbUrl).then((gltf) => prepareLoadedChefModel(option, gltf));
      modelCache.set(id, pending);
    }

    pending
      .then((prepared) => {
        if (disposed) {
          disposeObjectResources(prepared.root);
          return;
        }
        preparedModels.set(id, prepared);
        pivotGroup.add(prepared.root);

        // Capture a clean 3/4 thumbnail directly from the real GLB for this roster tile.
        const tileRef = tileRefs.get(id);
        if (renderer && tileRef && !tileRef.thumbUpgraded) {
          const savedYaw = pivotGroup.rotation.y;
          pivotGroup.rotation.y = DEFAULT_PREVIEW_YAW_RAD;
          for (const [otherId, item] of preparedModels) {
            item.root.visible = otherId === id;
          }
          syncRendererSize();
          renderer.render(previewScene, camera);
          const dataUrl = captureSquareSnapshot(renderer.domElement);
          if (dataUrl) {
            tileRef.thumb.src = dataUrl;
            tileRef.thumb.alt = `${prepared.option.label} 실제 3D 모델 썸네일`;
            tileRef.thumbUpgraded = true;
          }
          pivotGroup.rotation.y = savedYaw;
        }

        syncActiveModelVisibility();
        updateStageFeedback();
      })
      .catch(() => {
        if (disposed) return;
        failedModels.add(id);
        modelCache.delete(id);
        if (id !== 'default') {
          // Safely fall back to the playable default chef GLB if a candidate GLB fails to load.
          ensureModelLoaded('default');
          return;
        }
        syncActiveModelVisibility();
        updateStageFeedback();
      });
  };

  const renderUiState = (): void => {
    const option = getChefOption(activeChef);
    slotPillText.textContent = option.label;
    railName.textContent = option.label;
    specRole.textContent = option.roleLabel;
    specIdCode.textContent = `ID: ${option.id}`;
    specDesc.textContent = option.description;
    specSource.textContent = `GLB: ${option.glbUrl}`;

    for (const item of CHEF_OPTIONS) {
      const ref = tileRefs.get(item.id);
      if (!ref) continue;
      const isSelected = item.id === activeChef;
      const isFocused = item.id === focusedChef;
      ref.button.dataset.selected = String(isSelected);
      ref.button.dataset.focused = String(isFocused);
      ref.button.setAttribute('aria-checked', String(isSelected));
      ref.button.tabIndex = isFocused ? 0 : -1;
      ref.badge.hidden = !isSelected;
    }
  };

  const selectChef = (id: ChefId, options: { focusTile?: boolean } = {}): void => {
    if (disposed) return;
    activeChef = id;
    focusedChef = id;
    renderUiState();
    ensureModelLoaded(id);
    if (options.focusTile) {
      tileRefs.get(id)?.button.focus({ preventScroll: true });
    }
  };

  const stepChef = (delta: -1 | 1, focusTile = false): void => {
    const currentIndex = CHEF_OPTIONS.findIndex((item) => item.id === activeChef);
    const nextIndex = (currentIndex + delta + CHEF_OPTIONS.length) % CHEF_OPTIONS.length;
    selectChef(CHEF_OPTIONS[nextIndex].id, { focusTile });
  };

  const confirmSelection = (): void => {
    if (disposed) return;
    next(activeChef);
  };

  const renderLoop = (nowMs: number): void => {
    if (disposed || !screen.isConnected) {
      dispose();
      return;
    }
    const dtSec = lastFrameMs === null ? 1 / 60 : Math.min(0.1, Math.max(0, (nowMs - lastFrameMs) / 1000));
    lastFrameMs = nowMs;

    const currentModel = preparedModels.get(getPreviewDisplayId());
    if (currentModel?.mixer) {
      currentModel.mixer.update(dtSec);
    }
    if (renderer) {
      renderer.render(previewScene, camera);
    }
    rafId = requestAnimationFrame(renderLoop);
  };

  const onCanvasPointerDown = (e: PointerEvent): void => {
    if (e.button !== 0) return;
    dragging = true;
    dragStartX = e.clientX;
    dragStartYaw = pivotGroup.rotation.y;
    canvas.dataset.dragging = 'true';
    canvas.setPointerCapture?.(e.pointerId);
  };

  const onCanvasPointerMove = (e: PointerEvent): void => {
    if (!dragging) return;
    const dx = e.clientX - dragStartX;
    pivotGroup.rotation.y = dragStartYaw + dx * 0.01;
  };

  const onCanvasPointerUp = (e: PointerEvent): void => {
    if (!dragging) return;
    dragging = false;
    delete canvas.dataset.dragging;
    if (canvas.hasPointerCapture?.(e.pointerId)) {
      canvas.releasePointerCapture(e.pointerId);
    }
  };

  const onRosterFocusIn = (e: FocusEvent): void => {
    const target = (e.target as Element | null)?.closest<HTMLButtonElement>('.cs-tile');
    if (!target?.dataset.chef) return;
    focusedChef = normalizeChefId(target.dataset.chef);
    renderUiState();
  };

  const onRosterClick = (e: MouseEvent): void => {
    const tile = (e.target as Element | null)?.closest<HTMLButtonElement>('.cs-tile');
    if (!tile?.dataset.chef) return;
    selectChef(normalizeChefId(tile.dataset.chef), { focusTile: true });
  };

  const onRosterDblClick = (e: MouseEvent): void => {
    const tile = (e.target as Element | null)?.closest<HTMLButtonElement>('.cs-tile');
    if (!tile?.dataset.chef) return;
    selectChef(normalizeChefId(tile.dataset.chef));
    confirmSelection();
  };

  const onPrevClick = (): void => stepChef(-1);
  const onNextClick = (): void => stepChef(1);
  const onResetViewClick = (): void => {
    pivotGroup.rotation.y = DEFAULT_PREVIEW_YAW_RAD;
  };
  const onBackClick = (): void => {
    if (!disposed) back();
  };
  const onConfirmClick = (): void => confirmSelection();

  const onKeyDown = (e: KeyboardEvent): void => {
    if (disposed || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
    const targetEl = e.target as HTMLElement | null;
    if (
      targetEl &&
      (targetEl.tagName === 'INPUT' || targetEl.tagName === 'SELECT' || targetEl.tagName === 'TEXTAREA')
    ) {
      return;
    }

    if (e.key === 'Escape') {
      e.preventDefault();
      back();
      return;
    }

    if (e.key === 'ArrowLeft' || e.key === 'ArrowUp' || e.code === 'KeyA' || e.code === 'KeyW') {
      if (targetEl?.closest('.cs-actions') && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
        e.preventDefault();
        (targetEl === backBtn ? confirmBtn : backBtn).focus({ preventScroll: true });
        return;
      }
      e.preventDefault();
      stepChef(-1, true);
      return;
    }

    if (e.key === 'ArrowRight' || e.key === 'ArrowDown' || e.code === 'KeyD' || e.code === 'KeyS') {
      if (targetEl?.closest('.cs-actions') && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
        e.preventDefault();
        (targetEl === backBtn ? confirmBtn : backBtn).focus({ preventScroll: true });
        return;
      }
      e.preventDefault();
      stepChef(1, true);
      return;
    }

    if (e.key === 'Home') {
      e.preventDefault();
      selectChef('default', { focusTile: true });
      return;
    }

    if (e.key === 'End') {
      e.preventDefault();
      selectChef('glasses', { focusTile: true });
      return;
    }

    if (e.key === ' ' && targetEl?.matches('.cs-tile')) {
      e.preventDefault();
      const tileChef = targetEl.dataset.chef ? normalizeChefId(targetEl.dataset.chef) : activeChef;
      selectChef(tileChef, { focusTile: true });
      return;
    }

    if (e.key === 'Enter') {
      if (targetEl?.closest('.cs-footer, .cs-arrow-btn, .cs-reset-view')) {
        return;
      }
      if (targetEl?.matches('.cs-tile') && targetEl.dataset.chef) {
        const tileChef = normalizeChefId(targetEl.dataset.chef);
        if (tileChef !== activeChef) {
          e.preventDefault();
          selectChef(tileChef, { focusTile: true });
          return;
        }
      }
      e.preventDefault();
      confirmSelection();
    }
  };

  function dispose(): void {
    if (disposed) return;
    disposed = true;
    activeCleanups.delete(root);

    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }

    resizeObserver?.disconnect();
    resizeObserver = null;
    mutationObserver?.disconnect();
    mutationObserver = null;

    window.removeEventListener('keydown', onKeyDown);
    canvas.removeEventListener('pointerdown', onCanvasPointerDown);
    canvas.removeEventListener('pointermove', onCanvasPointerMove);
    canvas.removeEventListener('pointerup', onCanvasPointerUp);
    canvas.removeEventListener('pointercancel', onCanvasPointerUp);
    rosterGrid.removeEventListener('focusin', onRosterFocusIn);
    rosterGrid.removeEventListener('click', onRosterClick);
    rosterGrid.removeEventListener('dblclick', onRosterDblClick);
    prevBtn.removeEventListener('click', onPrevClick);
    nextBtn.removeEventListener('click', onNextClick);
    resetViewBtn.removeEventListener('click', onResetViewClick);
    backBtn.removeEventListener('click', onBackClick);
    confirmBtn.removeEventListener('click', onConfirmClick);

    for (const model of preparedModels.values()) {
      model.mixer?.stopAllAction();
      disposeObjectResources(model.root);
    }
    preparedModels.clear();
    modelCache.clear();

    lighting?.dispose();
    lighting = null;
    renderer?.dispose();
    renderer = null;
  }

  activeCleanups.set(root, dispose);

  canvas.addEventListener('pointerdown', onCanvasPointerDown);
  canvas.addEventListener('pointermove', onCanvasPointerMove);
  canvas.addEventListener('pointerup', onCanvasPointerUp);
  canvas.addEventListener('pointercancel', onCanvasPointerUp);
  rosterGrid.addEventListener('focusin', onRosterFocusIn);
  rosterGrid.addEventListener('click', onRosterClick);
  rosterGrid.addEventListener('dblclick', onRosterDblClick);
  prevBtn.addEventListener('click', onPrevClick);
  nextBtn.addEventListener('click', onNextClick);
  resetViewBtn.addEventListener('click', onResetViewClick);
  backBtn.addEventListener('click', onBackClick);
  confirmBtn.addEventListener('click', onConfirmClick);
  window.addEventListener('keydown', onKeyDown);

  if (typeof ResizeObserver === 'function') {
    resizeObserver = new ResizeObserver(syncRendererSize);
    resizeObserver.observe(stage);
  }

  if (typeof MutationObserver === 'function') {
    mutationObserver = new MutationObserver(() => {
      if (!screen.isConnected) dispose();
    });
    mutationObserver.observe(root, { childList: true });
  }

  renderUiState();
  if (webglAvailable) {
    ensureModelLoaded(activeChef);
    const otherChef: ChefId = activeChef === 'default' ? 'glasses' : 'default';
    ensureModelLoaded(otherChef);
    if (typeof requestAnimationFrame === 'function') {
      rafId = requestAnimationFrame(renderLoop);
    }
  }

  return dispose;
}
