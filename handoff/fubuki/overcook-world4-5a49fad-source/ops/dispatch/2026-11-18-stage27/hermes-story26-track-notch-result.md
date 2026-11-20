[Story26MineVisual] Story26SouthTrackNotch 시각 반영 완료
- Story26KitchenLayout.ts의 STORY26_SOUTH_TRACK_NOTCH_DEV (minX:-0.7, maxX:0.7, minZ:2.45, maxZ:2.8)를 import하여 재사용, 값 복제 금지 준수
- Story26MineVisual.ts에 _createSouthTrackNotch() 추가, 고정 바닥 plane/solid를 그리지 않고 rail 바 + 지지 기둥으로만 낭떠러지+철로 표현
- 원판 반경/역방향 좌표 등 기존 합의 보존, Story26MineGeometry.ts 수정 없음
- 구현 완료 / 검증 대기