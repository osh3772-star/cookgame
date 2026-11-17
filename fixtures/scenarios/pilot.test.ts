import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { describe, expect, it } from 'vitest';
import { KitchenFxSystem } from '../../src/visual/fx/KitchenFxSystem';
import type { FxEmitRequest, FxKind } from '../../contracts/runtime-contract';
import layout from '../../design/map/layout-proposal.json';
import library from '../../data/prop-manifest.json';

async function loadPilotGLB(name: string) {
  const input = readFileSync('build/submissions/E-layout-pilot/1/'+name+'.glb');
  const {scene}=await new GLTFLoader().parseAsync(Uint8Array.from(input).buffer,'');
  scene.updateMatrixWorld(true);
  return scene;
}

describe('E Blender export',()=>{
  it('puts the 13 station markers on the D03 plan and the board at the work point',async()=>{
    const scene=await loadPilotGLB('kitchen');
    const pos=new THREE.Vector3();
    const check=(name:string,expected:number[])=>{
      const node=scene.getObjectByName(name);
      expect(node,name).toBeDefined();
      node!.getWorldPosition(pos);
      expect(pos.distanceTo(new THREE.Vector3(...expected)),name).toBeLessThan(.0001);
    };
    for (const st of layout.stations) {
      check(st.id,st.position);
      check('surface_'+st.id,st.counter_surface);
      if (st.work_point) check('work_point',st.work_point);
    }
    const bounds=new THREE.Box3().setFromObject(scene);
    expect(bounds.min.x).toBeCloseTo(-5.2,3);
    expect(bounds.max.z).toBeCloseTo(4.2,3);
  });

  it('loads all nine independent prop templates and checks rest contact',async()=>{
    const scene=await loadPilotGLB('props');
    expect(library.props).toHaveLength(9);
    for (const spec of library.props) {
      const mesh=scene.getObjectByName(spec.propId);
      expect(mesh,spec.propId).toBeDefined();
      expect(mesh!.position.length()).toBeLessThan(.0001);
      const bounds=new THREE.Box3().setFromObject(mesh!,true);
      expect(bounds.isEmpty()).toBe(false);
      expect(Math.abs(bounds.min.y-spec.restAnchor.position[1]),spec.propId).toBeLessThan(.001);
      if (spec.choppedVariantPropId) expect(scene.getObjectByName(spec.choppedVariantPropId)).toBeDefined();
    }
  });
});

const kinds:FxKind[]=['pot_steam','walk_dust','chop_chips','throw_trail','landing_impact'];
const request=(kind:FxKind):FxEmitRequest=>({kind,worldPosition:[1,.84,2]});
const drawState=(scene:THREE.Group)=>scene.children.map(child=>{
  const mesh=child as THREE.InstancedMesh;
  const n=mesh.count;
  return [mesh.name,n,Array.from(mesh.instanceMatrix.array.slice(0,n*16)),
    Array.from(mesh.geometry.getAttribute('alpha').array.slice(0,n))];
});

describe('M effects under the shared scene clock',()=>{
  it('renders all five kinds within both caps, then expires and disposes them',()=>{
    const scene=new THREE.Group();
    const fx=new KitchenFxSystem(scene);
    for (const tier of ['high','low'] as const) {
      fx.setQualityTier(tier);
      for(let i=0;i<200;i++) for(const kind of kinds) fx.emit(request(kind));
      fx.update(0);
      expect(fx.getActiveParticleCount()).toBe(tier==='high'?128:64);
      expect(scene.children.every(o=>(o as THREE.InstancedMesh).count>0)).toBe(true);
    }
    fx.update(2);
    expect(fx.getActiveParticleCount()).toBe(0);
    fx.dispose();
    fx.dispose();
    expect(scene.children).toHaveLength(0);
  });

  it('reconstructs matrices and opacity exactly at 0.8 → 0.2 → 0.8',()=>{
    const scene=new THREE.Group();
    const fx=new KitchenFxSystem(scene,[-2.5,1.08,-3.5]);
    const events=kinds.map((kind,i)=>({...request(kind),emitTimeSec:.63+i*.02})).reverse();
    const seek=(timeSec:number)=>fx.reconstructForSeek({seed:42,timeSec,emittedEvents:events});
    seek(.8); const before=drawState(scene);
    seek(.2); expect(drawState(scene)).not.toEqual(before);
    seek(.8); expect(drawState(scene)).toEqual(before);
    fx.setEnabled(false);
    seek(.8); expect(fx.getActiveParticleCount()).toBe(0);
    fx.dispose();
  });
  it('samples a released prop in flight and emits the trail between frames',()=>{
    const scene=new THREE.Group();
    const fx=new KitchenFxSystem(scene,undefined,(_id,v)=>{v.set(1,1,1);return true;});
    fx.emit({kind:'throw_trail',sourceId:'tomato_01',worldPosition:[0,0,0]});
    fx.update(.1);
    const mesh=scene.getObjectByName('throw_trail') as THREE.InstancedMesh;
    expect(mesh.count).toBeGreaterThan(3);
    expect(Array.from(mesh.instanceMatrix.array).filter((_,i)=>i%16===12).some(x=>x>.4)).toBe(true);
    fx.dispose();
  });
});
