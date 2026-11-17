# 구현: 공통 주방 투척 입력 연결 + 터치 입력 초기화

기존 Copilot. 라운드/대시 9ac2d4d main 반영 완료. 이제 `src/visual/story16/Story16PlayableApp.ts`, `src/visual/input/GamepadHelpOverlay.ts`, `public/prototype.html`, 결과서 `ops/dispatch/2026-11-17-stage16/copilot-throw-app-result.md`(7줄 이하)만 소유한다. Gemini controller/simulation/scene/투척 helper와 OMH TouchPadOverlay는 수정 금지. 대기 없이 아래 명시된 API 계약으로 앱을 구현한다. commit/push Astra.

- Gemini API: `Kitchen34PlayController.throwHeldIngredientAt(chefX:number,chefZ:number,yawRad:number): {readonly ok:boolean;readonly message:string}`. 현재 구현 중이므로 초기에는 optional 구조적 포트+typeof 함수 가드로 연결할 수 있다. 존재하면 기존 주방 모드의 Q/T 키와 패드 Y, 터치 throw command가 이 API를 호출한다. 다른 주방 상호작용과 동일하게 현재 chef pose/socket을 동기화하고 UI/actionMessage 반영. 성공에만 기존 chef throw clip을 쓸 수 있으며 사용 가능한 기존 clip ID를 읽고 사용한다. 존재하지 않는 클립을 만들거나 잠금 애니메이션 파일을 수정하지 않는다. 실제 비행/소유권/받기는 controller가 기존 tick에서 담당한다.
- READY/ENDED/pause/결과 화면에서는 투척 차단. 시작/재시작과 같은 프레임의 잔류 입력으로 던지지 않는다. 실패 명령은 손 내용물을 변경하지 않고 actionMessage 표시. 새로운 반복 타이머/RAF/오디오 없음.
- **Story16StateEngine의 1-6에는 아직 동일 투척 API가 없다.** 해당 모드에서 활성 투척 기능인 것처럼 표시하지 않는다. GamepadHelpOverlay.update에 선택적 세 번째 인자 throwEnabled=false 등을 추가해 주방 API가 활성일 때만 `Y 재료 던지기`를 추가한다. 기존 2인자 호출 호환, A/X/LB/RT/Start 안내 유지. toggle_throw_target은 현재 구현되지 않은 별도 명령이므로 새로 광고/활성화하지 않는다.
- prototype에는 공통 주방 조작 설명으로 `Q/T · 패드 Y: 재료 던지기`를 정확한 범위에 추가하고, 접시/냄비도 던질 수 있다고 쓰지 않는다. 1-6 설명에는 추가하지 않는다.
- OMH가 TouchPadOverlay 새 공개 clearAllInput():void를 구현 중. 앱 clearAllInput에서 기존 resetStick 대신 새 메서드를 사용해 보류된 터치 버튼 큐도 비운다. 구현 파일이 아직 미도착이면 optional 구조적 포트 가드와 resetStick fallback을 사용하며 타이머/재시도는 넣지 않는다. 일반 pointerup 때 입력 큐가 잘못 비워지지 않게 TouchPadOverlay 자체는 건드리지 않는다.

코드 검증/타입체크/린트/테스트/빌드/브라우저 QA 금지. 구현 완료 / 검증 대기와 worker_done. 후부키에 투척의 전체 실기 검수를 넘긴다.
