# Story 3-5 강 비주얼 연결

- 구현 완료 / 검증 대기. `Kitchen34InteractiveScene.ts`의 빈 뗏목 placeholder를 제거하고 `Story35RiverStageVisual`에 연결했다.
- 두 큰 뗏목 GLB 또는 비동기 폴백, 강물·물보라·외곽 바위/잎 위에 기존 로컬 장비를 장착한다. 기존 이동 snapshot과 외부 simulation clock을 유지한다.
- 씬 소유 station holder를 별도로 해제하고 비주얼 소유 리소스만 비주얼에 정리시킨다.
- OMH의 미완성 `Story35RiverVisual.ts`와 충돌을 피하려고 다른 파일을 사용했다. OMH의 타입 검사 실행 기록을 발견해 중단 지시를 전달했으나 외부 CLI라 Orca 종료 확인은 실패했다(`stop_unknown`). 해당 미완성 파일은 반입하지 않는다.
- Astra/Copilot은 이 연결 작업의 검사·테스트·빌드·브라우저 QA를 실행하지 않았다. 실제 플레이·접촉·로드·성능 검수는 후부키 담당이다.
- Gemini의 Story35 중앙 로직은 완료됐지만 같은 파일에 Story36을 구현 중이므로 그 파일들의 main 반영은 별도 완료 보고 뒤 진행한다.
