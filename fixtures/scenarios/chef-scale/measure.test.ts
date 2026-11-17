import { readFileSync } from 'node:fs';
import { Group } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { expect, it } from 'vitest';
import { KitchenCameraRig } from '../../../src/visual/camera/KitchenCameraRig';
import { frame, measure, positionChef } from './measure';

it('matches the projected heights of both received GLBs at the same floor level', async () => {
  const paths = ['public/assets/sets/proxy-v0.1/chef.glb','evidence/chef-scale/input/glasses.glb'];
  const [proxy, glasses] = await Promise.all(paths.map(async path => {
    const glb = await new GLTFLoader().parseAsync(Uint8Array.from(readFileSync(path)).buffer,'');
    const arrow = glb.scene.getObjectByName('forward_arrow_gizmo');
    if (arrow) arrow.visible = false;
    return new Group().add(glb.scene);
  }));
  const rig = new KitchenCameraRig();
  rig.resize(frame.width,frame.height);
  const camera = rig.getActiveCamera();
  const a = measure(proxy,camera), b = measure(glasses,camera);
  expect(b.triangles).toBe(34836);
  expect(b.worldHeight).toBeGreaterThan(a.worldHeight);
  positionChef(proxy,a.floorY,1);
  positionChef(glasses,b.floorY,1);
  expect(measure(glasses,camera).screenHeight).toBeGreaterThan(measure(proxy,camera).screenHeight);
  const scale = a.screenHeight/b.screenHeight;
  positionChef(glasses,b.floorY,scale);
  const actual = measure(glasses,camera), expected = measure(proxy,camera);
  expect(expected.floorY).toBeCloseTo(0,6);
  expect(actual.floorY).toBeCloseTo(0,6);
  expect(actual.screenHeight).toBeCloseTo(expected.screenHeight,6);
  console.log('Chef scale:', JSON.stringify({proxy:a,glasses:b,matchedScale:scale,matched:actual}));
  rig.dispose();
});
