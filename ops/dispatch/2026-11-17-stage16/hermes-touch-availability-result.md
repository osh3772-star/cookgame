# 결과 요약

- src/visual/input/TouchPadOverlay.ts: setThrowAvailability(enabled, targetModeEnabled) 추가.
- enabled=false: throw 버튼 display:none + disabled, 큐에서 throw/toggle_throw_target 제거, 나머지 명령 보존.
- targetBtn은 targetModeEnabled=true 시에만 표시/활성, disabled pointerdown은 명령 미추가. 생성자 기본 표시 상태 유지, setThrowTargetLabel은 문구만 변경. 결과서 4줄 이하.