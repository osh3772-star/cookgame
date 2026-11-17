# 구현: Story 2-3 후보와 1~4인 모드 메뉴

2인협동진입까지38758e7main통합. 소유 CampaignLevelCatalog.ts, KitchenCampaignRound.ts, CampaignSelectApp.ts, CoopLaunchOptions.ts, public/prototype.html, 결과서 ops/dispatch/2026-11-18-stage24/copilot-story23-and-player-menu-result.md(7줄). 앱/입력/engine/controller/scene/visual은다른워커소유로금지. commit/push Astra.

course_story_2_3_shuttle_pasta를story-2-3candidate로연결. 이름 스토리 2-3 · 움직이는 전달 바구니. 기존미리플레이card추가, 210초timingSource development, 원본READY03:30(https://www.youtube.com/watch?v=Dv0ZsWfSX2c). starsnull/completedfalse/저장재시작정책유지. 이번Gemini/OMH맵과함께반영예정.

Claude가3~4인동시협동을확장중. 기존CoopLaunchOptions의공개API이름을유지하며players는1|2|3|4로확장, query2/3/4만해당인원,나머지solo. 실제런처와캠페인에기존동일패턴의3인/4인버튼추가하고label/aria-pressed/키보드이동/포커스/quality유지. 안내는키보드+나머지인원게임패드또는인원수만큼게임패드. 4초과/온라인표시금지. 모든관련links가현재players를보존,solo는필요없는query제거. 기존전역storage schema나진척을수정하지않는다.

Claude앱완료전3/4인작동을주장하지않고완료목록만보고. 현DOM에최소추가이며템플릿/컴포넌트라이브러리재설계,새dependency설치,새RAF/timer금지. 검증/타입체크/테스트/린트/빌드/브라우저QA금지. 구현완료/검증대기및worker_done.
