# 구현: 회전섬 조리 플레이 연결

사용자 최신 정정: 음악/효과음은 실제 영상 참고 후 나중에 진행. Astra가 직전 오디오연결 uncommitted 변경을 `work/deferred/audio-integration.patch`로 보관하고 app/HUD를 현재HEAD로복원했다. 다시 오디오를 연결하지 않는다. KitchenAudioBus 파일은 보류모듈로 남아있다. 목표는 원작전체, 이번에는 맵기믹을 실제조리플레이에연결한다.

독점 수정: `src/visual/kitchen/Kitchen34InteractiveScene.ts`, `Kitchen34PlayController.ts`, `FubukiVerificationPanel.ts`, 필요한 kitchen 레이아웃/코스정의 파일, `src/visual/story16/Story16PlayableApp.ts`, 필요한 새 `src/visual/levels/RotatingIslandCourse.ts` 도우미. Gemini/OMH/OpenCode의3개신규모듈과 기존1-6맵원본은수정금지. 결과서 `ops/dispatch/2026-11-17-stage9/claude-rotating-island-playable-result.md`10줄이내.

준비된분업API:
- `RotatingIslandVisual.ts` (Gemini 완료): root/rotatingRoot/fixedButtonAnchor, getStationAnchor('ingredient'|'plates'|'serve'|'pan'), setAngle, setButtonPressed, dispose. 반지름2.2u, 각anchor(±.85,.8,±.85), 버튼남쪽z3.1.
- `IslandRotationState.ts` (OMH 진행): constructor(turnSeconds,returnDelaySeconds|null), requestTurn():boolean, update(dt), getSnapshot():{angleRadians,phase:'idle'|'turning'|'waiting_return',halfTurns,progress}, reset().
- `IslandRiderTransport.ts` (OpenCode 완료): setRider(actorId,worldPose:{x,z,yaw},platformPose):boolean, removeRider, getWorldPoses(platformPose), clear; isInsideIslandDisk(...). Three+Y회전규약.

실제완료행동:
1. 새 개발코스 `course_dlc_rotating_pancakes`로 선택/URL진입 가능하게 한다. 표시명 '회전섬 팬케이크 · 개발 코스'. 기존에구현된팬케이크레시피·재료·혼합/팬공정만사용하며새원작레시피발명금지. 기본1-6/기존코스는유지.
2. 둥근섬의 4station anchor에 기존라이브러리의 재료공급/깨끗한접시/배식/팬실모델을연결한다. 조리에필요한추가혼합·준비·싱크공간은고정발판에둘수있으나 W21에서관찰된원작배치라고표기하지않는다. 복제장비모델새로만들기보다기존자산재사용.
3. 고정노란버튼근처에서 Space로 회전작동. 같은섬의작업대4개가함께180도돌고버튼발판은고정. 회전시간/복귀대기는개발설정값으로명시(원작실측미확정). 스무스회전과 선택적자동복귀를연결한다. 회전중재입력은거부, 상태안내짧게표시.
4. 장비의음식/용기/접시시각물은해당station을따라간다. 근접판정/작업대좌표/충돌체도실제회전후위치와함께갱신. 모양만돌고기존좌표에상호작용이남지않게한다.
5. 회전섬위의두셰프는 rider capture/변환으로발판을따라위치·방향이운반된다. 고정발판셰프는움직이지않음. 원형섬+고정발판의이동가능영역을일관되게제한한다. 이번범위에물낙사/원작낙사시간은추가하지않는다.
6. 재료→필요준비/혼합→팬조리→접시→배식까지기존엔진으로진행가능하게한다. 단순회전관람씬으로끝내지않는다. 코스변경/리셋/일시정지/해제에상태·라이더·씬자원정리. 기존dt루프만사용.

참고: `work/references/surf33-w21/README.md`와PNG. 한섬의시안이며전체Surf3-3정본아님. 전체Surf3-3완성/원작일치/QA통과로보고하지않는다. 본편45레벨 카탈로그에가짜Surf완료등록금지. 후부키원본파일수정금지.

읽고구현하되 테스트/타입체크/빌드/브라우저QA/코드검증루프는하지않는다. 수락잠금/index.html/src/main.ts/AssetStore.ts/contracts-bridge.ts/KitchenFxSystem.ts/SceneHost.ts/고정3파일/원장보호. commit/push Astra. 구현완료/검증대기와실제파일·한계만짧게보고worker_done.
