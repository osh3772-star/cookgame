# Claude Opus: Story 3-1 성 내부 피자 주방 게임 연결

2-6 중앙 완료 보고 수신. 완료한 중앙/데이터/회전 파일은 Astra가 index에 고정했으며 OMH 남쪽 틈 시각 수정과 진입 파일을 묶어 main에 반영할 예정이다. 즉시 다음 구현을 진행해도 된다. 새 소유 Kitchen34PlayController.ts, Kitchen34InteractiveScene.ts, 필요한 Story16PlayableApp.ts, 새 Story31FloorGeometry.ts/고도 연결 보조모듈. Gemini가 Story31KitchenLayout.ts/Story31KitchenCourse.ts 작성 중, 그 파일은 완료 인계 전 수정 금지. 결과 stage28/claude-story31-integration-result.md 10줄. 테스트/타입 검사/린트/빌드/브라우저 QA 금지. commit/push Astra.

원본 https://www.youtube.com/watch?v=fZiXZrCJRAQ , Voxel Voice, 게임 내 3-1 카드 확인. C:/Users/eric5/.aside/u/0/sessions/2026-11-18_UETYe2M8TiTbSHkl/artifacts/overcooked2_story_3-1/initial-notes.md, READY/초반 PNG. 확정: 아래 큰 주방 + 중앙 북쪽 짧은 계단 + 북쪽 왼쪽 작은 서비스 구역. 북쪽 오른쪽 식당은 비보행 배경. 도우/토마토/치즈 기본 피자, 3도마/2오븐/싱크+건조대/접시3/소화기. 계단 왼쪽 아래 주방의 세로 조리대가 동선을 나눈다. 보라색 패드/배식구/계단 또는 맵 이동 기믹은 Aside 실제 사용 관찰 중이다. 아직 미확정 기능을 추측하지 말고 확정된 조리·프리셋·입력·공유 좌표 연결부터 실제 구현한다.

course_story_3_1_castle_pizza, base.pizza.cheese, duration210 DEV. Copilot이 카탈로그/라운드/prototype 작성 중. Gemini 작업서 stage28/gemini-story31-course-data.md의 실제 Layout exports를 읽고 연결한다. 제안: mainFloor Y0, serviceFloor Y0.7, stairs 남Y0→북Y0.7, 모두 DEV 치수. 원작 계단의 높이와 실제 경로를 반영하도록 셰프 발·보유물·프롬프트·station workPoint와 바닥 물건 착지 높이가 같은 floor height 함수를 사용하게 한다. 납작한 평면에 계단 그림만 넣고 완료하지 않는다. 다른 맵의 Y0/플랫폼 동작은 보존한다. 중앙 경로의 계단만 오르내리게 하며 위 식당/벽을 수평 거리만으로 관통하거나 높은 서비스 구역 물건을 아래에서 집지 않도록 고도 차이를 적용한다. 추후 기믹 관찰 결과가 오면 같은 ownership 범위에서 연결한다.

OMH는 2-6 틈 수정 후 Story31CastleVisual.ts 작성 예정이다. 예정 API new Story31CastleVisual(); root, mainKitchenGroup, serviceKitchenGroup, stairsGroup; setAtmosphereTime(simSeconds); dispose(). 각 group은 world-origin transform을 유지하고 geometry와 station은 Layout 절대 world 좌표/높이를 쓴다(중복 높이 가산 방지). 외부 station은 visual에서 dispose하지 않는다. 아직 파일이 없으면 독립 central 로직부터 작성.

공통 피자 도우→썰기, 토마토/치즈 썰기→도우에 조합→오븐→접시/배식 흐름은 기존 kitchen core/cooking vessel 표현을 그대로 연결한다. 새 레시피나 장비 표현을 임의 우회하지 않는다. 확정되면 서비스 패드 dirty return와 세척 연결. 1~4인 spawn/input/단일simtick, pause/retry/course switch/dispose, 보호파일/수락 잠금/원래 1-6 전환 보존. 오디오 금지.

필요한 원본 미확정 항목은 짧게 Astra에 묻고 나머지 구현을 계속. QA 대신 후부키 실기 항목만 결과에 남긴다.
