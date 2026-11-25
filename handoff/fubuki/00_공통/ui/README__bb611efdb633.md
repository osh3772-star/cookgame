# 오버쿡 Web3D UI 18 | 타이틀 조작 키캡·메인 하단 안내 띠
근거: 실제 캡처 묶음의 `crops/title-continue.png`, `originals/press-buttons-to-continue.jpg`, `crops/main-bottom-hints.png` 및 https://youtu.be/HE3Ur8TO5l0 의 00:00. 타이틀 캡처에서 좌우 숄더 키 기호를 관찰했다. PC 키보드 기본값으로 해석하지 않는다. W26과 01·02는 일반 버튼, 17은 초대 힌트 바탕으로 용도가 다르다. 아래는 각각 새로 제작한 무문자 이미지다.

| 파일 | 가시 사각형 (alpha≥128, 끝 제외) | 캔버스 |
|---|---|---|
| production/title-shoulder-left-blank.png | (432,302)–(1104,722) | 1536×1024 RGBA |
| production/title-shoulder-right-blank.png | (467,349)–(1069,673) | 1536×1024 RGBA |
| production/main-controls-hint-ribbon.png | (18,569)–(1299,625) | 1317×1194 RGBA |

키캡 원본의 투명 여백과 가시 비율이 다르다. 전체 PNG 크기를 같게 그리지 않고 각 가시 사각형을 동일한 표시 박스(권장 36×31px)로 맞춘다. 키 문자와 안내 문구는 별도 레이어. 띠는 가시 영역만 해당 위치에 놓고 폭은 실제 문구 길이에 맞춘다. 외곽 투명도·ZIP 및 SHA-256 확인. 게임 미적용.
