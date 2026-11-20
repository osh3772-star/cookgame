# 구현: 공통 주방 캠페인 라운드 HUD

기존 Hermes/OMH. `PeriodicAxisMotion.ts` 완료 확인, 더 수정하지 않는다. 새 `src/visual/campaign/KitchenCampaignHud.ts`와 결과서 `ops/dispatch/2026-11-17-stage14/hermes-campaign-hud-result.md`(5줄 이하)만 소유. 기존 UI 스타일 재사용, 새 패키지 없음. 앱 Copilot, 라운드 상태 Astra, 주방 Gemini와 겹치지 않는다.

```ts
import type { KitchenCampaignRoundSnapshot } from './KitchenCampaignRound';
import type { Order } from '../kitchen/kitchen-core';
export class KitchenCampaignHud {
 constructor(container:HTMLElement,callbacks:{onStart:()=>void;onPause:()=>void});
 render(round:KitchenCampaignRoundSnapshot|null,orders:readonly Order[],actionMessage:string):void;
 dispose():void;
}
```

constructor 한 번 DOM 생성, 기본 숨김. round=null이면 숨김. 활성 시 상단 왼쪽 주문 카드(최대4개 표시; 넘으면 +N), 하단 점수/타이머, 상단 중앙 작은 제목, READY 중앙 시작 버튼. 시작은 버튼 onStart, 일시정지 작은 버튼 onPause. ENDED에서는 시작/일시정지 숨김(앱 공통 결과창 사용). 제목/배지 `timingSource==='development'`일 때 `임시 제한시간`, isTestScore면 점수 옆 `개발 점수`. 과도한 기술 설명 없음. READY 카드 `준비됐나요?`, `Enter / Start 또는 시작 버튼`, PLAYING 카드숨김. 최종 결과창을 여기서 중복 구현하지 않는다.

주문명은 buildBaseCatalog()를 생성자에서 한 번 Map으로 만들어 recipeId→labelKo 조회, 알려지지 않은 ID는 안전 텍스트. 남은 주문시간은 remainingTicks/lifetimeTicks 비율로 progress bar, 비유한수/분모0 안전처리. 20%이하 주황색. 한 번에 매 프레임 DOM을 재생성하지 말고 주문 목록 signature 변경 시만 재구성하고 나머지 textContent/style 값도 변경 시만 대입. 모든 외부 문자열 textContent, innerHTML 금지. 주문 없는 경우 `주문 대기`.

기존 Story16HudOverlay의 반투명 남색/밝은글자/rounded 스타일, 별도 root.dataset 사용(기존 id 중복 금지). pointer-events:none 기본이고 버튼만 auto. 작은 화면에서 주문카드 가로스크롤, bottom score/timer 위치는 터치 조작과 겹치지 않게 CSS media query(coarse/max-width)로 하단185px 확보. z-index40, READY버튼은모달결과/pause보다낮음. actionMessage는 짧은 하단 상태영역 안전텍스트. dispose리스너/노드정리, 두 번호출무해. 새 RAF/timer/window이벤트 없음.

코드 검증/테스트/린트/타입체크/빌드/브라우저QA 금지. 구현 완료 / 검증 대기 및 worker_done. commit/push Astra.
