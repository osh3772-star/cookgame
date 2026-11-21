# 결과 요약

-new src/visual/kitchen/KitchenOrderArrivalState.ts: KitchenOrderArrivalConfig, KITCHEN_ORDER_ARRIVAL_CONFIG_DEV, KitchenOrderArrivalState. seed/advance/reset 계약 구현. dt 기반으로만 누적, cap 초과는 interval에서 정지 후 미발행.
- advance는 seed 후에만 작동, pendingCount가 cap 미만이고 interval 도달 시 프레임당 최대 1개 발행, elapsed 차감 후 interval 미만 유지(폭주 방지), 레시피는 결정적 round-robin, 인덱스 실제발행 시만 증가.
- 잘못된 pendingCount(음수/NaN/비정수)는 안전하게 발행 거절. 결과서 5줄 이하.