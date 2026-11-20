# 구현: 본편 1-3 플레이 연결과 지속 주문

소화기 완료 보고 수신. 이어서 실제 1-3 맵과 새 주문 도착 상태를 공통 엔진에 연결한다. 소유: `src/visual/kitchen/Kitchen34PlayController.ts`, `Kitchen34InteractiveScene.ts`, 필요 시 `KitchenExtinguisherState.ts`/`KitchenOrderArrivalState.ts`의 연결용 API, 기존 `src/visual/levels/Story13KitchenCourse.ts`의 작은 연결 보완, 결과서 `ops/dispatch/2026-11-17-stage20/gemini-story13-and-orders-result.md`(8줄 이하). **Story13KitchenVisual.ts는 OMH가 작성 중이며 수정 금지**. 앱/입력/캠페인/라운드/HUD는 이번에 수정하지 않는다. commit/push Astra.

## 1-3 연결

- 입력: `story13-reference-notes.md`와 지정된 원본00:14 이미지, Astra가 만든 Story13KitchenCourse.ts. course `course_story_1_3_sushi_wash`, 표시 `스토리 1-3 · 두 구역의 초밥 주방`. recipe는 새우 사시미 + 오이 초밥, 모든 좌표는 DEV.
- 좌측 쌀/새우/김, 우측 오이, 위 도마3/냄비3, 접시4, 좌하 배식구, 우하 싱크+반환. 긴 구분 작업대 아래 통로로만 좌우가 연결된다. 모델 크기가 개발 grid .63과 맞지 않으면 필요한 전용 station scale/위치를 최소 보완하고 데이터와 collider/workPoint 출처를 맞춘다. 원본과 다른 통로를 열지 않는다.
- preset union/registry/reset/activeStationMap/crate IDs/장비 mounting/snapshot/custom-layout API/obstacles/spawn/walkable/투척 바닥 좌표/코스전환 및 dispose에 연결한다. 기존1-1/1-2/1-5/개발코스는 보존한다.
- 이 맵은 싱크가 명확히 보이므로 `requiresWashOnReturn:true`를 사용한다. 배식→더러운 접시 반환→싱크 세척→재사용으로 이어져야 한다. 별점/해금/정확 반납 지연은 미확정, 기존 DEV 지연을 명시한다. 반납대 점유 큐와 접시4개 고유 ID 유지.
- OMH visual 계약은 같은 폴더 `hermes-story13-visual.md`에 있다: Story13KitchenVisual(options?:{includeFallbackExtinguisher?:boolean}), root/getEnvironmentLoadStatus/dispose. 파일 도착 전에도 이 계약으로 scene 연결을 작성하고 다른 워커를 기다리며 검증하지 않는다.
- 방금 구현한 소화기 도구를 1-3의 STORY13_EXTINGUISHER_STAND_ID/XZ로 확장한다. 고유 소화기1개, 1-2와 같은 들기/분사/내려놓기/리셋, 맨손 즉시소화 차단. 단일 인스턴스를 쓰는 경우 visual의 fallbackExtinguisher는 false로 지정해 중복 방지. 소화기 상태를 레벨마다 나누되 다른 코스로 가져가지 않는다.

## 지속 주문 연결

`KitchenOrderArrivalState.ts`는 main 50ff72a에서 호출 계약에 맞게 보완됐다. `seed()`/`advance()`는 **recipeId 배열**을 반환하고 orderId는 controller의 증가 카운터가 만든다. DEV initialCount2/maxPending4/interval8s, round-robin이며 벽시계를 쓰지 않는다.
- 각 common-kitchen 코스 reset/select에서 preset.recipeIds로 새 스케줄러를 만들고 seed() 결과를 addOrder한다. 같은 recipe1종도 초기2개를 허용한다. 기존 min(3, recipes.length) 초기 주문은 대체한다.
- 실제 simulation 진행 시간과 같은 dt만 advance에 넣는다. tick/stepTicks 호출 경로를 읽고 중복 발행이 없게 공통 진행 경로 한 군데에 연결한다. READY/종료/일시정지에서는 앱이 dt를 주지 않는 기존 게이트를 유지한다. 새 RAF/Date.now/타이머 금지.
- pendingCount는 현재 활성 주문 수다. cap 이하에서 도착 배열을 addOrder하고 고유 orderCounter 증가. 모든 주문이 만료돼도 시간이 지나면 다시 도착해야 한다.
- 성공 배식 직후의 기존 즉시 addOrder 코드는 제거해 이중 보충을 막는다. 배식 성공/실패 점수 및 반환 처리는 유지한다. reset/course switch 시 이전 schedule 누적·index 폐기. 개발 샌드박스도 지속 주문을 사용하며 정확 원작 간격/난이도라고 주장하지 않는다.

현재 Copilot의 1-3 candidate 진입/180초 DEV 라운드 파일이 작업 폴더에 완료 상태로 있으며 Astra가 이 맵과 함께 커밋할 예정이다. 코드 검증/테스트/타입체크/린트/빌드/브라우저 QA 금지. 잠금/수락 파일 보호. 구현 완료 / 검증 대기 및 worker_done.
