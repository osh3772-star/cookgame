# Astra 배정: OMH 후부키 실패 결과와 검수 절차 정리

이번에는 코드 편집이 아닌 제출 문서 보완 작업이다. /ulw-work에 해당하는 범위로 아래 파일만 편집한다. 자체 라우팅으로 이미 작업 중인 Claude/Gemini CLI에 명령을 보내지 않는다.

읽기 입력: `handoff/receipts/FUBUKI_STAGE5_FAIL_ff997f4_2026-11-17.md`(후부키 보고 요약), `handoff/qa/STAGE5_SCENARIOS.md`. 필요한 결과서만 추가로 읽는다. 구현 코드 전수 조사·리뷰·검증을 하지 않는다.

## 수정 가능한 파일

- `handoff/qa/STAGE5_SCENARIOS.md`
- 새 `handoff/qa/STAGE5_FAILURE_FOLLOWUP_2026-11-17.md`
- `ops/dispatch/2026-11-17-stage5/hermes-qa-failure-reconciliation-result.md`

## 작업

1. 기존 시나리오에 ff997f4 후부키 1차 결과 수신 섹션을 추가한다. 종합 FAIL, 타입 TS2345 두 건, G1 계약 잠금 불일치, 핵심60/60의 부분PASS, 전체LF81/86/Windows78/86, Story16 LF 인계PASS를 구분한다. 브라우저·실제T08접촉·개별 미실행 시나리오에 PASS/FAIL을 추정하지 않는다.
2. S5-13 음성대조 5단계는 attach 후 원본 루트 삭제+캐시 요약 재조회로 증가를 기대하지 않게 교정한다. 결손 fixture를 attach 전에 준비하거나 재attach한 뒤 mountSummary를 읽고, getAvailability의 실시간 조회값과 구분해 기록하도록 한다. 실행은 하지 않는다. 과거 절차 수정임을 문서에 남긴다.
3. S5-12에서 고정 ff997f4의 공개11/29/0 대 인계9/31 불일치를 현행 작업폴더 사본과 구분한다. 실제 R40 JSON은 수정/복사/검사하지 않는다. 별도 followup 문서에 후속 후보에서 동일 버전 사본 반영이 필요한 점과 정확한 보고 blob ID를 적는다.
4. texture 해제 부재는 후부키의 정적 관찰일 뿐 누수확정이 아님을 기록한다. T08 해시만 일치, 정식반입/접촉미실행; W21은 참고시안 유지.
5. 재검증 요청 틀을 만든다. 후보 commit은 Astra 확정 전이므로 TBD로 두고 임의의 새 SHA를 만들지 않는다. 원장/해시 수정 또는 FAIL 삭제 없이 수정 후보에서 다시 판정하도록 쓴다.

테스트·타입체크·빌드·린트·코드 리뷰·무차별 검색·브라우저 QA 금지. 문서 교정과 알려진 결과 정리만 수행한다. 기존 상세 요청서·Drive 파일은 Astra 소유다. 커밋/푸시/Drive 업로드 하지 않는다. worker_done에는 실제 수정 파일과 미실행 범위를 적고 추가 조사를 멈춘다.
