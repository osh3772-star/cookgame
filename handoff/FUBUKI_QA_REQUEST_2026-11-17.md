# 후부키 팀 검수 요청 — Stage 4 잔여 + Stage 5

상태: Stage 5 런타임 및 DLC 로더 구현 완료, 코드 기준 커밋 `ff997f4` main 반영 완료. OpenCode 검수 시나리오 16개 작성 완료, 모두 NOT_RUN. 검증 미실행. 후속 풀무·연료·용기 자산 구현이 진행되므로 후부키는 별도 검수 작업 폴더에서 이 코드 커밋을 고정한다. 아래 요청서는 실제 전달·검수 착수·통과를 의미하지 않는다.

전달 경로: 사용자가 GPT DOTS AI의 후부키에게 직접 전달한다. 현재 Astra에는 해당 세션의 직접 명령 통로가 연결되어 있지 않다.

## 후부키에게 복사해서 보낼 지시

```text
전체 총괄은 Astra야. 너는 GPT DOTS AI의 후부키로서 Orca 밖에서 에셋 제작·검수팀을 독립 운영해. Claude와 너는 동급이고, Muse·Meta·Pickle은 네가 직접 지휘해.

H255 미니 PC 프로젝트 C:/Users/eric5/OneDrive/Desktop/오버쿡 에서 Claude Opus가 Stage 5 DLC 런타임 통합을 진행 중이고 Gemini는 공개 에셋을 동기화하고 있어. Astra와 구현 워커는 코드 검증을 하지 않으니 네 팀이 담당해줘.

handoff/FUBUKI_QA_REQUEST_2026-11-17.md를 기준으로 검수 계획을 준비해. 실제 실행 검수는 ops/dispatch/2026-11-17-stage5/claude-opus-result.md와 gemini-result.md의 구현 완료 보고가 온 뒤 시작해. Muse·Meta에는 코드/동작 검수, Pickle에는 이미지 검수를 배정해. 구현 중인 소스 파일을 동시에 수정하지 말고 결함·수정 요청을 결과 문서로 남겨줘.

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
- W12 및 Wave 15~20 이미지는 시각 참고/반입 후보이다. 이미지의 구도·물체 배치가 원작 확정 실측이라는 뜻으로 처리하지 않음.
- 같은 검수 세션의 번들 식별자, URL, 모델 식별자, 콘솔/네트워크 오류, QA JSON, 스크린샷, 재현 절차를 함께 기록.

## 준비 중인 입력

- 워커 결과: `ops/dispatch/2026-11-17-stage5/*-result.md`
- 상세 시나리오: `handoff/qa/STAGE5_SCENARIOS.md` (OpenCode 작성 완료, 16개 모두 NOT_RUN)
- 필요한 이미지·레퍼런스: `handoff/requests/STAGE5_REFERENCE_REQUESTS.md` (Hermes 작성·교정 보고 완료)
- C/T08 후보: 미니 PC `handoff/candidates/T08/c-t08-submission-candidate.zip` 다운로드 완료. 압축 해제·해시·내용·모델 검수 미실행.

자료 우선순위: C/T08 후보 ZIP과 리그·소켓·접촉 증빙은 해당 셰프 검수에 필요하다. 기존 Drive 링크 또는 보관 위치로 후보 자료를 확보하며, 새로 제작할 필요는 없다. Wave 15·17·18·19·20은 후속 맵의 시각 참고용이고 현재 DLC 런타임 통합 전체의 선행 조건이 아니다. Wave 16은 18차 교정본으로 대체된 보관본이다. 현재 파일 검색에서 발견하지 못했다는 뜻이며 자료 원본이 없다는 뜻은 아니다.

검수 결과는 PASS / FAIL / 미실행을 구분하고, 결함별 파일·재현 조건·기대 결과·실제 결과를 적는다. 코드 검수 결과와 이미지 검수 결과는 각각 기록한다.
