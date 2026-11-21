# 워커 가용성과 다음 배정

- 사용자 기준 시각: 2026-11-17 22:13:55 KST. Claude 사용량 리셋까지 2시간28분이라는 사용자 안내를 반영, 예상 리셋 2026-11-18 00:41:55 KST. 00:42 KST에 한 번 재배정 안내를 예약한다. 서비스 실제 한도 회복을 사전에 확정한 것은 아니다.
- Claude Opus `term_fa335b98-a444-40f0-910a-cef038eb99df`는 회전섬 작업 `ctx_05430498a895`에서 한도로 중단(outcome failed). 부분 코드 보존. 리셋 전 반복 재시도하지 않는다.
- 회전섬 컨트롤러·씬·시뮬레이션 연결은 Gemini, 앱의 셰프 이동·충돌 연결은 OpenCode가 이어받는다. Claude가 돌아오더라도 이 파일을 동시에 수정하지 않는다. 복귀 후 최신 배정표를 보고 독립적인 고난도 작업을 새로 배정한다.
- GitHub Copilot `term_52766665-0709-4264-b002-719d2156a323` 추가 사용 승인. 현재 Copilot Fusion/Standard 그대로 사용하며 간단한 수정 담당.
- 오디오·음악은 사용자 지시로 보류. 합성음 게임 연결 patch는 work/deferred/audio-integration.patch에 보존, 실제 게임 연결은 제거됨.
- Astra는 검수 결과 대기로 구현팀 전체를 멈추지 않는다. 검증은 후부키가 수행하고 구현은 독립 파일별 병렬 진행한다.

## 2026-11-18 00:43 KST Claude 새 배정

- 예정 리셋 시각 이후 기존 Claude 터미널에 새 task_9f427c894e59 / ctx_d70467f6a648를 배정했다. 실제 터미널에서 새 지시 처리와 shell 작업을 관찰했지만 전체 사용량 리셋 여부/잔량은 확인하지 않았다.
- 작업서: ops/dispatch/2026-11-18-stage23/claude-local-coop.md. 두 셰프 동시 로컬 협동 입력·작업 상태 구현. 앱/입력 계층을 먼저 소유한다.
- Gemini ctx_d5597e7bdbd5의 2-2 controller/scene 구현 완료 후 Astra가 해당 두 파일의 소유권을 Claude에 넘긴다. 그 전 Claude는 중앙 파일을 읽을 수 있지만 수정하지 않는다. OMH ctx_7837dbe95610은 2-2 visual, Copilot ctx_0eda74325ebb는 캠페인 키보드 이벤트를 소유한다.
- 일회성 예약의 이전 failed dispatch에 대한 준비 메시지는 consumer_fenced로 거절됐으나 Astra의 위 새 task dispatch는 성공했다. 이전 회전섬 dispatch를 다시 실행하거나 예약을 추가하지 않는다.

## OpenCode 실제 한도 도달 — 22:32~22:35 KST

- OpenCode 화면에서 `Free limit reached`, `Free usage exceeded`와 약 10시간35분 뒤 retry 안내를 실제 확인했다. context 27%는 계정 한도 비율이 아니며 사용량 95%를 추정하지 않았다.
- `ctx_5cd01ee7b1a0` assignment를 worker-stop으로 중단 기록했으나 unsupervised 프로세스는 그대로 남았다는 경고가 있었다. 이어 해당 CLI에 interrupt를 보내 종료 화면과 세션 재개 명령을 확인했다. 기존 세션 ID `ses_e16d29e8dffe3oiq3Go7Utl8Ou`를 보존한다. 자동 재시도/유료 전환/모델 교체는 하지 않는다.
- `Story16PlayableApp.ts` 변경분(64줄 추가/2줄 삭제)을 보존했고 `work/deferred/opencode-island-app-quota.patch`에 별도 저장했다. 성공 보고 없이 한도로 멈춘 것이므로 검수 완료로 보지 않는다.
- 회전섬 앱 연결의 남은 구현/인계는 Copilot으로 옮긴다. 셔틀 컨트롤러/씬은 Gemini가 계속 소유한다. OpenCode 복귀 때 같은 파일을 동시에 배정하지 않는다.

## 2026-11-20 워커 금지 명령

- 구현 워커는 `git add` / `git commit` / `git push` / `git checkout` / `git reset` / `git stash`를 실행하지 않는다. 파일 수정과 보고 메시지만 담당한다.
- 이유: 같은 워킹 트리에서 여러 워커가 병렬로 편집하므로, 워커가 커밋하면 다른 워커의 미완성 변경이 섞이거나 되돌려진다. 2026-11-20 Gemini 워커가 배정 범위 밖 4개 파일을 포함해 커밋·푸시(ca3152c)한 사례가 있었다. 내용은 유효했으나 절차 위반이다.
- 통합·커밋·main 반영은 Astra만 수행한다. 각 작업서에도 같은 문구를 넣는다.
- 워커가 커밋한 사실을 발견하면 내용을 검토한 뒤 유지 여부를 판단하고, 같은 워커에게 금지 규칙을 재통지한다.
