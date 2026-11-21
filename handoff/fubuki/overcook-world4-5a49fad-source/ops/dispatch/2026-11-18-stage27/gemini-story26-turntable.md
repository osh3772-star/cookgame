# Gemini: Story 2-6 순수 회전판 동작 모듈 구현

2-5 visual은 main 6b52b13 반영 완료. 새 소유 src/visual/levels/Story26Turntable.ts 및 ops/dispatch/2026-11-18-stage27/gemini-story26-turntable-result.md 6줄. 다른 파일 수정 금지. Claude Opus는 이 모듈을 controller/scene에 통합하고 OMH는 visual을 작성한다. commit/push Astra. QA·테스트·타입 검사·빌드·린트·브라우저 실행 금지.

원작 https://www.youtube.com/watch?v=XSjsnQftyxQ 의 중앙 원형 목재 바닥/7칸 조리대 전체가 세로→대각선→가로로 회전. 06→07→05 PNG에서 화면 반시계 약 90도 1회 관찰, 정확 주기와 전체 방향 규칙은 미측정. 로컬 자료 C:/Users/eric5/.aside/u/0/sessions/2026-11-18_Oq3TOV2ziuOM8sCb/artifacts/overcooked2_story_2-6/README.md. 외곽 장비는 고정.

실제 코드 API를 아래와 정확히 맞춘다.
- export getStory26TurntableSnapshot(simulationSeconds:number) -> {yawRadians:number, phase:'holding'|'turning', cycleIndex:number, progress:number}. 유한 음수/비정상 시간은 0으로 안전 정규화. DEV hold22초, turn8초, 한 cycle +Math.PI/2. 각도는 cycle을 포함하는 연속 누적값으로 반환하여 2PI 경계 순간 역회전하지 않게 한다. hold 구간 progress=0, turn 구간 0..1 선형 진행. Date.now/RAF/timer 금지.
- export story26LocalToWorldXZ(x:number,z:number,yawRadians:number):{x:number,z:number}; Three.js +Y yaw와 일치하는 x'=x*cos+z*sin, z'=-x*sin+z*cos 후 Layout pivot 추가.
- export story26WorldToLocalXZ 같은 입력/출력, pivot 제거 후 정확한 역변환.
- export isStory26TurntableRider(x:number,z:number,footprintRadius=0):boolean; Layout pivot와 radius를 사용해 footprint 전체가 원 안에 있는 경우만 true. 경계 epsilon 작게. 비정상 좌표는 false.
- 명시적인 DEV 설정 상수 export, 초기 yaw0. 추가 필요 타입 export 가능. Three.js 의존성 없이 순수 수학/공유 Layout만 사용.

원작 주기/치수 확정으로 쓰지 말고 구현 완료 / 검증 대기로 보고. floor union/scene/actor 운반/충돌은 Claude 소유이므로 구현 범위 밖이다. 모듈 완료 즉시 API와 파일만 보고한다.
