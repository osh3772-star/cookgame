[ChefPlayerBadge] 구현 완료
- 신규 src:visual:input:ChefPlayerBadge.ts 작성 (root, setVisible, dispose)
- CanvasTexture+Sprite 로 P1/P2/P3/P4 표시, blue/red/green/yellow 일관 적용, 색+숫자 둘 다로 식별
- ground ring: 발밑 y=+0.015, radius 0.34/0.39, 같은 색 사용, headHeight 기본 1.55, 부모 scale 따라 앱이 최종 크기 조정, 자체 RAF/timer/카메라/renderer/DOM event 없음, Sprite 기본 billboard
- Canvas/context 실패 시 작은 컬러 ring fallback 유지, 검증/타입체크/테스트/린트/빌드/브라우저 QA 금지
