# OpenCode 결과서 — Stage 5 후부키 검수 시나리오

- 상태: **문서 작성 완료 / QA 실행·판정 대기**
- 작업자: OpenCode (Astra 배정 보조 문서 워커)
- 작성 시각: 2026-11-17 (KST)
- 범위: Stage 5 후부키 수동/자동 검수 시나리오 문서화만 수행. 구현 검증·코드 검수·브라우저 QA·빌드·테스트·타입 검사는 하지 않음.

## 1. 산출물

| 파일 | 내용 |
|---|---|
| `handoff/qa/STAGE5_SCENARIOS.md` | Stage 5 시나리오 16개, 공통 기대값·증거·상태 규칙, 실행 명령 예시 |
| `ops/dispatch/2026-11-17-stage5/opencode-result.md` | 이 결과서 |

`handoff/qa/` 디렉터리가 없어 새로 만들었다. 위 두 파일 외 제품 소스·에셋·계약·fixtures·기존 인계서·수락 원장을 수정하지 않았다. commit/push하지 않았다.

## 2. 시나리오 구성

총 16개:
`S5-01` 빌드/정적 게이트, `S5-02` Stage 4 잠금, `S5-03` 265루트 정규화, `S5-04` 265상태 시각 매트릭스, `S5-05` Base22·53종·Base34, `S5-06` 블렌더, `S5-07` 그릴, `S5-08` 소스, `S5-09` 음료, `S5-10` 코스 전환, `S5-11` 모드 진입/해제, `S5-12` R40 readiness, `S5-13` 실제 로딩/폴백 음성 대조, `S5-14` rules 지연, `S5-15` QA JSON/DLC 실렌더, `S5-16` C/T08·W12 경계.

- 모든 시나리오는 `NOT_RUN`에서 시작한다. 결과는 `PASS/FAIL/BLOCKED/INCONCLUSIVE`로만 기록하고 증거 없는 PASS를 금지한다.
- 코드 검수(Muse/Meta)와 이미지 검수(Pickle)를 분리했다. 둘 다 필요한 시나리오는 양쪽 통과가 필요하다.
- DLC 코스 4개(`course_dlc_blender_smoothie`, `course_dlc_grill_skewer`, `course_dlc_carnival_hotdog_drink`, `course_dlc_summer_float`)와 DLC 기구 4개, 기존 Base34 회귀를 포함했다.
- DLC 재료 31종×5상태=155루트, Base22 110루트, 총 265루트를 명시했다.
- 정상 기대값으로 Base34 12/9/0, DLC 5/6, DLC 재료 31/155/155/0, DLC 앵커 4/11/0, R40 40행/11 PARTIAL/29 NOT_RUN/strict false를 기록했다.
- QA JSON 필드(`dlcIngredient*`, `dlcInteractive*`, `measurementLedger`, `t08CarrySocketDecomposition`)와 T08 수치(`0.28/0.082/0.291760175`)를 문서화했다.
- `?chefGlb=` 공식 경로와 T08 후보 로컬 파일이 없을 경우 접촉 검수를 `BLOCKED`로 두도록 명시했다.
- `verify-incoming-packs`가 DLC 재료 31×5를 기본 검사하지 않는 점을 별도 S5-03/S5-13에서 보완하도록 했다.
- R40 원본/공개 사본 조사 시점 SHA `f4b595...`는 예시로만 적고, QA 시점 값을 다시 기록하도록 했다.
- 기존 번들 `index-BVcFQiRQ.js`와 Stage 4의 86/86 수치는 Stage 5 PASS 근거로 쓰지 않도록 명시했다.

## 3. 참고한 입력

- `AGENTS.md`, `ops/AI_OPERATING_MODEL.md`
- `handoff/FUBUKI_QA_REQUEST_2026-11-17.md`
- `ops/dispatch/2026-11-17-stage5/claude-opus.md`
- `ops/dispatch/2026-11-17-stage5/claude-opus-result.md` — 구현 완료/검증 대기 보고
- Gemini Stage 4 인계/납품 문서
- `design/kitchen-logic-spec/Kitchen34_Interactive_Layout_Spec.md`
- 현재 소스/매니페스트에서 확인한 계약·UI·경로 사실. 단, 구현 검증으로 해석하지 않음.

## 4. 실행하지 않은 것

- 타입 검사, 테스트, 린트, 빌드, 검증 스크립트, 브라우저/서버, GLB 검사, 이미지 판정
- 코드 리뷰, 성능/누수 측정, 실제 DLC 코스 조작
- 파일 해시/에셋 무결성 재검증

따라서 이 결과서는 **PASS/수락 완료가 아니며**, Fubuki의 독립 실행 결과가 필요하다.

## 5. 미확정·차단 항목

- DLC 4개 코스의 최종 라벨/선택 옵션 수와 추가 코스 여부는 구현 보고와 화면으로 확정한다.
- `dlcIngredientAvailability`/`dlcEquipmentAvailability`는 Gemini API 도입 여부에 따라 null일 수 있다. null을 실패로 단정하지 않는다.
- T08 후보 ZIP·JSON이 로컬에 없고 공식 `?chefGlb=` 경로도 없어 실제 접촉 검수는 차단 가능성이 있다.
- 컵·그릴 랙 GLB 루트 부재로 인한 절차 폴백은 정상 상태와 음성 대조를 구분해 기록해야 한다.
- R40 `dlcRows`/`appliedPackIds`의 실제 값은 QA 실행 시 확정한다.
- 사용자에게서 사용량이 약 95%에 가까워지면 정리하라는 운영 기준을 전달받고 추가 소스 탐색을 종료했다. 실제 계정 한도 95% 도달을 관측했다는 뜻은 아니다. 컨텍스트 점유율과 계정 사용량은 구분한다.

## 6. 인계

- Fubuki: `handoff/qa/STAGE5_SCENARIOS.md`의 S5-01부터 실행하고, 각 시나리오의 기대/실제/증거를 채운다. 보강 스크립트는 `handoff/qa/` 또는 temp에 둔다.
- Astra: 문서 경로와 위 미확정 항목을 확인하고, Fubuki 실행 결과를 취합한다.
- OpenCode는 Orca `worker_done`으로 이 결과를 보고한 뒤 종료한다.
