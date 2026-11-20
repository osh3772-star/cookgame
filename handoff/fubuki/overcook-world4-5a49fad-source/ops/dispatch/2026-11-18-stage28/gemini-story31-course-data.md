# Gemini: Story 3-1 성 내부 피자 주방 공유 데이터

직전 2-6 순수 회전 모듈 완료 수신, 더 수정하지 않는다. 새 소유 src/visual/levels/Story31KitchenLayout.ts, Story31KitchenCourse.ts, 결과 ops/dispatch/2026-11-18-stage28/gemini-story31-course-data-result.md. 실제 순수 코스 데이터를 구현한다. scene/controller/engine/visual/UI/다른 코스는 수정하지 않는다. commit/push Astra. 테스트·타입 검사·빌드·린트·브라우저 QA 금지.

원본 https://www.youtube.com/watch?v=fZiXZrCJRAQ , Voxel Voice Story 3-1. 자료 C:/Users/eric5/.aside/u/0/sessions/2026-11-18_UETYe2M8TiTbSHkl/artifacts/overcooked2_story_3-1/initial-notes.md, 02_ready_full_layout.png, 03_early_play_a.png. Astra가 직접 초기 프레임 확인. 아래 큰 주방의 좌측 세로 도마 조리대가 좌우 통로를 나누고, 중앙 북쪽 계단이 위쪽 왼편 작은 서비스 타일 구역으로 이어진다. 위쪽 오른편 손님 식당은 벽 밖 비보행 배경이다. 현재 원본 관찰이 계속 진행 중이므로 이동 기믹/주기는 만들지 않는다.

ID course_story_3_1_castle_pizza, recipe base.pizza.cheese, ingredients pizza_dough/tomato/cheese (카탈로그 실제 ID 확인하여 사용). 타이머210초 DEV. 확정 설비: 토마토상자1(큰 주방 좌상 가로대), 치즈상자1(우상 끝), 도우상자1(우하 끝), 도마3(좌측 세로바), 오븐2(계단 오른편 북쪽바), 싱크+건조대1(아래 중앙), 접시3(좌상 가로바2/아래 왼편1), 소화기1(아래 접시 오른편). 북쪽 작은 구역 쓰레기통1. 보라색 패드는 실제 기능 관찰 중이므로 일단 위치만 SERVICE_PAD_PENDING_DEV로 export하고 반환 station으로 확정하지 않는다. 배식구는 북쪽 작은 구역 오른쪽 끝의 세로 설비로 보이나 실제 사용 관찰을 기다리고 provisional 위치만 export한다. 사용자 질문 없이 확정 장비와 데이터부터 구현하고 미확정 항목만 Astra에 보고한다. 필요하면 final source 후 아주 짧은 추가 변경을 한다.

Layout: grid .7 DEV, mainFloor/serviceFloor/stairs rect와 높이, movement/view bounds, station target .7, course/recipes/return/ext IDs. 프레임 기반으로 합리적인 타일 배치를 작성하되 정확 원작 치수라 쓰지 말 것. 큰 주방 가로 약16타일/세로6타일, 북쪽 좌측 서비스 약7x4타일/계단2칸폭은 DEV 초안이며 시각 비례에 맞춰 조정 가능. 큰 바닥 Y0, 위 서비스 바닥 Y0.7 DEV, 연결 계단은 남쪽Y0→북쪽Y0.7로 명시적인 rect+slope 데이터. 동일 좌표 계약을 OMH visual과 Claude collision이 쓸 것이므로 바닥 rect는 중심 x,z,width,depth 형태, stairs에는 min/maxZ와 양 끝 높이를 분명히 제공. 움직임 구현/물리는 넣지 않는다.

Course: world-space STORY31_STATIONS 및 STORY31_COLLISION_BOXES, getStory31SpawnForIndex(1~4명), metadata. 설비 position/workPoint의 y는 해당 바닥 높이를 포함. 필요 surface별 station ID 목록 export. Station 타입은 기존 Kitchen34StationPlacement 사용, oven equipment/initial container 표현은 기존 코스/카탈로그의 실제 convention을 읽어 맞춘다. 원본에서 존재하지 않는 재료함·접시·화구 추가 금지. 좌측 벽의 책/장식은 상자로 오인하지 않는다.

완료 시 최종 공유 Layout export 이름, 좌표/높이, 아직 기능 미확정인 서비스 설비를 짧게 알려라. 구현 완료 / 검증 대기.
