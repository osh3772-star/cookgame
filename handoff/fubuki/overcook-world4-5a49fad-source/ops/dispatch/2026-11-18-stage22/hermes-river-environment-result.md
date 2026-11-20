[RiverEnvironmentVisual] 구현 완료
- 신규 src/visual/levels/RiverEnvironmentVisual.ts 작성 (root, constructor, setFlowDistance, dispose())
- 중앙 water plane, 위쪽·양옆 강둑 저폴리 주황 바위, 넓은 녹색 잎, 소량 연잎/분홍 연꽃, 자체 형상만 사용. 게임 중심 absX<4.8, absZ<5.0에는 물결 외 오브젝트 미배치, 아래 전경 큰 바위/잎 미배치
- setFlowDistance: 외부 simulation dt의 부호 있는 누적 distance로 물결 텍스처 오프셋 업데이트, 자체 RAF/Date.now/setInterval/오디오/물리/셰프 이동 없음
- InstancedMesh로 바위/잎/연꽃 소품 반복 생성, geometry/material 공유, H255 부담 완화
- dispose: idempotent, 인스턴스 제거 후 library.dispose, own geometry/material/CanvasTexture 한 번만 해제
