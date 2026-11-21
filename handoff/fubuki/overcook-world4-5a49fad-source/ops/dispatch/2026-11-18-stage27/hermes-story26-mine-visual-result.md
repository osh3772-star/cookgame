[Story26MineVisual] 구현 완료
- 신규 src:visual:levels:Story26MineVisual.ts 작성 (root, fixedKitchenGroup, turntableGroup, setTurntableAngle/setAtmosphereTime/dispose)
- 공유 Layout STORY26_TURNTABLE_RADIUS_DEV=2.45 사용, 새 DEV상수(CART_BODY_LEN_DEV/CART_BODY_W_HALF_DEV/PLANK_RAIL_* 등)는 파일 상단에 export
- turntableGroup 원점(0,0,0) pivot, local+z가 초기 남북 7칸 카트 방향, 평면 겹침 없이 disc 영역 제외로 floor와 z-fighting 방지
- 고정 left rail platform + right counter rail은 원본 배경 구조로만 표현(장비 생성 금지), pan3/plate4 등 게임 station 중복 생성 없음
- 외부 장비 자식이 추가돼도 본인 만든 geometry/material만 dispose, 외부 것 숨기거나 파괴하지 않음
- 새로운 RAF/timer/renderer/camera 없음, sim 시간 작은 분위기 변화만
- Code 검증/타입체크/테스트/린트/빌드/브라우저 QA 금지