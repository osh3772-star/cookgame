# 간단 수정: 후부키 TS6133 보고

현재 열린 GitHub Copilot CLI와 사용자 설정 모델을 그대로 사용한다. 후부키 보고 `KitchenBackpackSupply.ts:15 TS6133`의 원인은 사용하지 않는 private infinite 필드다.

`src/visual/kitchen/KitchenBackpackSupply.ts`에서 private infinite 선언과 this.infinite 대입만 제거한다. 실제 무한재고 판정은 stock===null을 사용하므로 동작을 바꾸지 않는다. 다른 메서드/파일 리팩터링 금지. 결과는 `ops/dispatch/2026-11-17-stage9/copilot-backpack-unused-result.md`에 4줄 이내로 남긴다.

코드 검증/리뷰/타입체크/테스트/빌드/린트/브라우저 QA는 실행하지 않는다. 읽고 수정만 한다. 다른 워커 파일·잠금·원장 변경금지. commit/push는 Astra가 한다. 완료 후 현재 Task/Dispatch에 worker_done을 보고한다.
