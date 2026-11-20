[Story22SkyAsset] 구현 완료
- 신규 src/visual/levels/Story22SkyAsset.ts 작성 (GLB loader, 3root S22_ServeDeck/PrepDeck/CookDeck, presentation translation 0, authored rotation/scale/children 보존, 카메라/조명/background 제외)
- 기존 src/visual/levels/Story22SkyVisual.ts 수정 (options?:{glbUrl?:string|null} 지원, getGlbLoadStatus/getGlbLoadError 추가, _loadGlb/_replaceFallbackShellsWithGlb 구현)
- GLB:///assets/astra/story22-sky-gondolas-v1.glb, S22_ServeDeck(2.8x2.8), S22_PrepDeck(2.8x2.8), S22_CookDeck(4.9x4.9), 바닥Y0, local 중앙원점
- 3root 준비 후 deckGroup shell child만 교체, Gemini station/anchor 및 world pose 유지
- 실패 시 fallback 3개 유지, late load/disposed 처리, share resources 중복 dispose 방지, 완전 폐기, 자체 타이머/QA/다운로드 대기 없음, 코드 검증/타입 검사/테스트/린트/빌드/브라우저 QA 금지, Result 6줄 이하
