# 본편 34종 주방 에셋 · Astra E/M 인계

`kitchen34-em-prep-v1` · `PREPARED` · 2026-11-17

## W에서 장착하기

`Kitchen34AssetLibrary.load()`는 이 디렉터리의 두 GLB를 읽는다. W의 `KitchenFullCatalogSandbox`가 준비된 뒤 아래처럼 장착한다. 반환값에는 실제로 매칭한 노드와 남은 폴백이 들어 있다. 별도 배포 위치를 사용할 때는 `load({equipment, ingredients})`에 두 URL을 전달한다.

```ts
import { Kitchen34AssetLibrary } from '../../../../src/visual/fx/Kitchen34AssetLibrary';

const library = await Kitchen34AssetLibrary.load();
const mount = library.mountSandbox(sandbox);
const milestones = sandbox.runAllBase34SandboxChecks();
```

프로젝트의 실제 샌드박스 클래스에 장착하면 스테이션 12개와 필수 용기 9개가 매칭되고 폴백은 0개다. `cup`과 `combo_tray`까지 용기 모델은 총 11개다. 장착용 루트에는 W의 월드 배치가 들어 있다. 손이나 조리대에 붙일 개별 모델은 `library.createEquipment('pan')`처럼 생성하면 로컬 원점에 놓인다. `equipmentInfo(id)`에서 용기의 `gripAnchor`와 `restAnchor`, 조리대의 로컬 `workPoint`를 읽을 수 있다. 하나의 샌드박스 수명 동안 라이브러리 한 개를 유지하고 화면에서 인스턴스를 제거한 뒤 샌드박스, 라이브러리 순서로 정리한다. 개별 인스턴스의 재질을 직접 편집할 때는 해당 재질을 복제한다.

| 파일 | 내용 |
|---|---|
| [equipment.glb](equipment.glb) · [equipment.blend](equipment.blend) | 팬과 화구, 튀김기와 바스켓, 오븐, 믹서와 볼, 찜기와 대나무 통, 머그, 컵, 플래터 등 |
| [ingredients.glb](ingredients.glb) · [ingredients.blend](ingredients.blend) | 재료 22종 × 원물·손질·조리 중·경고·탄 상태, 독립 루트 110개 |
| [manifest.json](manifest.json) | 루트 ID, 별칭, 소켓 및 작업점 좌표 |
| [presentation-inputs.json](presentation-inputs.json) | 제작에 사용한 W 노드 목록과 22종 재료별 D/W 재질·실루엣 입력값 |
| [work-clips.json](work-clips.json) | Three.js에서 `AnimationClip.parse`로 읽을 수 있는 칼질·세척 가산 클립 |

재료는 예를 들어 `library.createIngredient('fish', 'warning')`로 꺼낸다. 보여 줄 상태와 허용되는 공정은 W 레시피 카탈로그와 시뮬레이션이 결정한다. 장비·FX 모양은 [실제 렌더 검수표](../../../../evidence/kitchen34-v1/contact-sheet.png)에서 확인할 수 있다.

## M 클립과 효과 연결

[`KitchenPresentationFx`](../../../../src/visual/fx/KitchenPresentationFx.ts)는 시뮬레이션 세션당 하나씩 생성한다. W 프레임 루프에서 입력 처리와 장면 배치가 끝난 뒤 `fx.consume(simulation)`, 이어서 `fx.update(deltaSeconds)`를 호출한다. `anchor(entityId, stationId)`는 작업점의 Three.js 오브젝트를 반환하고, `setLook(entityId, look)`는 해당 개체의 내용물이나 식기 외관을 교체한다. `warn`으로 기존 경고음/UI를 연결할 수 있다. 종료 시 `fx.dispose()`를 호출한다.

| 사건 | 입력 및 표현 |
|---|---|
| `PreparationImpact` | 현재 W에서는 T03 `chop_impact` 마커를 `fx.knifeContact(marker, binding)`로 전달한다. 활성 `actorId`, `runId`, 재료·작업대 ID, 시뮬레이션 틱을 묶어 전달하면 마커의 월드 접촉점에서 칼 파편이 재생된다. |
| `ProcessWarning` | 시뮬레이션 경고 진입에서 황색 링·느낌표를 한 번 재생한다. |
| `FoodRuined` | 용기의 내용물을 탄 모델로 바꾸고 연기를 재생한다. |
| `DishReturned` | 반환된 동일 식기의 `dirty` 값에 맞춰 외관을 바꾸고 착지 링을 재생한다. |
| `WashCompleted` | 세척한 동일 식기의 외관을 복원하고 물방울을 재생한다. |

[`createKitchenWorkClip`](../../../../src/visual/fx/KitchenWorkClips.ts) 또는 패키지의 JSON을 통해 `kitchen_knife_contact`와 `kitchen_wash_scrub`을 기존 자세에 가산 재생한다. 칼질은 T03의 0.32초 주기와 정규화 접촉점 0.55에 맞췄다. 세척은 0.56초짜리 표현용 루프다. 작업 시작 시 재생하고 작업이 끝나거나 취소되면 가중치를 내려 종료한다. 실제 작업 진행률은 시뮬레이션이 소유한다. 두 클립 모두 프록시 셰프 관절로 검증했다. C/T08 최종 리그에서 칼끝·그립·싱크 접촉을 검증하는 단계가 남아 있다.

## Q 검수와 재현

[독립 판정 및 증거](../../../../evidence/kitchen34-v1/result.json)에는 Story 1-6 두 URL의 배식 기록, 단계별 장착 수, 입력 해시, 전체 테스트 결과와 K052 재현값이 있다. K052의 수정 대상은 W의 `KitchenSimulation.tick`이다. 경고 단계에서 단일 6틱과 분할 4+2틱의 배식 가능 상태가 일치해야 하고, 단일 7틱에서도 완료·경고·탄 사건이 순서대로 한 번씩 발생해야 한다.

프로젝트 루트에서 실행한다.

```powershell
node build/assets/story-1-6/verify-incoming-packs.mjs --base34-glb build/submissions/kitchen34/1/equipment.glb
node node_modules/vitest/vitest.mjs run fixtures/scenarios/kitchen34/assets.test.ts
node node_modules/vite-node/vite-node.mjs fixtures/scenarios/kitchen34/verify-heat-steps.ts
node fixtures/scenarios/kitchen34/record-result.mjs
```

마지막 명령은 저장된 브라우저 로그를 읽고 단위 검사·두 타입 검사·잠금 검증·K052를 다시 실행해 판정 JSON을 갱신한다. K052가 실패하면 종료 코드는 1이다.

브라우저 재현은 `node node_modules/vite/bin/vite.js --config fixtures/web/story-1-6.config.mjs`로 W 엔트리를 실행한 뒤 [키보드 검수 스크립트](../../../../fixtures/scenarios/kitchen34/keyboard.repl.js)를 Aside REPL에서 수행한다. 스크립트 앞에 `const observed=false;` 또는 `const observed=true;`를 넣어 각각 새 탭에서 검수한다. 출력의 `RESULT` 뒤 JSON이 각 URL의 입력·상태 기록이다.

GLB를 재제작할 때는 [W 입력 추출기](../../../../ops/domains/E/export_kitchen34_inputs.ts)를 vite-node로 실행한 뒤 Blender 5.3 백그라운드에서 [Blender 제작 스크립트](../../../../ops/domains/E/build_kitchen34.py)를 실행한다. 가산 클립은 [M 내보내기 스크립트](../../../../ops/domains/M/export-kitchen-work-clips.ts)를 vite-node로 실행해 갱신한다.

