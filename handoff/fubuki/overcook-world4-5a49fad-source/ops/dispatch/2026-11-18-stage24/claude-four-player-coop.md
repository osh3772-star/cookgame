# 고난도 구현: 로컬 협동 3~4인 확장

2인협동+2-2를38758e7로main반영했다. 다음단계는원작전체의4인협동범위를구현하는것이다. 네트워크는이번범위밖. 현재 players=2 solo/coop와동시작업을보존하고players=3,4를실제배우·입력·충돌·작업까지연결한다. 결과서 ops/dispatch/2026-11-18-stage24/claude-four-player-coop-result.md(10줄).

소유: LocalCoopInputRouter.ts, LocalCoopJoinOverlay.ts, Story16PlayableApp.ts, Story16StateEngine.ts, 필요한ChefDashState/MovementController/입력보조신규모듈. GamepadHelpOverlay/TouchPadOverlay는필요최소범위. **Kitchen34PlayController.ts/InteractiveScene.ts는Gemini의2-3구현중소유. 읽기만가능. Astra가Gemini완료후소유권을넘기면해당파일의3/4배우확장마무리.** 그동안새슬롯/입력/앱/원래1-6엔진확장을진행하고API요구를짧게알린다. maps/visual/asset/캠페인/런처/CoopLaunchOptions/Blender금지. Copilot이런처의players=1/2/3/4정규화와메뉴를담당. commit/push Astra.

- 모드명시players=2,3,4만그인원,그외solo. 장치모드는키보드(+터치)P1+padN-1개또는padN개. 연결된장치index를중복할당하지않고slotstable/hotplugneutral/reconnectheldguard 유지. 장치부족시이미연결된플레이어는계속,미연결배우는정지/상태안내,입력도둑질금지. browserpadarray의null holes/장치순서처리.
- chef_1..chef_4를모드인원만큼실제state/sockets/root/visual/dash/workhold/input로만들고두명상수·튜플제약을배우목록기반으로일반화. solo는기존두셰프전환동작유지. 2인은현재구현그대로. 3/4인에비활성유령손·기본actor가중복tick되지않음.
- 원래1-6와공통코스둘다프레임당simulationtick1회. 각셰프actor context/actions/locomotion/events/hold를독립처리. 소화기·벨로즈·도마·씻기소유를보존. 다른플레이어가pause/menu를눌러도전체명령이두번실행되지않음.
- 초기스폰은원작3/4정확좌표미측정이므로개발값. 기존맵별P1/P2스폰근처의실제로walkable하고station/다른chef와겹치지않는위치로P3/P4배치하는결정적bounded검색. 기계적으로같은좌표복제/허공스폰금지. 좌우분리주방은인원을양쪽에분배(기존P1/P2기반교대)하고원래1-6phases/2-1뗏목/2-2/2-3이동경로와bounds보존.
- n명pairwisebodycollision과movingplatformriderpose/WORLD재료/카메라경계가등록배우전체를대상으로함. 메인컨트롤러의기존CHEF_IDS2를그냥4고정만해solo숨은actors를생성하지않고active roster를구성하거나동등한안전한구조로구현.
- 참가안내는실제요청인원/연결상태/조작을표시. 기존HUD선택chef관찰유지가능하되협동배우의색/번호표시가필요하면기존애셋톤을최소한조정. CSS/디자인시스템재설계불필요. 결과/저장/별점개발정책변경금지.
- players/quality쿼리는retry/메뉴/모드전환에유지. dispose/retry코스전환시모든slot자원/입력상태해제. 기존SceneHost/frameowner에서진행,새RAF/timer/오디오금지.

보호파일/잠금은AGENTS.md및이전claude-local-coop.md동일. 코드검증/타입체크/테스트/린트/빌드/브라우저QA금지. 구현완료/검증대기. 테스트용코드만추가하고실제게임연결을미루지않는다. 중앙소유인계가필요하면구체API와독립구현진행상태를알리고작업을이어간다.
