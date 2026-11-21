import * as THREE from 'three';
import { loadStory16StagePack, type Story16StagePack } from '../../../src/visual/fx/Story16StagePack';
import { Story16PlayableApp } from '../../../src/visual/story16/Story16PlayableApp';
import type { Story16StageId } from '../../../src/visual/story16/story-1-6-types';
import contract from '../../../ops/domains/W/story-1-6-handoff-contracts.json';

function showProps(pack: Story16StagePack, main: HTMLElement) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#33434b');
  const camera = new THREE.OrthographicCamera(-2.4, 2.4, 1.5, -1.5, .1, 20);
  camera.position.set(0, 4.8, 5);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  const renderer = new THREE.WebGLRenderer({antialias: true});
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  main.appendChild(renderer.domElement);
  scene.add(new THREE.HemisphereLight(0xfff6e8, 0x91a8ab, 2.0));
  const light = new THREE.DirectionalLight(0xfff3da, 2.3);
  light.position.set(-3, 6, 4);
  scene.add(light);
  const names = ['통오이', '손질 오이', '김', '생쌀', '익힌 밥', '오이 초밥', '오염 접시'];
  const labels = contract.astraE_requiredAssets.requiredNewPropRootIds.map((id, i) => {
    const obj = pack.createProp(id)!;
    const x = i < 4 ? (i - 1.5) * 1.03 : (i - 5) * 1.03;
    const z = i < 4 ? -.60 : .72;
    obj.position.set(x, 0, z);
    obj.scale.setScalar(1.7);
    scene.add(obj);
    const label = document.createElement('span');
    label.className = 'caption';
    label.textContent = names[i];
    main.appendChild(label);
    return {label, point: new THREE.Vector3(x, -.13, z + .37)};
  });
  const draw = () => {
    const w = main.clientWidth, h = main.clientHeight;
    const span = Math.max(1.52, 2.23 * h / w);
    camera.top = span; camera.bottom = -span;
    camera.right = span * w / h; camera.left = -camera.right;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    renderer.render(scene, camera);
    for (const {label, point} of labels) {
      const ndc = point.clone().project(camera);
      label.style.left = ((ndc.x + 1) * 50) + '%';
      label.style.top = ((1 - ndc.y) * 50) + '%';
    }
  };
  draw();
  window.addEventListener('resize', draw);
  return () => { window.removeEventListener('resize', draw); renderer.dispose(); };
}

async function review() {
  const params = new URLSearchParams(location.search);
  const main = document.querySelector('main')!;
  const output = document.querySelector('output')!;
  output.textContent = 'GLB 불러오는 중…';
  const pack = await loadStory16StagePack();
  if (params.has('props')) {
    const close = showProps(pack, main);
    output.textContent = '';
    window.addEventListener('pagehide', e => { if (!e.persisted) { close(); pack.dispose(); } });
    return;
  }
  const app = new Story16PlayableApp(main);
  await app.init();
  pack.mount(app);
  const stage = params.get('stage');
  const stages: Story16StageId[] = ['balloon', 'balloon_storm', 'descent', 'sushi_restaurant_after_crash'];
  const selected = stages.find(s => s === stage);
  if (selected) app.transitionStage(selected, 'qa_view');
  document.documentElement.classList.toggle('art', params.has('art'));
  Object.assign(window, { __STORY_1_6__: app });
  output.textContent = '';
  window.addEventListener('pagehide', e => { if (!e.persisted) { app.dispose(); pack.dispose(); } });
}
review().catch(error => {
  document.querySelector('output')!.textContent = String(error);
  console.error(error);
});

