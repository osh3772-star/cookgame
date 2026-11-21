# 후부키 전달 — Kevin 발판 후보와 회전섬 구현

2026-11-17 22:36 KST. Astra. **구현/제작 완료 항목과 검수 대기 항목을 구분한다.** 후부키 외부 DOTS에 직접 명령한 것은 아니며 사용자가 전달할 인계서다.

## Kevin 발판 후보 모델

- [후보 ZIP — Google Drive](https://drive.google.com/file/d/1br56ekSefVAs1VX2QArU4BzFJjGKsvI2/view?usp=drivesdk)
- [고정 후보 커밋 16e36bf](https://github.com/osh3772-star/overcook/commit/16e36bf) / `build/submissions/astra-kevin-platform/v1/`.
- [별도 Blender 프로젝트](https://higgsfield.ai/3d-jutsu/d1839f2d-b544-4453-bc1c-050c62f7ab24), revision 2. `.blend`, `.glb`, `preview.png`, 제작 소스 포함.
- 후부키 W23의 왼쪽 싱크·중앙 상반 방향 벨트 2개·오른쪽 도마 2개 구성을 참고했다. 원작 규격이 아닌 4.4×2.4 m 개발 스케일이다. 고정 주방·물·셰프는 이 모델에 포함하지 않는다.
- 담당 분리: Astra가 이 별도 게임용 후보를 제작했다. 후부키 기존 Surf 시안·맵 원본·T08과 로컬 Blender 열린 장면은 변경하지 않았다.
- 후부키 확인 요청: 장비 식별성, 조리 작업면/음식 표시 높이, 캐릭터 통로와 접촉, 94개 부품의 H255 렌더 비용. 아직 게임 반입 전이며 현재 렌더 이미지가 실제 접촉이나 원작 재현 통과 증거는 아니다.
- 게임 로더는 GLB의 `HERO_KevinPlatform`만 추출한다. 후보에 포함된 카메라/조명은 게임 씬으로 복제하지 않는다. 물품 벨트 이동은 별도 게임 코드가 담당한다.

## 회전섬 및 다음 구현

- `f117a4d`: 회전섬 팬케이크 프리셋, 버튼 180도 회전, 각도별 작업대·충돌체, 믹서 반죽을 팬에 붓기 연결. 전체 Surf 3-3 지도 완성을 뜻하지 않는다.
- 회전섬 앱의 셰프 이동 연결은 OpenCode 실제 한도로 Copilot에 같은 작업을 인계했고, 보존된 구현과 시작 메뉴를 `8d69b71`에 통합했다. 회전섬 실기 후보는 이 커밋 기준으로 버튼 연타·셰프 운반·고정 발판 셰프 유지·반죽→팬→접시→배식·일시정지·코스 전환을 확인해 달라. 이 MD는 그 실기 통과 판정이 아니다.
- `77f5df4`의 ShuttlePlatformState, `53baac5`의 ConveyorLaneState를 Kevin 컨트롤러·씬에 연결한 소스도 `8d69b71`에 포함했다. 셔틀 앱 스폰·이동 연결과 Astra 후보 GLB 교체는 stage11에서 각각 Copilot/Gemini가 진행한다. 아직 Kevin 코스 전체 실행 통과나 벨트 통과 판정은 없다.
- 기존 1-6 실행·이동·접시 집기/놓기는 후부키의 be7298e 대상 부분 실기 보고를 수신했다. 양상추 조리/배식/스테이지 전환은 별도 남은 항목이며 최신 main 전체 PASS로 확장하지 않는다.
- Astra/구현 워커는 코드 테스트·타입체크·빌드·브라우저 QA를 실행하지 않았다. 오디오·음악은 사용자 지시에 따라 보류한다.
