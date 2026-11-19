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

    this.buildAnchors();
    this.ensureCentralLoops(true);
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
    for (const anchor of this.centralAnchors) {
      anchor.scale.setScalar(centralScale);
    }

    for (const cell of snapshot.cells) {
      const handle = this.cellAnchors.get(cell.cellId);
      if (!handle) continue;

      const allowFireLoop = this.includeStationFireLoops || !handle.isStationSurface;
      const shouldShowFire = allowFireLoop && cell.phase === 'burning' && cell.intensity01 > 0;

      if (shouldShowFire) {
        const scale = 0.65 + 0.35 * Math.min(1, Math.max(0, cell.intensity01));
        handle.anchor.scale.setScalar(scale);
        if (!handle.fireLoopActive) {
          this.applianceFx.startLoop(handle.anchor, { kind: 'StationFireLoop' });
          handle.fireLoopActive = true;
        }
      } else {
        handle.anchor.scale.setScalar(1);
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

    this.applianceFx.dispose();
    this.centralAnchors.length = 0;
    this.cellAnchors.clear();
    this.root.removeFromParent();
    this.root.clear();
  }

  // ---- internals ------------------------------------------------------------------------------

  private buildAnchors(): void {
    const pit = STORY52_CENTRAL_BURNER_HAZARD_DEV;
    const rowZs = [story52RowZ(4), story52RowZ(5)];
    for (let i = 0; i < rowZs.length; i += 1) {
      const anchor = new THREE.Group();
      anchor.name = `Story52CentralBurnerAnchor_${i + 1}`;
      anchor.position.set(pit.x, CENTRAL_PIT_ANCHOR_Y, rowZs[i]);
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
      this.root.add(anchor);
      this.cellAnchors.set(meta.id, {
        cellId: meta.id,
        isStationSurface,
        anchor,
        fireLoopActive: false,
        sprayLoopActive: false
      });
    }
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
}
