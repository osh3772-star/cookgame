# 구현: 공통 주방 재료 던지기·받기·바닥 회수

기존 Gemini. 1-5 외형 로더 완료 확인. 다음 실제 기능은 공통 주방에서 재료 던지기다. Claude는 실제 한도 중이므로 현재 Gemini가 구현한다. 독점 수정 `src/visual/kitchen/kitchen-simulation.ts`, `Kitchen34PlayController.ts`, `Kitchen34InteractiveScene.ts`, 필요 시 `KitchenVisualBridge.ts`, 새 `src/visual/movement/KitchenIngredientFlight.ts` 등 투척 전용 도우미, 결과서 `ops/dispatch/2026-11-17-stage16/gemini-ingredient-throw-result.md`(12줄 이하). 앱/입력/캠페인/Story16StateEngine/GLB/잠금 파일은 수정 금지. commit/push Astra.

현재 입력은 Q/T/Y→throw가 있지만 앱이 아직 연결하지 않는다. controller 공개 API를 `throwHeldIngredientAt(chefX:number,chefZ:number,yawRad:number): {readonly ok:boolean;readonly message:string}`로 제공한다. 앱은 다음 Copilot 작업에서 연결한다. controller.tick의 기존 dt로 비행을 진행하며 새 RAF/timer 없음. 개발 상수는 `_DEV`로 표시하고 원작 거리/속도/중력 실측으로 주장하지 않는다.

## 실제 기능

- 손의 개별 재료(whole/prepared)를 바라보는 방향으로 포물선 투척. 접시/냄비/팬/완성접시/배낭/풀무/목재는 거절하고 소유권 유지. 근거: 요리명세 11.6 공식 원재료 투척 및 기존 kitchen-simulation의 IngredientRuntimeEntity/EntityOwnerType.WORLD.
- launch에서 hand→WORLD 한 번만, 비행체 ID와 ingredient ID 고정. 재료 준비 상태와 revision 보존·증가 규칙 일관. 위치/속도는 비행 도우미, 소유권은 simulation만 수정한다. 중복 착지/같은ID재시도/이미수용한재료는 다시 소비/복제하지 않는다. 새 도메인 메서드는 actor/entity/station 존재·owner·revision 등 모든 거절을 변경 전에 판단한다. 정상 거절은 한국어 actionMessage/CommandRejected로 처리하며 앱으로 예외를 누출하지 않는다.
- 비행 중 빈손 셰프 근처를 통과하면 받기. 발사 셰프는 초기 탈출 구간에서 자기 손으로 바로 회수하지 않는다. 다른 손이 차면 반사/계속 비행하며 재료를 삭제하지 않는다. 비활성 셰프도 현재 pose/손을 고려한다.
- 빈 counter/chopping_board 착지 시 해당 station으로 소유권 전환. 준비된 재료를 놓을 수 있는 설비 규칙을 기존과 일치시킨다. 용기가 놓인 station은 현재 재료/준비 상태/레시피/용기 용량을 기존 삽입 로직과 동일하게 판단하여 호환 시 정확히 한 번만 수용한다. 비호환·가득 참이면 근처 바닥으로 떨어져 회수 가능, 조용히 삭제 금지.
- 바닥에 떨어진 재료는 계속 표시되고 빈손 Space 상호작용으로 가까운 것을 회수. 같은 재료 ID 유지, 중복 렌더/중복회수 금지. 이동 발판 위에 착지한 바닥 재료는 해당 로컬좌표로 함께 이동(회전섬/셔틀/1-5 배식 곤돌라). 허공/물에서 땅높이를 통과하면 떨어짐 애니메이션 뒤 WORLD 재료를 명시적 loss 이벤트/메시지와 함께 정리한다. 카운터 틈을 무조건 성공 착지로 바꾸지 않는다.
- 비행 충돌은 작은 시간/거리 substep 또는 swept segment로 처리하여 빠른 재료가 셰프/카운터를 통과하지 않게 한다. 값이 비유한수거나 긴 dt일 때 무한루프 금지. 경로 샘플에서 가장 먼저 만난 유효 충돌 처리. 재료 표시는 기존 ingredient library/descriptor 재사용; 단순 대체 공만으로 완료하지 않는다. station/hand 모델과 WORLD 모델이 동시에 남지 않게 한다.
- pause에는 dt 안 들어오므로 정지. course 재선택/재시작/dispose에서 flight/floor maps와 모델 정리. 저장된 손/접시 수량 및 레시피 엔진과 기존 코스 동작 유지. 오디오 연결 금지.

임의 원작 별/점수/완성도 변경 금지. 구현 중 수용 경계가 불명확하면 개발 정책과 남은 원작 확인 항목을 짧게 보고하되 나머지 기능은 계속 구현한다. 코드 검증/테스트/타입체크/린트/빌드/브라우저 QA/리뷰 루프 금지. 구현 완료 / 검증 대기와 worker_done.
