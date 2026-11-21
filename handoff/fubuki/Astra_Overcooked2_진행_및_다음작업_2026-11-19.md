# Astra 인계 | Overcooked! 2 Web3D 진행·다음 작업
2026-11-19 KST · 역할 구분 정정본 · 본편 1-1~4-5 23맵 외형/검수, 온라인 2인, 기존 레퍼런스·에셋 인계 종합

## 지금 상태
**Blender 제작·재사용 1차 마감: 완료 (11/19 23:06 KST).** 본편 1-1~4-5 23맵의 작업 대상을 분류했고, 확인된 제작·수정 대상은 파일로 인계했다. 현재 확인된 근거로 추가 제작할 모델은 없다. 모든 맵을 새로 모델링했다거나, 게임에 장착했거나, 원작의 가려진 부분까지 재현했다는 뜻은 아니다.
- 파일 확인: [Story23_Shuttle_Basket_Blender_v02.zip](https://drive.google.com/file/d/1h51gd4BTRjFvucUCjTwyvdSs6Uq3mRoc/view) · [Story26_MineFloor_Blender_v02.zip](https://drive.google.com/file/d/1Zlvvz4K09x_HPYQ6S8p5n9R753VqQBD-/view) · [Story33_Floor_Fit_15x8_Blender.zip](https://drive.google.com/file/d/1qPw_Q5vd65avJoPgHZiGR_6rZzlJL0JS/view) · [Story43_Conveyor_4Runs_Blender_QA.zip](https://drive.google.com/file/d/1b80frlPw18m27pI8Y6BJtJVcsnSaPGhA/view) · [Story44_RopeBridge_Blender_v02.zip](https://drive.google.com/file/d/1fISHYz5tAvEeXDpj-z9HHTGysWWvB2gA/view) · [Story45_Neon_GLB_v02.zip](https://drive.google.com/file/d/1zn7jNarSq7gGaGVH50j7J9hIRPgUtAHD/view) · [Story12_Waterside_Lantern_v01.zip](https://drive.google.com/file/d/19lcJ7wgw0XCiXaoQgh-TX6gFdvqWerfl/view) · [Story41_TrafficSignal_Blender_v01.zip](https://drive.google.com/file/d/1OJaw7tIMLABPSQ_sakfDVfmG4hrOmi3i/view).
- 남은 것은 별도 검증이다. 2-3 양쪽 접안·하부 원작은 아직 미확인이고 자료가 새로 확보되어 형상 차이가 확인될 때만 외피를 다시 검토한다. 2-5 공용 장비는 재사용하며 실화면·폴백·다리 상판은 통합 뒤 확인한다. 다른 맵 역시 장착·플레이는 별도다.
- 예정대로 REA Video UI 분석으로 전환한다. 이 문서는 영상 분석이나 게임 적용 완료의 증거가 아니다.

- Astra는 게임 코드·장면 통합과 빌드를 담당한다. 후부키는 1-1~4-5의 원작 캡처 대조, 기존 에셋 선별, Blender 모델 제작·수정, GLB 내보내기 및 독립 검수를 담당한다. Astra에 새 모델 제작·수정이나 임의 교체를 요청하지 않는다. 본편 범위는 1-1~4-5 **23맵**, 진행 순서는 앞 맵 우선. 전부 새 모델을 만든다는 의미는 아니다. 4-6 및 Hangry Horde의 앞선 검수는 참고 이력, 온라인 2인 1-6은 별도 트랙이다.
- 본편 23맵은 기준 5a49fad에서 캠페인 진입 경로를 확인했다(1-6 available, 나머지 candidate). **경로가 있다고 에셋 반입·실기 합격은 아니다.** 이번 맵 작업에서 만든 후보는 main·H255·OneDrive에 적용하지 않았다.
- [본편 22맵 기초 대조표](https://drive.google.com/file/d/1xTIVMeCcQ3BH36lTEOuyRxgzOKx9MOyA/view) + 아래 4-5 상세로 23맵 범위를 기록한다.

## 검수 종합 | 월드 4·Hangry + Story 5-1·5-2
같은 프로젝트의 두 차례 H255 검수지만 **커밋이 달라 결과를 합산하지 않는다.**

| 검수 기준 | 확인된 결과 | 판정과 다음 작업 |
| --- | --- | --- |
| 월드 4의 4-2~4-6 + Hangry 1-1 · `5a49fad` | 6개 진입 시도, 플레이 시작 0/6. 캠페인 메뉴는 렌더링됐지만 공용 앱 변환 오류(Story 3-3·1-3·1-1·2-4)가 코스 부팅을 막음. | 맵 자체의 플레이 실패로 판정하지 않음. 감사 수정과 대상 코스가 모두 들어간 새 커밋을 고정해 6개 재검증. |
| Story 5-1·5-2 · `1454c94` | 개발 서버 코스 부팅은 가능. 타입 검사·배포 빌드 실패, 자동 테스트 90/91 통과. 5-1은 엔진 배식 +28점, 키보드 뗏목 조작 미검증. 5-2는 미리 플레이 진입·화염 충돌·소화·재시작 통과, 완성 버거 배식·점수 미검증. | 통합 보류. 타입·테스트를 고친 새 고정 커밋에서 5-1 실제 뗏목 조작과 5-2 첫 버거 배식·점수를 재검증. |

Blender 파일 검증과 실제 게임 반영은 별개다. 온라인 2인 실기 검수도 이 두 검수에는 포함하지 않았다. 상세 근거는 아래 월드 4·Story 5 검수 기록 참조.

## A. 완료한 작업과 산출물
| 맵/트랙 | 확인한 것 | 남은 것 |
| --- | --- | --- |
| 1-1 식당 GLB | [장착 수정 후보 v2](https://drive.google.com/file/d/1wju1yKc4EelkqM5MY63QYeUmnEwUrRCS/view). 정상 바닥 9개, 로드 실패 시 임시 바닥, 이탈 시 GLB 분리 후 1회 해제를 격리 검증. 소스 blob 75913414…는 5a49fad/d77b058 동일. | 별도 브랜치 적용, 실제 GLB와 브라우저에서 진입·실패·재진입 |
| 1-2 수변 랜턴 | [원작 캡처·Blender·GLB](https://drive.google.com/file/d/19lcJ7wgw0XCiXaoQgh-TX6gFdvqWerfl/view). 실제 플레이 HUD 01:11의 붉은 목재 프레임·발광 창 기반, 동일 GLB 2곳 재사용 후보. 규격 지적 0건. | `e29097b`·`1454c94`에 두 곳 장착 코드 반영, `1454c94` 게임 경로의 GLB가 원본 ZIP과 바이트 일치. 실제 표시·폴백·가림은 미검증. |
| 1-3 식당 GLB | [장착 수정 후보](https://drive.google.com/file/d/1iMP6l9n7RIOz97ZAQQmPbdbS9GP1BKqH/view). 기준 소스 중복 변수 파싱 오류, 정상 GLB 후 간판 숨김·상태 오류를 구분. 정상/실패/필수 노드 누락/이탈 격리 4/4. | 최신 대상 버전과 먼저 대조 후 별도 브랜치 적용, 실제 로더·화면 검수 |
| 1-4·1-5·1-6 | 1-4 [공용 식당 GLB 수정 후보](https://drive.google.com/file/d/1uT8V2nNYdL7v-pjzcCPh4XC7Mmz7wRSN/view)는 원래 부착·간판을 유지하며 장착 상태·폴백·해제를 보완(격리 4/4, 게임 미반영). 1-5 [기존 Blender/GLB ZIP](https://drive.google.com/file/d/1yCvfGx_zWFEgFm_YEPQxOdG1Qz9pg8e7/view)의 GLB가 5a49fad 배포 파일과 바이트 일치. Blender GLB 가져오기·3개 독립 루트와 치수·규격 확인, 기존 모델 유지. 1-6 기존 열기구·식당·소품 Blender/GLB와 과거 웹 로딩 기록. | 1-4 최신 반영 화면, 1-5 움직임·장비 추종·접합부·실패 폴백, 1-6 최신 빌드 회귀 및 별도 온라인 검수 |
| 2-1·2-5 | 2-1 Blender 제출·배포 뗏목 바이트 일치와 2개 루트 확인. 5a49fad·d77b058·조회 시 main 동일 소스에서 로드 후 부착 0개, 성공·실패 둘 다 loading, 이탈 후 지연 응답 해제 누락. [수정 후보·격리 증거](https://drive.google.com/file/d/1YFwI47yhbvwLpax9UcZXuMSkzFYZWG0K/view)는 정상/실패/이탈 3/3. 기존 앵커는 유지, 모델 변경 없음. 2-5 싱크 2칸 표시 폭 격리 비교, 중앙 다리 상판 Y 변경과 배식대 폴백 범위 분리. | 2-1 최신 빌드 조리대 동행·전환 깜빡임·폴백, 2-5 싱크 채움·배식대·상판 깜빡임/틈 |
| 3-5·3-6 | 기존 Blender 뗏목·보급 뗏목과 전용 로더 확인. 뗏목만이며 배경 전체 아님. | 기존 파일 우선 사용, 이동·화면 실기 |
| 4-1~4-4 | 도로·차량/늪지 등 코드 외형을 GLB로 오인하지 않도록 분류. 4-2 도킹 이음새 격리, 4-3·4-4 장비/이동 초기화 소스 확인. 4-4는 공용 컨트롤러에 바스켓→튀김 및 배식 호출 경로가 있음. | 4-1 도로 가장자리·피격 착지, 4-2 도킹/낙사, 4-3 벨트·버거 배식, 4-4 카운터·튀김 배식을 동일 SHA 실제 빌드에서 확인 |
| 4-5 네온 | [원작-렌더 비교](https://drive.google.com/file/d/1ldebD-QTtzyJJ7zYsW9ITPasW_t8CO6m/view), [Blender 원본·설계](https://drive.google.com/file/d/1UcABXKkw-2zL6PhipvaXq8OqwtEMnXRr/view), [북·동 재사용 배치](https://drive.google.com/file/d/1lI28E7W5onnBew7WXUBKKdXS5wuHjzEo/view), [최신 GLB v0.2](https://drive.google.com/file/d/1zn7jNarSq7gGaGVH50j7J9hIRPgUtAHD/view). 미사용 UV만 제거해 24% 감소, 형상·재질 유지. | 게임 미반영. 간판 실제 표시 이후 타일·벨트 표면·화로 장식 근거 보강. 화로 기능은 추정으로 바꾸지 않음. |
| 월드4 외주 검수 | 4-2~4-6 및 Hangry Horde 1-1, 5a49fad 정적 결과 수집·교차 대조. 정적 ZIP 해시 목록 25/25 일치. | H255에서 같은 SHA로 6개 코스 진입을 시도했으나 앱 변환 오류로 코스 플레이 0/6. 캠페인 메뉴 렌더링은 아래 별도 기록. 수정이 반영된 새 고정 SHA에서 재검증 필요. |
| 온라인 2인 | [최종 설계/구현 인계](https://drive.google.com/file/d/1I9j5AsB-2YsVu3ArcVRLCVVtFmpFYHhD/view). 동일 VM 루프백 HTTP/SSE에서 독립 클라이언트 둘의 손질→전달→배식, 동기화 점수 +28 TEST점 및 자동 검사 5/5. Astra가 d77b058에서 실전 작업을 시작했다고 보고. | 실제 브라우저/두 기기 첫 주문, 재접속, 외부 WSS, Linux VM 24시간 가동 미검증. 격리 파일럿을 통합 빌드나 원작 점수로 읽지 않음. |

### 1-2 수변 랜턴 | 통합 소스·에셋 재대조
- `5a49fad`는 단색 박스 2개뿐이나, [e29097b](https://github.com/osh3772-star/overcook/blob/e29097b/src/visual/levels/Story12KitchenVisual.ts#L274-L305)와 [1454c94](https://github.com/osh3772-star/overcook/blob/1454c94/src/visual/levels/Story12KitchenVisual.ts#L274-L305)는 같은 장면 소스(blob `bd59e6762cb7e130462210476ce1a1a11e73f2f2`)를 사용한다. 두 기존 좌표에서 같은 랜턴을 복제하고 씬 부착 후 임시 박스를 숨긴다. 로드 실패에는 임시 박스가 남고, 이탈 후 늦게 끝난 로드는 해제하는 코드가 있다.
- [1454c94의 배포 경로 GLB](https://github.com/osh3772-star/overcook/blob/1454c94/public/assets/astra/story12-waterside-lantern-v01.glb)와 [후부키 원본 ZIP](https://drive.google.com/file/d/19lcJ7wgw0XCiXaoQgh-TX6gFdvqWerfl/view)의 GLB가 Git blob `39f6e64e4deec269cf4d16201ab02e450ccda36a`로 일치한다. 기존 랜턴을 다시 제작하거나 로더를 중복 연결하지 않는다. 브라우저에서 두 개 표시·실패 시 폴백·이탈/재진입은 미검증이다.

### 1-3·1-4 식당 | 통합 소스 재대조
- [1-3 장착 코드](https://github.com/osh3772-star/overcook/blob/1454c94/src/visual/levels/Story13KitchenVisual.ts#L354-L432)는 `e29097b`·`1454c94`에서 같은 파일이다. 이전 `5a49fad`의 중복 변수는 없고 바닥 9개 생성, 필수 바닥 생성 실패 시 폴백 유지, 씬 부착 뒤에 자산 저장·성공 표시 경로가 있다. Node 테스트에서 난 `document is not defined`는 별도 실패다.
- [1-4 장착 코드](https://github.com/osh3772-star/overcook/blob/1454c94/src/visual/levels/Story14KitchenVisual.ts#L262-L338)도 두 통합 SHA에서 같다. 공용 자산 보관·late 응답 해제와 실제 부착 경로는 있지만, 성공 표시는 부착보다 빠르다. 방어 분기상 `create(floorPatch)`가 null이면 바닥을 추가하지 않고 임시 그룹을 숨길 수 있다. 다만 [공용 로더](https://github.com/osh3772-star/overcook/blob/1454c94/src/visual/levels/RestaurantEnvironmentAsset.ts#L112-L172)가 필수 노드 누락/빈 메시를 로드 단계에서 거부하므로 현재 배포 GLB에서 바닥이 사라졌다는 뜻은 아니다.
- 기존 식당 GLB를 계속 쓴다. 최신 실기에서는 1-3·1-4에 대해 표시와 실패 시 폴백, 이탈·재진입을 구분해 확인한다. 이전 격리 수정 후보를 그대로 덮어쓰지 않는다.

### 1-5 곤돌라 재사용 확인
- 기존 ZIP에서 GLB 2,002,036B를 꺼내 Git blob `24e4b999235ca60095e8053177b97333124ca5fd`로 5a49fad 배포 파일과 일치 확인. 기존 제작 렌더도 확인했다. 새 모델을 만들 필요 없음.
- Blender 4.3.2에서 GLB 가져오기 성공: 큰 데크/작은 배식 데크/준비대 루트가 서로 독립이고 원점 0, 스케일 1, 메시 9/6/4개다. 두 발판 상단 Y=0, 준비대 상단 Y=0.72u, 발판 안쪽 X=1.05/1.15(개발 간격 0.10u). [로드·장착 코드](https://github.com/osh3772-star/overcook/blob/5a49fad/src/visual/kitchen/Kitchen34InteractiveScene.ts#L4107-L4139)에서 준비대/배식 데크의 별도 Z 움직임과 장비 앵커가 연결됨을 확인했다. 원작 실측은 아니다.
- GLB 규격 오류·경고 0, 미사용 객체 안내 18건. GLB 전체에는 미리보기 카메라 1/조명 2가 있으나 장착 대상 3개 루트 안에는 없다. 원본 .blend는 5.x 형식이라 현재 Blender 4.3.2에서 열지 못했으며, 파일을 변환하거나 덮어쓰지 않았다.
- 다음 통합 빌드에서 시작/이탈/재진입, 준비대·배식 데크 독립 왕복과 고정 화구, 장비·셰프 추종, 접합부 횡단/가림, GLB 미로드 시 폴백을 확인한다. 브라우저 실행·실기·원작 주기 측정 미확인.

### 1-6 에셋 재사용과 로드 실패 검수
- 5a49fad와 d77b058에서 기존 열기구·식당·소품 GLB의 세 Git blob 해시가 모두 같다. 실제 바이너리를 받은 소품 GLB는 blob `1edfe48079e21879dd1ac239c3136e918a442f18` 일치, 소품 루트 7종(생쌀·밥·통오이·손질 오이·더러운 접시·김·오이초밥), 규격 오류·경고 0. 열기구·식당은 Git 메타데이터 대조까지만 했으며 바이너리/Blender 검증을 통과로 쓰지 않는다.
- [공용 진입 코드](https://github.com/osh3772-star/overcook/blob/5a49fad/fixtures/web/story-1-6/main.ts#L31-L42)는 기본 경로에서 세 GLB를 먼저 로드·장착한다. 원본 진입 코드와 대역으로 격리 검증 4/4: 정상, 로드 실패, 장착 실패, `pack=0` 비교. 로드·장착 실패를 주입하면 앱 초기화는 했지만 이후 화질·자동 시작·별도 코스 전환·페이지 종료 정리 등록이 실행되지 않았다. 실제 배포 파일이 깨졌다는 뜻은 아니다.
- 후속 통합 검수: 로드 실패와 불완전 장착을 떼어 확인하고, 기본 외형 전환 또는 오류 표시·정리 경로를 확인한다. `pack=0`은 원인 격리용으로만 사용하며 에셋 로딩 합격으로 세지 않는다. 실화면·4단계 전환·온라인 2인 및 브라우저 재진입은 미검증.

### Astra 최신 인계 대조: 4-5 통합과 온라인 1-6
- [4-5 인계서 e29097b](https://github.com/osh3772-star/overcook/blob/e29097b/ops/dispatch/2026-11-18-stage36/gemini-story45-visual-result.md)를 읽었다. 문서에는 `showFallbackStations` 호환 필드가 남았다고 적혀 있지만, 같은 커밋의 실제 타입과 호출부에는 이제 해당 속성이 없다. 공용 장비 배치(`stationLibrary: null`, `mountStaticCourseStations`)는 유지된다. 따라서 아래 TS2353은 이전 기준에서 재현한 기록이며, e29097b에 같은 한 줄 수정 재적용 불필요. 전체 타입검사/플레이 검증은 별도다.
- 4-5 추가 원작 컷: HUD가 가리지 않는 고화질 READY/시작, 중앙 보라 사각·파랑 원형 패드 전후 연속 장면, 서남쪽 외곽 통로. 기존 네온 v0.2 재사용. 캡처 없이 패드 작동이나 설비 역할을 확정하지 않는다. 인계서에는 완료 일시나 작업 예약이 명시돼 있지 않다.
- [온라인 d735c60](https://github.com/osh3772-star/overcook/commit/d735c60)의 서버 코드에서 느린 연결별 송신 적체 제한 분기 확인. 실제 두 기기에서 주문·점수/결과 화면·재접속 상태 일치는 아직 미검증. 23맵 Blender 작업과 별도다.

### 2-2 곤돌라: 기존 GLB 유지, 앱 연결 미완
- [제작 원본 ZIP](https://drive.google.com/file/d/17PCyTEUCcIcmR27Dv_Ip3mLrBw-y2dfk/view)의 GLB가 5a49fad의 Git blob `3b9b01e9781b6e2ceaa63822d855dbe11a37b2ac`와 바이트 일치. 배식/준비/조리 루트와 자식 각 7개, 규격 오류·경고 0(정보 19건). 새 모델 불필요.
- 5a49fad와 조회 시 main 비주얼 소스는 동일하며 생성자가 호출하는 두 함수가 정의되지 않았다. e29097b 통합본에는 두 함수가 추가되어 있으나 [공용 씬](https://github.com/osh3772-star/overcook/blob/e29097b/src/visual/kitchen/Kitchen34InteractiveScene.ts#L2473-L2494)이 GLB URL을 넘기지 않아 기존 GLB를 요청하지 않는다. 폴백도 세 데크 부모와 분리된 한 그룹이라 준비대 위치 갱신을 따르지 않는다(코드 확인, 실기 미실행).
- URL만 넘겨서는 안 된다. 로더는 주석과 달리 루트 이동값을 지우지 않는다. GLB 값을 직접 읽어 부모의 초기 X/Z를 더하면 배식 (-8.40, 1.40), 준비 (-2.80, 1.40), 조리 (4.90, -0.70)로 원래 개발 위치가 두 번 더해졌다. 로더에서 루트 이동값만 0으로 만들고 회전·스케일과 기존 장비 앵커를 유지할 것. 데크별 폴백 추종, 늦은 로드 완료 후 정리, 실화면에서 장비/셰프 동행 검수 필요.

### 2-3 전달 바구니: 외형과 재사용 범위
- [원 인계서](https://drive.google.com/file/d/1cW4gFnHMtZDIBob3n3dywzdQQV3sdxRx/view)와 e29097b 소스 대조: 두 고정 주방과 이동 바구니의 외형은 `Story23SkyVisual`이 코드로 만드므로 전용 Blender GLB가 반영된 맵이 아니다. 공용 주방 장비 및 4칸 전달 작업대는 새로 제작하지 않고 재사용한다. 2-2 세 데크 GLB를 통째로 재사용하면 고정 주방과 4칸 이동 바구니의 구조가 달라 맞지 않는다.
- e29097b 소스 그대로의 격리 실행에서 이동 중간/양 끝/주기 복귀/0초 정지/리셋을 확인. 4칸 작업대 좌표는 네 시점 총 16건에서 바구니 X를 따랐고, 바구니 중심은 보행·낙하 착지 대상이 아니었다. 개발 수치만 검증했으며 모델·충돌 실화면과 원작 타이밍은 미확인.
- 외형 후보는 실제 원작에서 바구니 정면·양쪽 접안 컷을 확보한 뒤, 장비는 그대로 두고 목재/위커/난간만 교체하는 방식. 인계서의 4인 입력·접시 세척·재시작은 아직 실기 검증 전이다.

- **2-3 원작 스틸 확보:** [카탈로그 2-3 캡처](https://overcooked.greeny.dev/assets/images/overcooked-2/story/2-3.png)를 실제 열어 카탈로그 SHA-256 `7bdab344…35b8c` 일치를 확인. 밝은 목재 갑판, 굵은 밝은 난간·노란 결속, 바깥 갈색 위커와 가운데 전달 작업대를 참고할 수 있다. 단일 비스듬한 스틸이라 두 접안 위치·하부·타이밍 미확인; 해당 컷에 보이는 외형만 후보.

- **2-3 이동 바구니 외피 v0.1:** [Blender·GLB·렌더·검증 ZIP](https://drive.google.com/file/d/1AUhRTR2BfgZH7GkGuaxnvA99eDbuOlCt/view). 실제 컷의 갈색 위커·밝은 난간·노란 결속을 참고해 기존 갑판에 맞는 외피만 제작. DEV 4.2×2.8u 이내, 배식 방향(−Z)의 중앙 약 2.92u 비움. Blender 재가져오기 메시 5개, 규격 오류·경고 0. 프리뷰 판은 GLB에 없음. 이동·갑판·4칸 작업대·충돌은 변경하지 않았다. 하부와 접안의 원작 형상·게임 적용 미검증.

- **2-3 우선 사용 v0.2:** [Blender·GLB·작업대 맞춤 결과](https://drive.google.com/file/d/1h51gd4BTRjFvucUCjTwyvdSs6Uq3mRoc/view). 실제 공용 작업대 GLB를 네 자리에 두고 좌·중·우 3개 DEV 배치에서 대조. v0.1 위커가 작업대 밑을 교차해 위커만 0.102u 낮췄고, v0.2 모델 표면 교차 12/12 없음. 난간·바닥·장비 좌표 유지. GLB 오류·경고 0, 게임 화면·입력·충돌과 원작의 하부·두 접안은 미검증. 인계 시 v0.2를 우선하고 v0.1은 보존.

- **2-3 통합 인계 상세:** `6545183`에서 `shuttleGroup`에 네 작업대가 이미 붙고, 그 아래 기존 `Story23Shuttle`에 갑판·외피·난간·기둥이 같이 있다. v0.2는 이동 부모 아래에 두고, 로드에 성공했을 때 기존 장식 외피·난간·기둥만 교체한다. 기존 연속 레일은 로컬 Z=-1.30이라 그대로 두면 v0.2 정면 중앙을 가로막는다. 기존 갑판과 네 작업대 및 이동 부모는 유지하고, 실패 시 기존 장식은 남긴다. 실제 장착은 하지 않았다. [고정 SHA의 외형 구조](https://github.com/osh3772-star/overcook/blob/6545183/src/visual/levels/Story23SkyVisual.ts#L297-L365)
- **기존 원작 프레임 위치 확인:** [Stage 24 캡처 인덱스](https://github.com/osh3772-star/overcook/blob/6545183/ops/dispatch/2026-11-18-stage24/story23-reference-notes.md)가 01:15 오른쪽, 01:30 적재 이동, 01:40 왼쪽을 가리킨다. 인덱스와 모델은 검토했으며 인덱스의 PC 이미지 픽셀은 별도 확인이 필요하다. 새 캡처보다 우선한다.

### 광산 2-4·2-5 추가 대조
- **2-4:** [제작 ZIP](https://drive.google.com/file/d/1kEqagWEHbcad3rV93OTcUeWOCEa6rVHW/view)의 GLB와 5a49fad/e29097b Git blob `aa595dc4d341603cea62a656c0a066bb81514660` 일치. Blender에서 `S24_MineEnvironment` 아래 메시 25개를 가져왔고 규격 오류·경고 0(정보 33). 기존 광산 모델 유지. e29097b에 GLB 부착, 코드 외형만 숨김, 이탈 후 늦은 로드 해제 경로 있음. 게임 실기는 별도.
- **2-4 이음새:** GLB 바닥 상면 Y=0. 좌우 바닥 가장자리 X=±1.05, 다리 상판 X=±1.044로 양쪽 각각 0.006u 시각 틈 가능성. 아래 구조물은 X=±1.15까지 있고 보행 코드의 다리 경계는 X=±1.05이므로, 이것만으로 낙하·걸림 결함이라고 하지 않는다. 전용 프리뷰에서 해당 이음새를 확대하고 걸어서 확인한다.
- **2-4 기존 GLB 이음새 확대:** [Blender 확대 렌더·측정 JSON](https://drive.google.com/file/d/1TKRV42stYMAEKHMkPcvnZ2SCETg_WhRh/view). 좌우 0.006u 상면 틈에서 21점씩 상면 미검출, 틈 양옆 4열은 각 21/21 Y=0. 확대 렌더에서만 선을 확인했다. 원작 스틸은 이번 회차에 열리지 않았다. 게임 카메라·충돌·이동을 근거 없이 판정하거나 모델을 수정하지 않는다.
- **2-5:** e29097b에서 싱크와 배식대 둘 다 두 칸 맞춤을 받는다. 실제 폴백 모델 폭 0.68u에 소스 산식을 대입하면 배식대 폴백 폭이 1.258→1.40u로 변한다. 씬의 두 칸 인자를 싱크에만 넘기고 배식대의 기존 일반/폴백 경로를 보존한다. 중앙 다리 상판은 이 SHA에서 Y=-0.060이어서 -0.062 후보가 반영됐다고 볼 수 없다. H255 장면에서는 깜빡임과 새 틈을 따로 확인한다. 2-5 맵 외형은 코드로 생성되며 공용 장비를 재사용한다.

### 2-6 회전 광산 바닥 확인
- [e29097b 비주얼](https://github.com/osh3772-star/overcook/blob/e29097b/src/visual/levels/Story26MineVisual.ts#L156-L184)은 코드로 6.90×6.90 단일 평면을 그린다. [보행/착지](https://github.com/osh3772-star/overcook/blob/e29097b/src/visual/levels/Story26FloorGeometry.ts)는 11.2×5.6 주 바닥과 배식 발판의 합에서 남쪽 철로 홈을 뺀다. 장비 재사용과 맵 외형 제작은 별개.
- 해당 SHA의 원본 보행 모듈을 격리 실행했다. 오른쪽 배식 발판 (4.9, 2.95), 왼쪽 (-4.8, 0)은 보행 바닥 판정이 있으나 주 비주얼 평면 밖이고, 철로 홈 (0, 2.60)은 정반대다. 회전판 중심은 둘 다 정상. 실제 화면에 어떤 보조 메시가 보이는지/셰프 접촉은 아직 확인하지 않았다.
- 외형 교체 후보는 보행과 같은 바닥 영역을 쓰되 회전판과 장비/앵커, 충돌과 타이밍은 변경하지 않는다. 먼저 원작 READY·회전 컷 확인, 다음 3-1 기존 성 배경 GLB 점검.

- **2-6 고정 바닥 형상 검증 v0.1:** [Blender·GLB·렌더·검증 ZIP](https://drive.google.com/file/d/1DRK_Ij-gf37NSBMl652QKWKYg9I88HYQ/view). 카탈로그의 실제 526×308 원작 캡처를 해시 대조해 열어 봤다. 시각용 황토 단색 블록아웃을 DEV 바닥 영역(주 바닥+배식 돌출부−남쪽 철로 홈)에 맞춰 내보냄. Blender 표본 6,893개에서 개발 영역 대비 불일치 0, 재가져오기 1메시·2재질, glTF 오류·경고 0. 기존 GLB·충돌·회전판·철로·코드 미변경. 재질 마감·게임 장착 및 회전판과 높이/겹침 확인은 별도.

- **2-6 바닥 재질 v0.2:** [Blender·텍스처 내장 GLB·렌더](https://drive.google.com/file/d/1Zlvvz4K09x_HPYQ6S8p5n9R753VqQBD-/view). 위 캡처의 황토색과 작은 돌 조각을 참고해 상면에 자체 색 텍스처를 적용했다. v0.1과 상면·측면 삼각형 64개 위치 모두 동일, Blender에서 1메시·2재질·내장 이미지 재가져오기 확인. 규격 오류·경고 0, 정보 2(측면 미사용 UV와 비거듭제곱 텍스처). 철로·회전판·충돌·게임 미변경.

### 3-1 성 배경 GLB 재사용
- [기존 제작 ZIP](https://drive.google.com/file/d/1wuwK2Oox9tk5Oj6uk4H0jgqjr1LL9aFh/view)의 GLB와 e29097b Git blob `068c75c80f195c14429eea9e505aecda14d5395f` 일치. `S31_CastleBackdrop` 루트 아래 메시 13개를 Blender 4.3.2에서 직접 가져왔다. 로컬 glTF Validator 오류·경고·정보 모두 0.
- 이 모델은 장식 배경만이다. [e29097b 장착 코드](https://github.com/osh3772-star/overcook/blob/e29097b/src/visual/levels/Story31CastleVisual.ts#L298-L316)는 정상 로드 시 장식 폴백만 숨기며, 로드 실패 시 기존 외형을 유지하고 이탈 뒤 응답은 해제한다. 보행 바닥·계단·움직이는 작업대·장비는 기존 런타임 유지. 게임 화면의 가림/높이 및 재입장 미검증. 다음 3-2.

### 3-2 성 도서관 배경 GLB 재사용
- [기존 ZIP](https://drive.google.com/file/d/12QqzxybVH0ZvbB1KHDOnk77k8i0L-5UP/view)의 GLB가 e29097b Git blob `51ce1aec71a86654b230ee6a4122bfc587c55b59`와 바이트 일치. Blender 4.3.2에서 `S32_CastleLibraryBackdrop` 아래 장식 메시 14개가 열렸고, glTF 규격 오류·경고 0(정보 1).
- [장착 코드](https://github.com/osh3772-star/overcook/blob/e29097b/src/visual/levels/Story32CastleVisual.ts)는 로드 성공 시 장식 폴백만 숨긴다. 기존 GLB는 장식 배경으로 유지하고, 백업 참고 바닥·카메라·조명은 게임 로더의 지정 루트 밖에 둔다. 보행 바닥·이동 다리·포털은 별도 런타임. 게임 화면에서 포털 주변 가림·다리 이동·이탈 후 해제는 미검증. 다음 3-3.

### 3-3 공전 피자 주방 바닥 | Blender 샘플
- 실제 PS4 플레이 [03:16](https://cdn-ak.f.st-hatena.com/images/fotolife/c/coublood/20200621/20200621185019.png)·[03:11](https://cdn-ak.f.st-hatena.com/images/fotolife/c/coublood/20200621/20200621185027.png)을 읽어 중앙 바닥의 청회색 모따기 타일·작은 마름모·어두운 줄눈을 확인. [e29097b](https://github.com/osh3772-star/overcook/blob/e29097b/src/visual/levels/Story33CastleVisual.ts#L154-L215)는 웜그레이 사각 상자 타일. 원작 화면의 조명색은 재질의 정확한 색으로 취급하지 않음.
- 후부키가 바닥 외형 차이만 Blender 4.3.2에서 만들었다. [Blender 원본·GLB·렌더·검증 ZIP](https://drive.google.com/file/d/1bqFwg8D7CwfYMGpLjFR_6kMbtcX-y3XX/view). 4×4 샘플 2.80×2.80u, 상면 Y=0 DEV, Blender 재가져오기 26개, glTF Validator 오류/경고/정보 0/0/0. 전체 맵이나 확정 재질이 아니며 3-1/3-2 성 GLB 전체를 복제하지 않는다.
- 게임 미반영·실화면 미검증. 이음용 가장자리 인레이·배치 최적화·게임 조명·오븐 쪽 통행 및 기존 바닥과 겹침을 별도로 검증. 공전 상자·FX·바닥 판정·고정 작업대는 변경하지 않았다. 다음 3-4.

- 17:52 기존 [Drive 4차 묶음](https://drive.google.com/file/d/1TsXyNqEciSRgyF6Hck7s-fnDPd0MSKgo/view)의 `png/03-story-3-3.png`도 실제로 열어 청회색 모따기 타일·마름모가 타일 후보와 일치함을 사후 대조했다. 이 시안은 초기 제작 입력은 아니며 원작 캡처가 아니다. 신규 시안을 다시 만들지 않는다.

- [3-3 바닥 8×4 확장 샘플](https://drive.google.com/file/d/10VuFXKlLXxV8DQzP0GOSW2k0r53M10iO/view): 기존 석판을 두 구역에 재사용하고, 접합선에 마름모 3개를 넣어 문양을 연결했다. 줄눈 밑판은 하나로 통합. 5.60×2.80u DEV, Blender 재가져오기 54개(석판 32·마름모 21·밑판 1), GLB 오류/경고/정보 0/0/0. 전체 맵이나 충돌 바닥에는 미반영.

- [3-3 중앙 바닥 15×8 Blender 맞춤](https://drive.google.com/file/d/1qPw_Q5vd65avJoPgHZiGR_6rZzlJL0JS/view): 0.70u 간격, 중앙 10.50×5.60u, 석판 120개·마름모 98개·밑판 1개. 오븐 양쪽은 개발 배치 기준 노출 폭 1.05u만 별도 표시해 겹치지 않는다. 상면 Y=0(게임 축), 기존 링과 수치상 높이 차이 0.008/0.009u, 렌더는 바닥만이며 링 실기는 안 했다. 게임 반입 GLB가 아닌 Blender 전용 배치 검증이다.

### 3-4 성벽 GLB 재사용과 포털 가림 후보
- [Astra 성벽 제출본](https://github.com/osh3772-star/overcook/blob/e29097b/build/submissions/astra-story34-castle/v1/README.md)과 e29097b 배포 GLB는 Git blob `0994cb08f9be4582021de60fefafe7d8af9996c7` 일치. 같은 바이너리 1,838,548B를 Blender로 가져와 게임용 루트 메시 17개 확인. 규격 오류/경고/정보 0/0/25. 성벽은 기존 모델 재사용, [장착 코드](https://github.com/osh3772-star/overcook/blob/e29097b/src/visual/levels/Story34CastleVisual.ts#L60-L97)는 로드 성공 때 배경 폴백만 숨긴다.
- [가림 격리 검사·원데이터](https://drive.google.com/file/d/1bWuXiBZU3gvl7CokQQVLoJyn80gnP8a8/view): 기본 직교 시점(피치 50°, 요 35°) 방향에서 실제 배포 GLB만 대상으로 포털 내부를 각 49점 검사. **중앙 보라 포털 21점**이 앞의 호두나무/황동 장식과 교차(다른 세 포털 0점). 중심점은 교차하지 않았다. 21/49는 화면 면적 비율이 아니며, 카메라/HUD/게임 장면에서 보이는 정도는 미검증.
- 동일 SHA 게임 화면에서 GLB 성공/실패를 각각 같은 시점으로 비교. 가림이 확인되면 중앙 보라 앞 장식만 후부키가 Blender 수정 후보로 좁히고, 포털 위치·충돌·출구는 외형 문제 해결 목적으로 바꾸지 않는다. 다음 3-5.

### 3-5 대나무 갑판 접합 | 기존 GLB 재사용
- [Astra 제출본](https://github.com/osh3772-star/overcook/blob/e29097b/build/submissions/astra-story35-rafts/v1/README.md)과 e29097b 배포 GLB 동일(blob `66a19618fe979a5eaf38d04e7e261a4ca48fbedd`). Blender 재가져오기 각 뗏목 루트 메시 5개, 갑판 상면 Y=0. Validator 오류/경고/정보 0/0/13. [로더](https://github.com/osh3772-star/overcook/blob/e29097b/src/visual/levels/Story35RaftAsset.ts)는 프리뷰 위치 ±3.85를 지우고, [장면](https://github.com/osh3772-star/overcook/blob/e29097b/src/visual/levels/Story35RiverStageVisual.ts#L435-L456)은 두 루트 부착 뒤 폴백만 숨긴다.
- [근거 ZIP](https://drive.google.com/file/d/1sLn6WeEOLo1ACRE_VoOTEt7AykS0Frag/view): 결합 시 물리 바닥 두 장은 경계가 맞지만 갑판 메시의 Z 끝은 각 0.0275u 안쪽이라 **갑판 경계끼리 0.055u 차이**. 경계에서 안쪽 0.025u를 25열 검사해 각 뗏목 갑판 교차 0/25, 0.05u에선 25/25. 밧줄·장식은 포함하지 않은 값으로 화면에서 물이 보인다거나 통과가 실패했다고 기록하지 않는다.
- 기존 모델 유지. 반영 빌드에서 결합 직전/결합/분리의 화면·실제 횡단, 대나무 위 장비 추종, 폴백 교체를 확인한다. DEV 치수이며 원작 실측이 아니다. 다음 3-6.

### 3-6 보급 뗏목 갑판 | 기존 GLB 재사용
- [제출본](https://github.com/osh3772-star/overcook/blob/e29097b/build/submissions/astra-story36-supply-raft/v1/README.md)과 [배포 GLB](https://github.com/osh3772-star/overcook/blob/e29097b/public/assets/astra/story36-supply-raft-v1.glb)는 같은 blob `8d1b6819359cf9854dc1bd09bd8150d923301d16`이다. Blender 4.3.2 재가져오기 루트 메시 5개, 갑판 상단 Y=0, Validator 오류/경고/정보 0/0/7. [장면 코드](https://github.com/osh3772-star/overcook/blob/e29097b/src/visual/levels/Story36RiverMineVisual.ts#L415-L435)는 장착 성공 뒤 보급 뗏목 폴백만 숨긴다.
- [상자 좌표](https://github.com/osh3772-star/overcook/blob/e29097b/src/visual/levels/Story36KitchenCourse.ts)에서 각 중심 주변 ±0.20u, 0.10u 간격 25점에 수직선을 쏴 갑판 메시와 대조했다. 토르티야·닭고기는 25/25(중심 Y=-0.01172), 쌀·소고기는 20/25(중심은 틈). 상자 실제 접지면 적합 판정이나 실화면의 뜸·충돌 실패를 뜻하지 않는다. 갑판 몸체 Z 끝 ±1.3725 vs 개발 바닥 ±1.4. 밧줄·절단면은 별도.
- 기존 에셋 유지. 빌드에서 상자 4개 부착·보급 뗏목 이동 추종·폭포 전후 및 폴백 확인. 다음 4-1.

- **3-6 상자 자리 Blender 검수:** [검수용 .blend·측정 JSON](https://drive.google.com/file/d/1gT-HiCJSu5qULCzlJMVr7Ytcvk-C7KTM/view). 기존 GLB 그대로, 상자 위치 4곳에 검수 표식만 추가. ±0.025u 표본에서 토르티야·닭고기 289/289, 쌀 255/289, 소고기 238/289. ±0.20u는 모두 272/289이며 네 사분면에서 갑판 메시가 잡힌다. 가상 샘플 영역은 실제 상자 밑면이 아니므로 틈이나 들뜸의 게임 판정으로 쓰지 않는다. Blender 재열기 확인, 게임·GLB·원본 좌표 변경 없음.

### 4-1 신호등 | Blender 후보
- 기존 [Drive 5차 시안](https://drive.google.com/file/d/1qYpVwi7_rWT5_JAJoAtirgzOWAiPAPUe/view)에서 `01-story-4-1-road.png`, `07-story-4-1-car-active.png` 두 장을 먼저 열어 좌우 배치, 어두운 세로 하우징과 빨강·초록 상태를 대조했다. 시안의 장식 차이는 원작으로 단정하지 않았다. H255의 인계서 기록 위치에서 원작 컷 파일을 찾지 못해 [PS4 원작 02:53](https://cdn-ak.f.st-hatena.com/images/fotolife/c/coublood/20200622/20200622193707.png)·[02:08](https://cdn-ak.f.st-hatena.com/images/fotolife/c/coublood/20200622/20200622193713.png)으로 신호등 모양만 보완했다. 케빈5와 별개다.
- [후부키 Blender·GLB·렌더 ZIP](https://drive.google.com/file/d/1OJaw7tIMLABPSQ_sakfDVfmG4hrOmi3i/view): 신규 신호등 한 개, 기존 두 위치에 재사용 가능한 후보. 126,608B, Blender 왕복 메시 18개, 규격 오류/경고/정보 0/0/15. Y-up, 앞면 +Z, 받침 0.19×0.19u, 상단 1.8825u는 개발 좌표. 기존 [신호등 코드](https://github.com/osh3772-star/overcook/blob/e29097b/src/visual/levels/Story41StreetVisual.ts#L266-L304)에는 절차 모델이 있고 전용 GLB는 확인되지 않았다.
- 3색 렌즈 노드·재질은 분리. 두 인스턴스가 상태를 공유하지 않도록 장착 시 렌즈 재질을 각각 복제한다. 좌표·충돌·차량 및 신호 판정은 변경하지 않는다. 게임 장착·실화면·실기 미검증, main/H255 미변경. 다음 4-2.

- 4-1 추가 대조: [검수 기준 1454c94의 충돌 목록](https://github.com/osh3772-star/overcook/blob/1454c94/src/visual/levels/Story41KitchenCourse.ts#L402-L406)에는 메타가 별도 작업본에서 보고한 기둥 박스 2개가 포함되지 않았다. 장착 전 실제 대상 SHA를 확인하고 클릭/이동과 차량 피격 후 착지를 같은 빌드에서 대조한다. 박스를 사용자 대신 확정하거나 적용하지 않았다.

- [신호등 렌즈 분리 Blender 검증](https://drive.google.com/file/d/1SWNXxBsKCcN2AGZhFAupl3EmXlDd2QK7/view): 기존 메시 18개를 두 배치가 공유하고 렌즈만 총 6개 별도 재질로 바꿔, 한쪽 빨강·다른 쪽 초록을 한 렌더에서 확인했다. 이는 재질 분리용 테스트 상태이며 원작이 동시에 반대 상태라는 뜻이 아니다. 새 GLB·게임 반영 없음.

### 4-2 늪지 뗏목 | 재사용 적합성 격리 확인
- 기존 [Drive 5차](https://drive.google.com/file/d/1qYpVwi7_rWT5_JAJoAtirgzOWAiPAPUe/view)의 4-2 접안 시안을 열어 올리브색 대나무·밧줄·등불을 참고. 시안은 원작이나 일정·경로 근거가 아니다. [기존 원작 프레임 인계](https://github.com/osh3772-star/overcook/blob/e29097b/ops/dispatch/2026-11-18-stage35/gemini-story42-result.md)의 별도 JPEG는 GitHub 경로에서 열리지 않았으며 원작 치수는 단정하지 않는다.
- [4-2 개발 바닥](https://github.com/osh3772-star/overcook/blob/e29097b/src/visual/levels/Story42KitchenLayout.ts#L92-L111)은 3-5와 각각 6.3×3.5u라 기존 대나무 GLB 재사용 후보. 그대로 교체하면 접안 Z=±1.75에서 Blender로 본 기존 GLB 갑판 끝은 -0.0275/+0.0275u, 즉 **갑판만 0.055u 틈**. 반대로 [현 절차 모델](https://github.com/osh3772-star/overcook/blob/e29097b/src/visual/levels/Story42SwampRaftVisual.ts#L307-L330)의 맞은편 장식 테두리 원통은 반경과 위치로 계산한 단면 폭 0.05u가 겹친다. 둘 다 외형 격리 결과이며 실화면·통과 실패 판정이 아니다.
- 현재 4-2 전체 장식을 3-5 에셋으로 일괄 교체하지 않는다. 기존 GLB는 갑판에 한해 재사용하고 늪지 색·테두리 및 접안선 표시를 별도 대조한다. 기존 등불, 벨트, 물보라, 이동·충돌은 분리해 보존한다. 다음 4-3.

- [4-2 갑판 접안/분리 Blender 비교](https://drive.google.com/file/d/1fgQeE-05EocHehw2qglUiSs_-I5ccfR6/view): 기존 3-5 GLB의 갑판만 분리해 두 상태를 같은 카메라에서 렌더했다. 접안 후보의 갑판 틈 0.055u. 분리 배치 1.515u는 설명용이며 원작 실측이 아니다. 테두리·밧줄·조리대와 게임 내 통과는 포함하지 않는다. 새 GLB 없음.

### H255 2차 실행 보고 | 5a49fad
- [H255 실행 결과](https://app.slack.com/archives/C0CDS8L7PE1/p1795079698191909): Vite/Playwright에서 4-2~4-6 및 Hangry 1-1을 **6개 모두 로드 시도**했으나, 캠페인 목록 화면 이후 공용 kitchen34 앱의 빌드 오류로 게임 시작 0건·실행 PASS 0건. 앞의 '실행 사본 없음'은 1차 당시 상태로, 2차에서는 실제 사본을 사용했다.
- 보고된 차단 파일: Story33KitchenCourse 중복 export 2종, Story13KitchenVisual `plantMat` 중복, Story11KitchenVisual `wallPanel` 재할당, Story24MineShellAssetLoader 구문 오류. 앞선 Linux 격리 빌드에서도 같은 커밋의 Story13·Story24 문제 확인. 캠페인 메뉴 렌더와 실제 코스 진입을 구분한다.
- 4-4 튀김 배식 및 나머지 실행 항목은 미검증. 새 대상으로는 이미 수정이 반영된 후보 SHA를 먼저 확정하여 별도 사본에서 타입·빌드·코스 ID를 확인한 뒤 플레이를 검증한다. 5-1/5-2의 1454c94 검수와, 온라인 2기기는 별도 트랙이다.

### 월드 4 재검증 후보 | 6545183
- 조회 시 main이 가리킨 [고정 SHA `6545183b79a6d147ecc402ce855bed0243d81016`](https://github.com/osh3772-star/overcook/commit/6545183b79a6d147ecc402ce855bed0243d81016)의 카탈로그에서 본편 4-2~4-6 및 Hangry 1-1 진입 경로 6/6 확인. `5a49fad`에서 실행을 막았던 3-3 중복 export는 각각 1회, 1-3 중복 plantMat·1-1 wallPanel 재할당은 없음. 2-4 로더는 수정된 blob `b318aa86…`이다. **소스 대조만 완료.** 이 SHA에서 타입검사·빌드 및 6개 플레이는 아직 하지 않았다.
- 기존 로그를 이 SHA의 통과로 읽지 않는다. 앞선 1-1의 `RestaurantEnvironmentPart` 누락은 후보 SHA의 import에서 복원된 것을 확인했다. 이 후보에는 5-1·5-2 코스 파일이 없으므로 Story 5 재검증 기준으로는 사용하지 않는다.

### 4-3 파랑 컨베이어 표면 | Blender 후보
- 기존 [Drive 5차 시안](https://drive.google.com/file/d/1qYpVwi7_rWT5_JAJoAtirgzOWAiPAPUe/view)의 4-3 PNG와 기존 인계에 연결된 [원작 4-3 스틸](https://overcooked.greeny.dev/assets/images/overcooked-2/story/4-3.png)을 실제로 열었다. 시안·원작에서 함께 확인되는 파랑 표면·짙은 테두리·낮은 셰브런으로 범위를 좁혔다. [e29097b 레이아웃](https://github.com/osh3772-star/overcook/blob/e29097b/src/visual/levels/Story43KitchenLayout.ts#L175-L244) 셀 0.70u는 DEV 수치다.
- [Blender·GLB·렌더 ZIP](https://drive.google.com/file/d/11_7XUUUc3Heuf-iBXV4dAKlvEk9EOUmU/view): 0.694u 프레임, 표면 Y=0, 화살표 로컬 +X 및 위 0.003u. 메시 8개 재가져오기, GLB 50,412 B, 규격 오류/경고/정보 0/0/6.
- 게임 장착 미완료. 별도 셰브런은 기존 동적 화살표와 중복시키지 않는다. 실제 속도 벡터로 방향을 맞추며, 전체 맵·이동·충돌·게임 로직은 변경하지 않았다. 브라우저/셰프 횡단·점수 미검증. 다음 4-4.

- [4-3 ㄱ자 배치의 Blender 검증 ZIP](https://drive.google.com/file/d/1MbHtoIUU7Up5yQZNwzKQRhLFAOJ_464j/view): 기존 타일 1개를 0.70u 간격으로 3칸에 배치. 두 접합의 경계 간격 0.006u씩, 24개 인스턴스는 메시 데이터 8개를 공유한다. 꺾이는 방향은 모델 배치 예시이며 원작 벨트 이동이나 게임 동작을 검증한 것은 아니다. 신규 모델·GLB 없음.

- [4-3 전 구간 Blender 배치](https://drive.google.com/file/d/1b80frlPw18m27pI8Y6BJtJVcsnSaPGhA/view): 기존 GLB 하나를 북/동/남/서 16/6/16/6칸으로 배치하고 화살표 동/남/서/북을 렌더에서 대조했다. 개발 좌표의 구간들은 모서리에서 점만 만나므로 코너 타일 네 곳은 일부러 채우지 않았다. ㄱ자 샘플은 접합 예시이지 이 전체 배치의 이동 경로가 아니다. 신규 GLB·게임 반영 없음.

### 4-4 통나무 다리 | Blender 후보
- 기존 [Drive 5차 시안](https://drive.google.com/file/d/1qYpVwi7_rWT5_JAJoAtirgzOWAiPAPUe/view) 4-4 PNG와 [원작 4-4 스틸](https://overcooked.greeny.dev/assets/images/overcooked-2/story/4-4.png)을 실제로 대조했다. 고정 다리의 횡방향 통나무·양 가장자리 밧줄만 반영. 3-5용 전체 뗏목은 결속·치수·구조가 달라 단순 축소하지 않았다.
- [Blender·GLB·렌더](https://drive.google.com/file/d/1RWPCRvKPYhg72Skt3H-zlEaI1b8oKApe/view): `S44_RopeBridge`, 장축 X, 상면 Y=0, 외형 2.7886×1.388u, 기존 [개발 바닥](https://github.com/osh3772-star/overcook/blob/e29097b/src/visual/levels/Story44KitchenLayout.ts#L82-L98) 2.8×1.4u에 맞춘 후보. 두 고정 다리에서 하나를 반복 사용. 187,536B, Blender 왕복 16개 메시, 규격 오류/경고/정보 0/0/28.
- 게임 장착/횡단·바람·충돌·배식 미검증. 바닥 판정·바람·낙사·작업대는 변경하지 않았다. 다음 4-5 기존 네온 v0.2·원작 레퍼런스 재대조.

- **4-4 재질 v0.2:** [Blender·GLB·렌더 ZIP](https://drive.google.com/file/d/1fISHYz5tAvEeXDpj-z9HHTGysWWvB2gA/view). 기존 원작 캡처와 v0.1 렌더를 직접 대조해 과하게 밝았던 목재와 밧줄 재질만 조정했다. 형상 바이너리와 노드·메시·크기·배치는 v0.1과 동일. Blender 재가져오기 메시 16개, glTF 오류·경고 0. 게임 반영·실화면은 미검증. 기존 버전은 보존한다.

### 4-5 초밥 주방 네온 | 기존 GLB 재사용 재검증 (18:33 KST)
- 기존 Wave05의 4-5 레이아웃 시안과 [원작 캡처·렌더 비교](https://drive.google.com/file/d/1ldebD-QTtzyJJ7zYsW9ITPasW_t8CO6m/view)를 먼저 열었다. 시안은 타일·레인·장식 위치 참고용이다. 간판 획과 어두운 파랑 케이스는 별도 원작 컷을 근거로 하고, 잘린 동쪽 간판을 동일 형상으로 쓰는 건 재사용 후보이지 원작 실측이 아니다.
- [GLB v0.2](https://drive.google.com/file/d/1zn7jNarSq7gGaGVH50j7J9hIRPgUtAHD/view)를 Blender 4.3.2에서 다시 가져왔다. 170,084바이트, 메시 12개·재질 4개, 폭 2.35 × 높이 0.385 × 깊이 0.1758u, 규격 검사 오류/경고/정보 0/0/0. SHA-256 `12cb6921fd9be6e212f14af6429499d018616bc00efe6c97b33175ab111227ac`. 원본과 v0.2의 형상 비교 기록은 그대로 보존했다.
- [기존 양쪽 배치 검증](https://drive.google.com/file/d/1lI28E7W5onnBew7WXUBKKdXS5wuHjzEo/view)의 배치 스크립트만 v0.2로 다시 돌렸다. 북 `(0, 1.55, -4.16), 0°` / 동 `(6.26, 1.55, 0.55), −90°`; 양쪽은 같은 메시 데이터 12개를 공유하고 DEV 이동 범위와 각각 0.0842u 여유가 있다. 새 모델·GLB 미제작. 게임 부착과 벽/카메라/HUD 가림은 미검증이다.
- 설비의 원작 기능과 패드 작동은 정지 컷으로 확정하지 않는다. 장비·재료 GLB는 기존 공용 경로부터 확인하고, 필요한 경우에만 시각 자료를 보강한다.

## B. 앞서 만든 자료와 재사용 기준
- [오케스트레이터 이전 인계: Story 1-6, 맵 외형·모션·원본 근거](https://drive.google.com/drive/folders/1tEbqlUr9fYSUsMiXvU8Iy4czEVWx3RpD). 기존 1-6 열기구·식당·소품, 3-5/3-6 뗏목, 2-1 선체를 새로 복제하지 않는다.
- [공용/맵/재료/에셋 이미지 카탈로그](https://drive.google.com/drive/folders/1XbkhjZOaXDvDkWxhkQzKHTiJE3TivZHJ). 후부키가 기존 이미지와 모델을 먼저 대조해 사용할 버전·노드를 지정한다. 시안·캡처는 시각 참고, GLB는 반영 후보. 비어 있는 외형은 후부키만 원작 근거로 제작한다. Astra가 새 외형을 임의 제작하거나 제공 모델을 임의 교체하지 않는다.
- Kitchen34 공용 kitchen(31 루트), props(9), equipment(스테이션 12+용기 11) Blender↔GLB 확인. ingredients 노드 110/110은 기존 Windows 바이너리 확인이며 Blender 왕복·실기와는 별개. 재료 상자·도마·화로·싱크·용기·새우 모델 등은 기존 팩의 이름·소켓 유지.
- [원작 UI 캡처 7장 + 구성 요소 확대 16장](https://drive.google.com/file/d/1Z7vb2GH8sb3nF59CFZX-fQ-QxV2D2LTe/view) · [미리보기](https://drive.google.com/file/d/11kD0H3-s6BhtTo6UR6-QhPxpQRMvDEPj/view). 타이틀·메인·캐릭터 선택·맵 선택. 실제 원작 캡처와 버튼·색·재질 확인용이며, 생성 이미지나 데모가 아니다. PC 키캡, 선택 확정 전후, 잠금/해금 비교는 다음 수집 대상.
- [Hangry Horde 20개 주방 시안 인계](https://drive.google.com/file/d/1zyT1LhGCB6qAdw0WgBYgc76l0za6cR6x/view), [2-1·방어 3/6/8 원본](https://drive.google.com/file/d/1LombiV1aDbnM47KDOBEMtDFq3RmypF3r/view), [2-3 원본](https://drive.google.com/file/d/13M8TpvEL0HGSBOSt5C4Q_HihI-0MBYlM/view). 시안 개수와 게임 반입 개수는 다르다. 레버/다리 주기, 세척 진행도, 문 비용은 연속 원본 영상에서 확인 전 미확정.
- 셰프 파일럿의 기본 걷기·소켓·GLB 검수는 별도 결과다. 캠페인 전체 동작 검수로 합산하지 않는다.

- **반입용 개별 UI 에셋 01:** [메뉴 탭 기본/포커스 투명 PNG](https://drive.google.com/file/d/16YhI-ZYejH1B-3qB2EcEastFc1XtMG6w/view). 기존 메인 메뉴 캡처의 파랑/주황 및 밝은 테두리를 참고해 재제작한 독립 파일 2개. 각 2172×724 RGBA, 레이블 없음. 투명 여백 차이를 맞추기 위한 표시 영역 좌표 동봉. 눌림·비활성 및 품질을 통과한 프레임은 후속. 실제 게임 적용 없음.

- **반입용 개별 UI 에셋 02:** [탭 눌림·비활성 투명 PNG](https://drive.google.com/file/d/1qQq9SJwaRy1KQ8wd-Bcqu24aGzT1mSag/view). 01과 합쳐 기본·포커스·눌림·비활성 4개 상태를 각 PNG로 제공. 공통 표시 박스, 안전 영역, 중앙 앵커, 체크섬 동봉. 카드 프레임은 중앙 알파 불량으로 인계 제외. 다음은 카드/패널 프레임·선택 테두리·뱃지, 배경은 후순위. 실제 게임 미적용.

- **반입용 개별 UI 에셋 03:** [맵 점수판·획득 별 PNG](https://drive.google.com/file/d/1NDpg9UE_2drNXTVT-FQaTSCo08Yjh1nK/view). 기존 2-2 실캡처의 하늘색 점수 영역·금색 별을 참고해서 제작. 투명 외곽·점수판 내부 불투명·PNG 표시 영역 및 체크섬 확인. 이 점수판은 비어 있는 프리뷰 프레임이 아니라 글자와 점수 아이콘을 올리는 별도 받침판. 게임 미적용.

- **반입용 개별 UI 에셋 04:** [맵 미리보기 선택 프레임·미획득 별 PNG](https://drive.google.com/file/d/1ZUY5Yyo9QYoBchqYnwqHjK1_4HrXlRg8/view). 선택 프레임은 밝은 청록, 섬네일을 비치는 중앙 영역 알파 0~1 확인. 남색 별은 03 획득 별과 동일 박스에 등록. 선택색은 원작의 관찰값으로 단정하지 않는다. 평상시 카드 프레임은 별도, 게임 미적용.

- **반입용 개별 UI 에셋 05:** [맵 선택 기본 카드·스테이지 번호 배지](https://drive.google.com/file/d/1Y9WMZ0Z_hetA-Jknm5d292XMe8vXe0aA/view). 04의 투명 선택 프레임과 달리 가운데가 채워져 썸네일이 없는 카드에 사용 가능. 실제 2-2 캡처 참고, 별개 PNG 2개, 외곽 투명·텍스트 안전 영역 알파 252~254 및 모서리 보존 좌표 확인. 기존 라벨·버튼·독립 키보드 포커스는 게임에서 살린다. 미적용.

- **반입용 개별 UI 에셋 06:** [캐릭터 선택 파란 이전·다음 화살표](https://drive.google.com/file/d/1F-qVteDZNMw_tW5wwJd-QiIjkjf9LNSS/view). 실제 셰프 선택 화면의 파란 삼각형을 참고하여 왼쪽·오른쪽 각각 PNG. 알파·방향과 공통 24×28 CSS px 표시 기준을 확인. 기본 상태만, 빨간 팀과 준비 상태는 별도. 게임 미적용.

- **반입용 개별 UI 에셋 07:** [캐릭터 선택 황금 레일·청색 확인/취소 패널](https://drive.google.com/file/d/1qR3zD0fdmKsQo0Hy1mxygap9BYpfU_jy/view). 원작의 셰프 선택 캡처를 참고해 두 별개 PNG. 06 화살표·동적 조작 안내·기존 포커스는 각자 위 레이어에 표시. 외곽 투명, 콘텐츠 영역 알파 252~254, 패널 가로 배치 시 끝단 유지 좌표 동봉. 게임 미적용.

- **1-1 원작 영상 UI 분석 (07:58):** [타임코드별 MD](https://drive.google.com/file/d/13AGYAydauRALokDNz2-HjO6fj8uD16lH/view) · [실제 21시점 프레임 ZIP](https://drive.google.com/file/d/1Ku9hUgVbFLPUQZMBj_kW_kUAl9cWNKW4/view). 메인 탭, 셰프 레일, 맵 카드, 로딩, 레시피, 준비, 주문/점수/타이머·결과 UI를 실제 프레임에 대조. 01~07 재사용, 미제작 우선은 00:47 준비 카드·00:44 레시피 칠판. REA 분석 양식으로 수동 검토했고 CLI는 설치되어 있지 않아 자동 실행하지 않았다. 에셋 제작/게임 적용과 별개.

- **반입용 개별 UI 에셋 08:** [라운드 준비 카드·레시피 칠판](https://drive.google.com/file/d/1RGyYGmf7ZLjqpxKrkC5M9496nreeWotz/view). 원작 1-1 영상 00:47/00:44 실제 프레임 기반으로 재구성한 무문자 PNG 2종. 표시 영역·글자 안전영역·해시 동봉. 칠판 스티커 및 딤 효과는 별도, 게임 미적용.

- **08 장착 메모 (6545183 소스 대조, 적용 아님):** [준비 UI와 시작 버튼](https://github.com/osh3772-star/overcook/blob/6545183/src/visual/campaign/KitchenCampaignHud.ts#L86-L110)은 준비 문구 뒤에만 카드를 얹고 기존 도움말·시작 버튼·[READY/PLAYING 표시 조건](https://github.com/osh3772-star/overcook/blob/6545183/src/visual/campaign/KitchenCampaignHud.ts#L233-L243)을 유지한다. [주문 티켓의 조리법 패널](https://github.com/osh3772-star/overcook/blob/6545183/src/visual/campaign/KitchenCampaignHud.ts#L309-L337)은 소스상 72px까지인 스크롤 영역이어서 전체 화면 튜토리얼 칠판과 같지 않다. 칠판 PNG는 넓은 조리법 화면용 후보로 두고, 기존 티켓 접근성·키보드·스크롤 동작을 장식 때문에 바꾸지 않는다. 실제 소형 화면·긴 한국어 문구는 통합 시 확인.

- **반입용 개별 UI 에셋 09:** [셰프 선택 빨간 팀 이전·다음 화살표](https://drive.google.com/file/d/1nN94ImYYrReD8XkwMtCxS-ztlcrWOqpc/view). 실제 화면에서 방향·적색 베벨을 대조하고 06 파란 팀 대응 파일과 같은 24×28 CSS px 표시 상자 기준으로 만든 개별 PNG 2종. 기본 상태만, 기존 조작·포커스는 별도. 게임 미적용.

- **반입용 개별 UI 에셋 10:** [로딩 제목 리본·진행 트랙·채움](https://drive.google.com/file/d/1cqSj5bGNyPiubDQ-SluybhazoIrq781O/view). 원작 00:20/07:50 대조 기반 투명 PNG 3개. 제목은 동적 텍스트, 진행률은 트랙과 별도 채움을 왼쪽 기준으로 클리핑. PNG 알파·표시 사각형·동일 배치 규격 동봉. 게임 미적용.

- **10 장착 메모 (6545183 소스 대조, 적용 아님):** [부트스트랩](https://github.com/osh3772-star/overcook/blob/6545183/fixtures/web/story-1-6/main.ts#L25-L43)에는 전체 퍼센트가 없다. 제목·트랙은 초기 대기부터 표시하고, 실제 완료 단계 계측 전에는 불확정 진행 표시 사용. [지정 코스 초기화](https://github.com/osh3772-star/overcook/blob/6545183/fixtures/web/story-1-6/main.ts#L104-L125)가 끝나면 숨긴다. [Stage16 팩](https://github.com/osh3772-star/overcook/blob/6545183/src/visual/fx/Story16StagePack.ts#L155-L165)은 켜진 상태에서 한 GLB라도 실패하면 정상 로드된 객체를 해제하고 예외를 던진다. 이 핀에서는 자동 부분 로드 성공이 아니다. 정상 진입·선택적 팩 건너뛰기 및 실패 경로를 별개로 처리하고, 긴 대기를 무한 진행률로 가리지 않는다. 코스·오류·현재 상태 문구는 앱이 제공.

- **반입용 개별 UI 에셋 11:** [칠판 레시피 스티커·인게임 주문 티켓](https://drive.google.com/file/d/1vInRY-uibed-c-bXtewUQnqYvU9ExPf5/view). 원작 플레이 00:44/00:53을 대조한 무문자 투명 PNG 2개. 접시·음식·재료 상태·문구는 배경에 넣지 않아 동적 UI로 남긴다. 알파·안전 영역·해시 동봉. 게임 미적용.

- **반입용 개별 UI 에셋 12:** [인게임 금화·파란 점수판](https://drive.google.com/file/d/1RNFITFINuktA7ZV4Gqch2z600aq36wQR/view). 원작 1-1 00:53/06:30의 좌하단을 확인해 만든 무문자 투명 PNG 2개. 표시 상자, 숫자 안전영역·금화 앵커·해시 동봉. 숫자와 득점 효과는 동적 레이어, 게임 미적용.

- **반입용 개별 UI 에셋 13:** [인게임 타이머 판·모래시계](https://drive.google.com/file/d/1G8Hv8O9_EfAUx1XuqX6V1NBtHiiLsp91/view). 원작 1-1 우하단 00:49/00:53/07:10을 대조해 만든 투명 PNG 2개. 숫자와 저시간 경고는 앱이 따로 표시. 안전영역·앵커·해시 동봉, 게임 미적용.

- **반입용 개별 UI 에셋 14:** [결과 종이·파란 셰프 배지 받침](https://drive.google.com/file/d/1DzxboQf1uNM8QjI4sZUroL1vdJF7D6oq/view). 원작 1-1 07:40을 대조해 각각 무문자 투명 PNG로 제작. 제목 리본과 금별은 기존 10·03 재사용, 초상·점수·별 조건은 기존 UI 유지. 붉은 받침·회색 결과별은 별도. 게임 미적용.

- **13·14 장착 메모 (6545183 소스 대조, 적용 아님):** [타이머](https://github.com/osh3772-star/overcook/blob/6545183/src/visual/campaign/KitchenCampaignHud.ts#L203-L226)의 실제 시간과 남은 시간 비율은 기존 HUD에서 유지한다. 저시간 판정은 현재 잔여 20% 이하이고 바 색만 바뀐다. 타이머 바탕·모래시계 PNG는 장식으로 분리한다. [결과창](https://github.com/osh3772-star/overcook/blob/6545183/src/visual/story16/Story16RoundEndOverlay.ts#L198-L217)은 결과 종이를 공용 점수·배식·놓친 주문 뒤에 먼저 적용한다. 재도전·코스 선택의 키보드 동작을 유지한다. [두 호출부](https://github.com/osh3772-star/overcook/blob/6545183/src/visual/story16/Story16PlayableApp.ts#L1924-L1953)의 별은 `null`로 [행을 숨기는 상태](https://github.com/osh3772-star/overcook/blob/6545183/src/visual/story16/Story16RoundEndOverlay.ts#L319-L337)이며 셰프 식별값도 전달되지 않는다. 별 0개나 임의 셰프 초상을 그려 넣지 말고, 실제 별·셰프 데이터가 붙을 때까지 두 자산은 후보. 적용 후 라운드 종료·재도전·시간 임곗값 전후 확인 권장.

- **반입용 개별 UI 에셋 15:** [붉은 셰프 배지 받침·미획득 회색 결과별](https://drive.google.com/file/d/1y2K4Bi8Ab155m5vytwSJ4KGS712ew-oR/view). 원작 1-1 07:40 대조 후 독립 투명 PNG 두 장으로 제작. 배지 기준점은 14 청색과 공통, 별 기준점은 03 금별과 공통. 게임 미적용.

- **반입용 개별 UI 에셋 16:** [메인 초대 칠판·빈 초대 슬롯](https://drive.google.com/file/d/1aXGnQxd_LYwGtjXvD9g0rzubIAlhu1ZZ/view). 실제 메인 화면 캡처와 영상 00:00·00:12 대조. W26에는 개별 파일이 없어 붉은 목재 칠판과 투명 가운데 분필 슬롯을 별도 PNG로 제작. + 표시는 별도, 게임 미적용.

- **16 장착 메모 (6545183 소스 대조, 적용 아님):** [로컬 협동 상태 표시](https://github.com/osh3772-star/overcook/blob/6545183/src/visual/input/LocalCoopJoinOverlay.ts#L16-L45)의 `role=status`와 인원 수를 유지하고 [입력 장치 상태](https://github.com/osh3772-star/overcook/blob/6545183/src/visual/input/LocalCoopInputRouter.ts#L148-L169)에서 빈 자리(`device=null`), 연결, 배정된 패드의 연결 끊김을 구분한다. 끊긴 패드는 빈 슬롯이나 초대 가능 상태로 표시하지 않는다. 칠판·슬롯 PNG는 장식이다. 초상 선택·온라인 초대·준비 상태는 이 로컬 경로에 없으므로 새 동작으로 가정하지 않는다. 키보드+패드, 키보드 2분할, 3~4인에서 패드 재연결은 장착 뒤 별도로 검증한다.

- **반입용 개별 UI 에셋 17:** [빈 초대 슬롯 +와 주황 조작 힌트 바탕](https://drive.google.com/file/d/1D2qpELCQQibtU9XlfX0EiIQgKljy08kF/view). 원작 00:00·00:12 확인 후 독립 투명 PNG로 재현했다. 16 빈 슬롯과 +는 별도 파일, 주황 바탕에는 장치별 글리프를 별도 표기. 게임 미적용.

- **반입용 개별 UI 에셋 18:** [타이틀 좌우 숄더 키캡·메인 하단 조작 안내 띠](https://drive.google.com/file/d/119Zzyd_YC8sIJqFDZakjy29m_D3Fv8Rv/view). 실제 타이틀과 메인 캡처를 각각 대조해 독립 무문자 PNG 3개 제작. 캡처의 숄더 키 안내는 PC 기본값이 아니며 실제 입력 글리프와 문구는 별도 표기. 게임 미적용.

- **17·18 장착 메모 (6545183 소스 대조, 적용 아님):** [시작 페이지](https://github.com/osh3772-star/overcook/blob/6545183/public/prototype.html#L1081-L1104)의 `<kbd>`는 주방 안 이동 안내다. 이곳에 키캡을 장식으로 쓸 수 있지만 시작 메뉴에 방향키 선택 동작이 있다고 표기하지 않는다. [캠페인](https://github.com/osh3772-star/overcook/blob/6545183/src/visual/campaign/CampaignSelectApp.ts#L620-L674)은 별도 방향키 포커스 동작을 갖는다. [실제 조작](https://github.com/osh3772-star/overcook/blob/6545183/src/visual/input/KeyboardInput.ts#L183-L197)은 솔로 WASD·방향키, 키보드 분할 P1 WASD / P2 방향키다. 17의 +는 빈 로컬 자리에 한해 표시 후보이며 18의 하단 띠에는 실제 장치 안내를 얹는다. 장착 뒤 시작 페이지 Tab/Enter, 캠페인 방향키, 분할 키보드 P1/P2를 각각 확인한다.

- **반입용 개별 UI 에셋 19:** [맵 나침반 바탕·누적별 카운터 바탕](https://drive.google.com/file/d/1iNRqnpyPUSa7zS5WFE4cHGE05mzuQWd8/view). 실제 맵 캡처와 00:28에서 확인 후 독립 무문자 PNG로 재현. 방향침, 03 금별, 실제 합계 숫자는 분리한다. 게임 미적용.

- **반입용 개별 UI 에셋 20:** [맵 나침반 방향침](https://drive.google.com/file/d/1TQhjgHEjZ2k0MnRDh7I-yZhrAgnvYrT3/view). 원작 컷의 붉은 윗침·어두운 아랫침을 독립 투명 PNG로 제작. 19 바탕 위 중심축과 위쪽 0° 기준을 기록했으며, 원작 회전 동작 및 게임 적용은 미검증.

- **19·20 장착 메모 (6545183 소스 대조, 적용 아님):** 현재 [캠페인 선택](https://github.com/osh3772-star/overcook/blob/6545183/src/visual/campaign/CampaignSelectApp.ts#L125-L173)은 월드·Kevin·DLC를 나눈 목록이므로 나침반은 고정 장식으로만 둔다. 실제 맵 카메라 방향값이 생길 때만 방향침 회전을 연결한다. 누적별은 같은 카탈로그 범위에서 스테이지별 [저장된 최고 별](https://github.com/osh3772-star/overcook/blob/6545183/src/visual/campaign/CampaignProgressStore.ts#L161-L190)이 숫자인 항목만 합산한다. 채점 기록이 하나도 없으면 합계를 숨기고, 채점 결과 0별은 0으로 표시한다. 현재 [두 라운드 저장 경로](https://github.com/osh3772-star/overcook/blob/6545183/src/visual/story16/Story16PlayableApp.ts#L1889-L1930)는 별을 `null`로 제출하고 기존 최고 별은 보존한다. 빈 프로필, 실제 0별 기록, 이전 채점 뒤 미채점 재도전을 나누어 확인한다.

## 최신 통합 확인 및 월드 4 소스 ZIP 실행 결과
- **통합 브랜치 기준 `e29097b`: 기존 패치를 다시 적용하지 말 것.** 1-1의 바닥 9개 장착·실패/늦은 응답 처리, 1-3의 중복 선언 제거·필수 바닥/상태/해제, 2-1의 두 루트 장착·부모 앵커 유지·상태/늦은 해제, 4-5 옵션 제거가 이미 해당 소스에 있다. 2-1은 같은 격리 장치에서 e29097b로 다시 실행해 정상 두 루트/앵커 유지, 실패 상태, 이탈 후 1회 해제를 확인했다. 전체 타입검사·전용 빌드·실기 통과를 뜻하지 않는다.
- [5a49fad 월드 4 소스 ZIP](https://drive.google.com/file/d/1-4AMMRwP6xxd1yQ6sm5D-tv0ansndTs5/view) 58,058,381B. 기존 25개 정적 ZIP과 별개다. 전용 진입점·설정·잠금파일과 GLB 포함. GitHub 기준 표본 15개 일치(세 GLB는 바이트 그대로, 텍스트 12개는 Windows CRLF 차이만). 아카이브에 구형 JS도 있으므로 그 파일은 실행 증거로 쓰지 않았다.
- 이 ZIP을 Linux 격리 폴더에 풀고 고정 의존성 설치 후 실제 명령 실행: 전체 타입검사는 2-4 로더 `return {` 누락에서 첫 실패(구문 오류 6건), 전용 Vite 빌드는 1-3 `plantMat` 중복 선언에서 실패. ZIP의 2-4 원본도 Git blob과 일치. e29097b의 2-4에는 누락된 `return {`이 이미 있다. **구 기준 타입/빌드 실패, 플레이 0건.** 현재 통합 브랜치 e29097b 또는 후속 SHA의 새 전용 빌드를 먼저 검증한다. ZIP 해시: `7ad2fc0d4953740ebe04deeb41b9d5fbff747e426f530dcfb3786073a4ef4669`.

## C. 다음 순서와 Astra에 필요한 결정
1. **통합 브랜치 최신 SHA를 고정하고 타입검사·전용 빌드부터 실행.** 아래 1-3·4-5 수정 설명은 5a49fad/d77b058 구 기준 원기록이며 e29097b에 재적용하지 않는다. Story13KitchenVisual.ts의 blob 65a81784…는 5a49fad와 d77b058에서 같다. 이 파일은 [Kitchen34InteractiveScene](https://github.com/osh3772-star/overcook/blob/d77b0582e84c1e01712937d88e54441ff9b2e3ff/src/visual/kitchen/Kitchen34InteractiveScene.ts#L58)에, 해당 장면은 [공용 Story16PlayableApp](https://github.com/osh3772-star/overcook/blob/d77b0582e84c1e01712937d88e54441ff9b2e3ff/src/visual/story16/Story16PlayableApp.ts#L169-L170)에 정적으로 연결된다. 중복 plantMat는 1-3 선택과 무관하게 빌드를 막을 수 있다. 별도 브랜치에서 1-3 후보와 아래 4-5 한 줄 수정 후 첫 타입검사/빌드 결과와 SHA 기록. e29097b의 통합 빌드는 아직 미실행. 이후 Astra는 기존 1-1 반영 동작을 검수하고 후부키가 제공한 1-2 랜턴 GLB(기존 두 자리만)의 게임 연결을 검토한다. 모델 변경이 필요하면 후부키에게 돌려준다. main/OneDrive/운영 작업본에 바로 덮어쓰지 않음.
   - **4-5 공용 씬 호출:** [옵션 타입](https://github.com/osh3772-star/overcook/blob/5a49fad/src/visual/levels/Story45KitchenVisual.ts#L22-L25)에는 없는 `showFallbackStations: false`를 [공용 호출부](https://github.com/osh3772-star/overcook/blob/5a49fad/src/visual/kitchen/Kitchen34InteractiveScene.ts#L3518-L3533)가 넘긴다. 두 소스 blob은 5a49fad/d77b058/main 동일 확인. 잠금 파일과 같은 TypeScript 5.9.3으로 옵션 선언과 호출문을 추출해 재현: 원본 TS2353, 이 속성 한 줄 제거 후 오류 0. `stationLibrary: null`과 공용 `mountStaticCourseStations`는 보존한다. GLB 제작 순서와 무관한 컴파일 수정이고 전체 앱 빌드는 미실행이다.
2. **실행 경로:** 5a49fad 동일 SHA 월드4 실행용 사본 또는 빌드 URL을 승인된 경로로 제공하고 SHA·진입 방법을 명시. 최신 수정 후보는 다른 새 SHA로 표기. 일반 `npm run build`가 성공해도 World 4를 실행하는 별도 Story 픽스처 빌드와는 다르다. [검수 가이드](https://github.com/osh3772-star/overcook/blob/5a49fad/handoff/qa/STAGE5_SCENARIOS.md#L27-L43)에 따라 격리 작업본에서 `node node_modules/vite/bin/vite.js build --config fixtures/web/story-1-6.config.mjs`로 전용 산출물을 만든다(이 설정은 출력 디렉터리를 비운다). 체크인된 `index-BVcFQiRQ.js`는 구버전이라 제외. 정확한 소스 SHA·인덱스와 JS/CSS 파일명 및 SHA-256·실제 프리뷰 URL을 함께 기록한다. 전용 preview는 경로 `/`에서 픽스처를 서빙하므로 그곳에서 `?mode=kitchen34&course=<courseId>` 직접 진입을 확인하고, 캠페인 클릭 연결은 별도로 확인한다. Windows Docker는 필요 없음. 승인된 로컬 GLB 규격 검사만 별도로 사용한다. 빌드가 없으면 실행 미검증 유지.
   - **기본 주방으로 잘못 진입한 경우 제외:** e29097b의 URL은 유효하지 않은 `course`에 기본 주방을 띄울 수 있다. 매 회 `window.__KITCHEN34_INTERACTIVE__?.getActiveCourseId()`를 요청한 ID와 대조하고, 일치하지 않으면 플레이 채점 없이 진입 실패로 기록한다. 4-2 `course_story_4_2_raft_kitchen`는 `getStory42MotionSnapshot()`; 4-3 `course_story_4_3_conveyor_burger`, 4-4 `course_story_4_4_temple_fry`, 4-5 `course_story_4_5_sushi_kitchen`, 4-6 `course_story_4_6_mine_burger`는 `getWorld4Snapshot()`; Horde 1-1 `course_dlc_hangry_horde_1_1_soup`는 `isHangryHorde11CourseActive()`도 확인한다. 흰/빈 화면은 같은 URL에 `pack=0`을 붙여 Stage 1-6 팩 실패를 격리하되, 해당 우회 결과는 정상 실행 합격으로 세지 않는다.
3. **후부키 작업:** 본편 23맵의 외형 점검·Blender/GLB 작업은 후부키가 맡고, 1-4 → 1-5·1-6 → 2월드 → 3월드 → 4-1~4-5 순서로 이어간다. 각 맵의 원작 컷·재사용 에셋·신규 제작 여부·반영 화면을 분리 기록한다. 이미 있는 모델은 살리고 빈 외형만 직접 제작해 최종 파일과 배치 정보를 인계한다. Astra는 받은 파일의 로더·배치 연결만 담당한다.
4. **온라인 별도:** Story 1-6에서 두 기기 방 접속→첫 주문→재접속 상태 일치→외부 WSS→VM 24시간 관찰. 빌드가 나오면 정확한 SHA를 고정해 검수.
5. **이전 검수 후속:** 4-6 버거/고정 통로와 원작 부리토·컨베이어 차이를 분리하고 통로 자체 이동은 원작에서 계측. 4-4는 실제 손질→바스켓→튀김→접시→배식/점수, 4-5는 설비 원작 역할·공용 GLB 표시·폴백·주문을 분리해 확인.

---

# 부록: 월드4·Hangry Horde 1-1 검수 1차 (원기록)

## 판정
코드 연결 일부 확인. 플레이 검증 미실행, 통합 합격 아님. 기준 [5a49fadddc4cf23e94acfc96e20c5adb0a4bb35d](https://github.com/osh3772-star/overcook/commit/5a49fadddc4cf23e94acfc96e20c5adb0a4bb35d). 온라인 2인 작업(d77b058 출발)은 별도 검수 대상.

## 확인
- 캠페인: 4-2~4-6 및 Horde 1-1 진입 경로 등록. 잠금 순서와 실제 진입 성공은 판정하지 않음.
- 4-2: 셰프 중심이 두 데크를 벗어나면 낙사, 소지품 처리와 리스폰 경로가 있음. 접안선 위에 멈춘 경우와 뗏목 안쪽에 선 경우를 별도 재현. 벨트는 실제 아이템 슬롯 전이·처리를 관찰하며 고립 테스트 보간을 빌드 판정으로 쓰지 않는다.
- 4-3·4-4: 컨베이어·슬라이딩 카운터의 개별 리셋 코드 확인. 실제 벨트 운반·양쪽 카운터 반대 이동과 집기/충돌 추종, 4-4 튀김 조리→배식은 미검증. 개별 맵에 구현이 없다는 이유만으로 공용 조리 경로도 없다고 단정하지 않는다.
- 4-5: 공용 `mountStaticCourseStations`가 장비를 배치한다. 전용 비주얼에는 `stationLibrary: null` 전달. 16개 스테이션의 장비 키 7종이 Kitchen34 매니페스트와 일치. 새우 5상태도 매니페스트에 있으므로 기존 GLB 우선. 실제 GLB 로드/폴백, 원작 상자 아이콘, 양쪽 조리 설비와 싱크/반환대의 원작 용도는 미확인. 양쪽 열 조리대는 현재 둘 다 일반 hob과 냄비다. 공용 장착 루트에 색상 배지는 있으므로 개별 맵의 icon 검색 결과만으로 빈 상자라 결론 낼 수 없다. 새우 공급은 있지만 이 코스 주문 후보에 새우 메뉴가 없어 불필요한 공급일 가능성이 있다. 원작 주문과 실제 플레이로 구분한다.
- 4-6: 현재 코스는 버거·고정 통로. [원작 4-6 플레이와 녹화자 설명](https://www.youtube.com/watch?v=00FzLHv2-_c)은 부리토·컨베이어·교대하는 선로 위 재료 배치를 기록한다. 버거가 배식되어도 원작 일치가 아니다. 통로 구조물 이동, 벨트 방향/속도와 측면 작업대 교대를 별도 계측; 아직 확정하지 않음. 기준 코스에는 구조물 이동, 벨트 구동, 측면 작업대 교대 로직이 없다. 이 가운데 원작에서 구조물 자체가 이동하는지는 미확인.
- 4-5·4-6 재도전: 일시정지·결과 화면의 두 버튼이 공용 초기화를 호출해 코스 재선택, 라운드/입력 초기화, 셰프 배치까지 이어지는 코드 확인. 실제 동작은 미검증.
- Horde 1-1: 캠페인 진입 등록만 이 보고의 확인 범위. 손질 채소→투입→배식/냄비 재사용, 생채소 거부는 실행 대기.

## 첫 차단과 다음 결정
H255의 원본을 바꾸지 않고 기준 커밋 객체 존재만 확인. 별도 검증 VM GitHub 인증 실패, 해당 SHA를 전달할 승인된 경로가 없어 빌드 전 단계에서 중단. 에셋(LFS)과 의존성은 조회 단계에 도달하지 않아 차단 원인으로 단정하지 않는다. 정확히 같은 SHA의 별도 실행 사본이나 이미 실행 가능한 빌드를 지정해주면, 실기 체크리스트만 이어서 돌린다. 운영 중 H255 체크아웃·OneDrive·main 변경 없음.

구현 우선순위: 4-6의 부리토 규칙과 원작 컨베이어/작업대 근거를 수정 계획에 반영하고, 4-5는 공용 장비·새우 에셋의 실제 로드와 원작 역할을 확인하기 전 중복 모델링을 피한다.

근거: [검수 MD](https://drive.google.com/file/d/1-q_jkRQE3Ml_6HeafGHmSCF1DD80vBUW/view), [정적 스냅샷 25개](https://drive.google.com/file/d/1-qGhluu44doltxkV4g8iajtpK-6OJOUT/view), [4-5 통합 장비 배치](https://github.com/osh3772-star/overcook/blob/5a49fadddc4cf23e94acfc96e20c5adb0a4bb35d/src/visual/kitchen/Kitchen34InteractiveScene.ts#L3518-L3533), [공용 재도전 처리](https://github.com/osh3772-star/overcook/blob/5a49fadddc4cf23e94acfc96e20c5adb0a4bb35d/src/visual/story16/Story16PlayableApp.ts#L1843-L1875).





## Story 5-1·5-2 최종 검수 | 1454c94
- 기준: `1454c941218209b1fcf4db53cfdde53335e57a1c`, H255 별도 검수 사본. [검수 요청](https://drive.google.com/file/d/1dxhqpj4iiPtNHtja_ZpYdCwCfs3nldrf/view). 다른 포트에서 잘못 연 `5a49fad` 실행은 제외. 온라인 2인 및 월드 4 통합과 별개. **통합 보류.**
- 공통: `npm ci` 0, typecheck 2, test 1(90 통과/1 실패), build 2(Vite 빌드 미도달). [TS2322](https://github.com/osh3772-star/overcook/blob/1454c94/src/visual/kitchen/Kitchen34PlayController.ts#L4155-L4162): 팬 투입 검사에 `Operation | undefined`가 전달되나 입력 계약은 `string | null`. 해당 호출에만 `op ?? null`을 적용하는 수정 후보와 기존 시뮬레이션의 `op` 경로는 구분. Node W-Stage 3 테스트의 `Story13KitchenVisual.ts:211` 캔버스 초기화(`document` 미정의)는 별도 수정·재검증.
- **5-1:** 직접 URL에서 WebGL과 라운드 타이머 확인. 엔진 수준에서 양상추 샐러드 서빙과 0→28점, 주문 3→2 확인. 키다운이 브라우저 창까지 와도 검수에서 셰프가 이동하지 않아 뗏목 조작·키보드 배식은 미검증. 카탈로그 소스에는 ‘미리 플레이’ 후보가 있으며, 기존 버튼 제목 검색만으로 누락이라 단정하지 않음. 메뉴 링크 실제 클릭 미검증.
- **5-2:** 캠페인 ‘미리 플레이’ 링크를 통해 dev 코스 진입 확인. 동쪽 통로 점화와 통과 차단, 소화 후 같은 셀 통과, 북쪽 팬 화구 소화 확인. 종료 후 Enter로 재시작 시 임시 화염 상태 0, 항상 켜진 중앙 버너만 유지. 손질·팬 투입·잘못된 배식 거부는 확인. 완성 버거 서빙·점수는 미검증. 자동 조작에서 접시 인접 쓰레기통으로 재료가 버려진 사례 2건과 완성→파손 약 0.75초 관찰. 입력 방향, 선택 대상, 조리 시간을 사람 조작으로 재확인하기 전 확정 결함으로 기록하지 않는다.
- 새 고정 SHA에서 타입·테스트·빌드를 먼저 통과시킨 다음 5-1 실제 뗏목 조작과 5-2 실제 첫 주문을 재검증한다. UI·Blender 작업과 별개이며 후부키가 통합 브랜치나 게임 규칙을 수정한 것은 아니다.

- **1454c94 · 5201 후속 클릭 확인:** 접힌 월드 5를 펼쳐 5-2 ‘미리 플레이’를 눌렀더니 모달·확인 화면 없이 코스로 바로 이동했다. 코스 ID는 최종 URL에서 확인됐고 화면 문구에는 없다. 5-1이나 새 SHA의 실행 결과는 아니다.

## Story 5-1·5-2 재검수 | 1e8d482
- 기준: [고정 SHA `1e8d4829c4be2cc48d463c529b5368d539bf4037`](https://github.com/osh3772-star/overcook/commit/1e8d4829c4be2cc48d463c529b5368d539bf4037), [재검수 요청](https://drive.google.com/file/d/1SAcjcGrz7-UcYxYRzTo5uQyTUS65j6CM/view). H255 별도 작업 사본에서 실행, 소스 무수정. 이전 SHA의 플레이 결과와 합산하지 않는다.
- `npm ci` 0, `npm run typecheck` 0, `npm test` 1(90개 통과·1개 실패), `npm run build` 0(Vite 배포 빌드 완료). 이전 5-2 팬 투입의 TS2322와 1-3 간판의 Node 캔버스 오류는 이번에 다시 발생하지 않았다.
- **첫 실패:** `src/visual/kitchen/__tests__/kitchen-spec.test.ts`의 W-Stage 3(작업대 12종·용기 9종과 코스 전환 검증). 1-3을 지나 1-4 코스 초기화까지 진행했고, `Story14KitchenVisual.ts:390:20`에서 벨트용 `document.createElement('canvas')`가 Node 환경의 `ReferenceError: document is not defined`를 발생시켰다.
- **수정 전 소스 확인:** [`Story14KitchenVisual.ts:448-454`](https://github.com/osh3772-star/overcook/blob/1e8d4829c4be2cc48d463c529b5368d539bf4037/src/visual/levels/Story14KitchenVisual.ts#L447-L455)의 야간 간판도 `document` 및 2D 컨텍스트를 가정한다. 첫 오류인 벨트만 막으면 뒤에서 간판이 같은 원인으로 막힐 수 있으므로 두 호출을 함께 방어한다. 벨트는 Node에서 텍스처만 생략하고 메시·이동 상태는 유지하며, 장식 간판은 캔버스 없이만 생략한다. 브라우저의 기존 외형은 유지한다. 간판 쪽은 정적 확인이며 이번에 실행으로 실패한 지점은 아니다.
- **통합 보류:** 전체 테스트 통과 후 진행이라는 요청 조건에 따라 이 SHA의 5-1 키보드 뗏목 조작·첫 배식, 5-2 첫 버거 배식·점수는 실행하지 않았다. 1-4 벨트 초기화의 Node 대응 후 네 명령을 다시 확인하고, 모두 통과하면 두 코스를 검증한다.










