# 후부키 검수 요청 — Story 2-5 광산 카트

- 구현 후보 기준: `6b52b13` (main 반영). 구현 완료 / 검증 대기. Astra와 구현 워커는 테스트·타입 검사·빌드·브라우저 QA를 실행하지 않았다.
- 진입: `/fixtures/web/story-1-6/?mode=kitchen34&course=course_story_2_5_mine_burrito&quality=low` 또는 prototype의 스토리 2-5 카드.
- 원작 참고: https://www.youtube.com/watch?v=Jtwgn5yW4F8 . 두 개의 5칸 카트(재료함 4+빈 작업대 1)가 벽 안팎으로 교대하고 중앙 판자는 고정된다. 원작 치수·정확 주기·별점은 미확정이며 현재 hold20초/전환3초와 라운드210초는 DEV다.

검수 요청:
1. 좌우 고정 바닥 사이의 판자 횡단, 가장자리/벽/카트와 셰프의 접촉. 카트 자체의 탑승 경로를 가정하지 않는다.
2. 두 카트 교대 중 재료 집기와 빈 작업대 놓기/다시 집기. 셀 위 물건의 위치 유지, 벽 밖 셀 상호작용 차단, 터널 가림과 충돌 일치.
3. 고기·닭고기 부리토 조리→배식→접시 반환→세척, 화재/소화기.
4. 1~4인 스폰·입력·일시정지·재시도·다른 코스 전환과 해제.
5. 추가 반영 `4f62c32`의 Story 2-4 Blender 광산 배경 자동 로딩, fallback 및 코스 전환 시 해제. 이전 Stage25 기준 `4d87e39` 이후 변경이다.

관련 구현 결과: ops/dispatch/2026-11-18-stage26/claude-story25-integration-result.md, gemini-story25-mine-visual-result.md. 후부키의 판정 전에는 PASS/수락 완료로 취급하지 않는다. 2-6 구현은 별도로 진행 중이다.
