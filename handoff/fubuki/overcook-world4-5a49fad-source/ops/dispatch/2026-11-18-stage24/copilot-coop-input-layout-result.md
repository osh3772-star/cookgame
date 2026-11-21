변경: `src/visual/campaign/CoopLaunchOptions.ts`, `src/visual/campaign/CampaignSelectApp.ts`, `public/prototype.html`.
`CampaignLaunchOptions.inputLayout`은 생략 시 `keyboard_pad`; URL의 `coop=pads`만 `pad_pad`로 읽습니다.
두 메뉴에 입력 방식 선택을 추가하고 solo에서는 비활성화; 인원수·품질·hash·포커스 상태를 유지합니다.
`keyboard_pad`와 solo는 불필요한 `coop` query를 제거하며, solo는 `players`도 제거합니다.
이전 완료 변경 유지: `src/visual/campaign/CampaignLevelCatalog.ts`, `src/visual/campaign/KitchenCampaignRound.ts`, `ops/dispatch/2026-11-18-stage24/copilot-story23-and-player-menu-result.md`, `ops/dispatch/2026-11-18-stage24/copilot-campaign-return-focus-result.md`.
구현 완료 / 검증 대기; 입력 장치 QA와 코드 검증은 요청에 따라 미실행.
