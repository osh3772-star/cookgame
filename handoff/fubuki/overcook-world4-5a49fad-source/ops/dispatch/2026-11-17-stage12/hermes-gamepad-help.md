# 간단 구현: 게임패드 연결 조작 안내

기존 Hermes/OMH. GamepadInput.ts는 이제 Gemini가 연결 경계 구현을 이어받으므로 수정하지 않는다. 새 `src/visual/input/GamepadHelpOverlay.ts` 및 결과서 `ops/dispatch/2026-11-17-stage12/hermes-gamepad-help-result.md`(4줄 이하)만 소유한다.

```ts
export class GamepadHelpOverlay {
 constructor(container:HTMLElement);
 update(connected:boolean,label:string|null):void;
 dispose():void;
}
```

연결되었을 때만 작고 읽기 쉬운 안내를 화면 하단 중앙(점수·타이머 위, bottom:76px, max-width:calc(100vw - 24px))에 표시한다. 기존 Story16HudOverlay의 폰트/반투명 짙은 배경/밝은 글자 스타일을 재사용한다. pointer-events:none, z-index40, 줄바꿈 허용. 문구 `게임패드 · A 집기/놓기 · X 작업 · LB 셰프 전환 · Start 시작/일시정지`. 현재 게임 앱에서 처리하지 않는 Y 던지기는 안내하지 않는다.

기본은 숨김. update(false)는 숨김, update(true,label)는 표시하고 장치 이름은 title 속성 또는 텍스트 안전 대입만 한다(innerHTML 금지). DOM을 매프레임 재생성하지 않고 값이 변할 때만 텍스트/표시를 갱신한다. dispose는 생성한 요소만 제거, 여러 번 호출해도 무해. 새 타이머/RAF/이벤트/패키지/프레임워크 없음. 앱은 Copilot이 연결한다. 기존 파일에 임의 부착하지 않는다.

검증/테스트/빌드/타입체크/브라우저QA 금지. 구현 완료 / 검증 대기 및 worker_done. commit/push Astra.
