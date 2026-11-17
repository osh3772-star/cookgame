# Astra 배정: 제출 문서의 구체적 교정

직전 문서 3개만 고친다. 코드 검토/테스트/검증을 하지 않고 아래 명시된 문서 수정을 적용한다. 새 기능/새 조사 없음. 원래 결과서에 교정 완료 내역을 짧게 덧붙이고 worker_done으로 보고한다.

## 1. STAGE5_SCENARIOS.md

4장의 `(내용을 그대로 유지)`는 원래 7개 항목을 지워버린 자리다. placeholder를 지우고 다음 7줄을 그대로 복원한다.

- DLC 4개 코스의 최종 표시 라벨, 선택 옵션 수, 추가 코스가 더 있는지.
- `dlcIngredientAvailability`/`dlcEquipmentAvailability`의 실제 스키마와 null 여부.
- `nearestStation` 표시, DLC 기구 접근 반경/바라보기 판정의 최종 UI 문구.
- 컵/그릴 랙 절차 폴백이 정상 상태에서 허용되는 범위.
- T08 후보의 공식 로딩 경로와 W12 9개 소품의 최종 목록.
- R40 `dlcRows`/`appliedPackIds`의 실제 값.
- QA suite가 `runFubukiFullQaSuite()`를 호출하는 공식 경로(패널 버튼 외 API).

S5-13 본문의 조작 5번은 아직 옛 명령 그대로다. 뒤쪽 교정표만으로 대신하지 말고 5번 자체를 다음 내용으로 교체한다:

`5. 격리 검수용 결손 라이브러리를 준비해 지정 루트를 attach 전에 제거하고, 해당 라이브러리를 뷰에 연결한다. 이미 연결된 인스턴스를 변경했다면 다시 attach한 뒤 getDlcIngredientMountSummary()를 수집한다. 정상 attach 시점 값과 비교해 rootsLoaded 감소, rootsFallback 증가, fallbackRootNames를 기록한다. getAvailability()의 실시간 루트 상태는 별도 필드로 수집하며 attach 시점 캐시와 동일한 조회라고 가정하지 않는다.`

- `contract/runtime-contract.ts` 오타를 `contracts/runtime-contract.ts`로 고친다.
- `LF가 핵심60/60과 Story16 PASS를 모두 덮음` 문장은 잘못됐다. 해당 중복 '전체' 행을 삭제한다. 부분 PASS 결과는 유지되고 별도 실패 때문에 종합 FAIL이다.
- `개별 미실행 시나리오(S5-01~S5-16)는 각각 NOT_RUN`은 전부 미실행처럼 들린다. `실행·관찰된 항목은 위 수신 결과대로 기록한다. 브라우저 부분 및 개별 결과가 없는 항목은 NOT_RUN을 유지하며 추정하지 않는다.`로 바꾼다.
- `문서상 상호 배타적` 표현은 삭제하고 `수신 결과`로만 쓴다. 항목이 서로 포함되는 경우가 있다.

## 2. STAGE5_FAILURE_FOLLOWUP_2026-11-17.md

- R40 표 열 제목 `11/29/0`을 `보고된 상태 수`로 고친다.
- `정확한 보고 blob ID는 위 표에 기록된 것 중 택일`은 삭제. 공개/인계 사본의 서로 다른 blob을 각각 그대로 기록하는 것이며 보고서 ID와 혼동하지 않는다.
- `후부키가 ... 재검증을 요청한다`를 `Astra가 후보 커밋을 고정해 전달하면 후부키가 ... 재검증을 수행한다`로 고친다. 후속 단계는 '수정 → 후보 고정 → 후부키 재검증' 순서로 중복 없이 정리한다.
- 재검증 표의 타입 오류 행에서 `변경 금지: 원본/해시`는 모호하므로 `승인 원장·기대 해시`로 고친다. 타입 코드 수정은 배정된 일이다.

## 3. hermes-qa-failure-reconciliation-result.md

- `후부키 보고 blob: 591721...`은 거짓 식별자다. 이것은 시나리오 문서 blob일 뿐이다. 해당 행을 지우고 실제 후부키 보고 출처는 `https://drive.google.com/file/d/19nH1pEjmLQLw2AfgqKzTd_5o72fxR8Sk/view?usp=drivesdk`로 기록한다.
- `문서상 상호 배타적` 삭제. 후속 단계 역할/순서도 위와 같이 정리한다.

이번 범위 밖 R40 JSON, 코드, 승인 원장, 실제 실행 결과는 변경하지 않는다. commit/push/Drive 업로드는 Astra 담당이다. 완료 보고에 정확한 수정 파일 3개를 명시한다.
