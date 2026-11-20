# Story 3-4 통합 결과 (구현 완료 / 검증 대기)

- 상태: **구현 완료 / 검증 대기** (`AGENTS.md`에 따라 타입 검사·테스트·린트·빌드·브라우저 QA 미실행)
- 코스 ID / 제목: `course_story_3_4_castle_portal_burger` / `스토리 3-4 · 두 포털의 버거 주방`
- 수정 파일:
  - `src/visual/campaign/CampaignLevelCatalog.ts` (`3-4` 엔트리 · `candidate` · `launchPath` 등록)
  - `src/visual/campaign/KitchenCampaignRound.ts` (240초 카운트다운 일반 라운드 분기)
  - `src/visual/kitchen/Kitchen34InteractiveScene.ts` (`Story34CastleVisual` 그룹, `s34_sink`·`s34_serving` 더블스팬, 소화기 거치대·높이·포털 플래시)
  - `src/visual/kitchen/Kitchen34PlayController.ts` (셰프별 구역 추적, 양방향 포털 이동/차단/플래시, 투척 높이·수로 물 손실, 소화기 구역 제한, `getStory34Snapshot`)
  - `src/visual/story16/Story16PlayableApp.ts` (셰프별 구역 바닥 `Y=0.7/0` 동기화, 구역 이동 클램프, 타 구역 비충돌, 포털 이동 시 대시·작업 클립 취소)
- 핵심 연동: 3개 분리 구역(`left` / `center` Y=0.7 / `right`) · 청록/보라 양방향 포털(소지품 유지 · 출구 점유/차단 거부 · 이동 시 작업/대시 중단) · 4종 버거 레시피 · 반납 후 우측 싱크대 세척(`requiresWashOnReturn=true`) · 남쪽 수로 투척 시 물 소실
- DEV 정책(미실측): `center` 바닥 높이(`0.7m`), 포털 반경·쿨다운·출구 좌표, `s34` 소화기 거치대/소도구 슬롯, 투척 물리 상수, 240초 제한시간
- 후부키 QA 검증 항목:
  1. `tsc`/린트/테스트 및 `?mode=kitchen34&course=course_story_3_4_castle_portal_burger` 부팅·240초 타이머 확인
  2. `left<->center(Y=0.7)<->right` 포털 양방향 왕복, 출구 점유 시 거부, 소지품 유지 및 대시/작업 클립 중단 확인
  3. 4종 버거 조리·배식·접시 반납(`requiresWashOnReturn`) 싱크 세척·중앙 벽/남쪽 수로 차단·투척 물 소실·소화기 진압 확인
  4. 솔로(`V` 전환) 및 로컬 코옵(P1~P4) 이격 구역 비충돌·동일 구역 충돌·`Y=0.7` 높이 유지 및 기존 `1-1..3-3`/`Story 3-2` 회귀 확인
