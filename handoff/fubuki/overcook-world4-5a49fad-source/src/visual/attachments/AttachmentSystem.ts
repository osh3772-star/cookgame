import * as THREE from 'three';
import type {
  ClipName,
  IAttachmentSystem,
  PropAnchorSpec,
  PropVisualState,
  QuatTuple,
  TrajectoryLaunchParams,
  Vec3Tuple
} from '../contracts-bridge';
import { TrajectorySystem, type TrajectoryLandingResult } from '../trajectories/TrajectorySystem';

export interface ManagedPropEntry {
  readonly propId: string;
  readonly spec: PropAnchorSpec;
  object3d: THREE.Object3D;
  state: PropVisualState;
  holderActorId: string | null;
  attachedSocket: 'hand_r_socket' | 'carry_socket' | null;
  worldSurfacePos: Vec3Tuple;
  worldQuat: QuatTuple;
  chopCount: number;
  isChopped: boolean;
  readonly choppedObject3d?: THREE.Object3D;
  readonly wholeObject3d: THREE.Object3D;
}

interface PropSnapshotItem {
  state: PropVisualState;
  holderActorId: string | null;
  attachedSocket: 'hand_r_socket' | 'carry_socket' | null;
  worldSurfacePos: Vec3Tuple;
  worldQuat: QuatTuple;
  chopCount: number;
  isChopped: boolean;
}

/**
 * Single owner of prop visual states (`world` | `held` | `trajectory`), socket alignment via
 * `gripAnchor`/`restAnchor` (zero magic offset hacks), whole->chopped mesh swap, and E7 cancellation
 * policy (Card T17, V04, V05, V07).
 */
export class AttachmentSystem implements IAttachmentSystem {
  private readonly props = new Map<string, ManagedPropEntry>();
  private readonly actorHeldProp = new Map<string, string>(); // carry_socket held item per chef
  private readonly socketRegistry = new Map<string, Record<'hand_r_socket' | 'carry_socket', THREE.Object3D>>();
  private readonly snapshots = new Map<string, Map<string, PropSnapshotItem>>();

  constructor(
    private readonly worldPropsRoot: THREE.Group,
    private readonly trajectorySystem: TrajectorySystem
  ) {}

  public registerActorSockets(
    actorId: string,
    sockets: Record<'hand_r_socket' | 'carry_socket', THREE.Object3D>
  ): void {
    this.socketRegistry.set(actorId, sockets);
  }

  public unregisterActor(actorId: string): void {
    const heldId = this.actorHeldProp.get(actorId);
    if (heldId) {
      const entry = this.props.get(heldId);
      if (entry) {
        const worldPos = new THREE.Vector3();
        entry.object3d.getWorldPosition(worldPos);
        this.releaseToWorld(heldId, [worldPos.x, 0, worldPos.z], [0, 0, 0, 1]);
      }
    }
    this.socketRegistry.delete(actorId);
    this.actorHeldProp.delete(actorId);
  }

  public registerProp(
    propId: string,
    spec: PropAnchorSpec,
    wholeMesh: THREE.Object3D,
    initialSurfacePos: Vec3Tuple,
    initialQuat: QuatTuple = [0, 0, 0, 1],
    choppedMesh?: THREE.Object3D
  ): void {
    wholeMesh.scale.set(1, 1, 1);
    if (choppedMesh) {
      choppedMesh.scale.set(1, 1, 1);
      choppedMesh.visible = false;
      this.worldPropsRoot.add(choppedMesh);
    }
    this.worldPropsRoot.add(wholeMesh);

    const entry: ManagedPropEntry = {
      propId,
      spec,
      object3d: wholeMesh,
      wholeObject3d: wholeMesh,
      choppedObject3d: choppedMesh,
      state: 'world',
      holderActorId: null,
      attachedSocket: null,
      worldSurfacePos: initialSurfacePos,
      worldQuat: initialQuat,
      chopCount: 0,
      isChopped: false
    };
    this.props.set(propId, entry);
    this.placeOnWorldSurface(entry, initialSurfacePos, initialQuat);
  }

  public getPropEntry(propId: string): ManagedPropEntry | undefined {
    return this.props.get(propId);
  }

  public getAllProps(): IterableIterator<ManagedPropEntry> {
    return this.props.values();
  }

  public getHeldPropId(actorId: string): string | null {
    return this.actorHeldProp.get(actorId) ?? null;
  }

  public getPropState(propId: string): PropVisualState {
    const entry = this.props.get(propId);
    if (!entry) throw new Error(`Unknown propId '${propId}'`);
    return entry.state;
  }

  public findNearestWorldProp(
    worldXZ: readonly [number, number],
    maxRadius = 1.35,
    excludeTools = true
  ): ManagedPropEntry | null {
    let best: ManagedPropEntry | null = null;
    let bestDist = maxRadius;

    for (const entry of this.props.values()) {
      if (entry.state !== 'world') continue;
      if (excludeTools && entry.spec.category === 'tool') continue;
      const dx = entry.worldSurfacePos[0] - worldXZ[0];
      const dz = entry.worldSurfacePos[2] - worldXZ[1];
      const d = Math.hypot(dx, dz);
      if (d <= bestDist) {
        bestDist = d;
        best = entry;
      }
    }
    return best;
  }

  public grip(
    actorId: string,
    propId: string,
    socketName: 'hand_r_socket' | 'carry_socket'
  ): void {
    const entry = this.props.get(propId);
    const actorSockets = this.socketRegistry.get(actorId);
    if (!entry || !actorSockets) return;

    // Prevent holding two carry props simultaneously
    if (socketName === 'carry_socket') {
      const prevHeld = this.actorHeldProp.get(actorId);
      if (prevHeld && prevHeld !== propId) {
        return;
      }
      this.actorHeldProp.set(actorId, propId);
    }

    if (entry.holderActorId && entry.holderActorId !== actorId) {
      this.actorHeldProp.delete(entry.holderActorId);
    }
    this.trajectorySystem.cancelFlightOnlyForReset(propId);

    const socketObj = actorSockets[socketName];
    socketObj.add(entry.object3d);

    // Align prop.gripAnchor with socket origin: T_local = inverse(T_gripAnchor)
    const gaPos = new THREE.Vector3(...entry.spec.gripAnchor.position);
    const gaQuat = new THREE.Quaternion(...entry.spec.gripAnchor.quaternion);
    const invQuat = gaQuat.clone().invert();
    const offsetPos = gaPos.clone().negate().applyQuaternion(invQuat);

    entry.object3d.position.copy(offsetPos);
    entry.object3d.quaternion.copy(invQuat);
    entry.object3d.scale.set(1, 1, 1);
    entry.object3d.updateMatrixWorld(true);

    entry.state = 'held';
    entry.holderActorId = actorId;
    entry.attachedSocket = socketName;
  }

  public releaseToWorld(
    propId: string,
    surfacePosition: Vec3Tuple,
    surfaceQuaternion: QuatTuple = [0, 0, 0, 1]
  ): void {
    const entry = this.props.get(propId);
    if (!entry) return;

    if (entry.holderActorId && this.actorHeldProp.get(entry.holderActorId) === propId) {
      this.actorHeldProp.delete(entry.holderActorId);
    }
    this.trajectorySystem.cancelFlightOnlyForReset(propId);

    this.worldPropsRoot.add(entry.object3d);
    entry.state = 'world';
    entry.holderActorId = null;
    entry.attachedSocket = null;
    entry.worldSurfacePos = surfacePosition;
    entry.worldQuat = surfaceQuaternion;
    this.placeOnWorldSurface(entry, surfacePosition, surfaceQuaternion);
  }

  public releaseToTrajectory(params: TrajectoryLaunchParams): void {
    const entry = this.props.get(params.propId);
    if (!entry) return;

    if (params.initialElapsedSec !== undefined && params.initialElapsedSec >= params.durationSec) {
      this.releaseToWorld(params.propId, params.targetPosition, params.targetQuaternion);
      return;
    }

    if (entry.holderActorId && this.actorHeldProp.get(entry.holderActorId) === params.propId) {
      this.actorHeldProp.delete(entry.holderActorId);
    }

    this.worldPropsRoot.add(entry.object3d);
    entry.state = 'trajectory';
    entry.holderActorId = null;
    entry.attachedSocket = null;
    entry.worldSurfacePos = params.targetPosition;
    entry.worldQuat = params.targetQuaternion;

    this.trajectorySystem.launch(params, entry.object3d, entry.spec.restAnchor.position);
  }

  /**
   * Processes landings returned by TrajectorySystem.update() -> transitions `trajectory` to `world`.
   */
  public finalizeTrajectoryLandings(landings: readonly TrajectoryLandingResult[]): void {
    for (const l of landings) {
      this.releaseToWorld(l.propId, l.landingSurfacePosition, l.landingQuaternion);
    }
  }

  /**
   * Swaps whole ingredient model to chopped variant at identical restAnchor (`B9.2`, `V05`).
   */
  public applyChopImpactAt(workPointPos: Vec3Tuple, swapsRequired = 3): {
    hitPropId: string | null;
    becameChopped: boolean;
  } {
    const target = this.findNearestWorldProp([workPointPos[0], workPointPos[2]], 0.55, true);
    if (!target) return { hitPropId: null, becameChopped: false };

    target.chopCount += 1;
    if (!target.isChopped && target.choppedObject3d && target.chopCount >= swapsRequired) {
      target.wholeObject3d.visible = false;
      target.choppedObject3d.visible = true;
      target.object3d = target.choppedObject3d;
      target.isChopped = true;
      this.worldPropsRoot.add(target.object3d);
      this.placeOnWorldSurface(target, target.worldSurfacePos, target.worldQuat);
      return { hitPropId: target.propId, becameChopped: true };
    }

    return { hitPropId: target.propId, becameChopped: false };
  }

  /**
   * Enforces exact E7 cancellation invariants:
   * - Pre-grip pickup cancel -> stays `world`
   * - Post-grip pickup cancel -> stays `held`
   * - Pre-release putdown/throw cancel -> stays `held`
   * - Post-release putdown cancel -> stays `world`
   * - Post-release throw cancel -> started `trajectory` keeps flying undisturbed!
   */
  public handleActionCancel(
    _actorId: string,
    _activeClip: ClipName,
    _gripOccurred: boolean,
    _releaseOccurred: boolean
  ): void {
    // Because AttachmentSystem mutates state strictly at the sub-frame `grip` or `release`
    // instant and ChefVisual invalidates unfired events of the cancelled `runId`,
    // existing state already satisfies all 5 E7 invariants without rollback!
  }

  public saveSnapshot(snapshotId: string): void {
    const snap = new Map<string, PropSnapshotItem>();
    for (const [id, entry] of this.props) {
      snap.set(id, {
        state: entry.state,
        holderActorId: entry.holderActorId,
        attachedSocket: entry.attachedSocket,
        worldSurfacePos: [...entry.worldSurfacePos],
        worldQuat: [...entry.worldQuat],
        chopCount: entry.chopCount,
        isChopped: entry.isChopped
      });
    }
    this.snapshots.set(snapshotId, snap);
  }

  public restoreSnapshot(snapshotId: string): void {
    const snap = this.snapshots.get(snapshotId);
    if (!snap) return;

    this.trajectorySystem.reset();
    this.actorHeldProp.clear();

    for (const [id, item] of snap) {
      const entry = this.props.get(id);
      if (!entry) continue;

      entry.chopCount = item.chopCount;
      entry.isChopped = item.isChopped;
      if (entry.choppedObject3d) {
        entry.wholeObject3d.visible = !item.isChopped;
        entry.choppedObject3d.visible = item.isChopped;
        entry.object3d = item.isChopped ? entry.choppedObject3d : entry.wholeObject3d;
      } else {
        entry.wholeObject3d.visible = true;
        entry.object3d = entry.wholeObject3d;
      }

      if (item.state === 'held' && item.holderActorId && item.attachedSocket) {
        this.grip(item.holderActorId, id, item.attachedSocket);
      } else {
        this.releaseToWorld(id, item.worldSurfacePos, item.worldQuat);
      }
    }
  }

  private placeOnWorldSurface(
    entry: ManagedPropEntry,
    surfacePos: Vec3Tuple,
    surfaceQuat: QuatTuple
  ): void {
    const restPos = new THREE.Vector3(...entry.spec.restAnchor.position);
    const sq = new THREE.Quaternion(...surfaceQuat);
    const rotatedRest = restPos.applyQuaternion(sq);
    entry.object3d.position.set(
      surfacePos[0] - rotatedRest.x,
      surfacePos[1] - rotatedRest.y,
      surfacePos[2] - rotatedRest.z
    );
    entry.object3d.quaternion.copy(sq);
    entry.object3d.scale.set(1, 1, 1);
    entry.object3d.updateMatrixWorld(true);
  }
}
