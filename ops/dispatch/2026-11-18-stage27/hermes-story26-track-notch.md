# OMH: 2-6 회전판 남쪽 철로 틈 시각 반영

직전 visual 완료 보고 수신. 중앙 통합 담당 Claude가 공유 Layout에 STORY26_SOUTH_TRACK_NOTCH_DEV {minX:-0.7,maxX:0.7,minZ:2.45,maxZ:2.8} 추가. READY 관찰상 원판 남쪽 철로가 낭떠러지로 나가는 띠로, 걸을 수 있는 바닥이 아니다. Claude FloorGeometry는 이 틈을 제외한다. 네 소유 Story26MineVisual.ts/Story26MineGeometry.ts에서 이 띠에 고정 바닥 plane/solid를 그리지 않고 아래의 낭떠러지+철로로 보이게 반영한다. 새 틈 데이터는 Layout export를 import하고 복제하지 않는다. 원판 반경/역방향좌표 등 나머지 현재 합의 보존. 다른 소스 수정 금지.

QA/테스트/타입 검사/린트/빌드/브라우저 실행 금지. 결과 ops/dispatch/2026-11-18-stage27/hermes-story26-track-notch-result.md 4줄. 구현 완료 / 검증 대기. commit/push Astra. 이 작은 연결 수정 뒤 다음 3-1 성 배경 구현을 별도 배정할 예정이다.
