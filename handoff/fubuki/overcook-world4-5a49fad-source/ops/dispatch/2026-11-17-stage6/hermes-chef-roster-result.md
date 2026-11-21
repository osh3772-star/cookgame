# 두 셰프 위치·선택 상태 모듈 결과

기준 커밋 `ff997f4`. 새 `src/visual/kitchen/KitchenChefRoster.ts`만 추가. 테스트·검증 없음.

- 내부 pose 2개·활성 인덱스 0/1. 생성자: ID 중복·빈 ID·좌표/yaw 비유한 → Error.
- switchChef는 활성 인덱스만 전환. pose 보존. getPose/setPose는 새 객체 반환.
- reset은 생성자 초기 pose·첫 활성으로 복원.

검수는 후부키가 담당. `구현 완료 / 검증 대기`.
