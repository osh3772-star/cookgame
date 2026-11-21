# 구현: 캠페인 선택 키보드 이동

2-2 진입 완료 보고 수신. 소유 src/visual/campaign/CampaignSelectApp.ts와 필요 시 새 CampaignKeyboardNavigation.ts, 결과서 ops/dispatch/2026-11-18-stage23/copilot-campaign-keyboard-result.md(5줄 이하). catalog/round/prototype와 앱/패드 입력/scene/controller는 더 수정하지 않는다. commit/push Astra. 기존 2-2 진입 파일은 Astra가 맵과 함께 통합할 예정.

현재 캠페인 선택 화면은 키보드 이벤트 기반 메뉴 이동이 없다. 기존 mount/dispose, 펼침 그룹 summary, 가능한 launch 링크/품질 버튼/돌아가기 링크 DOM을 유지하며 방향키·Home/End로 보이는 활성화 가능한 항목을 이동하고 Enter/Space로 해당 항목을 실행/펼침한다. 기존 Tab/Shift+Tab, 마우스/터치 및 브라우저 기본 링크 수정키(Ctrl/Meta/Alt) 동작 보존. 닫힌 details 내부나 disabled/planned launch 불가 항목을 포커스 대상으로 삼지 않는다. 현재 포커스를 기준으로 이동하고 rerender/refresh로 노드가 교체되면 안전한 근처 대상으로 복원한다. 품질 변경이 포커스를 body로 잃지 않게 한다. 입력창/외부DOM 이벤트는 가로채지 않으며 붙인 listener는 dispose 때 해제한다.

이 작업은 기존 DOM의 이벤트 연결이며 UI 재설계·컴포넌트 전환·스타일 변경·새 dependency 설치는 하지 않는다. 새 RAF/timer도 불필요하다. Astra가 Astryx useListFocus/useTreeFocus 검색에서 확인한 원칙(visible only/Home-End/Arrow expand-collapse/native Enter와 Space)은 참고하되 React 전환은 하지 않는다. 테스트/타입체크/린트/빌드/브라우저 QA 금지. 구현 완료 / 검증 대기 및 worker_done.
