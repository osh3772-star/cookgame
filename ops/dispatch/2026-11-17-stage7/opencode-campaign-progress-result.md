# Stage 7 캠페인 진행 저장 — OpenCode 결과
- 상태: 구현 완료 / 검증 대기 (테스트·타입체크·린트·빌드·브라우저 QA·코드 검증 미실행).
- API: `CampaignStorage`, `CampaignLevelProgress`, `CampaignRunResult`, `CampaignProgressStore` (`getLevel`, `getAll`, `recordResult`, `getLoadStatus`).
- 설계: DOM 없이 storage를 주입받아 생성자에서 1회 로드하고 `{schemaVersion:1, levels:[...]}`로 저장; null/예외는 메모리 전용, invalid는 원본 미변경.
- 설계: 레벨은 Map으로 관리하고 반환 객체/배열은 복사; malformed stored record는 건너뛰고 중복 levelId는 첫 유효 항목을 우선.
- 설계: run 검증 후 bestScore/bestStars(전달값만)/completed OR/playCount/lastPlayedAt을 갱신하며, 저장 실패에도 메모리 유지·persisted=false.
- 수정: `src/visual/campaign/CampaignProgressStore.ts` (신규).
- 수정: `src/visual/campaign/campaign-progress-types.ts` (신규).
- 수정: `ops/dispatch/2026-11-17-stage7/opencode-campaign-progress-result.md` (이 문서).
- 인계: 게임 종료 흐름 연결은 Opus, commit/push는 Astra.
