스토리 3-1에만 첫 배식까지 타이머 대기 동작을 연결했습니다. 원본 관찰상 최초 배식 시점까지 03:30, 이후 감소가 확인됐지만 정확한 프레임 트리거는 미측정입니다.
스냅샷에 하위 호환 가능한 `isPreparing?`를 추가하고, 준비 중 타이머 아래에 `첫 배식까지 준비 시간`을 표시하며 전환·재시도·종료 시 숨깁니다.
변경 파일: `src/visual/campaign/KitchenCampaignRound.ts`, `src/visual/campaign/KitchenCampaignHud.ts`, 이 결과서.
구현 완료 / 검증 대기. 요청에 따라 테스트·타입검사·린트·빌드·브라우저 QA는 미실행.
