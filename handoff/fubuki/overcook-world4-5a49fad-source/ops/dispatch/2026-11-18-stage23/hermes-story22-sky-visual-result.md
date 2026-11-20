[Story22SkyVisual] 구현 완료
- 신규 src/visual/levels/Story22SkyVisual.ts 작성 (root, serveDeckGroup, prepDeckGroup, cookDeckGroup, setDeckPoses, setSkyTravel, dispose)
- 밝은 하늘·구름·먼 풍물로 남색 물 배경 대체, 세 바구니 외곽 황토색 판자/바구니 벽/낮은 로프 난간 shell
- serve/prep/cook 데크 크기 Story22KitchenLayout에서 가져옴, 바닥Y0, 공공 그룹은 {x,0,z}
- setDeckPoses 유한 절대 {x,z} 적용, 기존 children/장비 보존, 자체 운동/시간진행 없음
- setSkyTravel dist만 받아 먼 구름 시각 흐름 표현, 메인 주방 바닥/장비 미영향
- 외부 배경(관객식당) 가벼움, 바닥겹침/클리핑 없음, 새 RAF/listener/timer 금지, 코드 검증/타임체크/테스트/린트/빌드/브라우저 QA 금지 결과서 7줄 이하