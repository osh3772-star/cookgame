# Stage 9 회전섬 앱 연결 결과 - OpenCode 작업
- 상태: 구현 완료 / 검증 대기 (타입검사·테스트·린트·빌드·브라우저 QA 미실행, 후부키 검증 필요)
- 변경: `src/visual/story16/Story16PlayableApp.ts`만 수정; 회전섬 활성 시 기본 collider를 중복 적용하지 않고 `getCourseObstacles()`(현재 각도)와 비활성 셰프 충돌만 적용
- 이동: step 전 x/z 보관 후 `isCoursePositionWalkable` 실패 시 x/z 복원·속도 0; 회전 후 매 프레임 movement collider 갱신
- 라이더: `controller.tick` 직후 `consumeIslandRiderPoses()`를 한 번 적용해 transform·actorRoot·chefRoster·controller pose 동기화; 고정발판 셰프는 유지
- 보강: 타 코스→회전섬 선택 시 워터 위에 남은 슬롯만 `KITCHEN34_CHEF_START_POSES`의 안전 위치로 이동
- 연결 API: `isRotatingIslandCourseActive`, `isCoursePositionWalkable`, `consumeIslandRiderPoses`, `getCourseObstacles`
- 제약: 다른 kitchen/scene 파일은 수정하지 않음; 커밋·푸시는 Astra 담당
- 보고서: `ops/dispatch/2026-11-17-stage9/opencode-island-app-result.md`
