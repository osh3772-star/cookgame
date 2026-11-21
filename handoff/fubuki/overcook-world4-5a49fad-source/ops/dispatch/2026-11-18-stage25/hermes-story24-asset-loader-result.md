[Story24MineShellAssetLoader] 구현 완료
- 신규 src:visual:levels:Story24MineShellAssetLoader.ts 작성 (loadStory24MineShellAsset, getGlbLoadStatus, getGlbLoadError)
- 기존 Story22SkyAssetLoader 캐시/clone/dispose 패턴 참조, GLB에서 S24_MineEnvironment 루트만 추출, CAM_main/LGT_*/PREVIEW_* 제거, 추가90도회전/크기조정 없음
- floor Y0 유지 (left x=-2.8/right x=2.8/bridge (0,2.8)2.1x.7), 공개 leftLedgeGroup/rightLedgeGroup/bridgeGroup 외부 장비 parent로 유지 가능, GLB 실패 시 절차적 배경 그대로 보이며 플레이 차단 없음
- Story24MineVisual.ts: new Story24MineVisual() (no asset) now auto-loads GLB via loadStory24MineShellAsset() on construction; on resolve, resolved clone is stored and _useAsset hides only collected procedural meshes (leftLedgeGroup/rightLedgeGroup/bridgeGroup kept visible, asset.environment never hidden). GLB 실패 시 절차적 배경 유지.
