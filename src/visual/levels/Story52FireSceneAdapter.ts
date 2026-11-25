/**
 * Story 5-2 hot-air balloon fire scene adapter.
 *
 * Bridges {@link Story52FireSnapshot} to the Three.js scene graph using only
 * `THREE.Group` transform anchors and existing {@link KitchenApplianceFx}
 * loops (`StationFireLoop`, `ExtinguisherSpray`), with zero new procedural
 * meshes or materials. Dedicated burner geometry, floor vents, and 3D health
 * bars remain Fubuki asset deliverables listed in
 * {@link STORY52_FUBUKI_ASSET_HANDOFF_ITEMS}.
 */
import * as THREE from 'three';
import { KitchenApplianceFx } from '../fx/KitchenApplianceFx';
import {
  loadOc2Glb25Asset,
  OC2_GLB25_DECISIONS,
  type LoadedOc2Glb25Asset
} from './Oc2Glb25AssetLoader';
import {
  STORY52_CENTRAL_BURNER_HAZARD_DEV,
  STORY52_FIRE_HAZARD_CELLS_DEV,
  STORY52_FLOOR_TOP_Y_DEV,
  story52RowZ
} from './Story52KitchenLayout';
import type { Story52FireSnapshot } from './Story52FireRuntime';

export type Story52FireAdapterStatus = 'loading' | 'loaded' | 'failed' | 'disabled' | 'disposed';

export interface Story52FireSceneAdapterOptions {
  /**
   * Whether `counter_or_appliance` tiles should also spawn `StationFireLoop`
   * inside this adapter. Pass `false` when shared station FX already runs
   * `syncApplianceLoops`, while keeping `ExtinguisherSpray` and floor flames
   * active.
   */
  readonly includeStationFireLoops?: boolean;
  /**
   * Reserved camera-facing tilt (radians) for the pending Fubuki tile
   * health-bar asset. No procedural bar mesh is created here.
   */
  readonly healthBarTiltXRad?: number;
  /** Set `false` for headless runs without allocating Three.js FX loops. */
  readonly loadAssets?: boolean;
}

export interface Story52FubukiAssetHandoffItem {
  readonly id:
    | 'central_burner_pit_housing'
    | 'central_burner_twin_coils'
    | 'floor_flame_vent_grate'
    | 'fire_tile_health_bar_ui';
  readonly targetArea: string;
  readonly description: string;
  readonly fallbackBehavior: string;
}

export const STORY52_FUBUKI_ASSET_HANDOFF_ITEMS: readonly Story52FubukiAssetHandoffItem[] = [
  {
    id: 'central_burner_pit_housing',
    targetArea: 'Col 5, Rows 4..5 central pit',
    description: 'Hot-air balloon burner pit rim, refractory grate, and housing geometry.',
    fallbackBehavior: 'Only existing KitchenApplianceFx StationFireLoop anchors are placed at pit cells.'
  },
  {
    id: 'central_burner_twin_coils',
    targetArea: 'Col 5, Rows 4..5 burner nozzles',
    description: 'Twin balloon burner coil assemblies matching reference screenshots.',
    fallbackBehavior: 'Omitted (no procedural Three.js cylinders/tubes created).'
  },
  {
    id: 'floor_flame_vent_grate',
    targetArea: 'STORY52_FIRE_HAZARD_CELLS_DEV walkable_floor cells',
    description: 'Deck-level jet vent plates for East barrier and quadrant flame gates.',
    fallbackBehavior: 'Existing StationFireLoop activates on walkable floor tiles during active burning.'
  },
  {
    id: 'fire_tile_health_bar_ui',
    targetArea: 'Burning Story 5-2 tiles (world-space billboard above tile)',
    description: 'Extinguish progress gauge matching the existing overcooked fire meter style.',
    fallbackBehavior: 'ExtinguisherSpray FX plays while sprayed; suppression progress remains in snapshot state.'
  }
];

interface CellAnchorHandle {
  readonly cellId: string;
  readonly isStationSurface: boolean;
  readonly anchor: THREE.Group;
  readonly coreMesh: THREE.Mesh;
  readonly coreMaterial: THREE.MeshStandardMaterial;
  fireLoopActive: boolean;
  sprayLoopActive: boolean;
}

const FLOOR_FIRE_ANCHOR_Y = STORY52_FLOOR_TOP_Y_DEV + 0.04;
const STATION_FIRE_ANCHOR_Y = STORY52_FLOOR_TOP_Y_DEV + 0.84;
const CENTRAL_PIT_ANCHOR_Y = STORY52_FLOOR_TOP_Y_DEV + 0.08;
const DEFAULT_HEALTH_BAR_TILT_X_RAD = -Math.PI / 4;

export class Story52FireSceneAdapter {
  public readonly root: THREE.Group;
  public readonly includeStationFireLoops: boolean;
  public readonly healthBarTiltXRad: number;

  private readonly loadAssets: boolean;
  private readonly applianceFx = new KitchenApplianceFx();
  private readonly centralAnchors: THREE.Group[] = [];
  private readonly cellAnchors = new Map<string, CellAnchorHandle>();
  private readonly ownedGeometries: THREE.BufferGeometry[] = [];
  private readonly ownedMaterials: THREE.Material[] = [];
  private burnerHousingAsset: LoadedOc2Glb25Asset | null = null;
  private readonly burnerHousingInstances: THREE.Group[] = [];
  private managedAmbientLight: THREE.AmbientLight | null = null;
  private originalAmbientIntensity: number | null = null;

  private status: Story52FireAdapterStatus;
  private lastSnapshot: Story52FireSnapshot | null = null;
  private centralLoopsStarted = false;
  private lastElapsedSeconds: number | null = null;
  private disposed = false;

  public constructor(options: Story52FireSceneAdapterOptions = {}) {
    this.includeStationFireLoops = options.includeStationFireLoops ?? true;
    this.healthBarTiltXRad = options.healthBarTiltXRad ?? DEFAULT_HEALTH_BAR_TILT_X_RAD;
    this.loadAssets = options.loadAssets ?? true;

    this.root = new THREE.Group();
    this.root.name = 'Story52FireSceneAdapter';

    if (!this.loadAssets) {
      this.status = 'disabled';
      return;
    }

    this.buildBasketDeckAndSky();
    this.buildAnchors();
    this.ensureCentralLoops(true);
    void this.loadBurnerHousingGlb();
    this.status = 'loaded';
  }

  public getStatus(): Story52FireAdapterStatus {
    return this.status;
  }

  public getSnapshot(): Story52FireSnapshot | null {
    return this.lastSnapshot;
  }

  public mount(parent: THREE.Object3D): void {
    if (this.disposed) return;
    parent.add(this.root);
    this.tuneAmbientLight(parent);
  }

  public applySnapshot(snapshot: Story52FireSnapshot, dtSec = 0): void {
    if (this.disposed) return;
    this.lastSnapshot = snapshot;
    if (!this.loadAssets) return;

    this.ensureCentralLoops(snapshot.centralPitActive);
    const rawFlare = Number.isFinite(snapshot.centralBurner.flareIntensity)
      ? snapshot.centralBurner.flareIntensity
      : 1;
    const centralScale = 0.65 + 0.35 * Math.min(1.5, Math.max(0, rawFlare));
    // Emissive intensity for central burner pit flame cores (capped at 1.15 to prevent blowout)
    const pitEmissive = Math.min(1.15, Math.max(0.45, 0.65 + 0.35 * Math.min(1.2, rawFlare)));
    for (const anchor of this.centralAnchors) {
      anchor.scale.setScalar(centralScale);
      const core = anchor.getObjectByName(anchor.name.replace('Anchor', 'FlameCore')) as THREE.Mesh | undefined;
      if (core && core.material && (core.material as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
        (core.material as THREE.MeshStandardMaterial).emissiveIntensity = pitEmissive;
        core.visible = snapshot.centralPitActive;
      }
    }

    for (const cell of snapshot.cells) {
      const handle = this.cellAnchors.get(cell.cellId);
      if (!handle) continue;

      const allowFireLoop = this.includeStationFireLoops || !handle.isStationSurface;
      const shouldShowFire = allowFireLoop && cell.phase === 'burning' && cell.intensity01 > 0;

      if (shouldShowFire) {
        const scale = 0.65 + 0.35 * Math.min(1, Math.max(0, cell.intensity01));
        handle.anchor.scale.setScalar(scale);

        // Dynamically tune emissive with strict upper bound of 1.15 to avoid blinding white blowouts
        const cellEmissive = Math.min(
          1.15,
          Math.max(0.35, 0.45 + 0.55 * Math.min(1.0, cell.intensity01))
        );
        handle.coreMaterial.emissiveIntensity = cellEmissive;
        handle.coreMesh.visible = true;

        if (!handle.fireLoopActive) {
          this.applianceFx.startLoop(handle.anchor, { kind: 'StationFireLoop' });
          handle.fireLoopActive = true;
        }
      } else {
        handle.anchor.scale.setScalar(1);
        handle.coreMesh.visible = false;
        if (handle.fireLoopActive) {
          this.applianceFx.stopLoop(handle.anchor, 'StationFireLoop');
          handle.fireLoopActive = false;
        }
      }

      const shouldShowSpray = Boolean(cell.beingSprayed);
      if (shouldShowSpray && !handle.sprayLoopActive) {
        this.applianceFx.startLoop(handle.anchor, { kind: 'ExtinguisherSpray' });
        handle.sprayLoopActive = true;
      } else if (!shouldShowSpray && handle.sprayLoopActive) {
        this.applianceFx.stopLoop(handle.anchor, 'ExtinguisherSpray');
        handle.sprayLoopActive = false;
      }
    }

    if (Number.isFinite(dtSec) && dtSec > 0) {
      this.applianceFx.update(dtSec);
    }
  }

  /**
   * Advances active `KitchenApplianceFx` loops.
   *
   * Supports both calling conventions:
   * - `update(elapsedSeconds)`: monotonic elapsed time per the API contract.
   * - `update(dtSec, snapshot)`: per-frame delta + optional snapshot sync.
   */
  public update(dtSecOrElapsed: number, snapshot?: Story52FireSnapshot | null): void {
    if (this.disposed) return;

    if (snapshot !== undefined) {
      const dt = Number.isFinite(dtSecOrElapsed) ? Math.max(0, dtSecOrElapsed) : 0;
      if (snapshot !== null) {
        this.applySnapshot(snapshot, dt);
      } else if (this.loadAssets && dt > 0) {
        this.applianceFx.update(dt);
      }
      return;
    }

    if (!this.loadAssets) return;
    if (!Number.isFinite(dtSecOrElapsed)) return;

    if (this.lastElapsedSeconds === null || dtSecOrElapsed < this.lastElapsedSeconds) {
      this.lastElapsedSeconds = dtSecOrElapsed;
      return;
    }

    const dt = dtSecOrElapsed - this.lastElapsedSeconds;
    this.lastElapsedSeconds = dtSecOrElapsed;
    if (dt > 0) {
      this.applianceFx.update(dt);
    }
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.status = 'disposed';
    this.lastSnapshot = null;
    this.lastElapsedSeconds = null;
    this.centralLoopsStarted = false;

    // Restore ambient light intensity if tuned
    if (this.managedAmbientLight && this.originalAmbientIntensity !== null) {
      this.managedAmbientLight.intensity = this.originalAmbientIntensity;
      this.managedAmbientLight = null;
      this.originalAmbientIntensity = null;
    }

    for (const g of this.ownedGeometries) g.dispose();
    this.ownedGeometries.length = 0;
    for (const m of this.ownedMaterials) m.dispose();
    this.ownedMaterials.length = 0;

    this.applianceFx.dispose();
    for (const inst of this.burnerHousingInstances) inst.removeFromParent();
    this.burnerHousingInstances.length = 0;
    this.burnerHousingAsset?.dispose();
    this.burnerHousingAsset = null;
    this.centralAnchors.length = 0;
    this.cellAnchors.clear();
    this.root.removeFromParent();
    this.root.clear();
  }

  // ---- internals ------------------------------------------------------------------------------

  private tuneAmbientLight(parent: THREE.Object3D): void {
    let curr: THREE.Object3D | null = parent;
    while (curr) {
      for (const child of curr.children) {
        if ((child as THREE.AmbientLight).isAmbientLight) {
          const ambient = child as THREE.AmbientLight;
          if (this.managedAmbientLight !== ambient) {
            this.managedAmbientLight = ambient;
            this.originalAmbientIntensity = ambient.intensity;
            // Gently dim ambient light to 0.68 so flames contrast vividly against the balloon deck
            ambient.intensity = Math.max(0.45, Math.min(0.68, ambient.intensity * 0.72));
          }
          return;
        }
      }
      curr = curr.parent;
    }
  }

  private buildBasketDeckAndSky(): void {
    const deckGroup = new THREE.Group();
    deckGroup.name = 'Story52BalloonBasketStructure';

    // Sky/cloud horizon floor well below the floating basket so outside edges never show black void.
    const skyBedGeo = this.trackGeo(new THREE.PlaneGeometry(90, 70));
    const skyBedMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: 0x62a8db })
    );
    const skyBed = new THREE.Mesh(skyBedGeo, skyBedMat);
    skyBed.name = 'Story52SkyHorizonBed';
    skyBed.rotation.x = -Math.PI / 2;
    skyBed.position.set(0, -3.6, -2);
    deckGroup.add(skyBed);

    // Main wooden basket deck flush at Y=0 across [-3.85..3.85] x [-3.15..3.15] (+0.08m skirt under perimeter counters).
    const deckW = 7.86;
    const deckD = 6.46;
    const deckH = 0.28;
    const woodDeckGeo = this.trackGeo(new THREE.BoxGeometry(deckW, deckH, deckD));
    const woodDeckMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xb6824b,
        roughness: 0.86,
        metalness: 0.04,
        polygonOffset: true,
        polygonOffsetFactor: 1,
        polygonOffsetUnits: 1
      })
    );
    const woodDeck = new THREE.Mesh(woodDeckGeo, woodDeckMat);
    woodDeck.name = 'Story52MainBasketWoodDeck';
    woodDeck.position.set(0, STORY52_FLOOR_TOP_Y_DEV - deckH / 2 - 0.002, 0);
    woodDeck.receiveShadow = true;
    deckGroup.add(woodDeck);

    // Woven wicker outer basket hull strictly outside [-3.93..3.93] x [-3.23..3.23].
    const wickerMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x7a4a24, roughness: 0.9, metalness: 0.03 })
    );
    const trimMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x5c3618, roughness: 0.82, metalness: 0.08 })
    );
    const ropeMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xd6c29b, roughness: 0.92, metalness: 0 })
    );

    const northSouthRailGeo = this.trackGeo(new THREE.BoxGeometry(deckW + 0.32, 0.56, 0.22));
    const eastRailGeo = this.trackGeo(new THREE.BoxGeometry(0.22, 0.56, deckD + 0.32));
    const westSegmentGeo = this.trackGeo(new THREE.BoxGeometry(0.22, 0.56, 2.35));

    const northRail = new THREE.Mesh(northSouthRailGeo, wickerMat);
    northRail.position.set(0, 0.06, -deckD / 2 - 0.14);
    const southRail = new THREE.Mesh(northSouthRailGeo, wickerMat);
    southRail.position.set(0, 0.06, deckD / 2 + 0.14);
    const eastRail = new THREE.Mesh(eastRailGeo, wickerMat);
    eastRail.position.set(deckW / 2 + 0.14, 0.06, 0);
    // Leave West gap clear at Rows 4..5 (z ~ -1.05..0.35) for the outboard serving bay.
    const westNorthRail = new THREE.Mesh(westSegmentGeo, wickerMat);
    westNorthRail.position.set(-deckW / 2 - 0.14, 0.06, -2.18);
    const westSouthRail = new THREE.Mesh(westSegmentGeo, wickerMat);
    westSouthRail.position.set(-deckW / 2 - 0.14, 0.06, 2.18);
    deckGroup.add(northRail, southRail, eastRail, westNorthRail, westSouthRail);

    // Corner wicker posts & suspension ropes rising up toward the balloon envelope.
    const postGeo = this.trackGeo(new THREE.CylinderGeometry(0.11, 0.13, 0.85, 8));
    const ropeGeo = this.trackGeo(new THREE.CylinderGeometry(0.032, 0.032, 3.4, 6));
    const corners: readonly (readonly [number, number])[] = [
      [-deckW / 2 - 0.14, -deckD / 2 - 0.14],
      [deckW / 2 + 0.14, -deckD / 2 - 0.14],
      [-deckW / 2 - 0.14, deckD / 2 + 0.14],
      [deckW / 2 + 0.14, deckD / 2 + 0.14]
    ];
    for (const [cx, cz] of corners) {
      const post = new THREE.Mesh(postGeo, trimMat);
      post.position.set(cx, 0.18, cz);
      const rope = new THREE.Mesh(ropeGeo, ropeMat);
      rope.position.set(cx, 2.05, cz);
      deckGroup.add(post, rope);
    }

    this.root.add(deckGroup);
  }

  private buildAnchors(): void {
    const flameCoreGeo = this.trackGeo(new THREE.CylinderGeometry(0.04, 0.14, 0.32, 6));

    const pit = STORY52_CENTRAL_BURNER_HAZARD_DEV;
    const rowZs = [story52RowZ(4), story52RowZ(5)];
    for (let i = 0; i < rowZs.length; i += 1) {
      const anchor = new THREE.Group();
      anchor.name = `Story52CentralBurnerAnchor_${i + 1}`;
      anchor.position.set(pit.x, CENTRAL_PIT_ANCHOR_Y, rowZs[i]);

      const coreMat = this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xff3b00,
          emissive: 0xff6200,
          emissiveIntensity: 0.85,
          roughness: 0.2,
          metalness: 0,
          transparent: true,
          opacity: 0.85
        })
      );
      const coreMesh = new THREE.Mesh(flameCoreGeo, coreMat);
      coreMesh.position.y = 0.16;
      coreMesh.name = `Story52CentralBurnerFlameCore_${i + 1}`;
      anchor.add(coreMesh);

      this.root.add(anchor);
      this.centralAnchors.push(anchor);
    }

    for (const meta of STORY52_FIRE_HAZARD_CELLS_DEV) {
      const isStationSurface = meta.surfaceKind === 'counter_or_appliance';
      const anchor = new THREE.Group();
      anchor.name = `Story52FireAnchor_${meta.id}`;
      anchor.position.set(
        meta.x,
        isStationSurface ? STATION_FIRE_ANCHOR_Y : FLOOR_FIRE_ANCHOR_Y,
        meta.z
      );

      const coreMat = this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xff3b00,
          emissive: 0xff6200,
          emissiveIntensity: 0.65,
          roughness: 0.2,
          metalness: 0,
          transparent: true,
          opacity: 0.85
        })
      );
      const coreMesh = new THREE.Mesh(flameCoreGeo, coreMat);
      coreMesh.position.y = 0.16;
      coreMesh.visible = false;
      coreMesh.name = `Story52CellFlameCore_${meta.id}`;
      anchor.add(coreMesh);

      this.root.add(anchor);
      this.cellAnchors.set(meta.id, {
        cellId: meta.id,
        isStationSurface,
        anchor,
        coreMesh,
        coreMaterial: coreMat,
        fireLoopActive: false,
        sprayLoopActive: false
      });
    }
  }

  private trackGeo<T extends THREE.BufferGeometry>(geo: T): T {
    this.ownedGeometries.push(geo);
    return geo;
  }

  private trackMat<T extends THREE.Material>(mat: T): T {
    this.ownedMaterials.push(mat);
    return mat;
  }

  private ensureCentralLoops(active: boolean): void {
    if (!this.loadAssets) return;
    if (active && !this.centralLoopsStarted) {
      this.centralLoopsStarted = true;
      for (const anchor of this.centralAnchors) {
        this.applianceFx.startLoop(anchor, { kind: 'StationFireLoop' });
      }
    } else if (!active && this.centralLoopsStarted) {
      this.centralLoopsStarted = false;
      for (const anchor of this.centralAnchors) {
        this.applianceFx.stopLoop(anchor, 'StationFireLoop');
      }
    }
  }

  private async loadBurnerHousingGlb(): Promise<void> {
    const asset = await loadOc2Glb25Asset('s52-burner-housing-v01.glb');
    if (!asset) return;
    if (this.disposed) {
      asset.dispose();
      return;
    }
    this.burnerHousingAsset = asset;
    const pit = STORY52_CENTRAL_BURNER_HAZARD_DEV;
    for (const row of [4, 5] as const) {
      const housing = asset.create();
      if (!housing) continue;
      housing.name = `Story52CentralBurnerHousingGlb_${row}`;
      housing.position.set(pit.x, STORY52_FLOOR_TOP_Y_DEV, story52RowZ(row));
      housing.scale.setScalar(OC2_GLB25_DECISIONS.story52BurnerHousingScale);
      this.root.add(housing);
      this.burnerHousingInstances.push(housing);
    }
  }
}
