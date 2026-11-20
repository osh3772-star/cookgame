# Astra 배정: 풀무 FX 씬 연결

직전 KitchenBellowsFx 모듈 구현 완료 보고를 받았다. 같은 Gemini 4 Hydrogen (XHigh) 세션에서 후속 연결을 구현한다. 모듈 자체의 타입/시각 검수는 후부키에게 남긴다.

수정 가능 파일은 다음 두 개뿐이다.
- `src/visual/kitchen/Kitchen34InteractiveScene.ts`
- `ops/dispatch/2026-11-17-stage5/gemini-bellows-fx-integration-result.md`

1. 기존 KitchenBellowsFx를 import하고 실제 풀무 GLB의 `bellows_nozzle` 앵커 아래 1회 생성한다. 기존 DLC library의 point API와 manifest를 필요한 만큼 읽어 실제 앵커를 사용한다. 앵커/모델이 없으면 FX를 만들지 않으며 성공 판정이나 가짜 앵커를 만들지 않는다.
2. `syncBellowsVisual(heldByChef: boolean, handSocket?: THREE.Object3D, workActive?: boolean): void`로 기존 메서드를 확장한다. 세 번째 인수 기본값은 false다. Hermes가 컨트롤러에서 실제 bellows active를 이 인수로 넘긴다. held와 workActive일 때 FX.setActive(true), 나머지 false. 기존 걸이/rest/grip 처리를 보존한다.
3. 시간은 씬의 기존 update 경로에서 deltaSeconds를 넘긴다. 별도 RAF/타이머 없음. 라이브러리 재부착·코스/씬 교체·dispose에서 FX를 먼저 해제하고 외부 GLB 자원은 해제하지 않는다. 풀무가 셰프 손 소켓으로 이동해도 노즐을 따라가야 한다.
4. main `679d632`의 컵·그릴 랙 연결 코드를 보존한다. 컨트롤러/앱/입력 파일은 **Hermes 소유**이므로 편집하지 않는다. 원 모듈 수정이 필요하면 Astra에 질문한다.

테스트, 타입체크, 린트, 빌드, 코드 리뷰, 브라우저/시각 QA 금지. 소스 읽기와 구현만 수행한다. commit/push는 Astra 담당이다. 완료 결과서에 연결 API, 앵커 누락 동작, 해제 순서, 후부키 검수 항목을 쓰고 worker_done으로 `구현 완료 / 검증 대기`를 보고한다.
