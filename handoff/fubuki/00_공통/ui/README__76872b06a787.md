# Overcooked Web3D UI 09 · 셰프 선택 빨간 팀 화살표
원작 1-1 플레이 [00:05](https://youtu.be/HE3Ur8TO5l0?t=5) 및 [실제 셰프 선택 확대](https://drive.google.com/file/d/1Z7vb2GH8sb3nF59CFZX-fQ-QxV2D2LTe/view)에서 황금 레일 오른쪽의 적색 삼각형 두 방향 대조. [06 파란 팀 PNG](https://drive.google.com/file/d/1F-qVteDZNMw_tW5wwJd-QiIjkjf9LNSS/view)를 방향·앵커·베벨 참고로 재사용하고, ImageGen에서 적색만 각각 제작. 원작 직접 추출은 아님.

| 파일 | 상태 / 방향 | PNG 크기 | 소스 표시 사각형 [x,y,w,h] (알파≥128) | 소스 앵커 |
|---|---|---|---|---|
| production/chef-arrow-red-prev.png | 기본 / 왼쪽 | 1448×1086 RGBA | [401,180,648,739] | (725,549.5) |
| production/chef-arrow-red-next.png | 기본 / 오른쪽 | 1448×1086 RGBA | [391,178,630,738] | (706,547) |

4개 모서리 알파 0, 중앙 알파 254. 넓은 변과 좁은 끝의 세로 픽셀 수 및 눈으로 방향 대조. 지정 사각형을 파란 팀과 동일한 24×28 CSS px 아이콘 상자에 contain·가운데 정렬하고, 클릭 영역은 별개로 유지. 텍스트·레일·셰프·포커스 링은 포함되지 않음. 기존 키보드 포커스와 버튼 이름/동작 유지. 생성 PNG 검수만, 게임 코드·화면 미적용.
