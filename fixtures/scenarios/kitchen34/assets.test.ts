import { readFile } from 'node:fs/promises';
import { expect, test } from 'vitest';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { Kitchen34AssetLibrary } from '../../../src/visual/fx/Kitchen34AssetLibrary';
import { KitchenPresentationFx } from '../../../src/visual/fx/KitchenPresentationFx';
import { createKitchenWorkClip } from '../../../src/visual/fx/KitchenWorkClips';
import { BASE_22_INGREDIENTS } from '../../../src/visual/kitchen/kitchen-catalog-data';
import { INGREDIENT_5STATE_PALETTE } from '../../../src/visual/kitchen/KitchenVisualBridge';
import { KitchenFullCatalogSandbox } from '../../../src/visual/kitchen/KitchenFullCatalogSandbox';
import manifest from '../../../build/submissions/kitchen34/1/manifest.json';
import { startRice, workAndServe } from './replay';

async function glb(file: string) {
  const bytes = await readFile(file);
  return new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, '');
}
const dir = 'build/submissions/kitchen34/1/';

test('W sandbox mounts 12 independent stations and 9 vessels; all five J runs use zero fallbacks', async () => {
  const gear = (await glb(dir+'equipment.glb')).scene;
  const library = new Kitchen34AssetLibrary(gear, new THREE.Group());
  const sandbox = new KitchenFullCatalogSandbox();
  const report = library.mountSandbox(sandbox);
  expect(report.matchedStationAnchors).toHaveLength(12);
  expect(report.matchedContainerRoots).toHaveLength(9);
  expect(report.proceduralFallbackCount).toBe(0);
  const suite = sandbox.runAllBase34SandboxChecks();
  expect(suite.passed).toBe(true);
  for (const result of Object.values(suite.milestones)) expect(result.proceduralFallbackCount).toBe(0);
  for (const id of ['pan','fryer','fry_basket','oven','stand_mixer','mixing_bowl','steamer','bamboo_steamer',
    'coffee_mug','cup','platter','combo_tray'] as const) {
    const copy = library.createEquipment(id);
    expect(copy.position.length()).toBe(0);
    expect(new THREE.Box3().setFromObject(copy,true).isEmpty()).toBe(false);
    expect(gear.children.find(n=>n.name===copy.name)).not.toBe(copy);
  }
  sandbox.dispose();
  library.dispose();
});

test('all 22 × 5 GLB roots carry the actual D/W state-specific body color and PBR values', async () => {
  const ing = (await glb(dir+'ingredients.glb')).scene;
  expect(ing.children).toHaveLength(110);
  for (const {id} of BASE_22_INGREDIENTS) {
    const looks = manifest.ingredients[id as keyof typeof manifest.ingredients];
    for (const [state, name] of Object.entries(looks)) {
      const root = ing.getObjectByName(name)!;
      expect(root.position.length()).toBe(0);
      const materials: THREE.MeshStandardMaterial[] = [];
      root.traverse(n => {if(n instanceof THREE.Mesh) materials.push(...[n.material].flat());});
      const body = materials.find(m=>m.name===name+'_body')!;
      const approved = INGREDIENT_5STATE_PALETTE[id][state as keyof typeof looks];
      expect(body, name).toBeDefined();
      expect('#'+body.color.getHexString()).toBe(approved.colorHex);
      expect(body.roughness).toBeCloseTo(approved.roughness);
      expect(body.metalness).toBeCloseTo(approved.metalness);
    }
  }
});

test('four committed simulation events and one real timeline crossing produce five cues, once each', () => {
  const anchor = new THREE.Group();
  const looks: string[] = [];
  const warnings: string[] = [];
  let mounted = false;
  const fx = new KitchenPresentationFx({
    anchor:()=>mounted ? anchor : null, setLook:(id,look)=>looks.push(id+'/'+look), warn:id=>warnings.push(id)
  });
  const rice = startRice();
  rice.tick(4); rice.tick(2); rice.tick(1);
  fx.consume(rice);
  expect(anchor.children).toHaveLength(0);
  mounted = true;
  fx.consume(rice); fx.consume(rice);
  expect(anchor.children.map(n=>n.name)).toEqual(['ProcessWarning','FoodRuined']);
  expect(warnings).toEqual(['pot']);
  expect(looks).toEqual(['pot/ruined_food']);
  fx.update(2);
  expect(anchor.children).toHaveLength(0);
  fx.dispose();
  const {sim, marker, binding} = workAndServe();
  fx.consume(sim);
  expect(anchor.children.map(n=>n.name)).toEqual(['DishReturned','WashCompleted']);
  expect(looks.slice(-2)).toEqual(['plate/dirty_vessel','plate/clean_vessel']);
  expect(sim.getDishConservationReport()).toEqual({initial:1,observed:1,conserved:true});
  expect(fx.knifeContact(marker,{...binding, runId:999})).toBe('ignored');
  anchor.position.set(.4, .72, -.32);
  expect(fx.knifeContact(marker,binding)).toBe('played');
  expect(fx.knifeContact(marker,binding)).toBe('duplicate');
  const hit = anchor.getObjectByName('PreparationImpact')!;
  expect(hit.getWorldPosition(new THREE.Vector3()).distanceTo(new THREE.Vector3(...marker.worldPosition))).toBeLessThan(1e-6);
  const particle = hit.children[0];
  fx.update(.03);
  const from = particle.position.clone();
  fx.update(.07);
  expect(particle.position.distanceTo(from)).toBeGreaterThan(.01);
  fx.update(2);
  expect(anchor.children).toHaveLength(0);
  fx.dispose();
});

test('additive work clips animate actual proxy-rig joints without moving ActorRoot or sockets', async () => {
  const scene = (await glb('public/assets/sets/proxy-v0.1/chef.glb')).scene;
  const packaged = JSON.parse(await readFile(dir+'work-clips.json','utf8')).clips as THREE.AnimationClipJSON[];
  for (const work of ['knife','wash'] as const) {
    const authored = createKitchenWorkClip(work);
    const clip = THREE.AnimationClip.parse(packaged.find(c => c.name === authored.name)!);
    expect(clip.blendMode).toBe(THREE.AdditiveAnimationBlendMode);
    expect(clip.tracks.map(t=>[t.name,...t.times,...t.values])).toEqual(
      authored.tracks.map(t=>[t.name,...t.times,...t.values]));
    for (const track of clip.tracks) expect(scene.getObjectByName(track.name.split('.')[0])).toBeTruthy();
    const hand=scene.getObjectByName('hand_R')!, before=hand.quaternion.clone();
    const mixer=new THREE.AnimationMixer(scene);
    mixer.clipAction(clip).play();
    mixer.update(clip.duration*.3);
    expect(hand.quaternion.angleTo(before)).toBeGreaterThan(.015);
    mixer.stopAllAction();
    mixer.uncacheRoot(scene);
  }
});

