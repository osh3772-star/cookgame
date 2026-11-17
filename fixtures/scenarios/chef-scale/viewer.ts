import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { CHEF_VARIANT_HEX } from '../../../src/visual/assets/chef-instancing';
import { KitchenCameraRig } from '../../../src/visual/camera/KitchenCameraRig';
import { KitchenLighting } from '../../../src/visual/lighting/KitchenLighting';
import { frame, measure, positionChef, stagePoint } from './measure';

const models = {
  kitchen:['/build/submissions/E-layout-pilot/1/kitchen.glb','43e29f4eb784a88ba610d07d4db38dd2800ddbab339d9dd727a81ec4e663b8f4'],
  props:['/build/submissions/E-layout-pilot/1/props.glb','d52723f588f2d6f4fc80a01c89ec9045a428164c08371c60128ecc786e4294be'],
  proxy:['/assets/sets/proxy-v0.1/chef.glb','4bff807e95218de85d782bc1de804afabe15134d1d0bf289c80193a50ecbe87a'],
  glasses:['/evidence/chef-scale/input/glasses.glb','6187a996b4450806231f1426e25a05fb9369f356922a0c739b9cf77f678b9f21']
} as const;

async function load(key: keyof typeof models) {
  const [url,expected] = models[key];
  const response = await fetch(url);
  if (!response.ok) throw new Error(url + ' — HTTP ' + response.status);
  const bytes = await response.arrayBuffer();
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  const hex = Array.from(new Uint8Array(digest), v => v.toString(16).padStart(2,'0')).join('');
  if (hex !== expected) throw new Error(url + ' 파일의 SHA-256이 검수 기록과 다릅니다.');
  return (await new GLTFLoader().parseAsync(bytes, '')).scene;
}

function addProps(kitchen: THREE.Group, props: THREE.Group) {
  const placements: ReadonlyArray<readonly [string, string, number?]> = [
    ['pot','surface_N2_stove_pot'],['knife','work_point',.24],['plate','surface_CR2_counter_plates'],
    ['tomato_whole','surface_CL1_counter_staging'],['lettuce_whole','surface_N7_crate_lettuce'],
    ['mushroom_whole','surface_N8_crate_mushroom']
  ];
  for (const [name,anchor,offset] of placements) {
    const mesh = props.getObjectByName(name);
    const marker = kitchen.getObjectByName(anchor);
    if (!mesh || !marker) throw new Error('주방 배치 기준점 누락: ' + name);
    mesh.position.set(offset ?? 0,0,0);
    marker.add(mesh);
  }
}

function snapshot(panel: HTMLElement, rendered: HTMLCanvasElement, foot: THREE.Vector3) {
  const wide = panel.querySelector<HTMLCanvasElement>('.wide')!;
  const detail = panel.querySelector<HTMLCanvasElement>('.detail')!;
  wide.getContext('2d')!.drawImage(rendered, 0, 0);
  const footX = (foot.x + 1) * frame.width / 2;
  const footY = (1 - foot.y) * frame.height / 2;
  detail.getContext('2d')!.drawImage(rendered, Math.round(footX-detail.width/2),
    Math.round(footY - detail.height + 19), detail.width, detail.height,
    0, 0, detail.width, detail.height);
}

async function compare() {
  const [kitchen,props,proxy,glasses] = await Promise.all([
    load('kitchen'),load('props'),load('proxy'),load('glasses')
  ]);
  addProps(kitchen,props);
  const arrow = proxy.getObjectByName('forward_arrow_gizmo');
  if (arrow) arrow.visible = false;
  proxy.traverse(node => {
    if (node instanceof THREE.Mesh && node.material.name === 'mat_chef_cloth_tint') {
      node.material.color.set(CHEF_VARIANT_HEX.blue);
    }
  });

  const scene = new THREE.Scene();
  const actors = [proxy, glasses].map(model => new THREE.Group().add(model));
  scene.add(kitchen, ...actors);
  scene.traverse(node => {
    if (node instanceof THREE.Mesh) node.castShadow = node.receiveShadow = true;
  });
  const lights = new KitchenLighting();
  scene.add(lights.group);
  const rig = new KitchenCameraRig();
  rig.resize(frame.width,frame.height);
  const camera = rig.getActiveCamera();
  const foot = stagePoint.clone().project(camera);
  const native = actors.map(actor => measure(actor,camera));
  const scaleRatio = native[0].screenHeight / native[1].screenHeight;

  const renderer = new THREE.WebGLRenderer({antialias:true, powerPreference:'high-performance'});
  renderer.setSize(frame.width, frame.height, false);
  KitchenLighting.configureRenderer(renderer);
  const fieldset = document.querySelector('fieldset')!;
  function draw() {
    const mode = fieldset.querySelector<HTMLInputElement>('input:checked')!.value;
    const metrics = actors.map((actor,i) => {
      const factor = i === 1 && mode === 'matched' ? scaleRatio : 1;
      positionChef(actor,native[i].floorY,factor);
      for (const object of actors) object.visible = object === actor;
      const current = measure(actor,camera);
      renderer.render(scene,camera);
      const panel = document.getElementById(i === 0 ? 'proxy' : 'glasses')!;
      snapshot(panel,renderer.domElement,foot);
      const list = panel.querySelector('dl')!;
      list.replaceChildren();
      const rows = [
        ['원본 높이',native[i].worldHeight.toFixed(3) + ' u'],
        ['표시 배율',factor.toFixed(3) + ' ×'],
        ['화면 높이',current.screenHeight.toFixed(2) + ' px'],
        ['삼각형',current.triangles.toLocaleString('ko-KR')]
      ];
      for (const [key,value] of rows) {
        const dt = document.createElement('dt'), dd = document.createElement('dd');
        dt.textContent = key; dd.textContent = value;
        list.append(dt,dd);
      }
      return { model:i === 0 ? 'proxy' : 'glasses', scale:factor, native:native[i], displayed:current };
    });
    // Machine-readable evidence uses the same frames and projection as the visible controls.
    const evidence = document.querySelector('#measurements')!;
    evidence.textContent = JSON.stringify({mode,frame,stagePoint:stagePoint.toArray(),camera:rig.getPresetName(),
      projection:camera.projectionMatrix.toArray(),worldToCamera:camera.matrixWorldInverse.toArray(),metrics});
  }
  fieldset.addEventListener('change',draw);
  draw();
  fieldset.disabled = false;
  document.querySelector<HTMLElement>('.pair')!.hidden = false;
  document.getElementById('status')!.hidden = true;
}

compare().catch(error => {
  document.getElementById('status')!.textContent = '비교 화면을 열 수 없습니다. ' + String(error);
});
