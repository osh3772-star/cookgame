import * as THREE from 'three';
import type { FxDeterministicSnapshot, FxEmitRequest, FxKind, IFxSystem, QualityTier, Vec3Tuple } from '../../../contracts/runtime-contract';
import presets from '../../../data/fx-presets.json';

type Preset = typeof presets.effects[FxKind];
const kinds = Object.keys(presets.effects) as FxKind[];
const UP: Vec3Tuple = [0, 1, 0];

function random(seed: number, event: number, particle: number, channel: number): number {
  let n = seed ^ Math.imul(event + 1, 2654435761) ^ Math.imul(particle + 1, 1597334677) ^ channel;
  n = Math.imul(n ^ (n >>> 16), 0x21f0aaad);
  n = Math.imul(n ^ (n >>> 15), 0x735a2d97);
  return ((n ^ (n >>> 15)) >>> 0) / 4294967296;
}

function makeShape(kind: FxKind): THREE.BufferGeometry {
  if (kind === 'landing_impact') return new THREE.RingGeometry(.39, .50, 24).rotateX(-Math.PI / 2);
  if (kind === 'chop_chips') return new THREE.TetrahedronGeometry(.5);
  return new THREE.IcosahedronGeometry(.5, 1);
}

class ParticleBatch {
  readonly mesh: THREE.InstancedMesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly alpha: THREE.InstancedBufferAttribute;
  private readonly transform = new THREE.Object3D();
  private readonly slots;
  private cursor = 0;
  private limit: number;

  constructor(private readonly kind: FxKind, private readonly preset: Preset) {
    this.limit = preset.capacity.high;
    this.slots = Array.from({length: this.limit}, () => ({
      born: -Infinity, size: 1, spin: 0, offset: new THREE.Vector3(), velocity: new THREE.Vector3()
    }));
    const geometry = makeShape(kind);
    this.alpha = new THREE.InstancedBufferAttribute(new Float32Array(this.limit), 1)
      .setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('alpha', this.alpha);
    const material = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      uniforms: { tint: { value: new THREE.Color(preset.color) } },
      vertexShader: `
        attribute float alpha;
        varying float vAlpha;
        void main() {
          vAlpha = alpha;
          gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.);
        }`,
      fragmentShader: `
        uniform vec3 tint;
        varying float vAlpha;
        void main() {
          gl_FragColor = vec4(tint, vAlpha);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
    });
    this.mesh = new THREE.InstancedMesh(geometry, material, this.limit);
    this.mesh.name = kind;
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  }

  add(request: FxEmitRequest, time: number, seed: number, event: number): void {
    const intensity = THREE.MathUtils.clamp(request.intensity ?? 1, 0, 2);
    const count = Math.min(this.limit, Math.round(intensity * this.preset.count));
    const direction = request.worldDirection ?? UP;
    for (let i = 0; i < count; i++) {
      const slot = this.slots[this.cursor];
      this.cursor = (this.cursor + 1) % this.limit;
      const angle = random(seed,event,i,1) * Math.PI * 2;
      const radius = random(seed,event,i,2) * this.preset.spread;
      const r = random(seed,event,i,3);
      slot.born = time;
      slot.size = this.preset.diameter * (.78 + r * .42);
      slot.spin = angle;
      slot.offset.fromArray(request.worldPosition);
      if (this.kind === 'landing_impact') slot.offset.y += .006;
      slot.velocity.set(Math.cos(angle)*radius, this.preset.rise * (.8+r*.4), Math.sin(angle)*radius);
      if (this.kind === 'throw_trail') {
        slot.offset.x -= direction[0]*.055*i;
        slot.offset.y -= direction[1]*.055*i;
        slot.offset.z -= direction[2]*.055*i;
      }
    }
  }

  draw(time: number): void {
    let visible = 0;
    for (let i=0; i<this.limit; i++) {
      const s = this.slots[i];
      const age = time - s.born, u = age / this.preset.lifeSec;
      if (u < 0 || u >= 1) continue;
      const o = this.transform;
      o.position.copy(s.offset).addScaledVector(s.velocity,age);
      o.position.y -= .5 * this.preset.gravity * age * age;
      o.rotation.set(0, s.spin, 0);
      let scale = s.size;
      if (this.kind === 'landing_impact') scale *= .28 + 1.9*u;
      if (this.kind === 'walk_dust' || this.kind === 'pot_steam') scale *= .62 + u;
      if (this.kind === 'chop_chips') o.rotation.x = s.spin + 8*age;
      o.scale.setScalar(scale);
      if (this.kind === 'walk_dust') o.scale.y *= .65;
      o.updateMatrix();
      this.mesh.setMatrixAt(visible, o.matrix);
      this.alpha.setX(visible, this.preset.opacity * (1-u)*(1-u));
      visible++;
    }
    this.mesh.count = visible;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.alpha.needsUpdate = true;
  }

  setTier(tier: QualityTier): void {
    this.limit = this.preset.capacity[tier];
    for (let i=this.limit; i<this.slots.length; i++) this.slots[i].born = -Infinity;
    this.cursor %= this.limit;
  }

  clear(): void {
    this.cursor = 0;
    for (const s of this.slots) s.born = -Infinity;
    this.mesh.count = 0;
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.mesh.dispose();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}

export class KitchenFxSystem implements IFxSystem {
  private readonly batches = new Map<FxKind, ParticleBatch>();
  private readonly flights = new Map<string, {
    position: THREE.Vector3; born: number; nextSample: number;
  }>();
  private readonly samplePosition = new THREE.Vector3();
  private readonly lastToCurrent = new THREE.Vector3();
  private time = 0;
  private event = 0;
  private seed: number = presets.seed;
  private enabled = true;
  private disposed = false;

  constructor(parent: THREE.Object3D, private readonly steamOrigin?: Vec3Tuple,
    private readonly locateProp?: (id: string, target: THREE.Vector3) => boolean) {
    for (const kind of kinds) {
      const batch = new ParticleBatch(kind,presets.effects[kind]);
      this.batches.set(kind,batch);
      parent.add(batch.mesh);
    }
  }

  emit(request: FxEmitRequest): void {
    if (!this.enabled || this.disposed) return;
    this.batches.get(request.kind)?.add(request,this.time,this.seed,this.event++);
    if (this.locateProp && request.kind === 'throw_trail' && request.sourceId) {
      this.flights.set(request.sourceId, {position: new THREE.Vector3(...request.worldPosition),
        born: this.time, nextSample: this.time + 1/30});
    }
  }

  private sampleFlights(next: number): void {
    for (const [id, flight] of this.flights) {
      if (next-flight.born > .60 || !this.locateProp?.(id,this.samplePosition)) {
        this.flights.delete(id);
        continue;
      }
      this.lastToCurrent.subVectors(this.samplePosition,flight.position);
      if (this.lastToCurrent.lengthSq() > .000001 && next>this.time) {
        const direction = this.lastToCurrent.clone().normalize().toArray();
        for (let t=flight.nextSample; t<=next; t+=1/30) {
          const p=flight.position.clone().addScaledVector(this.lastToCurrent,(t-this.time)/(next-this.time));
          this.batches.get('throw_trail')!.add({kind:'throw_trail',worldPosition:p.toArray(),
            worldDirection:direction,intensity:.34},t,this.seed,this.event++);
        }
      }
      flight.nextSample += Math.max(0,Math.floor((next-flight.nextSample)*30)+1)/30;
      flight.position.copy(this.samplePosition);
    }
  }

  private advance(next: number): void {
    if (this.steamOrigin && this.enabled) {
      const interval = presets.steamIntervalSec;
      const first = Math.max(Math.floor(this.time/interval)+1,
        Math.ceil((next-presets.effects.pot_steam.lifeSec)/interval),1);
      const last = Math.floor(next/interval);
      const batch = this.batches.get('pot_steam')!;
      for (let i=first; i<=last; i++) {
        batch.add({kind:'pot_steam',worldPosition:this.steamOrigin},i*interval,this.seed,i);
      }
    }
    this.time = next;
  }

  update(dtSec: number): void {
    if (this.disposed || !Number.isFinite(dtSec) || dtSec < 0) return;
    this.sampleFlights(this.time+dtSec);
    this.advance(this.time+dtSec);
    for (const batch of this.batches.values()) batch.draw(this.time);
  }

  reconstructForSeek(snapshot: FxDeterministicSnapshot): void {
    if (this.disposed) return;
    this.reset();
    this.seed = snapshot.seed;
    const ordered = [...snapshot.emittedEvents].sort((a,b)=>a.emitTimeSec-b.emitTimeSec);
    for (const e of ordered) {
      if (e.emitTimeSec > snapshot.timeSec || e.emitTimeSec < this.time) continue;
      this.advance(e.emitTimeSec);
      if (this.enabled) this.batches.get(e.kind)?.add(e,this.time,this.seed,this.event++);
    }
    this.update(Math.max(0,snapshot.timeSec-this.time));
  }

  setQualityTier(tier: QualityTier): void {
    for (const batch of this.batches.values()) {
      batch.setTier(tier);
      batch.draw(this.time);
    }
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) {
      this.flights.clear();
      for (const batch of this.batches.values()) batch.clear();
    }
  }

  getActiveParticleCount(): number {
    let n = 0;
    for (const batch of this.batches.values()) n += batch.mesh.count;
    return n;
  }

  reset(): void {
    this.flights.clear();
    this.time = this.event = 0;
    this.seed = presets.seed;
    for (const batch of this.batches.values()) batch.clear();
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.flights.clear();
    for (const batch of this.batches.values()) batch.dispose();
    this.batches.clear();
  }
}
