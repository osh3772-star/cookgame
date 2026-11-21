# 2026-11-17-hermes-result.md

- 배정자: Astra (총괄)
- 작성자: Orca 하위 참고 정리 워커 (헤르메스 모델 설정 컨텍스트 내 자료 정리)
- 작성 시각: 2026-11-17
- 작업: Stage 5 참고 자료 요청 목록 정리 (C/T08 후보, Wave 15~20, DLC31, R40 미측정 근거)

## 완료한 일

1. `handoff/fubuki/README.md`, `IMAGE_WAVE_15.md`~`IMAGE_WAVE_20.md`, `SURF_PS4_EVIDENCE_NOTES.md`, `QA_C_R_2026-11-17.md`, `설계안md/AI_ROLE_CLAIM_FUBUKI_RC_v0.1.md`, `handoff/fubuki/kitchen-measurement-register-40.partial.json` 를 읽어 문서상 준비 상태를 파악.
2. `handoff/requests/STAGE5_REFERENCE_REQUESTS.md` 작성.
3. `ops/dispatch/2026-11-17-stage5/hermes-result.md` 작성.

## 작성한 파일

- `handoff/requests/STAGE5_REFERENCE_REQUESTS.md` (10,712 B) — 자료명/로컬 경로·링크/문서상 준비 상태/필요 목적/요청 내용/없으면 막히는 작업 목록.
- `ops/dispatch/2026-11-17-stage5/hermes-result.md` (본 파일) — 워커 결과 보고.

## 문서 주장 vs 실제 로컬 존재

| 자료 | 문서상 상태 | 실제 로컬 존재 | 구분 |
|---|---|---|---|
| C/T08 후보 3종 (`T08-rest-trs-v1.json`, `T08-geometry-hash.json`, `T08-contact-evidence.json`) | README에 언급 | **없음** (Drive 링크만) | 문서 주장 ≠ 로컬 존재 |
| C/T08 계약 (`contracts/rig-contract.json`) | 언급·참조 | **있음** | 로컬 존재 |
| K052 엣지 검증 (`K052_EDGE_VERIFICATION_2026-11-17.json`) | 언급 | **있음** | 로컬 존재 |
| Wave 15~20 이미지 ZIP | SHA·Drive 링크 명시 | **없음** (이미지 ZIP 로컬 미확인) | 문서 주장 ≠ 로컬 존재 |
| R40 레지스터 (`kitchen-measurement-register-40.partial.json`) | README·QA_C_R에 기재 | **있음** (11 PARTIAL / 29 NOT_RUN / 0 MEASURED = 40행) | 로컬 존재 |
| DLC31 재료 (`build/submissions/kitchen-dlc/1/dlc-ingredients.glb`, `ingredients-manifest.json`) | MASTER HANDOFF에 명시 | **있음** | 로컬 존재 |
| SHA256SUMS (`SHA256SUMS.txt`) | README에 언급 | **없음** (링크 참조) | 문서 주장 ≠ 로컬 존재 |

## 처리하지 않은 일 (요청 범위를 벗어남)

- 해시·코드·이미지 검증, 빌드·테스트·브라우저 QA, 자료/기능 검증은 수행하지 않음.
- 외부 다운로드·메시지 발송·계정 로그인·model-chains/providers 설정 변경·설치·새 유료 공급자 사용은 하지 않음.
- 기존 워커 경로(`ops/dispatch/2026-11-17-stage5/claude-opus.md` 등) 수정·git commit/push 금지 — 이번 작업 범위에서 제외.

## 긴급히 필요한 입력 (Astra에게 전달)

1. C/T08 후보 3종 (`T08-rest-trs-v1.json`, `T08-geometry-hash.json`, `T08-contact-evidence.json`) — 검수용 후보 경로에서 취급. 수락 전 공식 경로 반입 요구 없음.
2. C/T08 후보 ZIP (`c-t08-submission-candidate.zip`) 또는 Drive 경로를 기존 링크에서 반입하거나 로컬 위치 확인.
3. Wave 15·17·18·19·20 이미지 ZIP 5종 로컬 반입 (또는 서버 PC 위치 확인). Wave 16은 18차 교정본으로 대체되어 필수 반입 목록에서 제외.
4. SHA256SUMS.txt 로컬 확보.
5. DLC31 완성 접시·재료 참조 이미지 — 실제 제작 범위 확정 후 요청.

## 미검증 시안 처리 원칙

- Wave 15·17·18·19·20의 미검증 시안을 '확정 배치 근거'로 사용하지 않음.
- 시안이 없는 레벨의 구현·반입 자체를 불가능하다고 단정하지 않고 '해당 시안 활용 대기'로 표기.
- 후부키가 필요한 구체 자료와 위치를 표로 정리하여 제공.
