# 후부키 전달 지시 — Stage 5

2026-11-17 · 사용자 → GPT DOTS AI 후부키

## 역할과 전달 방식

전체 총괄은 Astra다. 후부키는 Orca 밖에서 에셋 제작·검수팀을 독립 운영하고 Muse·Meta·Pickle을 직접 지휘한다. Claude와 후부키는 동급이다. Muse·Meta는 코드 검수, Pickle은 이미지 검수를 맡는다.

환경은 H255 미니 PC 단독이다. 공유 자료는 Google Drive를 사용한다. 현재 프로젝트 작업 경로는 `C:/Users/eric5/OneDrive/Desktop/오버쿡`이며, 실행 중인 폴더는 이동하지 않았다.

Astra와 구현 워커는 치명적인 문제 예방에 필요한 예외 외에는 코드 검증을 하지 않는다. 후부키 팀이 검증을 전담한다. Astra와 DOTS AI 후부키 사이에는 직접 명령 통로가 연결되어 있지 않으므로 사용자가 지시와 결과를 전달한다.

## 현재 작업

- Claude: Stage 5 통합, 풀무·열원, 컵/그릴 랙 연결, OMH 변경을 이어받은 연속 입력 상태 보완까지 구현 완료. 모두 검증 대기.
- Gemini: DLC 로더·용기 자산·바람 FX 모듈과 실제 풀무 노즐 연결 구현 완료. 검증 대기.
- Hermes + OMH: 입력 API·앱 프레임 전달을 구현했고, Opus가 소지 조건·지속 갱신·중단·단발 호환을 보완했다. 최종 구현 기준은 Opus 결과서다.
- OpenCode: 검수 시나리오 S5-01~S5-16 작성 완료, 추가 탐색 종료. 문서에는 NOT_RUN을 유지하며 후부키가 개별 결과를 보고하면 갱신한다.
- Astra: 완료 작업을 GitHub `osh3772-star/overcook`의 `main`에 순차 반영. main 반영은 검증 통과를 뜻하지 않는다.

**Stage 5 코드 검수 기준 커밋: `ff997f4`** — `Integrate Stage 5 DLC gameplay and loader availability`. 후부키는 이 커밋으로 16개 시나리오를 확인 중이라고 보고했다. 코드·브라우저 검수 통과 판정은 아직 없다. 작업 폴더의 후속 구현과 분리하여 현재 검수 기준을 유지한다.

**후속 추가 검수 기준: `0fc3deb`**. 풀무·열원, 컵·그릴 랙, 실제 노즐 바람 FX, 연속 입력 보완까지 main 반영했다. 모두 구현 완료 / 검증 대기다. 상세 범위와 D5-01~D5-10은 `handoff/qa/STAGE5_DELTA_2026-11-17.md`에 있다. 기존 `ff997f4` 검수를 유지하고 후속 검수 결과는 이 기준 커밋으로 구분한다. 모닥불 연료는 API만 있으며 씬·코스에는 아직 연결하지 않았다.

## 후부키에게 요청하는 일

1. 검수 계획을 준비하고, 구현 완료 보고가 도착한 작업부터 검수한다. 진행 중인 구현 파일은 동시에 수정하지 말고 결함·수정 요청을 남긴다.
2. DLC31 × 5상태 실제 로딩, 기존 Base22 동작, 블렌더·그릴·소스·음료 상호작용, 코스 전환·자원 해제, 실제 폴백 수와 로더 보고값을 확인한다.
3. Stage 4 잔여 항목도 확인한다: `?rules=` 응답 지연 중 Enter 전후 상태, 전체 QA JSON, DLC 실물 렌더, C/T08 모델 실제 로딩·접촉·칼질·세척·그립.
4. R40의 현재 원본 기재는 부분 관찰 11 / 미측정 29 / 확정 0이다. 구 문서의 9/31로 되돌리지 않고 원작 확정값으로 승격하지 않는다.
5. C/T08 후보 ZIP은 미니 PC `handoff/candidates/T08/c-t08-submission-candidate.zip`에 준비했다. 후부키는 제출 후보 ZIP과 내부 GLB의 해시 일치까지만 확인했다고 보고했다. 정식 반입 및 실제 접촉·리그·소켓 검수는 아직 남아 있다. 결과에는 비교 대상별 해시와 증거 경로를 포함한다.
6. W21(Surf 3-3 회전섬)은 장비 4개가 180° 회전 전후 대각선 위치로 바뀌고 아래 버튼은 고정된다는 이미지 관측 보고다. [GitHub ZIP 커밋](https://github.com/osh3772-star/overcook/commit/84eb992a23adfc2b84737b872e5c126bbb36b8d9) · [Drive ZIP](https://drive.google.com/file/d/1JMJETztqnLQJttNR64xNV3B0LFYFx629/view). 배치 참고용이며 원작 치수·회전 타이밍·게임 반입은 미검증이다. Wave 15·17·18·19·20·21은 후속 맵 참고용이고 Stage 5 검수의 선행 조건이 아니다. Wave 16은 18차로 대체된 보관본이다.

## 입력과 결과

상세 요청: `handoff/FUBUKI_QA_REQUEST_2026-11-17.md`

구현 완료 보고: `ops/dispatch/2026-11-17-stage5/claude-opus-result.md`, `gemini-result.md`, `gemini-loader-result.md`.

자료 요청 목록: `handoff/requests/STAGE5_REFERENCE_REQUESTS.md`

검수 시나리오: `handoff/qa/STAGE5_SCENARIOS.md` (작성 완료, 검수 미실행)

결과에는 검수한 커밋·빌드·모델, PASS / FAIL / 미실행, 재현 단계, 증거 경로, 필요한 입력을 적는다. 코드 검수와 이미지 검수 결과를 각각 기록해 Google Drive에 올리고 사용자에게 링크를 전달한다. 사용자가 Astra에 결과를 전달하면 Astra가 수정 작업을 배정한다.
