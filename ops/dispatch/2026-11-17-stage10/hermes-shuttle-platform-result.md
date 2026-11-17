# 결과 요약

- `src/visual/levels/ShuttlePlatformState.ts` 신규 구현. 생성자 validate(유한좌표, 상이한 endpoint, 유한 양수 speed). initialProgress clamp 0..1(기본0). setTarget/toggleDestination/stop/update/reset 제공.
- update는 finite 양수 dt만 적용, 실제 거리 기준 일정 속도, 큰 dt도 끝점 정확 정지.
- dock은 progress==0→'from', progress==1→'to', 중간 null. snapshot 새 객체.
- 결과에 향후 controller가 이전 pose로 rider capture -> 상태 update -> 새 pose로 rider transform 순서로 연결함을 한 줄 기록했다.
