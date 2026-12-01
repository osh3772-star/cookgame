# 맵 지오메트리와 오브젝트 렌더 감사

기준 커밋은 `7005ab2`다. 1280×720 Unity URP 게임 카메라로 월드맵 등록 78코스와 도시 시장 6코스를 확인했다. 아래 표에서 상자와 배식구 수는 각 렌더를 만든 인스턴스에서 기록한 수다. 운영 카메라의 전체 구도와 광학 확대 검토 컷을 구분한다.

## 제작 우선순위

1. **재료 상자와 배식구.** 비스트로 확대 컷에서 상자는 닫힌 평면 상판 위에 식재료를 올린 모양이고, 배식구는 롤러 위의 노란 사각판이 설비를 가린다. 열린 상자와 접시를 받는 배식 설비로 역할을 구별한다. 선택·재료 꺼내기·접시 전달 반응을 같은 위치에서 확인한다.
2. **주방 맵 단면.** 해변 측면, 강변·갱도 암석열, 석호 플랫폼과 시장 벽의 반복성이 게임 카메라에서도 보인다. 각 환경의 원래 외곽 위치에 모델을 배치하고 물길·차도·이동 설비를 비워 둔다.
3. **월드맵 진입 표식.** 바닥 원판과 사각 깃발의 형태, 가까이 갔을 때의 표식 크기와 스테이지 번호의 분리 정도를 트럭 카메라와 확대 컷에서 비교한다.

## 제작 결과와 비교 화면

- [재료 꺼내기와 접시 전달](01-station-interaction.webp)에서 손잡이가 뚫린 나무 상자, 접시 롤러, 호출 벨, 레일에 결합한 주문표를 비교할 수 있다. 확대 컷은 같은 위치와 렌즈를 사용했다.
- [주방 맵 지오메트리](02-landscape.webp)에 해안 계류 난간, 퇴적암과 광맥 단면, 시장 셔터와 등기구, 리벳 선체, 석호의 지지대를 담았다. 강과 광산은 주변 조명에 맞춰 암석 명도와 색온도를 조정했다.
- [월드맵](03-world-map.webp)에서 트럭의 접근에 반응하는 법랑 모자 표식, 제비꼬리 깃발, 나침반 받침과 경로 방향 표지를 볼 수 있다. 월드맵 전체 컷과 추적 컷은 게임 카메라, 표식 확대는 검토 카메라다.
- Higgsfield에서 2D 표식의 베지어 윤곽과 24×22 픽셀 실루엣을 제작했다. Blender MCP에서 그 윤곽을 금속 테두리와 법랑 면으로 입체화하고, 주방과 지형 모델을 제작했다. [편집용 Blender 파일](../../../../tools/blender/GeometryWorkshop.blend)에 14개 메시가 들어 있다. Unity에서는 프로젝트의 기존 URP 재질과 조명을 사용한다.

Unity에서 84개 코스의 진입 화면, 재료 상자 404곳과 배식구 94곳을 확인했다. 수정 전후 모든 조리 설비의 종류·위치·박스 콜라이더 중심과 크기가 일치했다. EditMode 289/289가 통과했다. PlayMode에서는 렌더·주행·해변 검증 10건, 상호작용 회귀 검사 1건, 월드 7·8 전체 라운드 12건이 각각 통과했다. PlayMode에는 실제 재료 꺼내기·접시 전달과 시각 반응 복귀, 월드맵 접지와 트럭 주행, 해변 뗏목 검증이 포함된다.

## 코스별 감사 및 전후 캡처

코스 이름을 누르면 게임 카메라의 같은 구도를 좌우로 비교할 수 있다.

| 스테이지 | 렌더 테마 | 재료 상자 | 배식구 | 화면에서 확인한 우선 대상 |
|---|---|---:|---:|---|
| [beach-01](pairs/beach-01.webp) | Beach | 2 | 1 | 긴 목재 측면이 한 줄로 보임. 앞뒤 계류 말뚝 사이로 가장자리를 읽게 함 |
| [beach-02](pairs/beach-02.webp) | Beach | 4 | 1 | 긴 목재 측면이 한 줄로 보임. 앞뒤 계류 말뚝 사이로 가장자리를 읽게 함 |
| [beach-03](pairs/beach-03.webp) | Beach | 6 | 1 | 긴 목재 측면이 한 줄로 보임. 앞뒤 계류 말뚝 사이로 가장자리를 읽게 함 |
| [beach-04](pairs/beach-04.webp) | Beach | 4 | 1 | 긴 목재 측면이 한 줄로 보임. 앞뒤 계류 말뚝 사이로 가장자리를 읽게 함 |
| [beach-05](pairs/beach-05.webp) | Beach | 5 | 1 | 긴 목재 측면이 한 줄로 보임. 앞뒤 계류 말뚝 사이로 가장자리를 읽게 함 |
| [beach-06](pairs/beach-06.webp) | Beach | 5 | 1 | 물길을 가로지르지 않는 양안 계류 구조 |
| [beach-07](pairs/beach-07.webp) | Beach | 6 | 1 | 긴 목재 측면이 한 줄로 보임. 앞뒤 계류 말뚝 사이로 가장자리를 읽게 함 |
| [beach-08](pairs/beach-08.webp) | Beach | 5 | 1 | 긴 목재 측면이 한 줄로 보임. 앞뒤 계류 말뚝 사이로 가장자리를 읽게 함 |
| [beach-09](pairs/beach-09.webp) | Beach | 5 | 1 | 긴 목재 측면이 한 줄로 보임. 앞뒤 계류 말뚝 사이로 가장자리를 읽게 함 |
| [beach-10](pairs/beach-10.webp) | Beach | 6 | 1 | 긴 목재 측면이 한 줄로 보임. 앞뒤 계류 말뚝 사이로 가장자리를 읽게 함 |
| [beach-11](pairs/beach-11.webp) | Beach | 9 | 1 | 긴 목재 측면이 한 줄로 보임. 앞뒤 계류 말뚝 사이로 가장자리를 읽게 함 |
| [beach-12](pairs/beach-12.webp) | Beach | 9 | 1 | 긴 목재 측면이 한 줄로 보임. 앞뒤 계류 말뚝 사이로 가장자리를 읽게 함 |
| [beach-13](pairs/beach-13.webp) | Beach | 5 | 1 | 긴 목재 측면이 한 줄로 보임. 앞뒤 계류 말뚝 사이로 가장자리를 읽게 함 |
| [city-market-3-1](pairs/city-market-3-1.webp) | CityMarket | 3 | 1 | 반복되는 직선 상인방과 얕은 벽. 측면에 처마와 등기구로 깊이 추가 |
| [city-market-3-2](pairs/city-market-3-2.webp) | CityMarket | 3 | 1 | 반복되는 직선 상인방과 얕은 벽. 측면에 처마와 등기구로 깊이 추가 |
| [city-market-3-3](pairs/city-market-3-3.webp) | CityMarket | 3 | 1 | 반복되는 직선 상인방과 얕은 벽. 측면에 처마와 등기구로 깊이 추가 |
| [city-market-3-4](pairs/city-market-3-4.webp) | CityMarket | 4 | 1 | 반복되는 직선 상인방과 얕은 벽. 측면에 처마와 등기구로 깊이 추가 |
| [city-market-3-5](pairs/city-market-3-5.webp) | CityMarket | 5 | 1 | 반복되는 직선 상인방과 얕은 벽. 측면에 처마와 등기구로 깊이 추가 |
| [city-market-3-6](pairs/city-market-3-6.webp) | CityMarket | 5 | 1 | 반복되는 직선 상인방과 얕은 벽. 측면에 처마와 등기구로 깊이 추가 |
| [kevin-1](pairs/kevin-1.webp) | Kevin | 6 | 1 | 반복되는 직선 상인방과 얕은 벽. 측면에 처마와 등기구로 깊이 추가 |
| [kevin-2](pairs/kevin-2.webp) | Kevin | 5 | 1 | 반복되는 직선 상인방과 얕은 벽. 측면에 처마와 등기구로 깊이 추가 |
| [kevin-3](pairs/kevin-3.webp) | Kevin | 5 | 1 | 반복되는 직선 상인방과 얕은 벽. 측면에 처마와 등기구로 깊이 추가 |
| [kevin-4](pairs/kevin-4.webp) | Kevin | 5 | 2 | 반복되는 직선 상인방과 얕은 벽. 측면에 처마와 등기구로 깊이 추가 |
| [kevin-5](pairs/kevin-5.webp) | Kevin | 5 | 2 | 반복되는 직선 상인방과 얕은 벽. 측면에 처마와 등기구로 깊이 추가 |
| [kevin-6](pairs/kevin-6.webp) | Kevin | 5 | 1 | 반복되는 직선 상인방과 얕은 벽. 측면에 처마와 등기구로 깊이 추가 |
| [kevin-7](pairs/kevin-7.webp) | Kevin | 5 | 1 | 반복되는 직선 상인방과 얕은 벽. 측면에 처마와 등기구로 깊이 추가 |
| [kevin-8](pairs/kevin-8.webp) | Kevin | 5 | 1 | 반복되는 직선 상인방과 얕은 벽. 측면에 처마와 등기구로 깊이 추가 |
| [story-1-1](pairs/story-1-1.webp) | Bistro | 2 | 1 | 기존 배경과 조리 동선이 구분됨. 재료 공급점과 배식구 형태 우선 |
| [story-1-2](pairs/story-1-2.webp) | WatersidePier | 3 | 1 | 기존 배경과 조리 동선이 구분됨. 재료 공급점과 배식구 형태 우선 |
| [story-1-3](pairs/story-1-3.webp) | NightSushiMarket | 4 | 1 | 기존 배경과 조리 동선이 구분됨. 재료 공급점과 배식구 형태 우선 |
| [story-1-4](pairs/story-1-4.webp) | ConveyorBistro | 4 | 1 | 기존 배경과 조리 동선이 구분됨. 재료 공급점과 배식구 형태 우선 |
| [story-1-5](pairs/story-1-5.webp) | SkyGondola | 2 | 1 | 기구와 갑판이 구분됨. 밝은 갑판 위 설비의 어두운 틀과 입체 표식 우선 |
| [story-1-6](pairs/story-1-6.webp) | SkyBalloon | 10 | 1 | 기구와 갑판이 구분됨. 밝은 갑판 위 설비의 어두운 틀과 입체 표식 우선 |
| [story-2-1](pairs/story-2-1.webp) | RiverRafts | 2 | 1 | 강 둔덕의 단면과 둥근 암석열. 수면 높이에 맞춘 풍화암과 수평 층리 |
| [story-2-2](pairs/story-2-2.webp) | SkyGondola22 | 4 | 1 | 기구와 갑판이 구분됨. 밝은 갑판 위 설비의 어두운 틀과 입체 표식 우선 |
| [story-2-3](pairs/story-2-3.webp) | SkyShuttle23 | 3 | 1 | 기구와 갑판이 구분됨. 밝은 갑판 위 설비의 어두운 틀과 입체 표식 우선 |
| [story-2-4](pairs/story-2-4.webp) | MineChasm | 4 | 1 | 갱도 레일과 운행 면이 구분됨. 주방 설비 전경의 색·형태 우선 |
| [story-2-5](pairs/story-2-5.webp) | CrystalMine | 8 | 1 | 갱도 레일과 운행 면이 구분됨. 주방 설비 전경의 색·형태 우선 |
| [story-2-6](pairs/story-2-6.webp) | MineTurntable | 3 | 1 | 갱도 레일과 운행 면이 구분됨. 주방 설비 전경의 색·형태 우선 |
| [story-3-1](pairs/story-3-1.webp) | World3Castle | 4 | 2 | 기존 배경과 조리 동선이 구분됨. 재료 공급점과 배식구 형태 우선 |
| [story-3-2](pairs/story-3-2.webp) | World3Castle | 4 | 3 | 기존 배경과 조리 동선이 구분됨. 재료 공급점과 배식구 형태 우선 |
| [story-3-3](pairs/story-3-3.webp) | World3Castle | 5 | 1 | 기존 배경과 조리 동선이 구분됨. 재료 공급점과 배식구 형태 우선 |
| [story-3-4](pairs/story-3-4.webp) | World3Castle | 5 | 1 | 기존 배경과 조리 동선이 구분됨. 재료 공급점과 배식구 형태 우선 |
| [story-3-5](pairs/story-3-5.webp) | World3Water | 2 | 1 | 강 둔덕의 단면과 둥근 암석열. 수면 높이에 맞춘 풍화암과 수평 층리 |
| [story-3-6](pairs/story-3-6.webp) | World3Water | 5 | 1 | 강 둔덕의 단면과 둥근 암석열. 수면 높이에 맞춘 풍화암과 수평 층리 |
| [story-4-1](pairs/story-4-1.webp) | CityRoadSushi | 5 | 1 | 목재 통로와 기믹 구분 가능. 조작 설비 실루엣 우선 |
| [story-4-2](pairs/story-4-2.webp) | SwampRafts | 4 | 2 | 목재 통로와 기믹 구분 가능. 조작 설비 실루엣 우선 |
| [story-4-3](pairs/story-4-3.webp) | SwampCamp | 4 | 1 | 목재 통로와 기믹 구분 가능. 조작 설비 실루엣 우선 |
| [story-4-4](pairs/story-4-4.webp) | SwampRiver | 2 | 2 | 목재 통로와 기믹 구분 가능. 조작 설비 실루엣 우선 |
| [story-4-5](pairs/story-4-5.webp) | SushiCross | 4 | 1 | 목재 통로와 기믹 구분 가능. 조작 설비 실루엣 우선 |
| [story-4-6](pairs/story-4-6.webp) | MineDiner | 5 | 3 | 목재 통로와 기믹 구분 가능. 조작 설비 실루엣 우선 |
| [story-5-1](pairs/story-5-1.webp) | World5 | 6 | 1 | 기존 배경과 조리 동선이 구분됨. 재료 공급점과 배식구 형태 우선 |
| [story-5-2](pairs/story-5-2.webp) | World5 | 5 | 1 | 갑판 아래 선체가 상자나 타원 한 덩어리로 보임. 원래 데크에 맞춘 곡면 용골과 금속 늑골 |
| [story-5-3](pairs/story-5-3.webp) | World5 | 5 | 1 | 갱도 뒤쪽의 둥근 바위열. 절리와 광맥이 드러나는 암벽으로 교체 |
| [story-5-4](pairs/story-5-4.webp) | World5 | 3 | 1 | 기존 배경과 조리 동선이 구분됨. 재료 공급점과 배식구 형태 우선 |
| [story-5-5](pairs/story-5-5.webp) | World5 | 5 | 1 | 기존 배경과 조리 동선이 구분됨. 재료 공급점과 배식구 형태 우선 |
| [story-5-6](pairs/story-5-6.webp) | World5 | 6 | 1 | 기존 배경과 조리 동선이 구분됨. 재료 공급점과 배식구 형태 우선 |
| [story-6-1](pairs/story-6-1.webp) | World6 | 5 | 1 | 갑판 아래 선체가 상자나 타원 한 덩어리로 보임. 원래 데크에 맞춘 곡면 용골과 금속 늑골 |
| [story-6-2](pairs/story-6-2.webp) | World6 | 6 | 1 | 물과 만나는 플랫폼의 곧은 단면. 석조 지지대와 철물로 층을 구분 |
| [story-6-3](pairs/story-6-3.webp) | World6 | 5 | 1 | 물과 만나는 플랫폼의 곧은 단면. 석조 지지대와 철물로 층을 구분 |
| [story-6-4](pairs/story-6-4.webp) | World6 | 8 | 1 | 기구와 갑판이 구분됨. 밝은 갑판 위 설비의 어두운 틀과 입체 표식 우선 |
| [story-6-5](pairs/story-6-5.webp) | World6 | 4 | 1 | 물과 만나는 플랫폼의 곧은 단면. 석조 지지대와 철물로 층을 구분 |
| [story-6-6](pairs/story-6-6.webp) | World6 | 8 | 1 | 기존 배경과 조리 동선이 구분됨. 재료 공급점과 배식구 형태 우선 |
| [story-7-1](pairs/story-7-1.webp) | World5 | 6 | 1 | 기존 배경과 조리 동선이 구분됨. 재료 공급점과 배식구 형태 우선 |
| [story-7-2](pairs/story-7-2.webp) | World5 | 5 | 1 | 갑판 아래 선체가 상자나 타원 한 덩어리로 보임. 원래 데크에 맞춘 곡면 용골과 금속 늑골 |
| [story-7-3](pairs/story-7-3.webp) | World5 | 5 | 1 | 갱도 뒤쪽의 둥근 바위열. 절리와 광맥이 드러나는 암벽으로 교체 |
| [story-7-4](pairs/story-7-4.webp) | World5 | 3 | 1 | 기존 배경과 조리 동선이 구분됨. 재료 공급점과 배식구 형태 우선 |
| [story-7-5](pairs/story-7-5.webp) | World5 | 5 | 1 | 기존 배경과 조리 동선이 구분됨. 재료 공급점과 배식구 형태 우선 |
| [story-7-6](pairs/story-7-6.webp) | World5 | 6 | 1 | 기존 배경과 조리 동선이 구분됨. 재료 공급점과 배식구 형태 우선 |
| [story-8-1](pairs/story-8-1.webp) | World6 | 5 | 1 | 갑판 아래 선체가 상자나 타원 한 덩어리로 보임. 원래 데크에 맞춘 곡면 용골과 금속 늑골 |
| [story-8-2](pairs/story-8-2.webp) | World6 | 6 | 1 | 물과 만나는 플랫폼의 곧은 단면. 석조 지지대와 철물로 층을 구분 |
| [story-8-3](pairs/story-8-3.webp) | World6 | 5 | 1 | 물과 만나는 플랫폼의 곧은 단면. 석조 지지대와 철물로 층을 구분 |
| [story-8-4](pairs/story-8-4.webp) | World6 | 8 | 1 | 기구와 갑판이 구분됨. 밝은 갑판 위 설비의 어두운 틀과 입체 표식 우선 |
| [story-8-5](pairs/story-8-5.webp) | World6 | 4 | 1 | 물과 만나는 플랫폼의 곧은 단면. 석조 지지대와 철물로 층을 구분 |
| [story-8-6](pairs/story-8-6.webp) | World6 | 8 | 1 | 기존 배경과 조리 동선이 구분됨. 재료 공급점과 배식구 형태 우선 |
| [tutorial](pairs/tutorial.webp) | Castle | 3 | 1 | 기존 배경과 조리 동선이 구분됨. 재료 공급점과 배식구 형태 우선 |
| [xmas-01](pairs/xmas-01.webp) | WinterMarket | 2 | 1 | 눈과 전구의 경계는 읽힘. 눈 속 상자와 배식 설비를 우선 |
| [xmas-02](pairs/xmas-02.webp) | WinterMarket | 5 | 1 | 눈과 전구의 경계는 읽힘. 눈 속 상자와 배식 설비를 우선 |
| [xmas-03](pairs/xmas-03.webp) | WinterMarket | 5 | 1 | 눈과 전구의 경계는 읽힘. 눈 속 상자와 배식 설비를 우선 |
| [xmas-04](pairs/xmas-04.webp) | WinterMarket | 6 | 1 | 눈과 전구의 경계는 읽힘. 눈 속 상자와 배식 설비를 우선 |
| [xmas-05](pairs/xmas-05.webp) | WinterMarket | 6 | 2 | 눈과 전구의 경계는 읽힘. 눈 속 상자와 배식 설비를 우선 |
| [xmas-06](pairs/xmas-06.webp) | WinterWonderland | 2 | 1 | 눈과 전구의 경계는 읽힘. 눈 속 상자와 배식 설비를 우선 |
| [xmas-08](pairs/xmas-08.webp) | WinterWonderland | 4 | 1 | 눈과 전구의 경계는 읽힘. 눈 속 상자와 배식 설비를 우선 |
| [xmas-10](pairs/xmas-10.webp) | WinterWonderland | 6 | 1 | 눈과 전구의 경계는 읽힘. 눈 속 상자와 배식 설비를 우선 |
