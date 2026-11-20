# 결과 요약

- src/visual/input/TouchPadOverlay.ts: DiscreteInputCommand type-import, this.btnThrow append, commandQueue length=0/splice, dispose guard 추가.
- setThrowAvailability: target 버튼 enabled && targetModeEnabled 시에만 표시·활성, 비활성화 시 toggle_throw_target 큐 제거, throw는 disabled 시 제거. 결과서 4줄 이하.