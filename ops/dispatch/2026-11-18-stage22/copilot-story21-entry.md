# 구현: Story 2-1 후보 진입·140초 라운드

투척 안내 완료 보고 수신. 소유: `src/visual/campaign/CampaignLevelCatalog.ts`, `KitchenCampaignRound.ts`, `public/prototype.html`, 결과서 `ops/dispatch/2026-11-18-stage22/copilot-story21-entry-result.md`(5줄 이하). 앱/입력/controller/scene/visual 변경 금지. commit/push Astra.

`story21-reference-notes.md`에 원본 관찰을 정리했다. `course_story_2_1_river_fry`를 story-2-1 candidate로 연결하고 기존 미리 플레이 카드에 추가한다. 표시 `스토리 2-1 · 강 위의 튀김 주방`. READY는 원본 00:08 PNG에서 02:20으로 확인, 초기 02:30 추정은 폐기. duration 140초, timingSource development(정확 시작 조건/난이도 미측정). completed false/stars null, 기존 저장·재시작 경로 유지. Astra가 Gemini 맵 연결 및 OMH visual과 함께 커밋하므로 현재 main에서 즉시 플레이된다고 보고하지 않는다.

작은 동일 범위 교정: 1-4가 현재 catalog와 round에서 1-3과 같은 `두 구역의 초밥 주방`으로 표시된다. 실제 구현에 맞게 `스토리 1-4 · 컨베이어 초밥 주방`으로 바꾸고 prototype 카드에도 일치시킨다. 다른 맵 이름/상태/진행 기록은 변경하지 않는다.

코드 검증/타입체크/테스트/린트/빌드/브라우저 QA 금지. 구현 완료 / 검증 대기 및 worker_done.
