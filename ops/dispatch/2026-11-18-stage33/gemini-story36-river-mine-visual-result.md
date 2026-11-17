# Gemini — Story 3-6 River/Mine/Waterfall Visual Report

- **상태**: 구현 완료 / 검증 대기 (`AGENTS.md` 지침에 따라 tsc/테스트/린트/빌드/브라우저 QA/해시 검증 및 커밋 미실행)
- **산출물**: `src/visual/levels/Story36RiverMineVisual.ts` (신규 단독 파일; 공용 레이아웃/모션/코스/Story35/중앙 씬 파일 무수정)
- **공개 계약**:
  - `Story36RiverMineVisual` (`root`, `raftRoots`, `setGroupPose`, `setSimulationTime`, `setEnvironmentState`, `dispose`, `getGlbLoadStatus`, `getGlbLoadError`)
  - 타입 export: `Story36EnvironmentPhase` (`'mine' | 'waterfall' | 'river'`), `Story36GlbLoadStatus`, `Story36RiverMineVisualOptions`
  - `Story36KitchenLayout`에서 `STORY36_INITIAL_WORLD_OFFSETS_DEV`, `STORY36_LOCAL_FLOOR_RECTS_DEV`(`6.3x3.5`, `4.2x2.8`), `STORY36_MOVEMENT_BOUNDS_DEV` 직접 import
- **래프트 GLB / 폴백 처리**:
  - `loadStory35RaftAsset()` 비동기 로드(`fryerRaft -> northKitchen`, `prepRaft -> southKitchen`), `supplyPlatform`은 절차적 대나무 셸 유지
  - 성공 시 대형 폴백 셸 2개만 숨김(`raftRoots` 및 호스트 부착물/로컬 `floorY=0` 유지), 실패 시 폴백 유지·재시도 없음, `dispose()` 이후 지연 로드 시 즉시 `asset.dispose()` 호출
- **환경·전환·클럭 제한**:
  - 모든 수면 흐름·물보라·폭포 낙수/물안개·배경 페이드는 외부 `setSimulationTime` 및 `setEnvironmentState`(`0` mine / `0..1` waterfall / `1` river)만 사용(RAF/타이머/`Date.now`/추가 라이트/덱 바빙 없음)
  - 광산(호박 절벽·석축·목재 지지대·외곽 식사 섬·청/자 크리스탈)·야외(황토 강둑·활엽수 잎·연잎·연꽃) 배경은 모두 `STORY36_MOVEMENT_BOUNDS_DEV` 바깥에 배치
  - **작성 한계**: 폭포 전환 페이드 곡선, 물안개/스트릭 밀도, 장식 절벽·식물 배치는 레퍼런스 프레임(`02`,`09`,`10-12`) 기반 작성값이며 소스 정확한 지형 메시·카메라 패닝/주기 타이밍은 호스트/모션 측 소관
- **후부키 검증 요청**: TypeScript 컴파일 및 non-finite 입력/중복 `dispose` 단위 검증, GLB 로드·폴백·지연 폐기 분기 확인, Stage 3-6 광산(`mine`)→폭포(`waterfall 0..1`)→야외 강(`river`) 전환 시 바닥 비침범 및 레퍼런스 색감 육안 검수
