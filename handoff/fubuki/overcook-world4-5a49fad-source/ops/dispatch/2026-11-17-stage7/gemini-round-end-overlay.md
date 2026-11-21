# 구현: 라운드 종료·재시작 화면

현재 Gemini 세션/모델 유지. 새 `src/visual/story16/Story16RoundEndOverlay.ts`와 `ops/dispatch/2026-11-17-stage7/gemini-round-end-overlay-result.md`(10줄 이내)만 소유. Opus의 app/engine/HUD 파일 수정 금지. 실제 독립 UI 모듈을 만들고 Opus가 연결한다. 기존 Story16HudOverlay의 DOM 방식·색조를 따르는 추가 모듈이며 프레임워크/패키지 교체는 범위 밖이다.

```ts
export interface Story16RoundEndView {
 readonly score:number; readonly deliveredCount:number; readonly expiredOrderCount:number;
 readonly isTestScore:boolean; readonly stars:number|null;
}
export interface Story16RoundEndCallbacks { readonly onRetry:()=>void; readonly onMenu:()=>void; }
export class Story16RoundEndOverlay {
 constructor(container:HTMLElement, callbacks:Story16RoundEndCallbacks);
 show(view:Story16RoundEndView):void;
 hide():void;
 isVisible():boolean;
 dispose():void;
}
```

- 기본 hidden. show는 중앙 modal overlay에 '시간 종료', 점수, 배식 수, 놓친 주문 수, '다시 하기', '코스 선택'을 표시. isTestScore=true면 작은 '개발 점수' 표시. stars=null이면 별 등급을 표시하지 않는다(임계값/별을 추정하지 않음).
- 원본 맵 위에 읽기 쉬운 반투명 배경. H255 PC용 간결한 UI. 모바일 크기에서 넘치지 않게 한다. 기존 UI 문법/분위기 유지, 외부 이미지/폰트/CDN/새 라이브러리 없음.
- type=button, 적절한 dialog/aria label, show 첫 포커스는 다시 하기, hide는 이전 유효 포커스를 복구. 키보드 Tab은 열린 모달 안에서 이동. Enter/Space/클릭이 뒤 게임 입력으로 전파되지 않게 모달 내부에서 처리한다. 전역 키를 가로채는 상시 리스너는 만들지 않는다.
- show 호출 반복으로 노드를 계속 만들거나 중복 리스너를 붙이지 않는다. 숫자/문자 출력은 textContent. 클릭 중복 호출을 차단하고 hide/show에서 재사용 가능하게 한다. 콜백은 게임 구현자 소유이며 여기서 engine/저장/라우팅을 직접 호출하지 않는다.
- dispose는 자신의 DOM과 리스너만 정리, 재호출 안전. 별도 RAF/타이머 없음. 테스트/타입체크/린트/빌드/브라우저 QA/검증 금지.

완료 시 API와 파일 경로, 검증 대기만 10줄 이내로 보고하고 worker_done. commit/push는 Astra.
