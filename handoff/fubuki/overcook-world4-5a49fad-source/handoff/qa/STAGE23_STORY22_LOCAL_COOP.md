# 후부키 검수 요청: Story 2-2 및 2인 동시 협동

기준 구현 [38758e7](https://github.com/osh3772-star/overcook/commit/38758e7). 코드 검증·타입 검사·테스트·빌드·브라우저 QA는 Astra/워커가 실행하지 않았습니다. 구현 완료 / 검증 대기. 현재 작업 폴더는 후속2-3/3~4인 구현 중이므로 고정 커밋과 dirty 상태를 구분해 주세요.

- **2-2**: 3바구니 배치, 가운데 바구니 Z이동·양쪽 가장자리 왕래·셰프/바닥재료 운반. 소고기/해산물 파스타, 도마2/냄비2/팬3/접시3/상자4/소화기/깨끗한 접시 반환/휴지통. 투척 착지와 허공손실, 배식/반환, 정지·재시작·코스전환. 내부조리대 회전은 원본 관찰과 달라 구현하지 않았습니다.
- READY03:30은 원본에서 관찰했지만 210초·치수·Z범위·속도·주기·반환지연은 개발값입니다. 원작 확정/별점 수락과 구분합니다. 후보는 completed false/stars null 정책.
- **협동**: 런처/캠페인에서2인 선택(players=2), 키보드+패드 및 패드2개, 원래1-6과 공통주방 양쪽. 두 명 동시 이동·집기·내려놓기·도마·씻기·투척·dash, 소화기/벨로즈 소유, 서로의 작업을 취소하지 않는지 확인.
- 장치 연결순서/null index/중간해제/재접속, 눌린 버튼 중립화, 단일 pause/menu실행, READY/PAUSE/ENDED에서입력차단. 재시작/메뉴/quality전환시players유지. simulation·주문·조리가 플레이어 수만큼 빨라지지 않아야 합니다.
- 원래1인두셰프전환과 각자손·소켓·장비·충돌·이동플랫폼 유지, 협동HUD는chef_1관찰. 3~4인과 네트워크는 이 커밋 범위 밖이며 별도 구현 중입니다.
- **메뉴**: 캠페인 방향키/Home/End/Enter/Space, 닫힌그룹·disabled제외, 펼침/품질변경후focus, Tab·수정키링크·마우스/터치, listener해제.
- **에셋**: Story22SkyAsset 3root all-or-nothing 로더와 fallback이 들어 있습니다. 이 커밋 시점 신규GLB는 별도 제작 중이며 fallback으로 표시됩니다. 실제GLB 반입시 root translation만 초기화/Y-up·장비좌표·late-load·dispose·seam을 후속 확인해 주세요.

원본 [Voxel Voice 2-2](https://www.youtube.com/watch?v=XCXmNwXwP2s), 상대 배치와 관찰 시각은 ops/dispatch/2026-11-18-stage23/story22-reference-notes.md. 정밀검수 결과를 받는 동안 다음 맵 구현은 계속합니다.
