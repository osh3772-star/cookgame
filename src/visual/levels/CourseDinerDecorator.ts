/**
 * Renders exterior customer/diner 3D characters and seating outside kitchen walkable/room bounds.
 *
 * Grounded in:
 * - `handoff/fubuki/00_공통/오버쿡2_전체맵_손님_체크리스트_01_drive-2026-11-23.md`
 * - `handoff/fubuki/kevin/qa/설계_및_검수.md`, `W1/1/qa/설계_및_검수.md`, `W5/6/qa/설계_및_검수.md`
 * - `public/assets/diners/diner-manifest.json` (verified & cleaned via Blender 5.3 CLI)
 *
 * IMPORTANT: Fubuki's `*_zone_markers.glb` store reference-image projection coordinates rather than
 * game-world coordinates. All coordinates in `COURSE_DINER_PLACEMENTS_DEV` are world-space `_DEV`
 * placements guaranteed strictly outside each level's walkable/room bounds.
 */
import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';

export type DinerModelId =
  | 'seated-caramel-v14'
  | 'kevin-common-seated-v01'
  | 'kevin-red-armchair-v01'
  | 'alien-diner-green-v33'
  | 'alien-diner-purple-v33'
  | 'alien-chair-v33'
  | 'wizard-bench-diner-v01'
  | 'wizard-bench-support-v01'
  | 'miner-visitor-v01'
  | 'miner-wood-bench-v01'
  | 'flotation-tube-visitor-v01'
  | 'urban-red-table-visitors-v01'
  | 'gondola-seats-v01'
  | 'surf-blue-lounger-v01'
  | 'surf-reclined-visitor-v01';

export type DinerMotionKind = 'idle' | 'float' | 'static';

export interface DinerPlacementSpec {
  readonly modelId: DinerModelId;
  readonly position: readonly [number, number, number];
  readonly rotationY: number;
  readonly scale?: number;
  /** Offset added after placing model's bottom at `position[1]`, useful when pairing seated actor with raised seat/lounger. */
  readonly extraY?: number;
  readonly addProceduralSeatStool?: boolean;
  readonly motion?: DinerMotionKind;
  readonly seatColorHex?: number;
}

export type DinerCourseKey =
  | 'story11'
  | 'story12'
  | 'story13'
  | 'story21'
  | 'story22'
  | 'story23'
  | 'story24'
  | 'story25'
  | 'story26'
  | 'story31'
  | 'story32'
  | 'story34'
  | 'story35'
  | 'story36'
  | 'story41'
  | 'story45'
  | 'story46'
  | 'story51'
  | 'story52'
  | 'story53'
  | 'story54'
  | 'story55'
  | 'story56'
  | 'story64'
  | 'story65'
  | 'kevin1'
  | 'kevin2'
  | 'kevin3'
  | 'kevin4'
  | 'kevin5'
  | 'kevin6'
  | 'kevin7'
  | 'kevin8'
  | 'surf34'
  | 'surfKevin1';

/** Ground Y offset measured by Blender 5.3 CLI so vertex minY lands flush on local y=0 before extraY. */
export const DINER_GROUND_OFFSET_Y: Readonly<Record<DinerModelId, number>> = {
  'seated-caramel-v14': -0.003,
  'kevin-common-seated-v01': -0.003,
  'kevin-red-armchair-v01': 0.0,
  'alien-diner-green-v33': 0.0, // Already posed at seat height 0.205m to match alien-chair-v33
  'alien-diner-purple-v33': 0.0, // Already posed at seat height 0.205m to match alien-chair-v33
  'alien-chair-v33': -0.0005,
  'wizard-bench-diner-v01': -0.002,
  'wizard-bench-support-v01': 0.0,
  'miner-visitor-v01': -0.002,
  'miner-wood-bench-v01': 0.0064,
  'flotation-tube-visitor-v01': 0.039,
  'urban-red-table-visitors-v01': -0.002,
  'gondola-seats-v01': -0.053,
  'surf-blue-lounger-v01': 0.1083,
  'surf-reclined-visitor-v01': 0.1083, // Shares +0.1083 lift with paired surf-blue-lounger-v01
};

export const DINER_MODEL_URLS: Readonly<Record<DinerModelId, string>> = {
  'seated-caramel-v14': '/assets/diners/seated-caramel-v14.glb',
  'kevin-common-seated-v01': '/assets/diners/kevin-common-seated-v01.glb',
  'kevin-red-armchair-v01': '/assets/diners/kevin-red-armchair-v01.glb',
  'alien-diner-green-v33': '/assets/diners/alien-diner-green-v33.glb',
  'alien-diner-purple-v33': '/assets/diners/alien-diner-purple-v33.glb',
  'alien-chair-v33': '/assets/diners/alien-chair-v33.glb',
  'wizard-bench-diner-v01': '/assets/diners/wizard-bench-diner-v01.glb',
  'wizard-bench-support-v01': '/assets/diners/wizard-bench-support-v01.glb',
  'miner-visitor-v01': '/assets/diners/miner-visitor-v01.glb',
  'miner-wood-bench-v01': '/assets/diners/miner-wood-bench-v01.glb',
  'flotation-tube-visitor-v01': '/assets/diners/flotation-tube-visitor-v01.glb',
  'urban-red-table-visitors-v01': '/assets/diners/urban-red-table-visitors-v01.glb',
  'gondola-seats-v01': '/assets/diners/gondola-seats-v01.glb',
  'surf-blue-lounger-v01': '/assets/diners/surf-blue-lounger-v01.glb',
  'surf-reclined-visitor-v01': '/assets/diners/surf-reclined-visitor-v01.glb',
};

function makeKevinPair(zNorth: number): readonly DinerPlacementSpec[] {
  return [
    { modelId: 'kevin-red-armchair-v01', position: [-2.1, 0, zNorth], rotationY: 0, motion: 'static' },
    { modelId: 'kevin-common-seated-v01', position: [-2.1, 0, zNorth], rotationY: 0, motion: 'idle' },
    { modelId: 'kevin-red-armchair-v01', position: [2.1, 0, zNorth], rotationY: 0, motion: 'static' },
    { modelId: 'kevin-common-seated-v01', position: [2.1, 0, zNorth], rotationY: 0, motion: 'idle' },
  ];
}

function makeAlienPair(
  x: number,
  y: number,
  z: number,
  rotationY: number,
  dinerId: 'alien-diner-green-v33' | 'alien-diner-purple-v33'
): readonly DinerPlacementSpec[] {
  return [
    { modelId: 'alien-chair-v33', position: [x, y, z], rotationY, motion: 'static' },
    { modelId: dinerId, position: [x, y, z], rotationY, motion: 'idle' },
  ];
}

function makeWizardBench(
  x: number,
  y: number,
  z: number,
  rotationY: number
): readonly DinerPlacementSpec[] {
  return [
    { modelId: 'wizard-bench-support-v01', position: [x, y, z], rotationY, motion: 'static' },
    { modelId: 'wizard-bench-diner-v01', position: [x, y, z], rotationY, extraY: 0.14, motion: 'idle' },
  ];
}

function makeSurfLoungerPair(
  x: number,
  y: number,
  z: number,
  rotationY: number
): readonly DinerPlacementSpec[] {
  return [
    { modelId: 'surf-blue-lounger-v01', position: [x, y, z], rotationY, motion: 'static' },
    { modelId: 'surf-reclined-visitor-v01', position: [x, y, z], rotationY, motion: 'idle' },
  ];
}

/**
 * Exterior customer placements strictly outside playable room/movement envelopes (`_DEV` world coords).
 */
export const COURSE_DINER_PLACEMENTS_DEV: Readonly<Record<DinerCourseKey, readonly DinerPlacementSpec[]>> = {
  // W1 Urban Sushi / Restaurant (halfX: 3.9, halfZ: 3.5 -> outside |x|>4.8 or |z|>4.6)
  story11: [
    { modelId: 'seated-caramel-v14', position: [-5.1, 0, -1.6], rotationY: Math.PI / 2, addProceduralSeatStool: true, motion: 'idle', seatColorHex: 0x8b2635 },
    { modelId: 'seated-caramel-v14', position: [5.1, 0, 1.4], rotationY: -Math.PI / 2, addProceduralSeatStool: true, motion: 'idle', seatColorHex: 0x1d4e89 },
  ],
  story12: [
    { modelId: 'seated-caramel-v14', position: [-5.1, 0, -2.1], rotationY: Math.PI / 2, addProceduralSeatStool: true, motion: 'idle', seatColorHex: 0x2a6f4e },
    { modelId: 'seated-caramel-v14', position: [5.1, 0, -2.1], rotationY: -Math.PI / 2, addProceduralSeatStool: true, motion: 'idle', seatColorHex: 0x9b5a22 },
  ],
  story13: [
    // Seated right beside Story13KitchenVisual external tables at x = +-5.5
    { modelId: 'seated-caramel-v14', position: [-5.1, 0, 0.0], rotationY: Math.PI / 2, addProceduralSeatStool: true, motion: 'idle', seatColorHex: 0x6b2d5c },
    { modelId: 'seated-caramel-v14', position: [5.1, 0, 0.0], rotationY: -Math.PI / 2, addProceduralSeatStool: true, motion: 'idle', seatColorHex: 0x1e5c6b },
  ],

  // W2 River / Sky / Mine
  story21: [
    { modelId: 'flotation-tube-visitor-v01', position: [-5.4, -0.28, -1.6], rotationY: Math.PI / 3, motion: 'float' },
    { modelId: 'flotation-tube-visitor-v01', position: [5.4, -0.28, 1.5], rotationY: -Math.PI / 3, motion: 'float' },
  ],
  story22: [
    { modelId: 'seated-caramel-v14', position: [-6.45, -0.08, 1.6], rotationY: Math.PI / 2, addProceduralSeatStool: true, motion: 'idle', seatColorHex: 0x3b6998 },
    { modelId: 'seated-caramel-v14', position: [5.85, -0.08, 1.6], rotationY: -Math.PI / 2, addProceduralSeatStool: true, motion: 'idle', seatColorHex: 0x8b4c24 },
  ],
  story23: [
    { modelId: 'seated-caramel-v14', position: [-1.15, -0.05, 3.35], rotationY: Math.PI, addProceduralSeatStool: true, motion: 'idle', seatColorHex: 0xa1382d },
    { modelId: 'seated-caramel-v14', position: [1.15, -0.05, 3.35], rotationY: Math.PI, addProceduralSeatStool: true, motion: 'idle', seatColorHex: 0x2c6e85 },
  ],
  story24: [
    { modelId: 'miner-wood-bench-v01', position: [-5.5, 0.0, -0.5], rotationY: Math.PI / 2, motion: 'static' },
    { modelId: 'miner-visitor-v01', position: [5.5, 0.0, 0.8], rotationY: -Math.PI / 2, motion: 'idle' },
  ],
  story25: [
    { modelId: 'miner-wood-bench-v01', position: [-2.2, 0.08, -4.15], rotationY: 0, motion: 'static' },
    { modelId: 'miner-visitor-v01', position: [2.2, 0.08, -4.15], rotationY: 0, motion: 'idle' },
  ],
  story26: [
    { modelId: 'miner-wood-bench-v01', position: [-3.8, 0.08, -4.45], rotationY: 0, motion: 'static' },
    { modelId: 'miner-visitor-v01', position: [4.2, 0.08, -4.45], rotationY: 0, motion: 'idle' },
  ],

  // W3 Castle Wizards & Rapids
  story31: [
    ...makeWizardBench(-4.6, 0.25, -5.45, 0),
    ...makeWizardBench(4.6, 0.25, -5.45, 0),
  ],
  story32: [
    ...makeWizardBench(-3.2, 0.2, -4.15, 0),
    ...makeWizardBench(3.2, 0.2, -4.15, 0),
  ],
  story34: [
    ...makeWizardBench(6.8, 0.2, -0.8, -Math.PI / 2),
    ...makeWizardBench(-6.8, 0.2, -0.8, Math.PI / 2),
  ],
  story35: [
    { modelId: 'flotation-tube-visitor-v01', position: [-4.5, -0.28, -5.45], rotationY: 0.35, motion: 'float' },
    { modelId: 'flotation-tube-visitor-v01', position: [4.5, -0.28, -5.45], rotationY: -0.35, motion: 'float' },
  ],
  story36: [
    // Outside [-6..9.1] x [-5.25..5.25] river & cave bounds
    { modelId: 'flotation-tube-visitor-v01', position: [-2.4, -0.32, 6.45], rotationY: Math.PI, motion: 'float' },
    { modelId: 'flotation-tube-visitor-v01', position: [4.8, -0.32, -6.45], rotationY: 0, motion: 'float' },
  ],

  // W4 Urban Traffic / Neon / Mines
  story41: [
    { modelId: 'urban-red-table-visitors-v01', position: [-3.2, 0.05, -8.55], rotationY: 0, scale: 0.9, motion: 'idle' },
  ],
  story45: [
    { modelId: 'urban-red-table-visitors-v01', position: [0.0, 0.05, -5.55], rotationY: 0, scale: 0.88, motion: 'idle' },
  ],
  story46: [
    { modelId: 'miner-wood-bench-v01', position: [-2.8, 0.08, -4.05], rotationY: 0, motion: 'static' },
    { modelId: 'miner-visitor-v01', position: [2.8, 0.08, -4.05], rotationY: 0, motion: 'idle' },
  ],

  // W5 Canal / Balloon / Mine / Magic / Aliens
  story51: [
    { modelId: 'seated-caramel-v14', position: [-4.6, 0.0, -4.15], rotationY: 0, addProceduralSeatStool: true, motion: 'idle', seatColorHex: 0x3f6a8a },
    { modelId: 'seated-caramel-v14', position: [4.6, 0.0, -4.15], rotationY: 0, addProceduralSeatStool: true, motion: 'idle', seatColorHex: 0x8a483f },
  ],
  story52: [
    { modelId: 'seated-caramel-v14', position: [-5.65, 0.0, -1.6], rotationY: Math.PI / 2, addProceduralSeatStool: true, motion: 'idle', seatColorHex: 0x9c6d27 },
    { modelId: 'seated-caramel-v14', position: [5.35, 0.0, -1.6], rotationY: -Math.PI / 2, addProceduralSeatStool: true, motion: 'idle', seatColorHex: 0x2d6b66 },
  ],
  story53: [
    { modelId: 'miner-wood-bench-v01', position: [7.45, 0.08, -1.2], rotationY: -Math.PI / 2, motion: 'static' },
    { modelId: 'miner-visitor-v01', position: [7.45, 0.08, 1.4], rotationY: -Math.PI / 2, motion: 'idle' },
  ],
  story54: [
    ...makeWizardBench(-2.6, 0.0, -5.4, 0),
    ...makeWizardBench(2.6, 0.0, -5.4, 0),
  ],
  story55: [
    ...makeWizardBench(-2.6, 0.0, -5.4, 0),
    ...makeWizardBench(2.6, 0.0, -5.4, 0),
  ],
  story56: [
    ...makeAlienPair(7.45, 0.0, -1.5, -Math.PI / 2, 'alien-diner-green-v33'),
    ...makeAlienPair(7.45, 0.0, 1.5, -Math.PI / 2, 'alien-diner-purple-v33'),
  ],

  // W6 Castle Gondola & Space Aliens
  story64: [
    { modelId: 'gondola-seats-v01', position: [0.0, 0.05, -5.7], rotationY: 0, motion: 'idle' },
  ],
  story65: [
    ...makeAlienPair(-2.2, 0.0, -5.45, 0, 'alien-diner-purple-v33'),
    ...makeAlienPair(2.2, 0.0, -5.45, 0, 'alien-diner-green-v33'),
  ],

  // Kevin 1..8 common lounge spectators outside north wall (ROOM_BOUNDS.minZ - 1.35)
  kevin1: makeKevinPair(-5.55),
  kevin2: makeKevinPair(-5.55),
  kevin3: makeKevinPair(-5.55),
  kevin4: makeKevinPair(-5.55),
  kevin5: makeKevinPair(-6.25),
  kevin6: makeKevinPair(-5.9),
  kevin7: makeKevinPair(-5.55),
  kevin8: makeKevinPair(-5.9),

  // Surf 'n' Turf beaches & pool platform
  surf34: [
    ...makeSurfLoungerPair(6.35, 0.0, 0.9, -Math.PI / 2),
    ...makeSurfLoungerPair(-6.35, 0.0, -0.9, Math.PI / 2),
  ],
  surfKevin1: [
    ...makeSurfLoungerPair(5.75, 0.0, 0.8, -Math.PI / 2),
    ...makeSurfLoungerPair(-5.75, 0.0, -0.8, Math.PI / 2),
  ],
};

interface ActiveDinerEntry {
  readonly spec: DinerPlacementSpec;
  readonly holder: THREE.Group;
  readonly baseY: number;
  readonly baseRotY: number;
  readonly phase: number;
  modelRoot: THREE.Object3D | null;
  mixer: THREE.AnimationMixer | null;
}

/**
 * Shared GLTF cache across decorator lifetime so switching between courses reuses loaded assets
 * without redundant network fetches. Skipped cleanly in headless Node/Vitest environments.
 */
export class CourseDinerDecorator {
  public readonly root = new THREE.Group();
  private activeCourseKey: DinerCourseKey | null = null;
  private activeEntries: ActiveDinerEntry[] = [];
  private disposed = false;
  private gltfCache = new Map<DinerModelId, Promise<GLTF | null>>();
  private loader: GLTFLoader | null = null;
  private readonly ownedGeos: THREE.BufferGeometry[] = [];
  private readonly ownedMats: THREE.Material[] = [];

  constructor() {
    this.root.name = 'CourseDinerDecoratorRoot';
  }

  public getActiveCourseKey(): DinerCourseKey | null {
    return this.activeCourseKey;
  }

  public getActiveDinerCount(): number {
    return this.activeEntries.length;
  }

  public setActiveCourse(courseKey: DinerCourseKey | null): void {
    if (this.disposed) return;
    if (courseKey === this.activeCourseKey) return;
    this.clearActiveCourse();
    this.activeCourseKey = courseKey;
    if (!courseKey) return;

    const specs = COURSE_DINER_PLACEMENTS_DEV[courseKey];
    if (!specs || specs.length === 0) return;

    specs.forEach((spec, index) => {
      const holder = new THREE.Group();
      holder.name = `course_diner_${courseKey}_${index}_${spec.modelId}`;
      const [px, py, pz] = spec.position;
      holder.position.set(px, py, pz);
      holder.rotation.y = spec.rotationY;

      if (spec.addProceduralSeatStool) {
        this.attachSeatStool(holder, spec.seatColorHex ?? 0x5c3d2e);
      }

      this.root.add(holder);
      const entry: ActiveDinerEntry = {
        spec,
        holder,
        baseY: py,
        baseRotY: spec.rotationY,
        phase: index * 1.37,
        modelRoot: null,
        mixer: null,
      };
      this.activeEntries.push(entry);
      void this.mountDinerGlb(courseKey, entry);
    });
  }

  public update(simulationSeconds: number, dtSeconds = 1 / 60): void {
    if (this.disposed || this.activeEntries.length === 0) return;
    const clampedDt = Number.isFinite(dtSeconds) ? Math.min(0.1, Math.max(0, dtSeconds)) : 1 / 60;
    const t = Number.isFinite(simulationSeconds) ? simulationSeconds : 0;

    for (const entry of this.activeEntries) {
      if (entry.mixer) {
        entry.mixer.update(clampedDt);
      }
      const motion = entry.spec.motion ?? 'idle';
      if (motion === 'float') {
        entry.holder.position.y = entry.baseY + Math.sin(t * 1.9 + entry.phase) * 0.045;
        entry.holder.rotation.y = entry.baseRotY + Math.sin(t * 0.8 + entry.phase) * 0.08;
      } else if (motion === 'idle' && !entry.mixer && entry.modelRoot) {
        const breath = Math.sin(t * 2.1 + entry.phase) * 0.015;
        entry.modelRoot.rotation.y = breath * 2.2;
      }
    }
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.clearActiveCourse();
    this.gltfCache.clear();
    this.root.removeFromParent();
  }

  private clearActiveCourse(): void {
    for (const entry of this.activeEntries) {
      entry.mixer?.stopAllAction();
      entry.mixer = null;
      entry.holder.removeFromParent();
      entry.holder.clear();
      // NB: the cloned GLB subtree is intentionally NOT disposed here — SkeletonUtils.clone shares geometry/material with the cached gltfCache original, so disposing it would break later courses reusing the same modelId.
    }
    this.activeEntries = [];
    for (const geo of this.ownedGeos) geo.dispose();
    this.ownedGeos.length = 0;
    for (const mat of this.ownedMats) mat.dispose();
    this.ownedMats.length = 0;
  }

  private attachSeatStool(holder: THREE.Group, cushionColorHex: number): void {
    const legGeo = new THREE.CylinderGeometry(0.16, 0.2, 0.2, 12);
    const padGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.08, 16);
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x5c3c24, roughness: 0.78 });
    const cushionMat = new THREE.MeshStandardMaterial({ color: cushionColorHex, roughness: 0.65 });
    this.ownedGeos.push(legGeo, padGeo);
    this.ownedMats.push(woodMat, cushionMat);

    const leg = new THREE.Mesh(legGeo, woodMat);
    leg.position.set(0, 0.1, -0.02);
    leg.castShadow = true;
    leg.receiveShadow = true;

    const cushion = new THREE.Mesh(padGeo, cushionMat);
    cushion.position.set(0, 0.22, -0.02);
    cushion.castShadow = true;
    cushion.receiveShadow = true;

    holder.add(leg, cushion);
  }

  private loadModel(modelId: DinerModelId): Promise<GLTF | null> {
    const existing = this.gltfCache.get(modelId);
    if (existing) return existing;

    // Headless Node / Vitest guard (matches Oc2Glb25AssetLoader pattern)
    if (typeof window === 'undefined' || typeof fetch !== 'function') {
      const resolved = Promise.resolve(null);
      this.gltfCache.set(modelId, resolved);
      return resolved;
    }

    if (!this.loader) {
      this.loader = new GLTFLoader();
    }
    const url = DINER_MODEL_URLS[modelId];
    const promise = this.loader
      .loadAsync(url)
      .then((gltf) => gltf)
      .catch(() => null);
    this.gltfCache.set(modelId, promise);
    return promise;
  }

  private async mountDinerGlb(courseKey: DinerCourseKey, entry: ActiveDinerEntry): Promise<void> {
    const gltf = await this.loadModel(entry.spec.modelId);
    if (!gltf || this.disposed || this.activeCourseKey !== courseKey) return;

    const cloned = SkeletonUtils.clone(gltf.scene);
    const scale = entry.spec.scale ?? 1.0;
    cloned.scale.setScalar(scale);
    const groundY = DINER_GROUND_OFFSET_Y[entry.spec.modelId] ?? 0;
    const extraY = entry.spec.extraY ?? 0;
    cloned.position.y = groundY * scale + extraY;

    cloned.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        // Extra belt-and-suspenders guard in case an orphan widget ever exists
        if (/^Icosphere/i.test(obj.name)) {
          obj.visible = false;
          return;
        }
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
    });

    entry.holder.add(cloned);
    entry.modelRoot = cloned;

    if (gltf.animations && gltf.animations.length > 0 && entry.spec.motion !== 'static') {
      const mixer = new THREE.AnimationMixer(cloned);
      const clip = gltf.animations.find((a) => /idle/i.test(a.name)) ?? gltf.animations[0];
      if (clip) {
        const action = mixer.clipAction(clip);
        action.play();
        action.time = (entry.phase % Math.max(0.5, clip.duration || 1)) * 0.5;
      }
      entry.mixer = mixer;
    }
  }
}
