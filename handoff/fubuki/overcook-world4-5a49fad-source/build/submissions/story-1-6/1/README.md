# 스토리 1-6 E/M 인계 v1

[게임 실행](http://127.0.0.1:5197/fixtures/scenarios/story16/) · [소품 7종 보기](http://127.0.0.1:5197/fixtures/scenarios/story16/?props=1) · [파일 해시](manifest.json)

열기구 작업대 12개와 식당 작업대 16개를 W 실행기에 장착했다. 게임에서 숫자 키 1~4로 평상시 열기구, 폭풍, 하강, 착지 후 식당을 전환한다. 검수 페이지는 `Story16PlayableApp`의 입력·주문·조리 처리와 기존 셰프를 사용한다. 로컬 서버 재시작은 프로젝트 루트에서 다음 명령을 실행한다.

```powershell
node node_modules/vite/bin/vite.js --host 127.0.0.1 --port 5197 --strictPort
```

## 납품 파일

| 파일 | 용도 |
| --- | --- |
| [balloon.glb](balloon.glb) · [Blender 원본](balloon.blend) | 곤돌라, 기구 외피와 버너, 북쪽 배식대, 12개 작업대, 열기구 계열의 FX 앵커 4개 |
| [restaurant.glb](restaurant.glb) · [Blender 원본](restaurant.blend) | 회색 타일과 파손 목재, 발광 간판, 솥 2개를 포함한 작업대 16개와 FX 앵커 3개 |
| [props.glb](props.glb) · [Blender 원본](props.blend) | 통오이·손질 오이·김·생쌀·익힌 밥·오이 초밥·오염 접시. 각 루트 원점이 소품 바닥에 위치한다. |
| [Story16StagePack.ts](../../../../src/visual/fx/Story16StagePack.ts) · [Story16StageFx.ts](../../../../src/visual/fx/Story16StageFx.ts) | W의 외부 장착 API, 단계별 배경 교체, 불꽃·불티·증기·비·하강 구름 |
| [Blender 제작 스크립트](../../../../ops/domains/E/build_story16.py) | [W 계약](../../../../ops/domains/W/story-1-6-handoff-contracts.json)의 이름·좌표와 [D 시각 명세](../../../../ops/domains/D/story-1-6-visual-spec.md)를 사용한다. |

## W 실행기에 연결

`app.init()`가 끝나면 호출한다. 아래 모듈은 세 GLB URL을 포함한다. 파일을 별도 호스트에 두면 `loadStory16StagePack({ balloon, restaurant, props })`에 각 URL을 전달한다. 전체 실행 예시는 [검수 진입점](../../../../fixtures/scenarios/story16/review.ts)에 있다.

```ts
import { loadStory16StagePack } from './src/visual/fx/Story16StagePack';

const pack = await loadStory16StagePack();
pack.mount(app);

// 실행기를 종료할 때
app.dispose();
pack.dispose();
```

작업대 루트의 X/Z는 W 계약 좌표이며 Y는 바닥이다. 상판은 루트에서 0.80 u 높이에 둔다. W가 작업대를 복제할 때 루트의 위치를 재설정하므로 이 구조로 내보냈다. W는 폭풍에서 왼쪽 작업대 3개를 안쪽으로 옮기고 하강에서 원위치로 돌린다. 김·쌀 상자의 후면 위치는 계약의 `UNSEEN_BACK_ESTIMATED` 값을 따랐다.

W의 `mountExternalStageScene`이 개별 작업대를 복제하면 E/M 연결 코드가 고정 배식대의 장착 시점에 같은 스테이지 그룹으로 배경을 옮긴다. 기본 바닥을 숨기고 W의 `setExternalFxHookHandler`에서 해석한 앵커와 `app.clock`을 사용한다. W에서 작업대 복제 구조나 `stage_floor_<stage>` 이름을 변경하면 아래 장착 테스트에서 확인할 수 있다.

## 검수

```powershell
node node_modules/vitest/vitest.mjs run fixtures/scenarios/story16/assets.test.ts
```

실제 게임에서 작업대를 단계별로 12·12·12·16개 장착했고 기본 작업대 대체는 네 단계 모두 0개였다. 활성 FX는 1·3·1·3개이며 모두 GLB의 이름 있는 노드에서 좌표를 읽었다. [브라우저 실측](../../../../evidence/story16-em-v1/browser-mounts.json) · [열기구](../../../../evidence/story16-em-v1/balloon.png) · [폭풍](../../../../evidence/story16-em-v1/balloon_storm.png) · [하강](../../../../evidence/story16-em-v1/descent.png) · [식당](../../../../evidence/story16-em-v1/sushi_restaurant_after_crash.png) · [소품](../../../../evidence/story16-em-v1/props.png)

