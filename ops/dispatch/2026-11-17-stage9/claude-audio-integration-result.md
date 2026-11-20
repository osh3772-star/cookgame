# Claude Opus — 효과음 연결 (구현 완료 / 검증 대기)
- 변경: `Story16PlayableApp.ts`(앱 소유 KitchenAudioBus 1개, 첫 키/포인터 제스처에서 `unlock`, 큐 연결, 음소거 규칙, dispose 1회), `Story16HudOverlay.ts`(소리 켜짐/꺼짐 버튼, `setSoundEnabled`, 선택적 `onToggleMute`). 주방 컨트롤러는 바꾸지 않았다(앱에서 결과값으로 매핑). OpenCode `KitchenAudioBus.ts`는 수정하지 않았다.
- 큐(키 입력 1회당 최대 1회): Story Space는 배식 성공이면 `serve`, 성공한 집기·놓기·담기 등은 `pickup`, 작업대 앞 거부는 `reject`. Story C는 썰기·설거지 진행 시 `chop`. 주방 Space는 `served`→serve, 성공→pickup, 명시적 거부(rejected/serve_rejected/dispense_rejected/fuel_rejected/backpack_rejected)→reject. 주방 C는 썰기·설거지→chop, 기타 성공(소화·기계 선택·풀무)→pickup, 예외 거부→reject. 라운드 종료 시 `round_end`는 종료당 1회.
- 매 프레임·이동 소리는 없다. 같은 이벤트를 프레임마다 다시 재생하지 않는다(명령 처리 시점에만 호출).
- 볼륨 기본 0.25. 실제 음소거는 (사용자 끔 ∨ 일시정지 ∨ 탭 숨김)일 때이며, 창 blur 시 즉시 음소거하고 focus·재개 때 사용자 선택을 복원한다(일시정지 중이면 계속 음소거). 오디오 미지원·거부·생성 실패여도 플레이는 계속되고, HUD에 '소리: 지원 안 됨'으로 표시한다.
- 한계: 개발용 합성 효과음이며 원작 음원·원작 일치가 아니다. 소리 버튼은 Story HUD에만 있다(주방 모드는 HUD가 숨겨져 있으나 선택 상태는 공유). 테스트·타입 검사·빌드는 실행하지 않았다.
