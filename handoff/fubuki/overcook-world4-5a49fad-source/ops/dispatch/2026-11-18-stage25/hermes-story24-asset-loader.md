# OMH: Story 2-4 광산 GLB 런타임 연결

배경 완료본 main1c90832, 코스데이터4ee3d29. Astra가 새 Blender 프로젝트에서 광산 정적 셸을 제작 중이다. 소유: src/visual/levels/Story24MineVisual.ts, 새 Story24MineShellAssetLoader.ts, 결과서 ops/dispatch/2026-11-18-stage25/hermes-story24-asset-loader-result.md(6줄). controller/scene/app/course/sharedLayout/캠페인/보호파일은 수정 금지. Claude는 기존 공개API로 중앙 연결 중이므로 API를 바꾸지 않는다.

GLB 예정 경로 /assets/astra/story24-mine-shell-v1.glb. GLB에 S24_MineEnvironment 이름의 루트가 있고 원점(0,0,0), Y-up 내보내기 상태의 world geometry가 모든 장식 셸을 포함한다. 이 루트만 clone해서 사용하고 CAM_main/LGT_*/PREVIEW_*는 가져오지 않는다. Blender Z-up→GLB Y-up 변환은 exporter에서 이미 되므로 추가90도 회전 금지. 모델은 world X/Z에 맞춰져 있어 임의 center/scale 조정 금지. 왼쪽x-2.8 오른쪽x2.8 바닥각3.5x6.3, 연결다리(0,2.8)2.1x.7, 바닥Y0. 정확 치수는공유Layout과같은DEV. 장비/조리대/셰프는GLB에없다.

기존 Story22SkyAssetLoader 등 캐시/clone/dispose 패턴을 최소한 참조해 구현한다. GLB가 아직없거나실패하면기존절차적배경이그대로보이며플레이를막지않는다. 성공해서실제루트를받은뒤에만절차적중복메시를숨기거나분리한다. 공개 leftLedgeGroup/rightLedgeGroup/bridgeGroup 자체는외부장비parent로쓰일수있으니그룹전체를숨겨외부추가자식까지감추지않는다. 본인이생성한절차적메시/배경만안전하게대체. 기존정적light/분위기연결은적정수준유지하되GLB에서previewlight를추가해중복발광시키지않는다.

한씬의dispose가공유캐시의원본geometry/material을파괴하지않게기존소유정책을따르고,지연된로드가dispose뒤에attach되지않도록한다. 반복코스진입에서도renderer/RAF/timer새로만들지않는다. 실제파일은Astra가완료후넣는다. loader구현과그연결까지지금마치고보고. 테스트/타입검사/빌드/린트/브라우저QA금지. 구현완료/검증대기.
