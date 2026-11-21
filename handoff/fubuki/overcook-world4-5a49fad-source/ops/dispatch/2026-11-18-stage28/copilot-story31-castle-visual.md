# Copilot: Story 3-1 성 주방 visual와 배경 asset loader

준비 시간 HUD 완료 수신. 새 단독 소유 src/visual/levels/Story31CastleVisual.ts, Story31CastleAssetLoader.ts 및 필요 순수 geometry 보조파일, 결과 stage28/copilot-story31-castle-visual-result.md. 기존 UI 파일 소유는 놓고 더 수정하지 않는다. OMH는 2-6 틈 수정 중이므로 이 3-1 visual은 네가 맡는다. Claude가 중앙 연결, Gemini가 Course/Layout 최종자료 반영. 테스트·타입 검사·린트·빌드·브라우저 QA 금지. commit/push Astra.

원본 https://www.youtube.com/watch?v=fZiXZrCJRAQ / C:/Users/eric5/.aside/u/0/sessions/2026-11-18_UETYe2M8TiTbSHkl/artifacts/overcooked2_story_3-1/README.md 및02/06/07 PNG. 실제 코스로 사용 가능한 바닥·계단·이동 도마바의 몸통을 만든다. 큰 주방 Y0, 상층서비스 Y0.7, 계단은 x[-1.4,0],z[-1.4,0],남Y0→북Y0.7. 고정 타일 바닥/계단은 움직이지 않으며 3도마 바만 X 이동. 실제 Layout을 import하여 바닥과돌계단 위치 공유. 북쪽오른쪽 바닥은 z.7부터 시작하는 floor slab 후속 반영 중이므로 그 뒤 z0~.7을 걸을수있는바닥처럼 그리지 않는다.

필수 API: new Story31CastleVisual(); public root, mainKitchenGroup, serviceKitchenGroup, stairsGroup, boardBankGroup; setBoardBankX(worldX:number); setAtmosphereTime(simSeconds:number); dispose(). 고정3그룹은원점transform이고 geometry/station은 절대 world좌표와Y높이. boardBankGroup만position.x=currentboardcenterX,자식x=0/local이며 z는공유world z그대로. body크기.7x2.1,중심z는Layout STORY31_BOARD_SLIDE_DEV.zCenter(최종2.45), 바닥Y0. 상판/도마/음식은scene station이만드니중복생성금지. 희미한푸른마법광채를바아래에만, 타이머/RAF/자율이동없음. 모델/외부자식은visual이dispose하지말것.

바닥 타일은넓은면+가벼운줄눈, 계단은DEV4treads. 왼쪽상층과아래주방사이주방바닥을새로메우지말고공유slabs만사용. 벽/식당은비보행배경.

Astra가 Blender로 배경만 별도 작성 중. Project b646da93-29ef-481f-8d75-32515c3fdded, root S31_CastleBackdrop, export runtime planned public/assets/astra/story31-castle-backdrop-v1.glb. game world좌표로 이미저장되며GLB Y-up, root 원점 유지/추가90도회전·자동recenter·fit금지. Blender게임바닥/계단/장비/이동바는미포함, 따라서GLB성공때도네바닥/계단/board몸통을숨기지않는다. 카메라/조명/REF_PlayArea_EXCLUDE는import금지하고이namedroot만분리해붙인다. 0argconstructor에서GLB비동기자동로드, 실패시가벼운성벽/창/식당fallback유지. 성공시네가만든fallback장식mesh set만숨기거나dispose. 외부station/root모든mesh traversehide금지. late-load-after-dispose와코스전환처리. Story24MineShellAssetLoader의실제API읽고관련패턴재사용,새로추측한import금지.

게임엔진/scene/controller/Course/Layout/기존맵/보호파일수정금지. 최종asset내려받는동안 독립geometry와loader연결먼저작성. 실제완료파일/API/미검수사항만보고.
