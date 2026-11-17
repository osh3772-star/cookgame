# 구현: 장작 손질 나뭇조각 효과

스모어 모듈은 e9a97ed main 반영 완료. 기존 Gemini로 실제 게임 효과 구현을 계속한다. 새 `src/visual/fx/KitchenWoodChopFx.ts`와 10줄 이내 `ops/dispatch/2026-11-17-stage6/gemini-wood-chop-fx-result.md`만 소유.

```ts
export class KitchenWoodChopFx {
 constructor(anchor: THREE.Object3D);
 emit(): void;
 update(deltaSeconds: number): void;
 dispose(): void;
}
```

장작 손질대 workPoint 앵커에 붙이는 짧은 나뭇조각/톱밥 burst를 만든다. emit 1회가 C 손질 성공1회에 대응한다. 갈색/밝은나무색 작은 칩12~20개를 선할당하고 위·옆으로 퍼졌다가 중력으로 내려가며0.2~0.5초 내 사라지게 한다. 연속 emit은 풀의 빈슬롯/가장오래된슬롯을 재사용한다. 불/소화기와 혼동할 빛·흰연기는 넣지 않는다. 외부이미지/패키지/오디오 없음.

시간은 기존 프레임의 update(dt)만 사용하며 새 루프·타이머 없음. geometry/material은 프레임마다 만들지 않는다. dispose는 자체 자원만 해제하고 그룹 분리, 반복 호출 무해. 외부 anchor는 유지한다. Claude가 씬과 손질 이벤트에 연결하므로 kitchen/story16 파일 수정 금지.

테스트/타입체크/빌드/코드리뷰/렌더검증/해시조사/QA문서 금지. 구현 완료 보고 후 worker_done. commit/push는 Astra.
