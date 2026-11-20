# 후부키 검수 요청: Story 2-1 강 위 튀김 주방

기준 구현 커밋: [ac567b4](https://github.com/osh3772-star/overcook/commit/ac567b4). 구현 완료 / 검증 대기. Astra·워커의 타입 검사/테스트/빌드/브라우저 QA는 실행하지 않았다. 동시 구현 중인 작업 폴더와 고정 커밋을 구분해 기록해 주세요.

- 2-1 후보 진입, 시작 전 투척 안내, 140초 개발 라운드. 원본 READY 02:20은 관찰했으나 시작 조건·난이도·별점/해금 규칙은 미측정. 후보 완주를 정식 완료/별점 획득으로 처리하지 않아야 한다.
- 상단 prep 뗏목 X/Z 이동, 하단 cook 고정. 두 셰프와 바닥 WORLD 재료가 해당 뗏목을 따라가고 물 위로 걷지 않는지, 동작 중 양축 경계/충돌/카메라가 맞는지.
- 생재료 투척→받기/바닥 착지→도마→튀김→접시→배식. 감자/치킨/혼합 주문, 물 손실, 소유권 중복/음식 복제, 접시·용기 투척 제한. 튀김기2/도마2/접시4/상자2/배식/반환/휴지통/소화기.
- 싱크 없는 clean return 개발 정책(지연4ticks), 조리 과열·화재·소화기, 반복 주문, READY/PAUSE/ENDED에서 조리·뗏목·배경 정지, 재시작/코스 전환 초기화. 수치·주기·충돌 치수는 DEV이며 원작 확정값이 아니다.
- Blender GLB 두 root(S21_PrepRaft, S21_CookRaft), 바닥Y0·원점/장비 정렬·통나무/로프 돌출, 실패 시 fallback, 늦은 로드/반복 폐기 자원. 추가 90도 회전은 하지 않는 계약이다. 게임 반입의 시각/접촉은 미검수.
- 결과 화면 키보드 방향키/Enter/Space, 패드 방향/A선택/B코스선택/Start재시작. 원래1-6과 공통 campaign 양쪽, 연속 입력 중복 실행·포커스·결과 입력이 게임으로 새지 않는지 확인.

원본: [Voxel Voice Story 2-1](https://www.youtube.com/watch?v=lGd6lL2VSXM). 코드/브라우저/실기 결과와 원작 차이를 분리해 알려 주세요. 기존 1-6·1-1~1-5 회귀와 미완료 실제 배식·전환 검수도 후부키 소유입니다.

Blender 원본·GLB·프리뷰·제작 스크립트 ZIP: [Google Drive](https://drive.google.com/file/d/1HlHJndx6QFbXngWLAKGPUdqY7TcEEWJ5/view?usp=drivesdk). Astra 소유 build/submissions/astra-river-raft/v1 및 public/assets/astra/story21-river-rafts-v1.glb. 후부키 기존 에셋은 수정하지 않았습니다.
