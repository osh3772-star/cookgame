# Story 3-6 · 보급 뗏목 상자 앵커 Blender QA
기존 Astra GLB(변경 없음)를 불러와 프리뷰 물·조명·카메라를 제거하고, 개발상 상자 4개 위치를 별도 QA 컬렉션의 Empty 표식으로 표시했습니다. 모델 제작 렌더와 고정 커밋 e29097b 자료를 확인했습니다. 이는 원작 화면/치수 측정이 아닙니다.
- 기존 렌더: https://github.com/osh3772-star/overcook/blob/e29097b/build/submissions/astra-story36-supply-raft/v1/preview.png
- 현 개발 좌표 기준: https://github.com/osh3772-star/overcook/blob/e29097b/src/visual/levels/Story36KitchenCourse.ts
- 각 앵커 중심에서 반폭 0.025 / 0.05 / 0.10 / 0.20 / 0.35u의 가상 정사각형을 17×17로 샘플링. Blender에서 대나무 갑판 메시를 향해 수직으로 레이캐스트했습니다.
- 반폭 0.025u: 토르티야 289/289, 닭고기 289/289, 쌀 255/289, 소고기 238/289. 0.20u에서는 4곳 모두 272/289. 넓은 가상 면적에도 틈은 있으나 모든 앵커의 4개 사분면에 맞은 점이 있습니다.
- 가상 면적은 실제 상자의 모델 접촉면과 다릅니다. 이 결과로 실게임 접촉·물리·외형 배치를 판단하지 않습니다. .blend는 검수용이며 게임에 반입하지 않습니다. 본 모델·소스·배치 좌표는 손대지 않았습니다.
