# Story3-6 phase-aware raft motion

- 구현 완료 / 검증 대기. 코드 검사·테스트·빌드·브라우저 QA 미실행.
- `Story36RaftMotion.ts`: 광산 재료 뗏목 왕복 → 폭포 전환 중 중앙 정렬 → 야외 중앙 재료 뗏목 고정 및 두 주방 독립 왕복. 세 root/설비 ID를 유지한다.
- API: `getStory36RaftSnapshot(time,config?)`, `new Story36RaftMotion(config?)`, `update(dt)`, `getSnapshot()`, `reset()`, 현재 station/collider 변환 helper2개.
- Snapshot: 세 그룹 offset, mine/waterfall/river, waterfallProgress/riverBlend, 각 이동 phase/progress/cycle. 외부 단일 시뮬레이션 시간; dt<=0정지, 임의 시점 해석, 초기화.
- DEV값: 재료 뗏목 정지2/이동8초, 폭포120~128초, 야외 북쪽 정지4/이동8초·남쪽 정지8/이동12초. **원작 주기·트리거 실측값이 아니다.**
- 바닥 높이는 공유 데이터 그대로 유지하며 폭포는 progress를 받는 렌더러가 표현한다. 실제 접촉·승하선·운반·상호작용은 후속 중앙 연결과 후부키 검수 대상.
- 근거는 `story36-reference-notes.md`와 최종 원본 mechanism-clarification.md. 야외에서도 재료 뗏목을 계속 왕복시키거나 남쪽 주방을 고정하는 초기 가정은 사용하지 않는다.
