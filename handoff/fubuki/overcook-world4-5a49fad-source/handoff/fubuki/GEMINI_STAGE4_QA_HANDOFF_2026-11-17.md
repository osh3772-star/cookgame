# W-Stage 4 · 제미나이 통합 인계

> 현재 운영(2026-11-17): 아래는 당시 검수 이력이다. 전체 총괄·통합은 Astra, 검증은 후부키 팀이 담당한다. [최신 운영 구조](../../ops/AI_OPERATING_MODEL.md).
2026-11-17 15:22 KST. 대상 `main e045b2073d516015b5757beb53fe639b1eaf2bea`, `build/assets/story-1-6/web/assets/index-BVcFQiRQ.js` SHA-256 `19b0ab2d3806b38267b37cb6b07e0f33d55ff8ddc56d4d3506f65f5e5e48dcd6`. 제미나이 W 총괄·구현 / 후부키 QA 및 R/C. 기존 Kitchen34 자산·고정 형상은 유지.

## 독립 확인
- Windows의 `src/visual/kitchen/__tests__/kitchen-spec.test.ts` SHA-256 `31238375689bb0daa2abdfbec2ef78764fd23be87c1d4774ed43f772e59157b1` 실행 전후 일치. `npm run typecheck` 종료 0, `npm test` 7파일 **86/86**. 이전 `initialOrders` TS2322는 수정 전 스냅샷의 오류로 종결.
- `verify-incoming-packs.mjs --base34-glb build/submissions/kitchen34/1/equipment.glb --dlc-glb build/submissions/kitchen-dlc/1/appliances.glb --measurements handoff/fubuki/kitchen-measurement-register-40.partial.json`: 종료 0, Base34 21/21, DLC 11/11, R40 스키마 통과. 기본 셰프 입력은 T04라 이 검사로 T08 접촉을 통과 판정하지 않는다.
- 정확한 정적 아카이브의 로컬 HTTP는 세 진입점 모두 200, HTML이 요청 번들 선택, JS 및 GLB/JSON 응답 확인. DLC GLB 루트 11개: 기구 `trash_bin, blender, grill, sauce_dispenser, drink_dispenser`; 소품 `bellows, blender_pitcher, coal_bucket, fire_extinguisher, fuel_bucket, wood_log`. HTTP·GLB 검사 결과와 실제 렌더 판정은 별개.

## 브라우저 검수 보고와 남은 항목
서버 PC의 동일 파일명 번들에 대한 브라우저 요약에는 셋 다 DOM 로드 완료가 보고되었다. 이후 같은 검수 경로가 열리지 않는다는 보고가 들어왔고, 15:22 연결된 서버에서는 8080 리스너·임시 서버 작업·원본 로그를 확인하지 못했다. 아래 값은 **보고된 관측**, 아직 공식 독립 PASS가 아니다.
- `?fubuki=1`: READY, 04:10·0점, 기본 테스트 룰과 샐러드 세 주문. `?rules=` 응답을 지연한 뒤 먼저 Enter를 눌렀을 때의 전후 규칙 ID·주문·타이머는 해당 로그에서 확인되지 않았다. 서버 코드의 URL 경로는 `preserveActiveSession:false`로 명시 리셋, 일반 진행 중 보존 경로는 스폰·자동 단계 기록을 유지. 실제 입력 순서는 재현 필요.
- `?sandbox=base34`: `__BASE34_SANDBOX_REPORT__` 기준 조리대 12·용기 9·폴백 0·J1~J5 통과, FX 큐 5종 트리거 보고. **R40 수는 DLC 소품 수나 레시피 34종과 무관**. `&measurements=/assets/story-1-6/kitchen-measurement-register-40.partial.json`로 `__MEASUREMENT_READINESS__`의 9/31/0을 별도 저장할 것.
- `?mode=kitchen34&course=course_sashimi_sushi_steam&fubuki=1`: 마운트 12/9, DLC 매칭 5/6, Y 0.28/Z 0.082 보고. `btn-fubuki-run-qa` 클릭 결과 `k052Passed,j1ToJ5Passed,dlcMatchedStations,dlcMatchedProps,t08CarrySocketDecomposition`와 DLC 실제 렌더 및 DLC 폴백 0은 로그 부재로 보류.
- 다음 QA 증빙은 번들 SHA, URL, 주요 DOM/QA JSON, 콘솔·요청 오류, 셰프 모델 ID/해시를 같은 실행에서 기록한다. 생긴 테스트 서버는 종료하고 외부 노출·권한 변경은 하지 않는다.

## C/T08 및 W12
- [T08 ZIP](c-t08-submission-candidate.zip), SHA-256 `027e1002ac4de8669d2791a82a783dfe7fbba07ed49184d9eef0abfd350774c9`. 후보 4,976 tris·20 일반 관절·3소켓 검증은 완료. 공식 서버 반입 및 실제 웹 접촉은 미확인; `SUBMITTED/ACCEPTED`로 쓰지 않는다.
- `ΔY=0.280u`, `ΔZ=0.082u`, 3D `0.292u`는 기준 분해와 표시값이다. 실제 후보가 로드됐는지 먼저 확인하고 손잡이/조리대 간격 및 칼질·세척·그립을 별도로 관측한다. 새로운 보정값은 실측 전 제안하지 않는다.
- [W12 GLB](w12-salad-props-glb-v1.zip)는 요청한 최상위 ID 9개를 충족한 시각 후보(경사 2D 카드). 실제 게임 배치·3D 접촉은 미검증이며 Kitchen34 기존 모델 교체 요청은 아님.

## R40 3차 실측
- [R40 JSON](kitchen-measurement-register-40.partial.json) / [원작 프레임 ZIP](https://drive.google.com/file/d/1INPRJ1YKlIPuI7lMwWBaUu1vLPu5skAt/view). JSON SHA-256 `fe8751a9cf1964f5908605161598d01a8919e3a43e4c61ac3c61412a24f6fba2`, Windows `handoff/fubuki`와 GitHub 인계 브랜치 일치. **9 PARTIAL / 31 NOT_RUN / 0 MEASURED** 유지. W 공개/번들 JSON은 이전 v2이므로 W가 원하면 검증된 v3 인계본을 반영 후 재빌드.
- [본편 1-5 원작 영상](https://www.gamespot.com/videos/overcooked-2-4-player-co-op-gameplay/2300-6445422/) `videoId: loyfiqm6` 60fps. 같은 냄비에서 가열 표시(822–825)→완료(1557–1560) **12.20–12.30초**, 완료→경고(1761–1770) **3.35–3.55초**. 화면상 단일 표본이며, 쌀·고기·타버리는 시점 및 엔진 타이머는 미측정이라 행 전체를 MEASURED로 승격하지 않음.
