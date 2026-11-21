import * as THREE from 'three';
import type { Story16StageLayout } from '../story16/story-1-6-types';

type Sampler = (time: number) => void;
const turn = 2 * Math.PI;
const fract = (x: number) => x - Math.floor(x);

function flame(root: THREE.Group, kind: string, phase: number): Sampler {
  const burner = kind === 'burner_flame';
  const descent = kind === 'descent_cloud_and_fire';
  const size = burner ? 0.57 : descent ? 0.82 : 0.49;
  const profile = [[0, 0], [.15, .018], [.24, .22], [.19, .49], [.104, .69], [.052, .85], [.002, 1]];
  const skin = new THREE.LatheGeometry(profile.map(([r, h]) => new THREE.Vector2(r, h)), 10);
  const positions = skin.attributes.position;
  for (let i = 0; i < positions.count; i++) {
    const h = positions.getY(i);
    positions.setX(i, positions.getX(i) + 0.18 * h * h);
  }
  skin.computeVertexNormals();
  const palette = (color: number) => new THREE.MeshBasicMaterial({color, toneMapped: false});
  const orange = palette(0xff762c), yellow = palette(0xffdb70);
  const blue = burner ? palette(0x68dafa) : yellow;
  const tongues = Array.from({length: 5}, (_, i) => {
    const tongue = new THREE.Mesh(skin, i === 4 ? blue : i % 2 ? yellow : orange);
    const theta = (i + .15) * turn / 4;
    const radius = i === 4 ? 0 : size * .24;
    tongue.position.set(radius * Math.cos(theta), .005, radius * Math.sin(theta));
    root.add(tongue);
    return tongue;
  });
  const sparks = new THREE.InstancedMesh(new THREE.OctahedronGeometry(.022), yellow, burner ? 3 : 7);
  sparks.frustumCulled = false;
  root.add(sparks);
  const dummy = new THREE.Object3D();
  return time => {
    const t = time + phase;
    tongues.forEach((mesh, i) => {
      const wobble = Math.sin(t * 7.1 + i * 2.7);
      const h = i === 4 ? .44 : .83 + .14 * Math.cos(t * 5.4 + i * 1.31);
      mesh.scale.set(size * (.64 + wobble * .06), size * h, size * .68);
      mesh.rotation.set(.1 * wobble, t * .7 + i * 1.9, .1 * Math.cos(t * 6 + i) - (burner ? 0 : .17));
    });
    for (let i = 0; i < sparks.count; i++) {
      const u = fract(t * (.65 + i * .027) + i * .382);
      const angle = i * 2.4 + t * .9;
      dummy.position.set((Math.cos(angle) * .13 + (burner ? 0 : u * .13)) * size,
        (.43 + .88 * u) * size, Math.sin(angle) * size * .19);
      dummy.scale.setScalar(Math.sin(Math.PI * u) * .78);
      dummy.updateMatrix();
      sparks.setMatrixAt(i, dummy.matrix);
    }
    sparks.instanceMatrix.needsUpdate = true;
  };
}

function steam(root: THREE.Group, phase: number): Sampler {
  const geometry = new THREE.IcosahedronGeometry(1, 1);
  const wisps = Array.from({length: 6}, () => {
    const mat = new THREE.MeshBasicMaterial({color: 0xf0faff, transparent: true, depthWrite: false});
    const mesh = new THREE.Mesh(geometry, mat);
    root.add(mesh);
    return mesh;
  });
  return time => {
    wisps.forEach((puff, i) => {
      const u = fract(time * .49 + phase + i / wisps.length);
      const a = u * 5.2 + phase * turn + i % 2 * Math.PI;
      puff.position.set(Math.cos(a) * (.034 + u * .052), .018 + u * .59, Math.sin(a) * .043);
      const r = .035 + u * .102;
      puff.scale.set(r, r * (1.42 - .36 * u), r * .82);
      puff.material.opacity = .49 * Math.sin(Math.PI * u) * (1 - .32 * u);
    });
  };
}

function rain(root: THREE.Group): Sampler {
  const count = 72;
  const coordinates = new Float32Array(count * 6);
  const geometry = new THREE.BufferGeometry();
  const positions = new THREE.BufferAttribute(coordinates, 3).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('position', positions);
  const lines = new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({
    color: 0xceebff, transparent: true, opacity: .48, depthWrite: false
  }));
  lines.frustumCulled = false;
  root.add(lines);
  return time => {
    for (let i = 0; i < count; i++) {
      const u = fract(time * .97 + i * .618);
      const x = (fract(i * .7569) - .5) * 9 + u;
      const z = (fract(i * .5698) - .5) * 8;
      const y = (1 - u) * 3.1 + .26;
      positions.setXYZ(i * 2, x, y, z);
      positions.setXYZ(i * 2 + 1, x + .08, y - .23, z + .024);
    }
    positions.needsUpdate = true;
  };
}

function clouds(anchor: THREE.Group, anchorHeight: number): Sampler {
  const layer = new THREE.Group();
  // The hook travels with its deck. Keep cloud banks below the deck and out of camera sightlines above it.
  layer.position.y = -anchorHeight - 1.14;
  anchor.add(layer);
  const mat = new THREE.MeshLambertMaterial({color: 0xd9e6ed, emissive: 0x506078, transparent: true,
    opacity: .32, depthWrite: false});
  const bank = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), mat, 16);
  bank.frustumCulled = false;
  layer.add(bank);
  const dummy = new THREE.Object3D();
  return time => {
    for (let i = 0; i < bank.count; i++) {
      const a = i * turn / bank.count + .035 * time;
      const u = fract(time * .27 + i * .618);
      dummy.position.set(4.3 * Math.cos(a), -.7 + .62 * u, 4 * Math.sin(a));
      const r = .64 + .39 * Math.sin(u * Math.PI);
      dummy.scale.set(1.58 * r, .34 * r, r);
      dummy.updateMatrix();
      bank.setMatrixAt(i, dummy.matrix);
    }
    bank.instanceMatrix.needsUpdate = true;
  };
}

/** Disposes objects owned by this effect or loaded asset pack, including shared geometry exactly once. */
export function disposeStory16Objects(roots: readonly THREE.Object3D[]): void {
  const materials = new Set<THREE.Material>();
  const geometries = new Set<THREE.BufferGeometry>();
  for (const root of roots) root.traverse(obj => {
    if (obj instanceof THREE.InstancedMesh) obj.dispose();
    if (obj instanceof THREE.Mesh || obj instanceof THREE.LineSegments) {
      geometries.add(obj.geometry);
      for (const mat of Array.isArray(obj.material) ? obj.material : [obj.material]) materials.add(mat);
    }
  });
  for (const mat of materials) mat.dispose();
  for (const geo of geometries) geo.dispose();
}

export class Story16StageFx {
  private readonly layers: THREE.Group[] = [];
  private readonly samplers: Sampler[] = [];

  constructor(stageRoot: THREE.Object3D, layout: Story16StageLayout) {
    const bindings = layout.fxHooks.map(spec => {
      const anchor = stageRoot.getObjectByName(spec.fxHookId);
      if (!anchor) throw new Error('Missing FX anchor ' + spec.fxHookId);
      return {anchor, spec};
    });
    for (const [index, {anchor, spec}] of bindings.entries()) {
      const layer = this.attach(anchor, spec.fxHookId + '_visual');
      this.samplers.push(spec.kind === 'pot_steam' ? steam(layer, index * .37)
        : flame(layer, spec.kind, index * .71));
      if (spec.kind === 'descent_cloud_and_fire') this.samplers.push(clouds(layer, spec.anchorPosition[1]));
    }
    if (layout.stage === 'balloon_storm') this.samplers.push(rain(this.attach(stageRoot, 'wind_driven_rain')));
    this.sample(0);
  }

  private attach(parent: THREE.Object3D, name: string): THREE.Group {
    const g = new THREE.Group();
    g.name = name;
    parent.add(g);
    this.layers.push(g);
    return g;
  }

  /** Absolute scene seconds. Pausing or seeking the W clock is safe. */
  sample(time: number): void {
    for (const sample of this.samplers) sample(time);
  }

  dispose(): void {
    for (const layer of this.layers) layer.removeFromParent();
    disposeStory16Objects(this.layers);
    this.layers.length = this.samplers.length = 0;
  }
}

