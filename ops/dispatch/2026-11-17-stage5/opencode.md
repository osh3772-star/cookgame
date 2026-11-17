# Astra 배정: OpenCode — 후부키용 Stage 5 검수 시나리오 문서

프로젝트: `C:/Users/eric5/OneDrive/Desktop/오버쿡`. Astra가 전체 총괄이다. 너는 현재 열린 OpenCode CLI를 활용하는 보조 문서 워커이며 검수 담당자가 아니다. 루트 `AGENTS.md`를 따른다.

`handoff/FUBUKI_QA_REQUEST_2026-11-17.md`, `ops/dispatch/2026-11-17-stage5/claude-opus.md`, `handoff/fubuki/GEMINI_STAGE4_QA_HANDOFF_2026-11-17.md`, `design/kitchen-logic-spec/Kitchen34_Interactive_Layout_Spec.md`의 요구사항을 바탕으로 후부키가 실행할 수동/자동 검수 시나리오를 작성한다. 구현 코드의 옳고 그름을 리뷰하거나 검증하지 않는다.

유일한 작성 범위:
- `handoff/qa/STAGE5_SCENARIOS.md`
- `ops/dispatch/2026-11-17-stage5/opencode-result.md`

각 시나리오에 ID, 준비 입력/URL, 사용자 조작 단계, 기대 결과, 필요한 증거, 실행 상태 `NOT_RUN`을 적는다. Stage 4 잔여 4항목, DLC 31종×5상태, Base22 유지, blender/grill, 소스·음료 분사, 코스 전환/해제, R40 readiness, 실제 폴백/로딩 수, 잠금 파일 보존을 포함한다. 새 코스 이름이나 보고 필드는 구현 완료 전이므로 가정이면 '구현 보고 후 확정'이라고 적는다.

명령은 문서에 예시로만 쓸 수 있다. 테스트·타입체크·린트·스크립트·빌드·브라우저·서버·GLB 검사·코드 리뷰를 실제 실행하지 않는다. 모든 검증과 판정은 후부키가 Muse/Meta/Pickle에 배정한다. 소스/에셋/계약/기존 인계서 수정, 외부 발송, git commit/push는 하지 않는다.

완료 후 문서 경로와 시나리오 목록을 Orca worker_done으로 Astra에 보고한다. 시나리오 작성 완료와 검증 통과를 구분한다.
