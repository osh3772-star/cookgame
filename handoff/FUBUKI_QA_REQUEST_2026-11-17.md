# 후부키 팀 검수 요청 — Stage 4 잔여 + Stage 5

상태: 후부키 1차 보고 수신 — **`ff997f4` 종합 FAIL**. 핵심 60/60 부분 PASS, 타입 오류 2건·G1 runtime 계약 잠금 불일치·전체 LF 회귀 81/86(바이트 불일치 5건) FAIL. Story16 인계는 LF 아카이브에서 PASS. 브라우저·실제 T08 접촉은 NOT_RUN이다. 이후 Gemini 타입/EOL 수정, Opus 승인 바이트 식별·R40 사본 정리, OMH 절차 문서 교정을 완료했다. 아래 후보는 구현 완료 / 재검증 대기이며 Astra와 구현 워커는 검증을 재실행하지 않았다.

검수 원문: https://drive.google.com/file/d/19nH1pEjmLQLw2AfgqKzTd_5o72fxR8Sk/view?usp=drivesdk · 수신 기록: `handoff/receipts/FUBUKI_STAGE5_FAIL_ff997f4_2026-11-17.md`.

**수정 후보 확정: `f009c9e`.** 타입·G1·바이트 보존 수정은 main 반영 완료 / 재검증 대기다. 우선 요청 범위는 `handoff/qa/STAGE5_RECHECK_f009c9e.md`를 따른다. R40 자료 정리는 별도 커밋 `8642589`에 반영했으며 f009c9e에 포함되지 않는다. 타입·G1은 f009c9e, R40 사본 비교는 8642589로 결과를 구분한다. 원래 ff997f4 FAIL을 유지한다.

[Google Drive 재검수 요청 MD](https://drive.google.com/file/d/1zq-3psPaRyIidj_SgAGyJXCJ_K8eLvNZ/view?usp=drivesdk)

전달 경로: 사용자가 GPT DOTS AI의 후부키에게 직접 전달한다. 현재 Astra에는 해당 세션의 직접 명령 통로가 연결되어 있지 않다.

추가 검수 요청 준비 완료: **`0fc3deb`** 기준 풀무·열원/용기/바람 FX/연속 입력의 D5-01~D5-10은 `handoff/qa/STAGE5_DELTA_2026-11-17.md`를 따른다. 기존 `ff997f4`의 16개 검수는 유지한다. 두 기준의 결과를 구분하며 추가 검수는 전부 NOT_RUN이다. 모닥불 연료는 API만 구현됐고 맵 연결은 포함하지 않는다.

## 후부키에게 복사해서 보낼 지시

```text
전체 총괄은 Astra야. 너는 GPT DOTS AI의 후부키로서 Orca 밖에서 에셋 제작·검수팀을 독립 운영해. Claude와 너는 동급이고, Muse·Meta·Pickle은 네가 직접 지휘해.

ff997f4 1차 FAIL 보고를 받았어. 기존 결과는 보존하고 Astra가 수정 후보 SHA를 전달하면 타입 검사·G1·전체 회귀를 그 후보에서 우선 재검증해줘. 브라우저·실제 T08 접촉은 여전히 미실행으로 구분해. H255 미니 PC의 구현 작업 폴더와 검수 폴더는 분리해. Astra와 구현 워커는 코드 검증을 하지 않으니 네 팀이 담당해줘.

handoff/FUBUKI_QA_REQUEST_2026-11-17.md를 기준으로 Muse·Meta에는 코드/동작 검수, Pickle에는 이미지 검수를 배정해. 구현 중인 소스 파일을 동시에 수정하지 말고 결함·수정 요청을 결과 문서로 남겨줘. 후속 main 변경 때문에 진행 중인 검수를 다시 시작할 필요는 없어. 추가 검수는 별도 기준 커밋과 범위가 전달된 뒤 진행해줘.

결과에는 검수한 빌드/모델, PASS·FAIL·미실행, 재현 단계, 증거 경로, 필요한 이미지·레퍼런스를 적어줘. Stage 4 미확인 항목과 Stage 5 변경을 구분하고, 코드 검증과 이미지 검증 결과를 각각 보고해줘. 결과는 내가 Astra에게 전달할게.
```

후부키가 Muse·Meta의 코드 검수와 Pickle의 이미지 검수를 배정한다. Astra는 결과 취합과 수정 작업 배정을 담당한다. 구현 완료 보고를 받은 뒤 변경 파일과 대상 빌드를 고정하여 검수를 시작한다.

## 코드·에셋 검수

- DLC 31종 × 5상태의 실제 GLB 루트 로딩, 재료 선택 53종, 기존 Base34 동작 보존.
- 블렌더·그릴의 실제 상호작용, 소스·음료 분사 앵커와 FX, 코스 전환 및 자원 해제.
- 폴백 수와 실제 로딩 수가 관측값인지 확인. `dlcProceduralFallbacks: 0` 등을 상수로 합격 처리하지 않았는지 확인.
- 최신 로컬 R40 인계본과 공개 경로 일치. 구 v3의 9/31을 강제로 쓰지 않음. 현재 원본 기재는 부분 관찰 11 / 미측정 29이며 원작 확정값으로 승격하지 않음.
- `reference-strict` 승격 차단과 `development-playable` 표시 유지.
- 잠금 38파일·Stage 2 5파일·고정 입력 3파일 및 공식 수락 원장 보존.
- 필요 시 후부키 팀이 `verify-incoming-packs.mjs`의 DLC 재료 옵션과 Stage 5 테스트를 보강한다. 구현 워커에게 테스트 작성·실행을 되돌리지 않는다.

## 실행 검수 후보

후부키가 변경 범위에 맞춰 실행 순서와 범위를 결정한다. 아래 명령은 아직 실행하지 않았다.

```powershell
npm run typecheck
npm test
node build/assets/story-1-6/verify-incoming-packs.mjs --base34-glb build/submissions/kitchen34/1/equipment.glb --dlc-glb build/submissions/kitchen-dlc/1/appliances.glb --measurements handoff/fubuki/kitchen-measurement-register-40.partial.json
node build/assets/story-1-6/verify-story16-handoff.mjs
node node_modules/vite-node/vite-node.mjs fixtures/scenarios/kitchen34/verify-heat-steps.ts
node fixtures/scenarios/t04/verify-candidate.mjs --require-acceptance
node node_modules/vite/bin/vite.js build --config fixtures/web/story-1-6.config.mjs
```

## 브라우저·이미지 검수

- 기본 Story 1-6, `?rules=` 변경, `?measurements=` 로딩, `?mode=kitchen34` 및 추가 DLC 코스.
- Stage 4 잔여: `?rules=` 응답 지연 중 Enter 입력 전후의 규칙·주문·타이머, `btn-fubuki-run-qa` 전체 JSON, DLC 실제 렌더·폴백, C/T08 후보 실제 로딩과 접촉·모션.
- C/T08 손·소켓·조리대·칼질·세척·그립을 관측하고 사용한 모델 ID/해시를 명시. 과거 T04 모델의 결과와 구분.
- W12 및 Wave 15~21 이미지는 시각 참고/반입 후보이다. W21의 장비 4개 180° 회전 및 고정 버튼은 후부키가 보고한 이미지 관측이다. 원작 치수·회전 타이밍·게임 반입 검증으로 확대하지 않는다.
- 같은 검수 세션의 번들 식별자, URL, 모델 식별자, 콘솔/네트워크 오류, QA JSON, 스크린샷, 재현 절차를 함께 기록.

## 준비 중인 입력

- 워커 결과: `ops/dispatch/2026-11-17-stage5/*-result.md`
- 상세 시나리오: `handoff/qa/STAGE5_SCENARIOS.md` (OpenCode 작성 완료, 16개 모두 NOT_RUN)
- 필요한 이미지·레퍼런스: `handoff/requests/STAGE5_REFERENCE_REQUESTS.md` (Hermes 작성·교정 보고 완료)
- C/T08 후보: 미니 PC `handoff/candidates/T08/c-t08-submission-candidate.zip` 다운로드 완료. 후부키는 제출 후보 ZIP과 내부 GLB의 해시 일치까지만 확인했다고 보고했다. 정식 반입·실제 접촉 검수는 남아 있다. 비교 대상별 해시 및 증거 경로는 개별 결과서로 받는다.
- 후부키 W21/Stage 5/T08 보고 기록: `handoff/receipts/FUBUKI_W21_STAGE5_STATUS_2026-11-17.md`.

자료 우선순위: C/T08 후보 ZIP과 리그·소켓·접촉 증빙은 해당 셰프 검수에 필요하다. 기존 Drive 링크 또는 보관 위치로 후보 자료를 확보하며, 새로 제작할 필요는 없다. Wave 15·17·18·19·20은 후속 맵의 시각 참고용이고 현재 DLC 런타임 통합 전체의 선행 조건이 아니다. Wave 16은 18차 교정본으로 대체된 보관본이다. 현재 파일 검색에서 발견하지 못했다는 뜻이며 자료 원본이 없다는 뜻은 아니다.

검수 결과는 PASS / FAIL / 미실행을 구분하고, 결함별 파일·재현 조건·기대 결과·실제 결과를 적는다. 코드 검수 결과와 이미지 검수 결과는 각각 기록한다.
