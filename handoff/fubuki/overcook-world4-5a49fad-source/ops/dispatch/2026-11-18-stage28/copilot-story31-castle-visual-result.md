구현: Story31CastleVisual의 공유 Layout 기반 타일 바닥·4단 고정 계단·이동 보드 몸통/하부 푸른 광채, GLB named-root 로더와 가벼운 성 배경 대체물을 추가했습니다.
좌표는 `STORY31_MAIN_FLOOR_DEV`, `STORY31_SERVICE_FLOOR_DEV`, `STORY31_STAIRS_DEV`, `STORY31_BOARD_SLIDE_DEV`에서 가져오며 보드 Z를 중복 하드코딩하지 않습니다. 현재 Layout의 `zCenter`는 1.75이며, 합의된 최종 2.45 갱신을 기다립니다.
변경 파일: `src/visual/levels/Story31CastleVisual.ts`, `src/visual/levels/Story31CastleAssetLoader.ts`, 이 결과서.
배경 GLB 도착/루트 검증과 런타임 외관은 미확인입니다.
구현 완료 / 검증 대기; 요청에 따라 테스트·타입검사·린트·빌드·브라우저 QA는 미실행.
