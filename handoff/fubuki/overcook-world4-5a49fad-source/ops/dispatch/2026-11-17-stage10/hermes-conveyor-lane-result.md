# 결과 요약

- `src/visual/levels/ConveyorLaneState.ts` 신규 구현. 길이·속도·간격 검증(유한 양수, 간격≤길이). enqueue는 공백/비동일 ID 및 입구 공간 부족 시 false, 새 물품은 progress=0.
- update는 유한 양수 dt만 적용, `speed*dt/length` 이동, 선두 progress<=1, 뒤 물품은 앞 물품 progress-spacing/length 상회 금지, 역방향 이동 금지, 출구 정체 물품은 자동 폐기 없이 정지.
- peekExit/takeExit는 출구 도착 선두 반환/제거, 중간 remove는 다음 update 때 흐름 이어짐. snapshot 새 배열, clear 지원. 타이머/RAF/DOM/Three/파일/난수 없음. 결과서 8줄 이내.
