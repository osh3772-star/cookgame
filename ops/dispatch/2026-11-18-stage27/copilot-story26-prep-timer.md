# Copilot: Story 2-6 첫 배식 전 준비 시간 구현

2-6 Course/Layout 작성 완료 수신했다. 이 두 파일의 소유는 이제 Claude Opus에게 인계, 더 수정하지 않는다. 새 단독 소유 src/visual/campaign/KitchenCampaignRound.ts 와 결과 ops/dispatch/2026-11-18-stage27/copilot-story26-prep-timer-result.md. 기존 2-6 진입 변경은 미커밋 상태이므로 보존한다. 다른 캠페인/UI/scene/controller/engine 수정 금지. 테스트·타입 검사·린트·빌드·브라우저 QA 금지. 커밋/푸시 Astra.

원작 https://www.youtube.com/watch?v=XSjsnQftyxQ, 자료 C:/Users/eric5/.aside/u/0/sessions/2026-11-18_Oq3TOV2ziuOM8sCb/artifacts/overcooked2_story_2-6/README.md. READY 이후 실제 조리가 진행되지만 첫 배식(46.263초)까지 화면 시계 4:00이 유지되고 그 뒤 시간이 감소한다. 이 관찰에 맞춰 2-6 라운드만 첫 성공 배식 전 준비 시간 기능을 실제 구현한다. 모든 맵에 적용하지 않는다.

KitchenCampaignRoundConfig에 선택적 startTimerOnFirstServe boolean(기본 false). 2-6 config에서만 true. start()는 기존 PLAYING으로 진입하고 prep 동안에도 advance(dt)는 양의 전체 유효 dt를 반환하여 셰프/회전/요리 시뮬레이션은 정상 동작하지만 remainingSeconds는 줄지 않는다. captureSimulation에서 해당 라운드의 새 OrderServed 이벤트를 처음 수신한 뒤 다음 advance부터 카운트다운한다. 원본 시간의 프레임 단위 완전 일치라 주장하지 않는다. 첫 배식이 아닌 OrderTimedOut/잘못된 요리는 타이머를 시작하지 않는다. 사건 커서와 reset은 재시도 준비 상태를 정확히 초기화. 기존 duration clamp, ENDED 순서, 점수 수집 및 2-5 이하 기존 시간 동작을 보존한다. 신규 snapshot 필드는 필요하면 optional 또는 후방호환 기본값으로 노출하되 기존 소비자 변경을 요구하지 말 것.

구현 자체와 짧은 결과만 제출. 검증 대기 표시. Claude의 중앙 시뮬레이션은 기존 advance 반환값을 쓰므로 별도 App 수정 없이 동작하도록 작성한다. 의미 있는 인터페이스 충돌이 있으면 Astra에 바로 알려라.
