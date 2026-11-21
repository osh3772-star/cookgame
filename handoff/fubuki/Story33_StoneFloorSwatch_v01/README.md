# Story 3-3 | 바닥 문양 Blender 샘플
- 근거: [원작 실제 PS4 플레이 03:16](https://cdn-ak.f.st-hatena.com/images/fotolife/c/coublood/20200621/20200621185019.png), [03:11](https://cdn-ak.f.st-hatena.com/images/fotolife/c/coublood/20200621/20200621185027.png), [촬영자 원문](https://coublood.hatenablog.com/entry/2020/07/13/180000). 중앙 청회색 표면은 모서리를 잘라낸 큰 타일, 틈의 작은 마름모, 어두운 줄눈을 반복한다. 창·횃불은 빛으로 인한 색 영향이 있어 화면 색을 원작 재질의 정확한 RGB로 취급하지 않는다.
- 비교: [e29097b 장면](https://github.com/osh3772-star/overcook/blob/e29097b/src/visual/levels/Story33CastleVisual.ts#L154-L215)은 네모 상자 메시 타일과 웜그레이 계열 재질이다. 주방·공전 메커니즘을 다시 만들지 않고, 확인된 바닥 외형 차이만 샘플 제작했다. 3-1·3-2의 성 GLB를 이 맵 전체 배경으로 붙이지 않는다.
- Blender 4.3.2 편집본, 선택 루트 GLB, 렌더, 생성/재가져오기 스크립트, glTF 검사 결과를 동봉한다. 원작 스크린샷은 출처 링크만 제공한다.
- GLB: S33_StoneFloorSwatch, 메시 26, 재질 5, 111244 B, GLB Y-up 기준 상면 Y=0, 2.80×2.80u DEV. 규격 오류/경고/정보 0/0/0. Blender 재가져오기 26개 및 경계 확인. 카메라·조명은 .blend 프리뷰에만 있다.
- 이 파일은 4×4 외형 샘플이지 전체 맵·충돌·배포 에셋이 아니다. 0.70u 간격, 재질 RGB, 베벨은 DEV로 원작 실측이 아니다. 확장 시 경계 단부의 이음용 반/¼ 인레이, 배치 최적화, 지오메트리 중복 제거, 조명에서의 색, 오븐 양쪽 통행과 화면 깊이 충돌 확인이 필요하다. 바닥 판정·고정 작업대·움직이는 상자/FX는 그대로 둔다. 게임 화면·커밋 반영 없음.
