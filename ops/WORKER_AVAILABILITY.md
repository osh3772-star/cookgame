# 워커 가용성과 다음 배정

- 사용자 기준 시각: 2026-11-17 22:13:55 KST. Claude 사용량 리셋까지 2시간28분이라는 사용자 안내를 반영, 예상 리셋 2026-11-18 00:41:55 KST. 00:42 KST에 한 번 재배정 안내를 예약한다. 서비스 실제 한도 회복을 사전에 확정한 것은 아니다.
- Claude Opus `term_fa335b98-a444-40f0-910a-cef038eb99df`는 회전섬 작업 `ctx_05430498a895`에서 한도로 중단(outcome failed). 부분 코드 보존. 리셋 전 반복 재시도하지 않는다.
- 회전섬 컨트롤러·씬·시뮬레이션 연결은 Gemini, 앱의 셰프 이동·충돌 연결은 OpenCode가 이어받는다. Claude가 돌아오더라도 이 파일을 동시에 수정하지 않는다. 복귀 후 최신 배정표를 보고 독립적인 고난도 작업을 새로 배정한다.
- GitHub Copilot `term_52766665-0709-4264-b002-719d2156a323` 추가 사용 승인. 현재 Copilot Fusion/Standard 그대로 사용하며 간단한 수정 담당.
- 오디오·음악은 사용자 지시로 보류. 합성음 게임 연결 patch는 work/deferred/audio-integration.patch에 보존, 실제 게임 연결은 제거됨.
- Astra는 검수 결과 대기로 구현팀 전체를 멈추지 않는다. 검증은 후부키가 수행하고 구현은 독립 파일별 병렬 진행한다.

## OpenCode 실제 한도 도달 — 22:32~22:35 KST

- OpenCode 화면에서 `Free limit reached`, `Free usage exceeded`와 약 10시간35분 뒤 retry 안내를 실제 확인했다. context 27%는 계정 한도 비율이 아니며 사용량 95%를 추정하지 않았다.
- `ctx_5cd01ee7b1a0` assignment를 worker-stop으로 중단 기록했으나 unsupervised 프로세스는 그대로 남았다는 경고가 있었다. 이어 해당 CLI에 interrupt를 보내 종료 화면과 세션 재개 명령을 확인했다. 기존 세션 ID `ses_e16d29e8dffe3oiq3Go7Utl8Ou`를 보존한다. 자동 재시도/유료 전환/모델 교체는 하지 않는다.
- `Story16PlayableApp.ts` 변경분(64줄 추가/2줄 삭제)을 보존했고 `work/deferred/opencode-island-app-quota.patch`에 별도 저장했다. 성공 보고 없이 한도로 멈춘 것이므로 검수 완료로 보지 않는다.
- 회전섬 앱 연결의 남은 구현/인계는 Copilot으로 옮긴다. 셔틀 컨트롤러/씬은 Gemini가 계속 소유한다. OpenCode 복귀 때 같은 파일을 동시에 배정하지 않는다.
