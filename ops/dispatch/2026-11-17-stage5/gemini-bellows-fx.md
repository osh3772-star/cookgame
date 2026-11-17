# Astra 배정: 풀무 바람 FX 모듈

사용자가 기존 Gemini CLI를 Gemini 4 Hydrogen (XHigh)로 변경했다. 현재 선택된 모델과 세션을 그대로 사용한다. 이전 컵/그릴 랙 씬 연결 Task는 Claude가 이어받았으므로 그 작업을 재개하지 않는다. 총괄 Astra, 검증 후부키 원칙을 따른다.

## 목적과 수정 범위

Claude가 구현한 풀무 작업 상태는 있지만 바람 FX가 아직 없다. 독립 모듈을 만들어 다음 씬 연결에서 사용할 수 있게 납품한다.

수정/생성 가능 파일은 두 개뿐이다.
- `src/visual/fx/KitchenBellowsFx.ts`
- `ops/dispatch/2026-11-17-stage5/gemini-bellows-fx-result.md`

읽기 전용 입력: 기존 `src/visual/fx/KitchenApplianceFx.ts`의 효과 스타일·자원 소유 방식, `ops/dispatch/2026-11-17-stage5/claude-heat-result.md`. 필요한 범위만 읽고 전체 프로젝트 탐색은 하지 않는다.

## 공개 API와 동작

```ts
export class KitchenBellowsFx {
  constructor(anchor: Object3D);
  setActive(active: boolean): void;
  update(deltaSeconds: number): void;
  dispose(): void;
}
```

1. 전달받은 `bellows_nozzle` 앵커 아래 자체 Group을 생성한다. 바람은 노즐 로컬 +Z 방향으로 흐르는 짧고 옅은 바람 선/입자로 표현한다. 외부 이미지·새 패키지 없이 Three.js 기본 geometry/material을 사용한다. 기존 소화기 분말·불꽃과 구분되는 중립색 저밀도 효과를 만든다. 크기·속도는 제작값이며 원작 실측값으로 쓰지 않는다.
2. `setActive(true)` 동안만 입자를 방출한다. 같은 active 값을 프레임마다 넣어도 재시작/자원 할당을 반복하지 않는다. false로 바꾸면 새 방출은 멈추고 기존 입자가 짧게 소멸한다.
3. 시간 진행은 호출자가 전달한 update(dt)만 사용한다. 자체 프레임 루프나 타이머는 만들지 않는다. 매 프레임 geometry/material을 생성하지 않고 미리 만든 풀을 재사용한다.
4. dispose는 자체 Group을 부모에서 제거하고 자신이 생성한 자원만 해제한다. 외부 anchor·GLB geometry/material은 해제하지 않는다. 반복 dispose와 dispose 후 update는 안전하게 무시한다.
5. 향후 호출자는 씬 생성 시 1회 생성, 풀무 bellowsActive 상태를 setActive에 전달, 기존 프레임 루프에서 update, 씬 종료 시 dispose한다. 이번에는 씬/컨트롤러 연결 코드를 수정하지 않는다.

## 검증 및 보고

테스트·타입체크·빌드·린트·코드 리뷰·렌더·브라우저 QA·성능 측정을 실행하지 않는다. 구현 코드와 결과서만 작성한다. 기존 `KitchenApplianceFx.ts`, 계약, kitchen/story16 파일, 공용 원장, 잠금 파일, 다른 워커 파일은 수정하지 않는다. 커밋·푸시는 Astra 담당이다.

완료 보고에 API, 연결 예시, 자원 소유권, 미검증 시각 파라미터, 후부키 검수 항목을 적고 현재 Task/Dispatch의 worker_done을 보낸다. 상태는 구현 완료 / 검증 대기다. 한도 오류가 다시 나오면 다른 모델을 임의 선택하지 말고 Astra에 보고한다.
