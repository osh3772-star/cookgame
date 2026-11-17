import * as THREE from 'three';
import type {
  CookingAppliance, KitchenApplianceBurst, KitchenApplianceLoop
} from '../../../contracts/kitchen-contract';
import { disposeStory16Objects } from './Story16StageFx';

type Sample = (seconds: number) => void;
const cycle = (t: number) => t - Math.floor(t);
const goldenAngle = Math.PI * (3 - Math.sqrt(5));

function tint(color: number, opacity = 1): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({
    color, transparent: opacity < 1, opacity, depthWrite: opacity === 1,
    toneMapped: false, side: THREE.DoubleSide
  });
}

/** One geometry and one draw call per particle layer. The pose is reused for every instance. */
function particles(root: THREE.Group, count: number, geometry: THREE.BufferGeometry,
  material: THREE.Material, poseAt: (pose: THREE.Object3D, i: number, t: number) => void): Sample {
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  root.add(mesh);
  const pose = new THREE.Object3D();
  return t => {
    for (let i = 0; i < count; i++) {
      poseAt(pose, i, t);
      pose.updateMatrix();
      mesh.setMatrixAt(i, pose.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  };
}

// Local origin is the kitchen34 oven workPoint, behind the fixed front window.
function oven(root: THREE.Group): Sample {
  const glow = tint(0xff7f25, .22);
  glow.blending = THREE.AdditiveBlending;
  const windowGlow = new THREE.Mesh(new THREE.PlaneGeometry(.60, .292), glow);
  windowGlow.position.set(0, .02, .483);
  root.add(windowGlow);
  const light = new THREE.PointLight(0xff8229, .54, .95, 2);
  light.position.set(0, .035, .33);
  root.add(light);
  const wire = tint(0xffb04a, .78);
  const coil = new THREE.CatmullRomCurve3(Array.from({length: 23}, (_, i) =>
    new THREE.Vector3((i - 11) * .023, -.083 + Math.sin(i * Math.PI / 2) * .010, .486)));
  root.add(new THREE.Mesh(new THREE.TubeGeometry(coil, 40, .004, 5, false), wire));
  return t => {
    const heat = .5 + .5 * Math.sin(t * 2.3);
    glow.opacity = .17 + .14 * heat;
    light.intensity = .42 + .22 * heat;
    wire.opacity = .58 + .32 * heat;
  };
}

function fryer(root: THREE.Group): Sample {
  return particles(root, 19, new THREE.SphereGeometry(1, 8, 5), tint(0xffdc88, .69), (p, i, t) => {
    const u = cycle(t * (1.04 + (i % 5) * .12) + i * .618);
    const angle = goldenAngle * i;
    const r = .153 * Math.sqrt((i + 1) / 19);
    p.position.set(Math.cos(angle) * r + .012 * Math.sin(7 * u), .02 + .13 * u, Math.sin(angle) * r);
    const bubble = (.013 + .006 * (i % 3)) * Math.sin(Math.PI * u);
    p.scale.set(bubble, bubble * (1.12 - .58 * u), bubble);
  });
}

function mixer(root: THREE.Group): Sample {
  const swirls: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const arc = new THREE.Mesh(new THREE.TorusGeometry(.078 + i * .042, .007, 5, 30, 4.4 - i * .6),
      tint(i === 2 ? 0xe7c579 : 0xffeac0, .77));
    arc.rotation.x = -Math.PI / 2;
    root.add(arc);
    swirls.push(arc);
  }
  return t => swirls.forEach((arc, i) => {
    arc.position.y = .178 + i * .007 + Math.sin(t * 5 + i) * .007;
    arc.rotation.z = t * (5.3 - .8 * i) + i * 2.1;
    const swell = 1 + Math.sin(t * 4.4 + i) * .07;
    arc.scale.setScalar(swell);
  });
}

function steamer(root: THREE.Group): Sample {
  return particles(root, 11, new THREE.IcosahedronGeometry(1, 1), tint(0xedf7f4, .27), (p, i, t) => {
    const u = cycle(t * .60 + i / 11);
    const angle = i * goldenAngle + u * 4;
    const r = .047 + u * .055;
    p.position.set(r * Math.cos(angle), .14 + .46 * u, r * Math.sin(angle));
    const width = (.033 + u * .065) * Math.sin(u * Math.PI);
    p.scale.set(width, width * 1.48, width);
  });
}

const cookingLoops: Record<CookingAppliance, (root: THREE.Group) => Sample> = {
  oven, deep_fryer: fryer, stand_mixer: mixer, steamer
};

function stationFire(root: THREE.Group): Sample {
  const profile = [[.001, 0], [.12, .025], [.16, .14], [.11, .30], [.065, .40], [.003, .56]];
  const skin = new THREE.LatheGeometry(profile.map(([r,y]) => new THREE.Vector2(r,y)), 10);
  const vertex = skin.getAttribute('position');
  for (let i = 0; i < vertex.count; i++) {
    const y = vertex.getY(i);
    vertex.setX(i, vertex.getX(i) + .47 * y * y);
  }
  const outer = tint(0xf66531), inner = tint(0xffcb50);
  const flames = Array.from({length: 6}, (_,i) => {
    const flame = new THREE.Mesh(skin, i % 2 === 0 ? outer : inner);
    root.add(flame);
    return flame;
  });
  const sparks = particles(root, 10, new THREE.OctahedronGeometry(1), tint(0xffb951), (p, i, t) => {
    const u = cycle(t * .88 + i * .618);
    const a = i * goldenAngle;
    p.position.set(Math.cos(a) * (.12 + u * .09), .25 + .50 * u, Math.sin(a + u) * .13);
    const r = .016 * Math.sin(Math.PI * u);
    p.scale.set(r, 1.8 * r, r);
  });
  return t => {
    flames.forEach((f,i) => {
      const a = i * goldenAngle;
      const base = i % 2 ? .65 : .94;
      f.position.set(Math.cos(a) * .123, .014, Math.sin(a) * .123);
      f.rotation.set(.09 * Math.sin(8*t+i), a + .3 * Math.cos(6*t+i), .11 * Math.cos(7*t+i));
      f.scale.set(base, base * (.87 + .21 * Math.sin(t * 9 + i * 1.6)), base);
    });
    sparks(t);
  };
}

// Attach directly to fire_extinguisher_nozzle. Powder travels along its local +Z axis.
function spray(root: THREE.Group): Sample {
  return particles(root, 40, new THREE.IcosahedronGeometry(1, 0), tint(0xf9fcff, .68), (p, i, t) => {
    const u = cycle(t * (1.45 + .12 * (i % 4)) + i * .618);
    const a = i * goldenAngle + u * .7;
    const spread = (.008 + .228 * u) * Math.sqrt(((i * 17) % 40 + 1) / 40);
    p.position.set(Math.cos(a) * spread, Math.sin(a) * spread - .078 * u * u, .024 + 1.05 * u);
    const r = (.017 + .058 * u) * Math.sin(Math.PI * u);
    p.scale.set(r, r, r * (1.7 - .6 * u));
  });
}

const dustDuration = .46, sparkleDuration = .68;
function dust(root: THREE.Group): Sample {
  return particles(root, 12, new THREE.IcosahedronGeometry(1, 0), tint(0xc3b5a2, .52), (p, i, t) => {
    const u = Math.min(1, t / dustDuration);
    const a = i * goldenAngle;
    const r = .035 + (.11 + (i % 3) * .039) * u;
    p.position.set(Math.cos(a) * r, .026 + (.20 + .033 * (i % 4)) * Math.sin(u * Math.PI * .67), Math.sin(a) * r);
    p.scale.setScalar((.035 + (i % 3) * .012) * Math.sin(Math.PI * u));
  });
}

function sparkle(root: THREE.Group): Sample {
  const star = new THREE.Shape();
  for (let i = 0; i <= 8; i++) {
    const r = i % 2 ? .25 : 1, a = i * Math.PI / 4;
    const x = r * Math.cos(a), y = r * Math.sin(a);
    if (i === 0) star.moveTo(x, y);
    else star.lineTo(x, y);
  }
  return particles(root, 12, new THREE.ShapeGeometry(star), tint(0xffcf54), (p, i, t) => {
    const u = Math.min(1, t / sparkleDuration);
    const a = i * goldenAngle;
    const r = .05 + u * (.19 + (i % 3) * .057);
    p.position.set(Math.cos(a) * r, .04 + (.31 + .034 * (i % 4)) * Math.sin(u * 2.1), Math.sin(a) * r);
    p.rotation.set(-.48, .52 + .4 * Math.sin(a), u * 2.2 + a);
    const s = .053 * Math.sin(Math.PI * u) ** 2;
    p.scale.set(s * .75, s * 1.22, s);
  });
}

interface ActiveEffect {
  group: THREE.Group;
  sample: Sample;
  elapsed: number;
  duration: number;
  appliance?: CookingAppliance;
}

/** Presentation only. W supplies committed start/stop events, anchors and its frame delta in seconds. */
export class KitchenApplianceFx {
  private readonly loops = new Map<THREE.Object3D, Map<KitchenApplianceLoop['kind'], ActiveEffect>>();
  private readonly active = new Set<ActiveEffect>();

  /** Repeating the same start on the same workPoint/nozzle preserves its playback phase. */
  startLoop(anchor: THREE.Object3D, effect: KitchenApplianceLoop): THREE.Group {
    const kind = effect.kind;
    const appliance = effect.kind === 'ApplianceCookingLoop' ? effect.appliance : undefined;
    const slots = this.loops.get(anchor) ?? new Map<KitchenApplianceLoop['kind'], ActiveEffect>();
    const previous = slots.get(kind);
    if (previous && previous.appliance === appliance) return previous.group;
    if (previous) this.remove(previous);
    const build = effect.kind === 'ApplianceCookingLoop' ? cookingLoops[effect.appliance]
      : kind === 'StationFireLoop' ? stationFire : spray;
    const fx = this.attach(anchor, kind, build, Infinity);
    fx.appliance = appliance;
    slots.set(kind, fx);
    this.loops.set(anchor, slots);
    return fx.group;
  }

  stopLoop(anchor: THREE.Object3D, kind: KitchenApplianceLoop['kind']): void {
    const slots = this.loops.get(anchor);
    const fx = slots?.get(kind);
    if (!slots || !fx) return;
    this.remove(fx);
    slots.delete(kind);
    if (!slots.size) this.loops.delete(anchor);
  }

  emit(anchor: THREE.Object3D, kind: KitchenApplianceBurst): THREE.Group {
    return kind === 'TrashDisposePuff'
      ? this.attach(anchor, kind, dust, dustDuration).group
      : this.attach(anchor, kind, sparkle, sparkleDuration).group;
  }

  update(deltaSeconds: number): void {
    if (!Number.isFinite(deltaSeconds) || deltaSeconds <= 0) return;
    for (const fx of this.active) {
      fx.elapsed += deltaSeconds;
      if (fx.elapsed >= fx.duration) this.remove(fx);
      else fx.sample(fx.elapsed);
    }
  }

  private attach(anchor: THREE.Object3D, name: string, build: (g: THREE.Group) => Sample, duration: number) {
    const group = new THREE.Group();
    group.name = name;
    const fx: ActiveEffect = {group, duration, elapsed: 0, sample: build(group)};
    fx.sample(0);
    anchor.add(group);
    this.active.add(fx);
    return fx;
  }

  private remove(fx: ActiveEffect): void {
    fx.group.removeFromParent();
    fx.group.traverse(node => { if (node instanceof THREE.InstancedMesh) node.dispose(); });
    disposeStory16Objects([fx.group]);
    this.active.delete(fx);
  }

  dispose(): void {
    for (const fx of this.active) this.remove(fx);
    this.loops.clear();
  }
}
