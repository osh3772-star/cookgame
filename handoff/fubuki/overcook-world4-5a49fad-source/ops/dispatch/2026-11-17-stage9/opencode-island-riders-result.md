# Stage 9 회전 발판 셰프 좌표 운반 — OpenCode 결과
- 상태: 구현 완료 / 검증 대기 (테스트·타입체크·빌드·검증·코드 검토 미실행).
- API: `IslandPlanarPose`, `IslandRiderPose`, `IslandRiderTransport` (`setRider`, `removeRider`, `getWorldPoses`, `clear`), `isInsideIslandDisk`.
- 설계: `setRider`에서 Three 양의 Y 규약 역회전·평행이동·yaw 차이 정규화 후 Map에 값 복사 저장; 유효하지 않은 ID/pose는 상태 변경 없이 false.
- 설계: `getWorldPoses`는 platform-local→world 변환과 yaw 복원을 새 배열/객체로 반환하고 invalid platform은 빈 배열; 외부 의존·타이머·DOM 없음.
- 설계: 디스크는 finite·양수 radius·finite inset≥0·(radius-inset)≥0·제곱거리≤제곱반경으로 경계 포함 판정.
- 수정: `src/visual/levels/IslandRiderTransport.ts` (신규).
- 수정: `ops/dispatch/2026-11-17-stage9/opencode-island-riders-result.md` (이 문서).
- 인계: 실제 셰프/플랫폼 연결은 Opus, commit/push는 Astra.
