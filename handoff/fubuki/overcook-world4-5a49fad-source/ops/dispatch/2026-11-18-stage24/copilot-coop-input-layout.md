# 구현: 협동 입력 방식 선택

최근 스테이지 위치 복원 완료 보고 수신. 다음 소유 CoopLaunchOptions.ts, CampaignSelectApp.ts, public/prototype.html, 결과서 ops/dispatch/2026-11-18-stage24/copilot-coop-input-layout-result.md(6줄). 앱/실제입력라우터/controller/scene/engine 금지. commit/push Astra.

LocalCoopInputRouter.ts의 실제 계약은 players=2|3|4, coop=pads일 때 게임패드만 사용하는 pad_pad 구성, 그 외 keyboard_pad다. 현재 메뉴에는 인원만 선택할 수 있고 입력 구성 선택이 없어 게임패드만으로 P1을 조작하는 경로가 드러나지 않는다. 런처/캠페인에 기존 버튼 그룹 패턴으로 '키보드 + 패드'와 '게임패드만' 선택을 추가한다. 새 UI 프레임워크/템플릿/의존성 설치는 하지 않는다.

공개 CampaignLaunchOptions에는 기본값이 있는 입력 방식 옵션을 추가하고 기존 소비자가 빠뜨려도 keyboard_pad로 동작하도록 한다. read는 coop=pads만 pad_pad로 인정. 지원 내부 launch/back/캠페인 링크에 선택을 전달, hash/quality/players 유지. keyboard mode면 불필요한 coop query 제거, solo면 coop와players를 제거. 외부URL은 수정하지 않는다. 현재 선택 aria-pressed, 키보드 포커스, 재렌더/최근 스테이지 복원 보존. solo에서 입력 구성은 비활성 또는 숨김으로 의미를 명확히 하되 협동으로 돌아왔을 때 사용자가 고른 구성을 유지해도 된다. localStorage 진행 schema는 건드리지 않는다.

도움말: 키보드+패드는 P1키보드와 나머지 인원수 패드, 게임패드만은 P1포함 인원수만큼 패드. 실제 장치 연결을 브라우저QA로 확인하지 않는다. 옵션 전환만으로 기기 설치/인증/결제 등은 하지 않는다. 기존 1~4인 메뉴와 현재2-3 후보 변경을 덮어쓰지 않는다.

코드 검증/타입체크/테스트/린트/빌드/브라우저QA 금지. 구현 완료 / 검증 대기 및 worker_done. 이전 완료 작업도 최종 파일 목록에 포함해 Astra가 전체 완료본을 통합할 수 있게 한다.
