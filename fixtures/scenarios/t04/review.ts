import * as THREE from 'three';
import { AssetStore } from '../../../src/visual/assets/AssetStore';
import { SceneHost } from '../../../src/visual/host/SceneHost';
import { inspectWalk, type FixtureSpec } from './probe';

type Receipt = { files: Array<{path: string; sha256: string}> };
const fixtureDir = 'fixtures/assets/roundtrip/';
const status = document.querySelector<HTMLElement>('#status')!;
const viewport = document.querySelector<HTMLElement>('#viewport')!;
const play = document.querySelector<HTMLButtonElement>('#play')!;
const time = document.querySelector<HTMLInputElement>('#time')!;
const value = document.querySelector<HTMLOutputElement>('#time-value')!;

async function read(url: string) {
  const response = await fetch(url, {cache:'no-store'});
  if (!response.ok) throw new Error(response.status + ' ' + url);
  return response;
}

async function loadReview() {
  const receipt: Receipt = await (await read('/ops/runs/O/T04-intake/1/result.json')).json();
  function approved(name: string) {
    const file = receipt.files.find(f => f.path === fixtureDir + name);
    if (!file) throw new Error('O 반입 기록에서 찾을 수 없습니다. ' + name);
    return file;
  }
  const model = approved('roundtrip.glb');
  const controls = approved('walk-fixture.json');
  const originalUrl = '/?'+new URLSearchParams({roundtrip:'/'+model.path,sha256:model.sha256});
  document.querySelector<HTMLAnchorElement>('#web-view')!.href = originalUrl;
  const store = new AssetStore();
  const [info, specBytes] = await Promise.all([
    store.inspectRoundtripFixtureGlb('/'+model.path,model.sha256),
    read('/'+controls.path).then(response => response.arrayBuffer())
  ]);
  const digest = await crypto.subtle.digest('SHA-256',specBytes);
  const specSha256 = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2,'0')).join('');
  if (specSha256 !== controls.sha256) throw new Error('walk-fixture.json SHA-256 불일치');
  const spec: FixtureSpec = JSON.parse(new TextDecoder().decode(specBytes));
  const inspection = inspectWalk(info, spec);
  const report = {...inspection.report, specSha256};

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#e9ede7');
  const sun = new THREE.DirectionalLight(0xffefd7,2.8);
  sun.position.set(-2,4,3);
  scene.add(info.scene,sun,new THREE.HemisphereLight(0xffffff,0xe4dfd4,2.0));
  const floor = new THREE.GridHelper(4,16,0x749080,0xb3bfb5);
  scene.add(floor);
  const box = new THREE.Box3().setFromObject(info.scene,true);
  const center = box.getCenter(new THREE.Vector3());
  const extent = box.getSize(new THREE.Vector3());
  const front = new THREE.OrthographicCamera();
  const side = new THREE.OrthographicCamera();
  for (const camera of [front,side]) {
    camera.near=.01;
    camera.far=20;
    camera.position.copy(center);
    if (camera === front) camera.position.z += 4;
    else camera.position.x -= 4;
    camera.lookAt(center);
  }

  let current = 0;
  let playing = false;
  let width = 0;
  let height = 0;
  function render() {
    inspection.pose(current);
    time.value = String(current);
    value.value = current.toFixed(3)+'초';
    const half = Math.floor(width / 2);
    const renderer = host.renderer;
    for (const [x,w,camera] of [[0,half,front],[half,width-half,side]] as const) {
      renderer.setScissor(x,0,w,height);
      renderer.setViewport(x,0,w,height);
      renderer.render(scene,camera);
    }
  }
  const host = new SceneHost(viewport, dt => {
    current = (current+dt) % spec.duration_seconds;
    render();
  }, (w,h) => {
    width=w; height=h;
    const aspect = Math.max(1,Math.floor(w/2))/Math.max(1,h);
    const v = .60 * Math.max(extent.y, Math.max(extent.x,extent.z)/aspect);
    for (const camera of [front,side]) {
      camera.top=v; camera.bottom=-v;
      camera.left=-v*aspect; camera.right=v*aspect;
      camera.updateProjectionMatrix();
    }
    render();
  }, () => { inspection.dispose(); floor.geometry.dispose(); (floor.material as THREE.Material).dispose(); store.dispose(); });
  host.renderer.setScissorTest(true);
  host.renderer.setPixelRatio(Math.min(2,window.devicePixelRatio || 1));
  const resize = () => host.resize(viewport.clientWidth,viewport.clientHeight);
  const observer = new ResizeObserver(resize);
  observer.observe(viewport);
  resize();

  function setPlaying(run: boolean) {
    playing = run;
    play.textContent = run ? '일시정지' : '걷기 재생';
    if (run) host.start();
    else host.stop();
  }
  time.max = String(spec.duration_seconds);
  time.disabled=false; play.disabled=false;
  play.addEventListener('click',() => setPlaying(!playing));
  time.addEventListener('input',() => { setPlaying(false); current=Number(time.value); render(); });
  document.addEventListener('visibilitychange',() => { if (document.hidden) setPlaying(false); });
  window.addEventListener('pagehide',e => {
    setPlaying(false);
    if (!e.persisted) { observer.disconnect(); host.dispose(); }
  });
  const failures = Object.entries(report.checks).filter(([,ok]) => !ok).map(([name]) => name);
  status.textContent = failures.length ? '재확인할 항목 · '+failures.join(', ') :
    `표식 ${report.markerHeightU.toFixed(3)} m · 걷기 ${spec.duration_seconds.toFixed(2)}초 · ${report.frames.length}개 포즈 · 보행 중 발 최저 높이 ${(report.minAnimatedSkinY*100).toFixed(2)} cm`;
  document.querySelector<HTMLElement>('#report')!.textContent = JSON.stringify(report,null,2);
  document.body.dataset.review = failures.length ? 'check' : 'ready';
}

loadReview().catch(error => {
  document.body.dataset.review = 'error';
  status.textContent = '검수 파일을 열 수 없습니다. '+String(error);
});
