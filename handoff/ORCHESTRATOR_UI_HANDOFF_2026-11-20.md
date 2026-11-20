# 11월 20일 H255 오케스트레이터 인수인계

## 실행 기준

- H255 메뉴 주소는 http://127.0.0.1:5196/ 이다. 서버를 다시 열 때는 아래 작업 폴더에서 `npm run dev -- --port 5196 --strictPort`를 사용한다.
- UI를 검증한 SHA는 `c4ebca65e809a0eeb5d69f19061accd76685514d`이고 원격 브랜치는 `osh3772-star/story16-playable-prototype`이다. 현 작업 폴더는 `C:/Users/eric5/orca/workspaces/오버쿡/story16-playable-prototype`이다.
- 인계 시 조회한 원격 main은 `1a9b15d3a9181b6e0def9784c62a6ad86228585d`이다. 이 커밋에는 기존 Story 1-6 한 판 완주와 재시작 기록이 있다. 신규 UI를 보려면 위 프로토타입 브랜치를 연다.

## 이번 마감 결과

- H255 브라우저에서 게임 시작 → 안경 셰프 → 이 셰프로 진행 → 맵 선택 → Story 1-6 플레이 시작을 실제 클릭했다. READY가 표시됐고 게임 보고값은 chef_1 requested/applied=glasses, GLB loaded=true, error=null이었다.
- 셰프 선택 화면과 게임의 공개 계약은 `chef=default|glasses`이다. 로컬 추가 좌석은 게임에서 `chef2`~`chef4`로 받아들인다. 제공 후보 파일은 `/assets/frontend/glasses.glb`이며 원본 SHA-256은 `6187a996b4450806231f1426e25a05fb9369f356922a0c739b9cf77f678b9f21`이다.
- 같은 작업본에서 `npm run build`(타입 검사 포함)가 종료 코드 0으로 끝났다. Vite 대형 청크 경고가 있다. 이번 실기 범위는 READY 및 선택 외형 적용까지다. 모바일 화면, 안경 셰프로 라운드 전체 완주, 온라인 두 기기 플레이는 이 결과로 판정하지 않는다.
- 타이틀 배경 캡처의 현재 사용 범위는 `handoff/ASSET_OWNERSHIP_CURRENT.md`의 사유를 따른다. 공개 전환 시 재검토 항목이다.
- 기존 실무 인계와 5-1/5-2 판정은 후부키 통합 인계서 https://drive.google.com/file/d/1wjBKOoQ1xgZ2ylaAzc7n3Tcg403_-dII/view 를 기준으로 한다. 이번 UI 판정과 다른 트랙이다.

이번 마감 범위는 마지막으로 접수한 Claude 셰프 계약 메시지까지다. 새 기능 배정 없이 다음 총괄에게 인계한다.
