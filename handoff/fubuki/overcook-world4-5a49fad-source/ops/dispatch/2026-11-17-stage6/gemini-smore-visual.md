# 구현: 완성 스모어 3D 표현

다음 실제 기능 구현이다. 기존 Gemini 세션을 유지한다. 소유는 새 `src/visual/fx/KitchenSmoreVisual.ts`와 10줄 이내 `ops/dispatch/2026-11-17-stage6/gemini-smore-visual-result.md`뿐이다. Claude가 모닥불 코스를 연결 중이므로 scene/controller/catalog/app은 수정하지 않는다.

```ts
export type SmoreVariant = 'plain' | 'chocolate' | 'banana' | 'chocolate_banana';
export class KitchenSmoreVisual {
  readonly root: THREE.Group;
  constructor(variant?: SmoreVariant);
  setVariant(variant: SmoreVariant): void;
  dispose(): void;
}
```

- Three.js로 실제 입체 완성 스모어를 제작한다. 두 장의 금갈색 사각 크래커(홈/작은 구멍), 구워진 마시멜로와 가장자리 갈색, 선택형 초콜릿 조각/바나나 단면을 층으로 쌓는다. root 원점은 바닥 중앙, 전체 폭 약0.26m 높이0.11m, 접시 contents 앵커에 놓기 적합한 크기. 제작값이다.
- 외부 이미지·패키지 없이 geometry/material. 뭉뚱그린 단색 상자 하나가 아니라 각 재료가 식별되는 표면/형태를 만든다. 음식에 과한 particle/light 효과를 넣지 않는다.
- constructor에서 모든 변형 재료를 만들어 두고 setVariant는 표시 여부만 바꾼다. 같은 variant 반복 호출로 자원을 만들거나 축적하지 않는다. 기본 plain. 애니메이션/타이머/자체 루프 없음.
- dispose는 자체 geometry/material만 중복 없이 해제하고 root를 분리한다. 반복 dispose는 무해하다. 외부 접시/앵커는 해제하지 않는다.
- 완성품 표시와 제출 판정은 별개다. 레시피 로직이나 상태를 이 모듈에서 판정하지 않는다. Claude에게 전달할 API 위반이 필요하면 Astra에 먼저 알린다.

코드를 완성해 worker_done. 테스트/타입검사/빌드/코드리뷰/브라우저/렌더 검증/QA문서/해시조사 금지. 구현 보고만 10줄 이내. commit/push는 Astra.
