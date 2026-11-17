# 후부키 실패 결과 조정 결과 보고

2026-11-17 · Astra 배정 문서 워커, Orca 실행 환경

## 작업 범위

- 수정 파일:
  - `handoff/qa/STAGE5_SCENARIOS.md`
  - `handoff/qa/STAGE5_FAILURE_FOLLOWUP_2026-11-17.md`
  - `ops/dispatch/2026-11-17-stage5/hermes-qa-failure-reconciliation-result.md`
- 미실행: 구현 코드 전수 조사·리뷰·검증, 코드 수정, 테스트·타입체크·빌드·린트·브라우저 QA, 커밋/푸시/Drive 업로드.

## 기준

- 코드 기준 커밋: `ff997f4d9832d858f89f45a158f88e724434a77a`
- 시나리오 문서 blob: `591721e9be2369ff161d30c1d184a4c7e83bc0dc`
- 후부키 1차 결과 수신일: 2026-11-17
- 상태: **문서 정리 완료 / 후속 판정 대기**. Astra 확정 전 후보 commit은 TBD.

## 수신 결과 구분

| 구분 | 결과 |
|---|---|
| 종합 | FAIL |
| 타입 TS2345 | 두 건 |
| G1 계약 잠금 | 불일치 |
| 핵심60/60 | 부분PASS |
| 전체 회귀 | LF81/86, Windows78/86 |
| Story16 LF 인계 | PASS |
| 브라우저·이미지·실제 접촉 | NOT_RUN (판정 금지) |
| 개별 미실행 시나리오 | NOT_RUN (FAIL 추정 금지) |
| texture 해제 | 정적 관찰, 누수 확정 아님 |
| T08 후보 | 해시 일치, 정식 반입·접촉 미실행 |
| W21 | 참고시안 유지 |

## 수정 내용

1. `handoff/qa/STAGE5_SCENARIOS.md`
   - 후부키 ff997f4 1차 결과 수신 섹션(5장) 추가.
   - 종합 FAIL, 타입 TS2345 두 건, G1 계약 잠금 불일치, 핵심60/60 부분PASS, 전체 LF81/86/Windows78/86, Story16 LF 인계PASS를 구분 기록.
   - PASS/FAIL로 추정하지 않는 항목 명시 (브라우저·이미지·실제 접촉, 미실행 시나리오).
   - S5-13 음성대조 5단계 절차 교정.
   - S5-12 R40 이진 버전 구분.
   - texture 해제 부재, T08 해시 일치, W21 참고시안 유지 기록.
   - 재검증 요청 틀 추가 (후보 commit TBD, 새 SHA 금지, FAIL 삭제 금지).

2. `handoff/qa/STAGE5_FAILURE_FOLLOWUP_2026-11-17.md`
   - S5-12 R40 이진 버전 구분 (공개/인계/현행 사본).
   - texture 해제 부재, T08 해시 일치, W21 참고시안 유지.
   - 후보 commit TBD, 재검증 요청 항목 목록.

3. `ops/dispatch/2026-11-17-stage5/hermes-qa-failure-reconciliation-result.md`
   - 후부키 보고 출처는 실제 Drive 링크로 기록 (`https://drive.google.com/file/d/19nH1pEjmLQLw2AfgqKzTd_5o72fxR8Sk/view?usp=drivesdk`).
   - `문서상 상호 배타적` 삭제. 후속 단계 역할/순서 정리.

## 후속 단계

1. 후보자 확정 전 commit은 TBD. 새 SHA 생성 금지.
2. Astra 확정 후 후부키가 타입 검사·G1·전체 회귀 재검증 수행.
3. 실패 항목별 파일 소유권 나눠 수정. 코드/복원 변경 완료 후 후보 커밋 고정.
4. 이번 FAIL은 후속 후보 검증으로 소급 삭제하지 않음.

## 미실행 범위

- 구현 코드 전수 조사·리뷰·검증
- 타입 체크·린트·빌드·테스트·브라우저 QA
- R40 JSON 수정/복사/검사 (실제 JSON은 Astra 보관)
- 커밋/푸시/GDrive 업로드
- 임의의 새 SHA 생성
- 원장/해시 수정, FAIL 삭제

## 공개 항목

- 시나리오 문서 blob: `591721e9be2369ff161d30c1d184a4c7e83bc0dc`
- 후부키 보고 출처: <https://drive.google.com/file/d/19nH1pEjmLQLw2AfgqKzTd_5o72fxR8Sk/view?usp=drivesdk>
- S5-12 공개 blob: `eb4f918b357caaf0f47b1d0ac128cd1c35531ce0`
- S5-12 인계 blob: `b586350ccdcabed7a566497becfdf77cc9257be9`
