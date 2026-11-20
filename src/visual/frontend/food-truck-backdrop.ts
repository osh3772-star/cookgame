import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { CHEF_VARIANT_HEX } from '../assets/chef-instancing';
import { KitchenLighting } from '../lighting/KitchenLighting';

/**
 * Shared 3D food-truck kitchen backdrop for the frontend menu screens.
 *
 * The camera looks through the food-truck window into a warm, stylized kitchen: cream walls, a
 * window with sky and grass, a stainless counter with a stove and hood, and the project's real chef
 * GLBs (`chef.glb` / `glasses.glb`) standing behind the counter with a seat-tinted coat and a
 * breathing idle sway. No capture image is used anywhere — when WebGL or motion is unavailable the
 * CSS layer under the canvas (`.oc2-truck-scene__fallback`) shows a painted kitchen instead.
 *
 * Public contract (imported by `title.ts`, `save-slots.ts` and `main-menu.ts`):
 * `mountFoodTruckBackdrop(container, initialSeats) → { updateSeats, dispose }`.
 */

export interface FoodTruckSeat {
  readonly seatIndex: 0 | 1 | 2 | 3;
  readonly chef: 'default' | 'glasses';
}

export interface FoodTruckBackdropHandle {
  updateSeats(seats: readonly FoodTruckSeat[]): void;
  dispose(): void;
}

type ChefId = FoodTruckSeat['chef'];
type SeatVariant = 'blue' | 'red' | 'yellow' | 'green';

interface ChefSource {
  readonly url: string;
  /** Material names that carry the coat colour; cloned per seat so tints never bleed. */
  readonly coatMaterials: readonly string[];
}

interface SeatInstance {
  readonly seatIndex: number;
  readonly chef: ChefId;
  readonly root: THREE.Group;
  readonly mixer: THREE.AnimationMixer | null;
  readonly tintMaterials: THREE.MeshStandardMaterial[];
  phase: number;
}

const CHEF_SOURCES: Readonly<Record<ChefId, ChefSource>> = {
  default: {
    url: '/assets/sets/pilot-e-m-v0.1/chef.glb',
    coatMaterials: ['mat_chef_cloth_tint']
  },
  glasses: {
    url: '/assets/frontend/glasses.glb',
    coatMaterials: ['Chef coat | cobalt']
  }
};

const PROPS_URL = '/assets/sets/pilot-e-m-v0.1/props.glb';
const SEAT_VARIANTS: readonly SeatVariant[] = ['blue', 'red', 'yellow', 'green'];

const SEAT_SPACING_U = 1.28;
const SEAT_Z_U = -1.35;
const CHEF_HEIGHT_U = 1.5;
const CAMERA_FOV = 32;
const CAMERA_Y_U = 1.55;
const CAMERA_TARGET_Y_U = 1.02;
const CAMERA_MARGIN_U = 1.55;
const CAMERA_FIT_HEIGHT_U = 3.6;

function seatVariant(seatIndex: number): SeatVariant {
  return SEAT_VARIANTS[Math.min(SEAT_VARIANTS.length - 1, Math.max(0, seatIndex))];
}

function prefersReducedMotion(): boolean {
  if (typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function disposeObject(root: THREE.Object3D): void {
  const skeletons = new Set<THREE.Skeleton>();
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();
  root.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return;
    if (node instanceof THREE.SkinnedMesh) skeletons.add(node.skeleton);
    geometries.add(node.geometry);
    for (const material of Array.isArray(node.material) ? node.material : [node.material]) {
      materials.add(material);
    }
  });
  for (const material of materials) {
    for (const value of Object.values(material)) {
      if (value instanceof THREE.Texture) textures.add(value);
    }
    material.dispose();
  }
  for (const skeleton of skeletons) skeleton.dispose();
  for (const geometry of geometries) geometry.dispose();
  for (const texture of textures) texture.dispose();
}

/** Scales a chef GLB so it stands `CHEF_HEIGHT_U` tall with its feet on y=0, centred on x/z. */
function normalizeChefRig(rig: THREE.Object3D): void {
  rig.updateMatrixWorld(true);
  const bounds = new THREE.Box3();
  const vertex = new THREE.Vector3();
  rig.traverseVisible((node) => {
    if (!(node instanceof THREE.Mesh)) return;
    const position = node.geometry.getAttribute('position');
    if (!position || position.count === 0) return;
    const step = position.count > 12000 ? Math.ceil(position.count / 12000) : 1;
    for (let index = 0; index < position.count; index += step) {
      node.getVertexPosition(index, vertex).applyMatrix4(node.matrixWorld);
      bounds.expandByPoint(vertex);
    }
  });
  if (bounds.isEmpty()) return;
  const size = bounds.getSize(new THREE.Vector3());
  const center = bounds.getCenter(new THREE.Vector3());
  const scale = size.y > 1e-4 ? CHEF_HEIGHT_U / size.y : 1;
  rig.scale.multiplyScalar(scale);
  rig.position.x -= center.x * scale;
  rig.position.z -= center.z * scale;
  rig.position.y -= bounds.min.y * scale;
}

/** Clones only the coat material so each seat keeps its own colour. */
function tintChefRig(
  rig: THREE.Object3D,
  coatMaterials: readonly string[],
  hex: string
): THREE.MeshStandardMaterial[] {
  const tinted: THREE.MeshStandardMaterial[] = [];
  rig.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return;
    node.castShadow = true;
    node.receiveShadow = true;
    const materials = Array.isArray(node.material) ? node.material : [node.material];
    let replaced = false;
    const next = materials.map((material) => {
      if (!(material instanceof THREE.MeshStandardMaterial)) return material;
      if (!coatMaterials.includes(material.name)) return material;
      const clone = material.clone();
      clone.color.set(hex);
      tinted.push(clone);
      replaced = true;
      return clone;
    });
    if (!replaced) return;
    node.material = Array.isArray(node.material) ? next : next[0];
  });
  return tinted;
}

function addBox(
  parent: THREE.Object3D,
  size: readonly [number, number, number],
  position: readonly [number, number, number],
  material: THREE.Material
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(size[0], size[1], size[2]), material);
  mesh.position.set(position[0], position[1], position[2]);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function buildKitchenSet(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'FoodTruckKitchen';

  const wallMat = new THREE.MeshStandardMaterial({ color: 0xf0d9a8, roughness: 0.96 });
  const wainscotMat = new THREE.MeshStandardMaterial({ color: 0xc98f52, roughness: 0.86 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0xa9702f, roughness: 0.82 });
  const woodDarkMat = new THREE.MeshStandardMaterial({ color: 0x7d4a1d, roughness: 0.88 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0xcdd4d9, roughness: 0.3, metalness: 0.72 });
  const steelDarkMat = new THREE.MeshStandardMaterial({ color: 0x9aa3aa, roughness: 0.42, metalness: 0.6 });
  const creamMat = new THREE.MeshStandardMaterial({ color: 0xf6e6c8, roughness: 0.9 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x3d4247, roughness: 0.52, metalness: 0.35 });
  const skyMat = new THREE.MeshBasicMaterial({ color: 0xbfe8fb });
  const grassMat = new THREE.MeshBasicMaterial({ color: 0x8ec96b });
  const lampMat = new THREE.MeshStandardMaterial({
    color: 0xffd9a0,
    emissive: 0xffb45a,
    emissiveIntensity: 1.1,
    roughness: 0.6
  });

  // Room shell.
  addBox(group, [18, 0.2, 14], [0, -0.1, -1], woodMat);
  addBox(group, [18, 7.2, 0.3], [0, 3.6, -3], wallMat);
  addBox(group, [18, 0.84, 0.1], [0, 0.42, -2.82], wainscotMat);
  addBox(group, [18, 0.1, 0.1], [0, 0.86, -2.82], woodDarkMat);

  // Window with sky and grass (the food-truck hatch onto the street).
  addBox(group, [2.9, 1.7, 0.12], [2.4, 2.45, -2.82], woodDarkMat);
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(2.56, 1.38), skyMat);
  sky.position.set(2.4, 2.45, -2.74);
  group.add(sky);
  const grass = new THREE.Mesh(new THREE.PlaneGeometry(2.56, 0.34), grassMat);
  grass.position.set(2.4, 2.06, -2.73);
  group.add(grass);
  addBox(group, [2.56, 0.06, 0.04], [2.4, 2.45, -2.72], woodMat);

  // Extractor hood above the stove.
  addBox(group, [3.4, 0.5, 1.3], [-1.5, 3.05, -1.9], steelDarkMat);
  addBox(group, [3.0, 0.12, 1.1], [-1.5, 2.78, -1.9], steelMat);

  // Counter: stainless top, cream front, dark kick plate.
  addBox(group, [7.4, 0.12, 1.05], [0, 0.8, -0.62], steelMat);
  addBox(group, [7.4, 0.74, 0.12], [0, 0.4, -0.12], creamMat);
  addBox(group, [7.4, 0.06, 0.14], [0, 0.03, -0.12], darkMat);

  // Stove top with two burners and front knobs.
  addBox(group, [2.4, 0.08, 0.95], [-1.5, 0.9, -0.62], darkMat);
  for (const x of [-2.05, -0.95]) {
    const burner = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.03, 20), steelDarkMat);
    burner.position.set(x, 0.95, -0.62);
    group.add(burner);
  }
  for (const x of [-2.2, -1.8, -1.2, -0.8]) {
    const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.05, 12), steelDarkMat);
    knob.rotation.x = Math.PI / 2;
    knob.position.set(x, 0.88, -0.1);
    group.add(knob);
  }

  // Open shelf with stacked plates next to the window.
  addBox(group, [2.4, 0.07, 0.42], [2.4, 1.9, -2.7], woodMat);
  for (let index = 0; index < 3; index++) {
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.022, 18), creamMat);
    plate.position.set(2.2 + index * 0.34, 1.945, -2.7);
    group.add(plate);
  }

  // Warm pendant lamps.
  for (const x of [-2.7, 2.7]) {
    const shade = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.24, 16, 1, true), darkMat);
    shade.position.set(x, 3.35, -0.7);
    shade.rotation.x = Math.PI;
    group.add(shade);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 10), lampMat);
    bulb.position.set(x, 3.22, -0.7);
    group.add(bulb);
  }

  return group;
}

/** Places cloned pot / plate props from `props.glb` on the stove and counter. */
function placeProps(parent: THREE.Object3D, propsScene: THREE.Object3D): void {
  const placements: ReadonlyArray<{ name: string; height: number; at: [number, number, number] }> = [
    { name: 'pot', height: 0.26, at: [-2.05, 0.96, -0.62] },
    { name: 'enameled_pot', height: 0.24, at: [-0.95, 0.96, -0.62] },
    { name: 'plate', height: 0.05, at: [2.55, 0.87, -0.5] }
  ];

  for (const placement of placements) {
    const source = propsScene.getObjectByName(placement.name);
    if (!source) continue;
    const clone = SkeletonUtils.clone(source);
    clone.position.set(0, 0, 0);
    clone.rotation.set(0, 0, 0);
    clone.updateMatrixWorld(true);
    const bounds = new THREE.Box3().setFromObject(clone);
    if (bounds.isEmpty()) continue;
    const size = bounds.getSize(new THREE.Vector3());
    const scale = size.y > 1e-4 ? placement.height / size.y : 1;
    const center = bounds.getCenter(new THREE.Vector3());
    clone.scale.multiplyScalar(scale);
    clone.position.set(
      placement.at[0] - center.x * scale,
      placement.at[1] - bounds.min.y * scale,
      placement.at[2] - center.z * scale
    );
    clone.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return;
      node.castShadow = true;
      node.receiveShadow = true;
    });
    parent.add(clone);
  }
}

export function mountFoodTruckBackdrop(
  container: HTMLElement,
  initialSeats: readonly FoodTruckSeat[]
): FoodTruckBackdropHandle {
  container.classList.add('oc2-truck-scene');

  const fallback = document.createElement('div');
  fallback.className = 'oc2-truck-scene__fallback';
  fallback.setAttribute('aria-hidden', 'true');
  container.append(fallback);

  let disposed = false;
  let seats: readonly FoodTruckSeat[] = initialSeats.slice();
  let canvas: HTMLCanvasElement | null = null;
  let renderer: THREE.WebGLRenderer | null = null;
  let lighting: KitchenLighting | null = null;
  let rafId: number | null = null;
  let lastFrameMs: number | null = null;
  let lastWidth = 0;
  let lastHeight = 0;
  let propsTemplate: THREE.Object3D | null = null;
  let resizeObserver: ResizeObserver | null = null;

  const reducedMotion = prefersReducedMotion();
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x2b1a10);
  const camera = new THREE.PerspectiveCamera(CAMERA_FOV, 1, 0.1, 60);
  camera.position.set(0, CAMERA_Y_U, 8);
  camera.lookAt(0, CAMERA_TARGET_Y_U, 0);

  const stage = reducedMotion ? new THREE.Group() : buildKitchenSet();
  scene.add(stage);

  const instances = new Map<number, SeatInstance>();
  const templates = new Map<ChefId, THREE.Group>();
  const animationsByChef = new Map<ChefId, readonly THREE.AnimationClip[]>();

  const shadowGeometry = new THREE.CircleGeometry(0.34, 24);
  const shadowMaterial = new THREE.MeshBasicMaterial({
    color: 0x241207,
    transparent: true,
    opacity: 0.28
  });

  const handle: FoodTruckBackdropHandle = {
    updateSeats(next: readonly FoodTruckSeat[]): void {
      if (disposed) return;
      seats = next.slice();
      if (!renderer) return;
      rebuildSeats();
    },
    dispose(): void {
      dispose();
    }
  };

  // A still menu beats a moving one: reduced motion keeps the painted CSS kitchen.
  if (reducedMotion) {
    return handle;
  }

  canvas = document.createElement('canvas');
  canvas.className = 'oc2-truck-scene__canvas';
  canvas.setAttribute('aria-hidden', 'true');
  container.append(canvas);

  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: false,
      antialias: true,
      powerPreference: 'high-performance'
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    KitchenLighting.configureRenderer(renderer);
    renderer.setClearColor(0x2b1a10, 1);
    lighting = new KitchenLighting();
    scene.add(lighting.group);
  } catch {
    lighting?.dispose();
    lighting = null;
    renderer?.dispose();
    renderer?.forceContextLoss();
    renderer = null;
    canvas.remove();
    return handle;
  }

  function resizeIfNeeded(): void {
    if (!renderer || disposed) return;
    const width = container.clientWidth;
    const height = container.clientHeight;
    if (width <= 0 || height <= 0) return;
    if (width === lastWidth && height === lastHeight) return;
    lastWidth = width;
    lastHeight = height;
    camera.aspect = width / height;
    fitCamera();
    renderer.setSize(width, height, false);
  }

  function fitCamera(): void {
    const count = Math.max(1, instances.size);
    const span = (count - 1) * SEAT_SPACING_U + 2 * CAMERA_MARGIN_U;
    const vFov = THREE.MathUtils.degToRad(CAMERA_FOV);
    const hFov = 2 * Math.atan(Math.tan(vFov / 2) * camera.aspect);
    const distanceForWidth = span / 2 / Math.max(1e-3, Math.tan(hFov / 2));
    const distanceForHeight = CAMERA_FIT_HEIGHT_U / 2 / Math.tan(vFov / 2);
    const distance = Math.min(18, Math.max(4, Math.max(distanceForWidth, distanceForHeight)));
    camera.position.set(0, CAMERA_Y_U, distance);
    camera.lookAt(0, CAMERA_TARGET_Y_U, 0);
    camera.updateProjectionMatrix();
  }

  function removeInstance(instance: SeatInstance): void {
    instance.mixer?.stopAllAction();
    instance.root.removeFromParent();
    for (const material of instance.tintMaterials) material.dispose();
  }

  function createInstance(seat: FoodTruckSeat): SeatInstance | null {
    const template = templates.get(seat.chef) ?? templates.get('default');
    if (!template) return null;

    const root = new THREE.Group();
    root.name = `FoodTruckSeat_${seat.seatIndex}_${seat.chef}`;
    const rig = SkeletonUtils.clone(template);
    const tintMaterials = tintChefRig(
      rig,
      CHEF_SOURCES[seat.chef].coatMaterials,
      CHEF_VARIANT_HEX[seatVariant(seat.seatIndex)]
    );
    root.add(rig);

    const shadow = new THREE.Mesh(shadowGeometry, shadowMaterial);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.012;
    root.add(shadow);

    const clips = animationsByChef.get(seat.chef) ?? [];
    let mixer: THREE.AnimationMixer | null = null;
    if (clips.length > 0) {
      mixer = new THREE.AnimationMixer(rig);
      const clip = THREE.AnimationClip.findByName([...clips], 'idle') ?? clips[0];
      mixer.clipAction(clip).play();
      mixer.update(0.01);
    }

    stage.add(root);
    return { seatIndex: seat.seatIndex, chef: seat.chef, root, mixer, tintMaterials, phase: 0 };
  }

  function rebuildSeats(): void {
    if (disposed) return;
    const wanted = new Map<number, FoodTruckSeat>();
    for (const seat of seats) {
      if (!seat) continue;
      if (seat.seatIndex < 0 || seat.seatIndex > 3) continue;
      if (seat.chef !== 'default' && seat.chef !== 'glasses') continue;
      wanted.set(seat.seatIndex, seat);
    }

    for (const [seatIndex, instance] of [...instances]) {
      const seat = wanted.get(seatIndex);
      if (!seat || seat.chef !== instance.chef) {
        removeInstance(instance);
        instances.delete(seatIndex);
      }
    }

    for (const seat of wanted.values()) {
      if (instances.has(seat.seatIndex)) continue;
      const instance = createInstance(seat);
      if (instance) instances.set(seat.seatIndex, instance);
    }

    layoutSeats();
    if (renderer) {
      resizeIfNeeded();
      fitCamera();
    }
  }

  function layoutSeats(): void {
    const ordered = [...instances.values()].sort((a, b) => a.seatIndex - b.seatIndex);
    const count = ordered.length;
    const span = (count - 1) * SEAT_SPACING_U;
    ordered.forEach((instance, order) => {
      const x = count <= 1 ? 0 : order * SEAT_SPACING_U - span / 2;
      instance.root.position.set(x, 0, SEAT_Z_U);
      instance.root.rotation.set(0, 0, 0);
      instance.phase = instance.seatIndex * 1.7;
    });
  }

  function tick(nowMs: number): void {
    rafId = null;
    if (disposed) return;
    if (!container.isConnected) {
      dispose();
      return;
    }
    resizeIfNeeded();
    const dtSec =
      lastFrameMs === null ? 1 / 60 : Math.min(0.1, Math.max(0, (nowMs - lastFrameMs) / 1000));
    lastFrameMs = nowMs;
    const tSec = nowMs / 1000;

    for (const instance of instances.values()) {
      instance.mixer?.update(dtSec);
      const sway = Math.sin(tSec * 1.4 + instance.phase);
      instance.root.position.y = sway * 0.012;
      instance.root.rotation.z = sway * 0.014;
      instance.root.rotation.y = Math.sin(tSec * 0.6 + instance.phase) * 0.05;
    }

    renderer?.render(scene, camera);
    if (!container.classList.contains('is-live')) container.classList.add('is-live');
    rafId = requestAnimationFrame(tick);
  }

  async function loadTemplates(): Promise<void> {
    const loader = new GLTFLoader();
    const results = await Promise.allSettled([
      loader.loadAsync(CHEF_SOURCES.default.url),
      loader.loadAsync(CHEF_SOURCES.glasses.url),
      loader.loadAsync(PROPS_URL)
    ]);
    if (disposed) {
      for (const result of results) {
        if (result.status === 'fulfilled') disposeObject(result.value.scene);
      }
      return;
    }

    const chefIds: readonly ChefId[] = ['default', 'glasses'];
    for (let index = 0; index < chefIds.length; index++) {
      const result = results[index];
      if (result.status !== 'fulfilled') continue;
      const gltf: GLTF = result.value;
      const arrow = gltf.scene.getObjectByName('forward_arrow_gizmo');
      if (arrow) arrow.visible = false;
      normalizeChefRig(gltf.scene);
      templates.set(chefIds[index], gltf.scene);
      animationsByChef.set(chefIds[index], gltf.animations);
    }

    const propsResult = results[2];
    if (propsResult.status === 'fulfilled') {
      placeProps(stage, propsResult.value.scene);
      // The source scene is only used as a clone template; keep it for disposal.
      propsTemplate = propsResult.value.scene;
    }

    rebuildSeats();
    if (renderer && typeof requestAnimationFrame === 'function') rafId = requestAnimationFrame(tick);
  }

  function dispose(): void {
    if (disposed) return;
    disposed = true;
    if (rafId !== null) cancelAnimationFrame(rafId);
    rafId = null;
    resizeObserver?.disconnect();
    resizeObserver = null;

    for (const instance of instances.values()) removeInstance(instance);
    instances.clear();

    for (const template of templates.values()) disposeObject(template);
    templates.clear();
    animationsByChef.clear();

    if (propsTemplate) {
      disposeObject(propsTemplate);
      propsTemplate = null;
    }

    disposeObject(stage);
    scene.clear();
    shadowGeometry.dispose();
    shadowMaterial.dispose();
    lighting?.dispose();
    lighting = null;
    renderer?.dispose();
    renderer?.forceContextLoss();
    renderer = null;
    canvas?.remove();
    canvas = null;
    fallback.remove();
    container.classList.remove('is-live');
  }

  if (typeof ResizeObserver === 'function') {
    resizeObserver = new ResizeObserver(() => resizeIfNeeded());
    resizeObserver.observe(container);
  }

  void loadTemplates();
  return handle;
}
