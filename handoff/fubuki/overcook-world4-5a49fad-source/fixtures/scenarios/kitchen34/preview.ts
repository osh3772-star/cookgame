import * as T from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Kitchen34AssetLibrary } from '../../../src/visual/fx/Kitchen34AssetLibrary';
import { KitchenPresentationFx, type KitchenCue } from '../../../src/visual/fx/KitchenPresentationFx';
import { startRice, workAndServe } from './replay';

// Render the submitted GLBs and the native Three.js AnimationMixer output into a single inspectable sheet.
const canvas = document.querySelector<HTMLCanvasElement>('#sheet')!;
const ctx = canvas.getContext('2d')!;
const renderer = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setClearColor(0, 0);
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.toneMappingExposure = .91;
renderer.setSize(430, 225);
const pmrem = new T.PMREMGenerator(renderer);
const room = new RoomEnvironment();
const reflection = pmrem.fromScene(room, .04);
const scene = new T.Scene();
scene.environment = reflection.texture;
scene.environmentIntensity = .65;
scene.add(new T.HemisphereLight(0xfff9e9, 0x86939f, 1.45));
const key = new T.DirectionalLight(0xfff3de, 2.1);
key.position.set(-3, 6, 5);
scene.add(key);
const camera = new T.OrthographicCamera(-1, 1, 1, -1, .01, 100);
const library = await Kitchen34AssetLibrary.load();

function label(s: string, x: number, y: number, font: string, color: string) {
  ctx.fillStyle = color;
  ctx.font = font + ' "Malgun Gothic", sans-serif';
  ctx.fillText(s, x, y);
}
function row(title: string, y: number) {
  label(title, 44, y + 19, 'bold 20px', '#2e453d');
  ctx.fillStyle = '#bdc6ba';
  ctx.fillRect(44, y + 30, 1352, 1);
}
function thumb(root: T.Object3D, i: number, y: number, title: string) {
  const bounds = new T.Box3().setFromObject(root, true);
  const center = bounds.getCenter(new T.Vector3());
  const forward = new T.Vector3(.68, .61, 1).normalize();
  camera.position.copy(center).addScaledVector(forward, 5);
  camera.lookAt(center);
  camera.updateMatrixWorld(true);
  const silhouette = new T.Box3();
  for (const x of [bounds.min.x,bounds.max.x]) for (const yPos of [bounds.min.y,bounds.max.y]) {
    for (const z of [bounds.min.z,bounds.max.z]) silhouette.expandByPoint(
      new T.Vector3(x,yPos,z).applyMatrix4(camera.matrixWorldInverse));
  }
  const size = silhouette.getSize(new T.Vector3());
  const aspect = 430/225;
  const half = Math.max(size.y, size.x/aspect, .08) * .53;
  camera.top=half; camera.bottom=-half; camera.right=half*aspect; camera.left=-camera.right;
  camera.updateProjectionMatrix();
  scene.add(root);
  renderer.render(scene, camera);
  const x = 44 + i * 274;
  ctx.fillStyle='#dce4df';
  ctx.fillRect(x,y+41,255,140);
  ctx.drawImage(renderer.domElement,x,y+43,255,134);
  label(title,x,y+205,'bold 17px','#283a34');
  root.removeFromParent();
}
function equipment(id: Parameters<typeof library.createEquipment>[0]) { return library.createEquipment(id); }
function stationed(id: 'deep_fryer'|'pan_hob'|'stand_mixer'|'steamer', vessel: Parameters<typeof equipment>[0]) {
  const station = equipment(id);
  const prop = equipment(vessel);
  const anchor = library.equipmentInfo(id);
  if (!('workPoint' in anchor)) throw Error(id);
  prop.position.fromArray(anchor.workPoint);
  station.add(prop);
  return station;
}
ctx.fillStyle='#eeeee6';ctx.fillRect(0,0,canvas.width,canvas.height);
label('본편 주방 확장 에셋',44,62,'bold 40px','#1d352d');
label('kitchen34-em-prep-v1',1100,58,'20px','#465e52');
row('조리대',90);
[stationed('pan_hob','pan'), stationed('deep_fryer','fry_basket'), equipment('oven'),
 stationed('stand_mixer','mixing_bowl'),stationed('steamer','bamboo_steamer')].forEach((o,i) =>
  thumb(o,i,90,['팬 화구','튀김기','오븐','스탠드 믹서','찜기'][i]));
row('용기와 식기',315);
(['pan','fry_basket','mixing_bowl','mug','platter'] as const).forEach((id,i)=>
  thumb(equipment(id),i,315,['팬','튀김 바스켓','믹싱 볼','머그','플래터'][i]));
row('재료 상태 · 생선',540);
(['whole','prepared','cooking','warning','ruined'] as const).forEach((look,i)=>
  thumb(library.createIngredient('fish',look),i,540,['원물','손질','조리 중','경고','탄 상태'][i]));
row('이벤트 효과 · 접촉 및 상태 전이',765);
const rice = startRice();
rice.tick(4); rice.tick(2); rice.tick(1);
const sample = workAndServe();
const groups = new T.Group();
const target = {anchor:()=>groups, setLook:()=>{}};
const heat = new KitchenPresentationFx(target);
const prep = new KitchenPresentationFx(target);
heat.consume(rice);
prep.consume(sample.sim);
prep.knifeContact(sample.marker,sample.binding);
heat.update(.21); prep.update(.12);
const cues: KitchenCue[] = ['PreparationImpact','ProcessWarning','FoodRuined','DishReturned','WashCompleted'];
cues.forEach((cue,i)=>{
  const model = i===0 ? library.createIngredient('carrot','prepared') : equipment(i<3?'pot':'plate');
  if (i === 2) {
    const charred = library.createIngredient('rice','ruined');
    charred.position.y=.18;
    model.add(charred);
  }
  const effect = groups.getObjectByName(cue);
  if (!effect) throw Error('Missing rendered cue '+cue);
  effect.position.y = i === 0 ? .073 : i < 3 ? .246 : .03;
  model.add(effect);
  thumb(model,i,765,['칼 접촉','과열 경고','탄 음식','식기 반환','세척 완료'][i]);
});
heat.dispose(); prep.dispose(); library.dispose();
reflection.dispose(); room.dispose(); pmrem.dispose(); renderer.dispose();
canvas.dataset.status='ready';

