# 추가 구현: 라운드 연결 뒤 대시 앱 연결

Copilot 현재 stage14 앱 소유권 안에서 라운드 구현 다음으로 수행한다. 앱 외에 `src/visual/input/GamepadHelpOverlay.ts`, `public/prototype.html`의 짧은 조작 설명 변경을 추가 허용. 다른 워커 파일 수정 금지.

Astra가 `ChefDashState.ts`, MovementController.step의 추가 인자, KeyboardInput의 Shift→dash, GamepadInput의 RT7→dash를 구현했다. `ChefDashState`는 셰프별 한 개를 Map으로 보관한다. 시작 yaw는 현재 입력 방향이 있으면 카메라 상대 입력을 world direction으로 바꿔 atan2, 없으면 현재 chef yaw. `start(yaw)`는 쿨다운 중 false. 매 프레임 `advance(플레이 가능한 dt)`가 dashSeconds와 walkSeconds를 분리 반환한다. 활성 셰프는 dash slice를 먼저 이동하고 나머지 slice만 기존 입력으로 이동. 비활성 셰프도 advance하여 쿨다운은 경과하되 이동하지 않는다. 전환/취소/일시정지/clearAllInput에서 모든 burst cancel(), 재시작/코스 재선택에서 reset(). 대시 때문에 손의 음식/용기를 버리지 않는다.

MovementController.step(state,inputX,inputY,cameraYaw,isCarrying,dt,speedMultiplier=1,isWalkable?)를 사용한다. 대시 world direction을 screen input으로 역변환: screenX=cosYaw*worldX-sinYaw*worldZ, screenY=-sinYaw*worldX-cosYaw*worldZ. 대시는 frame.speedMultiplier, 보통 이동은1. 둘 다 kitchen의 movingPlatform 코스라면 isWalkable 콜백을 전달해 내부0.12 이하 substep마다 바다/허공 횡단을 차단한다. 기존 최종 walkable/충돌 보정도 유지. 추가 RAF/timer 없다. 두 slice 중 마지막의 0초 step으로 대시 이동 상태를 지우지 않는다. 필요하면 프레임 시작/끝 위치의 실제 이동거리로 속도/움직임 최종 값을 합산해 애니메이션에 전달한다.

READY/ENDED/일시정지/결과 화면에서는 새 dash 명령을 버린다. 새 on-demand 단발 명령이며 키/RT 계속 누른 상태에서 자동 반복하지 않는다. 원작 수치 미측정: 지속0.18초/쿨다운0.7초/배속2.2는 `_DEV` 값이다. 별도 셰프 충돌 밀치기/낙하/튜토리얼 연출은 이번 대시에 포함하지 않는다.

실제 앱 연결 뒤 패드 안내에 `RT 대시`, prototype 조작에 `Shift 대시`를 추가한다. 던지기는 아직 연결하지 않으므로 새 기능으로 광고하지 않는다. 완료 결과서에 대시까지 포함하고 검증 대기임을 명시. 코드 검증/테스트/타입체크/빌드/브라우저 QA 금지.
