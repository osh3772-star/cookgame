# 구현: 협동 셰프 번호·색상 표시

Story23SkyVisual 완료 보고 수신. 다음 소유 새 src/visual/input/ChefPlayerBadge.ts, 결과서 ops/dispatch/2026-11-18-stage24/hermes-coop-player-badge-result.md(5줄). 기존 앱/입력라우터/scene/controller/맵/visual파일은 수정하지 않는다. commit/push Astra. Claude가 소비 앱 연결을 맡는다.

실제4인협동에서 같은 chef 모델을 구분할 작은 Three.js 표시를 만든다. API new ChefPlayerBadge(playerNumber:1|2|3|4, options?:{headHeight?:number}), public readonly root:THREE.Group, setVisible(visible:boolean):void, dispose():void. root는 chef actorRoot에 붙일 local그룹, y0발밑을 원점. 번호 P1/P2/P3/P4를 CanvasTexture+Sprite로 headHeight 기본1.55에 표시(최종높이는 앱에서 override가능). 배경/외곽선 대비를 확보하고 플레이어색 blue/red/green/yellow를 일관되게 적용. ground ring은 발밑y.015 radius .34/.39 정도의작은개발값, 텍스트sprite와함께같은색을사용. 색만으로구별하지말고숫자표시필수.

자체RAF/timer/카메라/renderer/DOM event 금지. Sprite의 기본billboard사용. 움직임·점프·platform은부모 actorRoot를따름. 기존 selected-chef ring을삭제하거나수정하지않고 새badge는coop에서만 앱이생성/표시한다. 부모scale따른개발크기조정은Claude가실제chef높이를보고결정. Canvas가없거나context생성실패시 번호texture실패때문에게임전체를깨지말고작은컬러ring fallback유지. 공유리소스가있으면double-dispose피하고 반복dispose안전. 업무범위는작은표시제작이며기존UI재설계없음.

검증/타입체크/테스트/린트/빌드/브라우저QA금지. 구현완료/검증대기 및 worker_done. 미확정픽셀/치수/접촉은후부키.
