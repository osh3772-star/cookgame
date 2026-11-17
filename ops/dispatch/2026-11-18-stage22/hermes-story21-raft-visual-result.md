[Story21RiverVisual] 구현 완료
- 신규 src/visual/levels/Story21RiverVisual.ts 작성 (new, root, prepRaftGroup, cookRaftGroup, setPrepPose, setFlowDistance, getGlbLoadStatus, getGlbLoadError, dispose)
- 신규 src/visual/levels/Story21RiverAsset.ts 작성 (GLB loader for S21_PrepRaft/S21_CookRaft, Story15 GondolaLoad 패턴 재사용)
- RiverEnvironmentVisual 연결: root에 추가, setFlowDistance 위임
- fallback 나무색 shell: prep 5.6x2.1, cook 6.3x2.8, 바닥Y0, 작은 통나무/줄 묶음/낮은 포스트
- GLB:///assets/astra/story21-river-rafts-v1.glb, S21_PrepRaft/S21_CookRaft roots, display translation 0으로 정규화, authored rotation/scale/children 보존, 추가 90도 회전 없음
- 실패 시 fallback 유지, 자원 정리, 폐기된 시각에 late attachment 방지, dispose idempotent. 코드 검증/타입체크/테스트/린트/빌드/브라우저 QA 금지
