# 구현: 주문 카드의 재료와 조리 순서

HUD/감점 기록 완료 보고 수신. 소유: `src/visual/campaign/KitchenCampaignHud.ts`, 새 `KitchenRecipeTicketGuide.ts`, 결과서 `ops/dispatch/2026-11-17-stage19/copilot-recipe-ticket-guide-result.md` 6줄 이하만. 기존controller/scene/앱/맵/simulation/OMH상태파일수정금지. commit/push Astra.

원작1-1/1-2 주문티켓에는재료가표시되어있다. 현재한국어레시피이름만있어조리방법을알기어려우므로기존카드에실제recipe food-tree에서얻은재료와조리순서를연결한다. 기존카드스타일/ID별DOM재사용/기한막대는유지.

- buildBaseCatalog()의Recipe.food를한번만해석하고recipeId별캐시. ingredientId→한국어는기존kitchen-catalog-data 또는 label helper를재사용(읽기허용,원본수정금지). 없는레시피는이름fallback, 추정조리법생성금지.
- 각카드에재료한국어칩을간결하게표시, 중복재료는개수표시. 지금단계의별도이미지생성/외부이미지핫링크없음. recipeId/tick/내부상태명은화면에노출하지않는다.
- 작게 `조리법` 버튼/접힘영역을추가해실제food tree에맞춘설명을표시한다. ingredient.prepared는썰기, process는boil삶기/pan굽기/deep_fry튀기기/mix혼합/bake오븐/steam찌기/grill그릴/blend갈기. group assembly/mixture의대상과순서를보존한다. 예:생선초밥은생선썰기·쌀삶기·김은그대로→접시에조합; 토마토파스타는토마토썰기후팬조리와면삶기를구분. 전체모든재료를삶는것처럼단순전역operation나열금지. 필요하면들여쓰기짧은한국어식으로트리를표현한다.
- 조리법열기/닫기가게임Space/C/이동입력을발행하지않게하고기존pointer-events정책안에서버튼만클릭가능하게한다. 펼침은카드하나만, 다른주문열기/주문소멸/코스전환때정리. 키보드접근가능, 크고긴화면가림은피한다. 생성/DOM변경은정의/주문/펼침상태변경때만, 매tick새조리법생성없음.
- vessel plate/cup/mug/tray도한국어로안내. 음식트리를실제플레이상태로오인해서현재완료단계/합격으로표시하지않는다.

코드검증/타입체크/테스트/린트/빌드/브라우저QA/리뷰루프금지. 새타이머/RAF/패키지/오디오없음. 구현완료/검증대기+이번Task worker_done. 결과서에는후부키확인포인트만짧게.
