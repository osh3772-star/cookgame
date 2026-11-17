# 결과 요약

- `src/visual/levels/PeriodicAxisMotion.ts` 신규 구현. 생성자 검증(travel>0, hold>=0, from/to/initialElapsed 유한수, initialElapsed 기본0). cycle=2*(travel+hold). update는 비유한/0/음수 dt 무시, dt 먼저 modulo 하여 overflow 방지. hold_from→outbound→hold_to→inbound→hold_from 반복, smoothstep t*t*(3-2*t) 보간. reset은 initialElapsed 위상 복원. 결과서 5줄 이내.
