# 구현: 자동 왕복 운동 상태

기존 Hermes/OMH. 독점 수정 새 `src/visual/levels/PeriodicAxisMotion.ts`, 결과서 `ops/dispatch/2026-11-17-stage13/hermes-periodic-motion-result.md`(5줄 이하). 기존 파일/앱은 수정 금지. commit/push Astra. `/ulw-work`로 구현.

1-5 도마 작업대와 배식 곤돌라 각각에 사용하는 DOM 없는 TS 상태. 원작 상수 없음.

```ts
export interface PeriodicAxisMotionConfig {
 readonly from: number; readonly to: number;
 readonly travelSeconds: number; readonly holdSeconds: number;
 readonly initialElapsedSeconds?: number;
}
export interface PeriodicAxisMotionSnapshot {
 readonly value: number; readonly progress: number;
 readonly phase: 'hold_from' | 'outbound' | 'hold_to' | 'inbound';
 readonly moving: boolean;
}
export class PeriodicAxisMotion {
 constructor(config: PeriodicAxisMotionConfig);
 update(dt: number): PeriodicAxisMotionSnapshot;
 getSnapshot(): PeriodicAxisMotionSnapshot;
 reset(): void;
}
```

from hold → to travel → to hold → from travel 반복. travel>0,hold>=0,from/to 유한수(같아도 허용),initialElapsed>=0 유한수 기본0. cycle length도 유한 양수, 잘못된 config Error. update 비유한/0/음수 dt 무시. 양의 dt는 cycle modulo로 큰 dt를 반복 while 없이 처리하고 overflow 방지를 위해 dt를 먼저 modulo한다. smoothstep t*t*(3-2*t) 위치 보간. progress from0~to1. hold0/정확한 경계에도 유효한 phase. getSnapshot 새 객체. reset은 initialElapsed 위상 복원. 사용하는 private 필드만 선언.

코드 검증/테스트/타입체크/린트/빌드/브라우저 QA 금지. Gemini는 이 API로 별도 구현 중. 구현 완료 / 검증 대기와 worker_done.
