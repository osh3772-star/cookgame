# 결과 요약

- `src/visual/levels/IslandRotationState.ts` 신규 구현. 생성자 validate(유한 양수 turnSeconds, 반환지연 null 또는 0+), 초기 상태(idle/angle0/halfTurns0/progress0).
- requestTurn는 idle에서만 true, 0→PI 또는 PI→2PI 한 방향 반회전, turning/waiting_return 중 false.
- update는 누적dt로 smoothstep 각도, 큰dt는 while로 다중 경계 처리 후 남는 dt만 다음 반회전에 사용. 반회전 완료마다 halfTurns+1.
- returnDelay non-null: 회전 완료→waiting_return(1.0 대기)→복귀 반회전→idle. null: 처음 회전 후 idle, 다음requestTurn으로 반회전.
- progress: 회전중 0..1, waiting_return/idle 1, 초기/reset 0.
- snapshot/reset은 새 객체·초기화. 세/돔/타이머/RAF/이벤트/파일 없음.
