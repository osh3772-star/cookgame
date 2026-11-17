# OMH: 실제 new Story24MineVisual() 경로의 GLB 반입 마무리

이전loader완료보고를받았지만현재생성자(asset?)는인자가있을때만_useAsset하며loadStory24MineShellAsset를호출하지않는다. 중앙scene는new Story24MineVisual()로생성한다. 이번에는이구체미연결부분을완성한다. 소유는Story24MineVisual.ts,Story24MineShellAssetLoader.ts,기존hermes-story24-asset-loader-result.md만. 중앙/controller/다른맵수정금지. 현재2파일은main미반영이며완료후Astra가commit/push한다. codeQA/타입검사/테스트/린트/빌드/브라우저실행금지.

- 생성자asset가있으면즉시사용,없으면실제로loadStory24MineShellAsset()를호출해resolve된clone을asset에보관하고_useAsset. reject/null이면기존절차적배경유지. 파일은main3121f29에실제존재: /assets/astra/story24-mine-shell-v1.glb,322740B.
- 생성자에서외부가group에장비를추가하기전에본인이만든절차적Mesh의Set을수집한다. 로드성공시이Set에있는것만숨긴다. 현재_useAsset가나중에group.children의모든Mesh를숨기는것은외부추가장비까지숨기므로이부분을바꾼다. 공개left/right/bridgeGroup자체는유지하고새asset.environment는Set에넣지않는다.
- 이미disposed라면늦게받은asset를dispose하고attach하지않는다. asset.dispose는공유캐시원본을파괴하지않는기존clone정책유지. 새timer/RAF없음.
- 현재getGlbLoadStatus/getGlbLoadError메서드에서호출하는함수가import에없으니loader의실제export에맞춰import한다. this.asset?:타입에는dispose에서null대신undefined를넣는다. 불필요한전체파일검토나검증실행은하지않는다.
- 결과서에제로인수자동로드가실제연결됐다고구현사실을짧게남기고본인프로토콜로worker_done. 실제게임표시/QA통과를주장하지않는다.
