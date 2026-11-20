import * as THREE from 'three';
import type { KitchenDomainEvent, KitchenSimulation } from '../kitchen/kitchen-simulation';
import type { DispatchedActionEvent } from '../contracts-bridge';

type Impact = Omit<KitchenDomainEvent, 'type'> & { readonly type: 'PreparationImpact' };
export type KitchenPresentationEvent = KitchenDomainEvent | Impact;
export type KitchenCue = 'PreparationImpact' | 'ProcessWarning' | 'FoodRuined' | 'DishReturned' | 'WashCompleted';
export type SurfaceLook = 'ruined_food' | 'dirty_vessel' | 'clean_vessel';

export interface KitchenPresentationTarget {
  /** The Three.js work point, return shelf, sink surface or vessel-content anchor. */
  anchor(entityId: string, stationId?: string): THREE.Object3D | null;
  /** Re-skin the existing entity or its contents. Preserve its identity, parent and gameplay state. */
  setLook(entityId: string, look: SurfaceLook): void;
  /** Optional sound/UI extension for the single transition into the overcook warning. */
  warn?(entityId: string): void;
}

const durations: Record<KitchenCue, number> = {
  PreparationImpact: .27, ProcessWarning: .72, FoodRuined: 1.20, DishReturned: .36, WashCompleted: .56
};

function isCue(type: string): type is KitchenCue {
  return Object.prototype.hasOwnProperty.call(durations, type);
}

function record(payload: unknown): Record<string, unknown> {
  return payload && typeof payload === 'object' ? payload as Record<string, unknown> : {};
}

function effect(type: KitchenCue) {
  const root = new THREE.Group();
  root.name = type;
  const t = durations[type];
  const tracks: THREE.KeyframeTrack[] = [];
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.MeshBasicMaterial[] = [];
  function mesh(geometry: THREE.BufferGeometry, color: number) {
    const mat = new THREE.MeshBasicMaterial({color, transparent:true, depthWrite:false, toneMapped:false, side:THREE.DoubleSide});
    mats.push(mat); geos.push(geometry);
    const part = new THREE.Mesh(geometry, mat);
    part.name = 'part' + mats.length;
    root.add(part);
    tracks.push(new THREE.NumberKeyframeTrack(part.name + '.material.opacity', [0, t*.20, t*.70, t], [0,.96,.78,0]));
    return part;
  }
  function path(part: THREE.Object3D, values: number[]) {
    tracks.push(new THREE.VectorKeyframeTrack(part.name + '.position', [0,t*.4,t], values));
  }
  function size(part: THREE.Object3D, a: number, b: number, c: number) {
    tracks.push(new THREE.VectorKeyframeTrack(part.name + '.scale', [0,t*.4,t],
      [a,a,a,b,b,b,c,c,c]));
  }
  if (type === 'ProcessWarning') {
    const ring = mesh(new THREE.TorusGeometry(.143,.015,6,32), 0xffbf47);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = .08;
    size(ring,.55,1.25,1.9);
    const bar = mesh(new THREE.BoxGeometry(.038,.134,.038),0xffad37);
    path(bar,[0,.17,0, 0,.29,0, 0,.30,0]);
    const dot = mesh(new THREE.OctahedronGeometry(.025),0xffdb87);
    path(dot,[0,.068,0, 0,.188,0, 0,.198,0]);
  } else if (type === 'DishReturned') {
    for(let i=0;i<2;i++) {
      const ring = mesh(new THREE.TorusGeometry(.17+i*.045,.012,5,32),i?0xe9cda2:0xfcfaf3);
      ring.rotation.x = Math.PI/2;
      path(ring,[0,.09+i*.025,0, 0,.018+i*.008,0, 0,.026,0]);
      size(ring,.72,.97,1.55);
    }
  } else {
    const smoke = type === 'FoodRuined', rinse = type === 'WashCompleted';
    const count = smoke ? 5 : 7;
    for(let i=0;i<count;i++) {
      const angle=i*2.39996;
      const dx=Math.cos(angle), dz=Math.sin(angle);
      const radius = smoke ? .095 : .16+i%3*.04;
      const geo = smoke ? new THREE.IcosahedronGeometry(.074,1)
        : rinse ? new THREE.OctahedronGeometry(.03) : new THREE.BoxGeometry(.034,.019,.028);
      const color = smoke ? [0x655459,0x483e46,0x857877][i%3]
        : rinse ? [0x94e3ed,0xfffbed][i%2] : [0xdbbb87,0xb7c874,0xf0d3a8][i%3];
      const bit = mesh(geo,color);
      const midHeight = smoke ? .20 : rinse ? .13 : .16;
      const endHeight = smoke ? .45 + i * .022 : rinse ? .21 + i * .009 : .012;
      path(bit,[dx*.035,.022,dz*.035, dx*radius*.59,midHeight,dz*radius*.55,
        dx*radius+(smoke ? .06 : 0),endHeight,dz*radius]);
      size(bit,.35,smoke ? .91 : 1,smoke ? 1.56 : .26);
      bit.rotation.set(angle*.2,angle,.45);
    }
  }
  const clip=new THREE.AnimationClip(type,t,tracks);
  const mixer=new THREE.AnimationMixer(root);
  mixer.clipAction(clip).setLoop(THREE.LoopOnce,1).play();
  return {root, mixer, duration:t, age:0, dispose(){
    root.removeFromParent();
    mixer.stopAllAction();
    mixer.uncacheRoot(root);
    for(const g of geos) g.dispose();
    for(const m of mats) m.dispose();
  }};
}

/** One instance per simulation session. Dispatch committed events; tick from the host's existing clock. */
export class KitchenPresentationFx {
  private readonly seen = new Set<string>();
  private readonly active = new Set<ReturnType<typeof effect>>();
  private readonly pending = new Map<string, KitchenPresentationEvent>();
  private cursor = 0;
  constructor(private readonly target: KitchenPresentationTarget) {}

  /** Pump one simulation's append-only event list on the host tick, after scene anchors are updated. */
  consume(simulation: Pick<KitchenSimulation, 'getEventsSince'>): void {
    const fresh = simulation.getEventsSince(this.cursor);
    this.cursor += fresh.length;
    for (const ev of fresh) {
      if (isCue(ev.type)) this.pending.set(ev.eventId, ev);
    }
    for (const [id, event] of this.pending) {
      if (this.dispatch(event) !== 'missing_anchor') this.pending.delete(id);
    }
  }

  /** Use on the current W build, which emits a chop contact from the timeline, not from workOnBoard. */
  knifeContact(marker: DispatchedActionEvent, binding: {
    actorId: string; runId: number; ingredientId: string; stationId: string; simulationTick: number;
  }) {
    if (marker.actorId !== binding.actorId || marker.runId !== binding.runId ||
        marker.clipName !== 'chop' || marker.event.kind !== 'impact') return 'ignored';
    return this.dispatch({
      eventId: 'marker/' + marker.dedupeKey, type: 'PreparationImpact', actorId: marker.actorId,
      entityId: binding.ingredientId, simulationTick: binding.simulationTick, payload: {stationId: binding.stationId}
    }, marker.worldPosition);
  }

  dispatch(event: KitchenPresentationEvent, contactWorld?: readonly [number, number, number]):
    'played' | 'duplicate' | 'ignored' | 'missing_anchor' {
    if (!isCue(event.type) || !event.entityId) return 'ignored';
    if (this.seen.has(event.eventId)) return 'duplicate';
    const body=record(event.payload);
    const station=event.type==='WashCompleted' ? body.sinkStationId : body.stationId;
    const anchor=this.target.anchor(event.entityId, typeof station === 'string' ? station : undefined);
    if (!anchor) return 'missing_anchor';
    if (event.type==='DishReturned' && typeof body.dirty!=='boolean') return 'ignored';
    if (event.type==='FoodRuined') this.target.setLook(event.entityId,'ruined_food');
    if (event.type==='DishReturned') this.target.setLook(event.entityId,body.dirty?'dirty_vessel':'clean_vessel');
    if (event.type==='WashCompleted') this.target.setLook(event.entityId,'clean_vessel');
    if (event.type==='ProcessWarning') this.target.warn?.(event.entityId);
    const cue=effect(event.type);
    if (event.type === 'PreparationImpact' && contactWorld) {
      cue.root.position.copy(anchor.worldToLocal(new THREE.Vector3(...contactWorld)));
    }
    anchor.add(cue.root);
    this.active.add(cue);
    this.seen.add(event.eventId);
    return 'played';
  }

  update(dt: number): void {
    if (!Number.isFinite(dt) || dt<=0) return;
    for(const cue of this.active) {
      cue.age+=dt;
      if (cue.age>=cue.duration) {
        cue.dispose();
        this.active.delete(cue);
      } else cue.mixer.update(dt);
    }
  }
  dispose(): void {
    for(const cue of this.active) cue.dispose();
    this.active.clear();
    this.seen.clear();
    this.pending.clear();
    this.cursor = 0;
  }
}

