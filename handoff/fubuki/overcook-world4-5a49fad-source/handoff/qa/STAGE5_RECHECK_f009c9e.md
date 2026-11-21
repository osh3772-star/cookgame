# 후부키 재검수 요청 — 수정 후보 f009c9e

2026-11-17 · Astra → 사용자 → 후부키

## 고정 후보

**타입·G1·전체 회귀 재검수 코드: `f009c9e`** — [GitHub 수정 후보](https://github.com/osh3772-star/overcook/commit/f009c9e). main 푸시 완료. 원래 `ff997f4`의 FAIL 판정은 유지한다.

상태는 **수정 구현 완료 / 재검증 대기**다. Astra와 구현 워커는 타입 검사·테스트·빌드·G1 게이트·브라우저 검수를 재실행하지 않았다. Opus의 승인본 식별용 개별 바이트 대조와 Gemini의 EOL 자료 확인은 전체 통과 증거가 아니다.

## 이 후보의 수정

- `Kitchen34InteractiveScene.ts`: 기본 장비 조회 전 BaseEquipmentKey로 좁히는 타입 가드, 앵커 Map의 공통 타입을 Object3D로 변경. ff997f4 당시 TS2345 두 건을 대상으로 한 수정이다.
- G1 계약 2개 사본: 작업 폴더에 남아 있던 승인 바이트(5/6행만 CRLF인 혼합 EOL)를 Git에 그대로 저장했다. 내용/확장 타입을 새로 만들지 않았다.
- pilot 환경·소품 매니페스트 8개: 기존 CRLF 바이트를 그대로 Git에 저장했다.
- `.gitattributes`: 위 10개 경로는 `-text`; 보고된 LF 고정 경로는 `text eol=lf`. 전역 줄바꿈 변환이나 전체 재스테이징을 하지 않았다.
- 임시 materializer는 납품에서 제거했다. 후처리로 검수 대상 바이트를 바꿀 필요 없이 후보 Git 객체에서 직접 추출하도록 한 변경이다.
- 승인 원장·기대 SHA·검사식은 변경하지 않았다. 컵/그릴 랙·풀무·FX·연속 입력 등 `0fc3deb`의 후속 구현도 포함한다.

## 우선 재검증

H255의 별도 검수 폴더에 `f009c9e`를 고정한다. 활성 구현 폴더의 checkout/reset은 하지 않는다. 후부키가 실행 범위를 정하고 아래 결과를 보고한다.

| 항목 | 재검증할 내용 | 현재 상태 |
|---|---|---|
| 타입 | `npm run typecheck`: 기존 TS2345 두 건과 현재 후보의 다른 타입 오류 여부 | NOT_RUN |
| G1 | `node fixtures/scenarios/t04/verify-candidate.mjs --require-acceptance`: 전체 게이트. runtime 계약의 기대 `2f489c5f…`는 유지 | NOT_RUN |
| 전체 회귀 | `npm test`: 기존 86개 기준에서 결과·실패 목록을 기록. 이전 60/60을 전체 통과로 대체하지 않음 | NOT_RUN |
| 원시 바이트 | 순수 Git archive와 Windows/LF 체크아웃에서 계약 2개 mixed, pilot 8개 CRLF, 지정 이벤트/FX/Story16 입력 LF가 기대 SHA와 일치하는지 | NOT_RUN |
| 자산·인계 | proxy/pilot asset-set 검사, `verify-story16-handoff.mjs`, 승인 원장/기대 해시 유지 여부 | NOT_RUN |

G1과 각 잠금 파일의 전체 기대값은 기존 승인 기록에서 읽는다. 아래 축약값을 새 기준으로 쓰거나 원장을 갱신하지 않는다.

- 계약 2개: `2f489c5f2f5a61e0…`.
- pilot environment: `b6c58691717743346702afc3de9e44fbb535a0284ed61bb07b0dd275d3df9a13`.
- pilot prop: `97a80baf0ec983c110d3ed937d179c55c77e3a3761898cb3f6d829e09bfbc4be`.

정확한 10개 경로와 근거는 `ops/dispatch/2026-11-17-stage5/gemini-types-eol-repair-result.md`, 혼합 EOL 원인과 승인 기록은 `claude-g1-contract-repair-result.md`를 참조한다. Opus 보고서의 '저장소 반영 미해결'은 그 보고 당시 상태이며, 이후 Astra가 f009c9e에서 지정된 바이트를 재스테이징해 반영했다. G1 통과를 의미하지 않는다.

## 별도 범위 및 남은 사항

- R40 사본 정리는 별도 자료 커밋 **`8642589`**로 main에 반영했다. **f009c9e에는 포함되지 않는다.** 현행 인계본/공개본이 이미 같은 내용이어서 파일을 다시 쓰지 않고 기존 미커밋 인계본을 포함했다. 타입·G1 재검수 후보 f009c9e를 소급 변경하지 않는다.
- **R40 별도 확인 (`8642589`)**: `handoff/fubuki/kitchen-measurement-register-40.partial.json`과 `public/assets/story-1-6/kitchen-measurement-register-40.partial.json`의 Git blob이 모두 `eb4f918b357caaf0f47b1d0ac128cd1c35531ce0`인지, 부분관찰11/미측정29/확정0·contractReady=false 기재가 유지되는지 확인한다. 새 측정·수락 판정이 아니다. 근거는 `claude-r40-snapshot-reconciliation-result.md`다.
- S5-13 절차는 attach 전에 결손 fixture를 만들거나 재attach한 뒤 mountSummary를 기록하는 방식으로 문서를 교정했다. 실시간 getAvailability와 attach 캐시를 구분한다.
- 브라우저·실물 T08 접촉·메모리 추세는 여전히 NOT_RUN이다. 원래 결과와 이번 수정 후보의 결과를 구분한다.
- 기존 추가 범위 D5-01~D5-10(용기·풀무·FX)은 `STAGE5_DELTA_2026-11-17.md`에 있다. f009c9e에서 추가 검수를 수행한다면 사용한 기준 커밋을 명시한다. 기존 0fc3deb 결과로 표기하지 않는다.

회신에는 커밋, 추출 방식(Git archive/checkout 및 EOL 환경), 실행 명령·종료코드, 통과/실패 수, 최초 오류와 실패 목록, 증거 파일/해시, 브라우저 미실행 여부를 남긴다. 실제 검증 전에는 PASS/정식 수락으로 승격하지 않는다.
