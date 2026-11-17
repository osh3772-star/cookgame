# 후부키 Stage 5 1차 검수 보고 수신

2026-11-17 · 사용자 전달 보고 및 [Google Drive 원문](https://drive.google.com/file/d/19nH1pEjmLQLw2AfgqKzTd_5o72fxR8Sk/view?usp=drivesdk)을 Astra가 읽고 요약했다. 아래는 후부키 실행/정적 관찰 결과이며 Astra의 재검수 결과가 아니다.

- 기준 코드: `ff997f4d9832d858f89f45a158f88e724434a77a`.
- 시나리오 문서 blob: `591721e9be2369ff161d30c1d184a4c7e83bc0dc`.
- 환경: H255 Windows Temp 격리 Git 아카이브 + 기존 의존성. 후부키는 활성 OneDrive 작업 폴더·GitHub main·승인 원장을 변경하지 않았다.
- 종합 **FAIL**. 후속 풀무·용기·FX 변경은 이번 검수 범위 밖이다.

## 우선 수정 보고

1. 타입 오류 TS2345 두 건: 당시 `Kitchen34InteractiveScene.ts:725`의 기본 장비 조회에 EquipmentKey의 `dlc_appliance`가 포함됨. `:844`의 앵커 Map이 Group을 요구하나 bind는 Object3D를 반환함. 최신 main에서 해당 동작 위치를 찾아 수정하되 현재 줄 번호로 단정하지 않는다.
2. G1 잠금 FAIL: `contracts/runtime-contract.ts` 기대 `2f489c5f…`, LF 실제 `311afd93…`, Windows 기본 `a01302a7…`. 단순 줄바꿈 차이만으로 설명되지 않는다. 기존 승인 원장/해시를 임의로 갱신하거나 검사를 완화하지 않는다. 원본 복원 또는 소유자 판단이 필요하다.
3. 전체 회귀: 기본 Windows 아카이브 78/86(clip-events 줄바꿈 관련 8건), LF 아카이브 81/86(pilot 환경 매니페스트 관련 5건). clip-events/FX는 LF, pilot 환경/소품 매니페스트는 CRLF 바이트를 기대하는 상태로 보고됐다. 실제 플레이 오류로 확대하지 않는다.

## 부분 통과와 아직 남은 범위

- 핵심 회귀: Story16 8 + kitchen-spec 52 = 60/60, 2파일 PASS. 전체 검수 PASS는 아니다.
- Story16 인계 검사: LF 아카이브에서 PASS. Windows 고정 입력 3개 차이는 LF에서 해소.
- DLC 구조: 선언된 155루트의 GLB 최상위 존재 확인. 런타임 155번 생성/렌더 통과가 아니다.
- S5-12 고정 Git 트리 불일치: 공개 R40 11/29/0, blob `eb4f918b357caaf0f47b1d0ac128cd1c35531ce0`; 인계 R40 9/31, blob `b586350ccdcabed7a566497becfdf77cc9257be9`. 현행 H255 사본의 일치와 구분한다.
- S5-13 절차: attach 시점 캐시를 반환하는 getDlcIngredientMountSummary에 대해 attach 후 루트 삭제 + 요약 재조회만으로 증가를 기대하면 안 된다. 결손 픽스처를 attach 전에 만들거나 다시 attach하고, getAvailability 실시간 관측과 별도로 기록한다. 정상 로딩/브라우저는 미판정이다.
- S5-11 텍스처 소유권/반복 진입 GPU 잔류: 실측 전, 누수 확정 아님.
- T08 후보 ZIP/GLB 해시 일치까지만 확인. 정식 반입·실제 셰프 접촉 미실행. W12는 참고 후보다.
- 브라우저·이미지·실제 접촉, 지연된 룰 응답 중 Enter, 5회 재진입 메모리 추세, 정적 웹 번들 재빌드는 NOT_RUN.

## 후속 조치

최신 main `b85a047`의 후속 기능을 보존하며 원인별 파일 소유권을 나눠 수정한다. 코드/복원 변경이 완료되면 후보 커밋을 고정하고 후부키에게 타입 검사·G1·전체 회귀 재검증을 요청한다. 이번 FAIL은 후속 후보 검증으로 소급 삭제하지 않는다.
