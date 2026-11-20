# Stage 5 참고 자료 요청 목록

|- 총괄: Astra · 검수: 후부키 팀 · 작성: 참고 정리 워커 (Orca/헤르메스)
|- 작성 시각: 2026-11-17
|- 범위: 기존 인계 문서의 자료 경로·문서상 준비 상태·실제 로컬 존재만 정리. 해시·코드·이미지·빌드 검증은 수행하지 않음. 다운로드·외부 발송 없음.

## 1. C/T08 후보·계약·증빙 자료

| 자료명 | 기존 로컬 경로 / 링크 | 문서상 준비 상태 | 필요한 목적 | 후부키/사용자 요청 | 없을 때 막히는 작업 |
|---|---|---|---|---|---|
| C/T08 리그·소켓 서명 | `handoff/fubuki/T08-rest-trs-v1.json` (링크로만 언급) | 문서에 언급되나 **로컬 파일 없음** — 직접 읽기 불가. `contracts/rig-contract.json`은 로컬에 있으며 T08 준비 상태 PROVISIONAL. | T08 후보의 실제 리그·소켓 서명 산출 근거 확보 | `handoff/fubuki/T08-rest-trs-v1.json` 로컬 제공 또는 별도 전달 | T08 리그·소켓 서명 산출 불가, C/T08 제작 인계 불가 |
| C/T08 기하 해시 | `handoff/fubuki/T08-geometry-hash.json` (링크로만 언급) | 문서에 언급되나 **로컬 파일 없음** — 직접 읽기 불가 | C/T08 후보 기하 형상 해시 대조 | `handoff/fubuki/T08-geometry-hash.json` 로컬 제공 | C/T08 기하 검증 불가 |
| C/T08 접촉 프로브 계측 | `handoff/fubuki/T08-contact-evidence.json` (링크로만 언급) | 문서에 언급되나 **로컬 파일 없음** — 직접 읽기 불가 | C/T08 원본 접촉·모션 근거 확보 | `handoff/fubuki/T08-contact-evidence.json` 로컬 제공 | C/T08 접촉·모션 검수 불가 |
| C/T08 계약 (리그·소켓) | `contracts/rig-contract.json` (로컬) | PROVISIONAL, T03-v0.1, REST TRS v1 · 소켓 서명 `null`·기하 해시 `null` | T08 후보 서명 산출의 계약 기준 | 계약 서명값·기하 해시의 로컬 확보 | 계약 대비 실제 서명 산출 불가 |
| C/V08/K052 엣지 검증 | `handoff/fubuki/K052_EDGE_VERIFICATION_2026-11-17.json` (로컬) | K052 엣지 검증 완료 (문서상). T08 후보와 별개 케이스 | K052 기반 C/T08 참고 | (이미 로컬) 추가 요청 불필요 | — |
| C/T08 후보 산출 묶음 | [Drive 링크](https://drive.google.com/file/d/1JRHDFF9mRPRxP2iDGxPvEbm5sITQ64rU/view) · SHA `027e1002ac4de8669d2791a82a783dfe7fbba07ed49184d9eef0abfd350774c9` | QA_C_R 문서상: 4,976 tris, 일반 관절 20, 지정 소켓 3, 재질 14 고유 Base Color 확인. 서버 정식 경로 미반입, SUBMITTED/ACCEPTED 미확정 | C/T08 후보 실제 로딩·접촉·모션 관측 기준 | 서버 정식 경로 반입 또는 링크에서 직접 추출 후 로컬 배치 | C/T08 실제 로딩·접촉·모션 검수 불가 |

## 2. Wave 15~20 이미지·레이아웃 시안

| 자료명 | 기존 로컬 경로 / 링크 | 문서상 준비 상태 | 필요한 목적 | 후부키/사용자 요청 | 없을 때 막히는 작업 |
|---|---|---|---|---|---|
|| Wave 15 · 2-3 외곽 순환벨트 | `handoff/fubuki/IMAGE_WAVE_15.md` + [Drive ZIP](https://drive.google.com/file/d/1wS1J1ezvazDRk3AIrgqNfEiQBvxsGhXu/view) SHA `063f16c92f69f605dc183d2cc83bf1169b3322dfadc6ccb2336698fe1d41e0f6` | 시안 콘셉트만 작성. 개별 장비 위치·치수·카메라·방향 미확정. R40 v4 JSON 참조. | 2-3 레이어 배치 콘셉트 참고 | 기존 Drive 링크에서 반입 또는 로컬 위치 확인 | 2-3 레벨 반입 불가 |
|| Wave 16 · 2-4 케이크 컨베이어 | `handoff/fubuki/IMAGE_WAVE_16.md` + [Drive ZIP](https://drive.google.com/file/d/1D6zDAQGCVsqgc5XYSIilEjSH-fIMi3IK/view) | **보관본**. 18차 교정본으로 대체됨. | 2-4 상하 배치 참고 | 18차 교정본 사용 권고 | (16차 보관본 사용 필요 시 참고용만 가능) |
|| Wave 17 · 2-2 케밥 뗏목 | `handoff/fubuki/IMAGE_WAVE_17.md` + [Drive ZIP](https://drive.google.com/file/d/10Vu67ByufUiC2f5e_neR3ecSHxrGPzAJ/view) SHA `c2b602e3dc2082643e240d5b017d872baf8f13f2e916d3d729805ec61163c000` | 콘셉트 작성. 실제 치수·폼·제방 순서·타이밍·게임 반입 미검증. | 2-2 레이아웃 콘셉트 참고 | 기존 Drive 링크에서 반입 또는 로컬 위치 확인 | 2-2 레벨 반입 불가 |
|| Wave 18 · 2-4 배치 교정 | `handoff/fubuki/IMAGE_WAVE_18.md` + [교정 PNG 포함 ZIP](https://drive.google.com/file/d/1RXfADD5Hz2p_XRtN5XteHGQabNpxkfQ7/view) SHA `43a71737fb2bbe726fde69c3995a0fdb0135b66c9f6c3c7d0d566a617d19a616` | 16차 상하 배치를 좌우로 교정. PNG 1672×941. 실제 장비 수·벨트 방향·타이밍·미반입 미검증. | 2-4 확정 배치 근거 | 기존 Drive 링크에서 반입 또는 로컬 위치 확인 | 2-4 배치 확정 불가 |
|| Wave 19 · 3-1 군중 통행 | `handoff/fubuki/IMAGE_WAVE_19.md` + [PNG/근거 ZIP](https://drive.google.com/file/d/12A3FAw_Q4JlU92qkoIk-_jydCX_Ie1ub/view) SHA `394b9739c2d28279889a4efc07470205975db19348d81a688122ed20524cecf4` | 콘셉트. 인원·위치·동시 출현·이동 주기·장비/재료/반입 미검증. | 3-1 구역 정리 참고 | 기존 Drive 링크에서 반입 또는 로컬 위치 확인 | 3-1 레벨 반입 불가 |
|| Wave 20 · 3-2 불길 주방 | `handoff/fubuki/IMAGE_WAVE_20.md` + [GitHub ZIP](surf-n-turf-3-2-wave20.zip) + [Drive ZIP](https://drive.google.com/file/d/1eVgqr1zvC_QYV7zwfOuRf5haR7xBUTF_/view) SHA `0ecc9510c872c7ac83d6bcd10a111f50f0b2c73df12a664c394304d35bbcaddb` | 콘셉트. 세 곳 동시 차단은 예시이며 원작 동시 발생 아님. 실제 배치·시간·충돌·반입 미검증. | 3-2 불길 주방 콘셉트 참고 | 기존 Drive 링크에서 반입 또는 로컬 위치 확인 | 3-2 레벨 반입 불가 |
| Surf 이미지 ZIP 반입 상태 | `handoff/fubuki/README.md` (§Surf ’n’ Turf 이미지 인계) | **이미지 ZIP 저장 미확인** — 서버 PC 기준. 15·17·18·19차 인계 문서는 로컬 확인 완료. | 이미지 ZIP이 로컬에 있는지 여부 확정 | 이미지 ZIP 로컬 반입 또는 서버 PC 위치 확인 | Wave 15~20 이미지 기반 검수 불가 |

## 3. DLC31 재료·완성 접시 참고

| 자료명 | 기존 로컬 경로 / 링크 | 문서상 준비 상태 | 필요한 목적 | 후부키/사용자 요청 | 없을 때 막히는 작업 |
|---|---|---|---|---|---|
| DLC31 재료 31종 라이브러리 | `build/submissions/kitchen-dlc/1/dlc-ingredients.glb` + `build/submissions/kitchen-dlc/1/ingredients-manifest.json` (로컬) | MASTER HANDOFF 문서: "DLC 재료 31종 (`DLC_31_INGREDIENTS`, 155개 GLB 루트)" · FUBUKI_QA_REQUEST: "DLC 31종 × 5상태" | DLC31 재료 적재·선택 검증의 실제 GLB 루트·재료 옵션 | (이미 로컬) 추가 요청 불필요. 다만 서버 동기화·브라우저 로딩 미검증 | DLC31 GLB 루트 로딩 확인 불가 |
| Base34 기존 장비·재료·조리대 | `build/submissions/kitchen34/1/equipment.glb`·`ingredients.glb`·`manifest.json`·`presentation-inputs.json`·`work-clips.json` (로컬) | MASTER HANDOFF: "Base34 기존 장비·재료·고정 형상 유지" | DLC31과 Base34 혼용 시 기준 | (이미 로컬) 추가 요청 불필요 | DLC31·Base34 호환 검수 불가 |
| DLC31 완성 접시·재료 상태 참고 | `handoff/fubuki/QA_C_R_2026-11-17.md` (문서) + `build/submissions/kitchen-dlc/1/` (로컬) | 문서류: "DishReturned"·"WashCompleted" 등 상태 표현 존재. 실제 DLC 접시 이미지는 로컬 미확인 | DLC31 완성 접시·재료 상태 시각화 참고 | 완성 접시/재료 이미지 로컬 제공 | DLC31 완성 접시 검수 불가 |
| 설계안·역할표 (DLC31 근거) | `설계안md/AI_ROLE_CLAIM_FUBUKI_RC_v0.1.md` (로컬) | PROVISIONAL · 설계만 작성 · 제작·통합 미착수 | C/T08 제작·설계 근거 | (이미 로컬) 추가 요청 불필요 | 역할 경계 혼동 |

## 4. R40 미측정 근거

| 자료명 | 기존 로컬 경로 / 링크 | 문서상 준비 상태 | 필요한 목적 | 후부키/사용자 요청 | 없을 때 막히는 작업 |
|---|---|---|---|---|---|
|| R40 40행 레지스터 | `handoff/fubuki/kitchen-measurement-register-40.partial.json` (로컬) | **현재 원본 기재: 부분 관찰 11 / 미측정 29 / 확정 0** (총 40행, `statusCounts` 일치). 측정 수치는 원본 기재 내용이며 새 검증 결과가 아님 | R40 미측정 항목·근거 확인 | 원본 유지 | R40 계측 진행률 근거 불가 |
|| R40 2차 기재(QA_C_R) | `handoff/fubuki/QA_C_R_2026-11-17.md` (문서, 2차: 9 PARTIAL / 31 NOT_RUN) | **문서 버전상 별도 기재** — 본 원본(11/29)과 수치 상이. FUBUKI_QA_REQUEST 26항: "구 v3의 9/31을 강제로 쓰지 않음. 현재 원본 기재는 11/29." | R40 미측정 근거 보정 시 비교 기준 | R40 2차(9/31)와 현재 원본(11/29) 간 차이를 버전 차이로 명시 (새 결함 단정 금지) | R40 미측정 근거 혼동 |
|| 전체 조리 루프 상한 | R40 JSON 행 `M-PREP-01`·`M-COOK-01` | "1-6 첫 샐러드 배식까지 16초 이내", "1-2 첫 초밥까지 42초 이내" (전체 조리 루프 상한, 단독 시간 아님) | R40 상한 근거 | (이미 로컬) 추가 요청 불필요 | R40 루프 상한 근거 불가 |
|| 미측정 항목 | R40 JSON 행 `M-PREP-02`~`M-PREP-04`, `M-COOK-*` 등 | `M-PREP-02`·`M-PREP-03`·`M-PREP-04`·용기 든 상태·주문 만료·식기 반환·세척 등 "미측정 유지" | R40 계측 미진행 항목 명시 | (이미 로컬) 추가 요청 불필요 | R40 미측정 항목 확정 불가 |

## 5. 미반입·증빙 필요 목록 (요약)

| 구분 | 자료 | 로컬 존재 | 문서상 상태 | 긴급 입력 |
|---|---|---|---|---|
|| C/T08 증거 3종 | `T08-rest-trs-v1.json`·`T08-geometry-hash.json`·`T08-contact-evidence.json` | 없음 (링크만) | 문서상 언급, 로컬 미확인 | 기존 Drive 링크에서 반입 또는 로컬 위치 확인 | C/T08 검수용 후보 경로에서 취급, 공식 경로 반입 요구 없음 |
| C/T08 후보 산출 | `c-t08-submission-candidate.zip` | 없음 (Drive 링크만) | QA_C_R 문서상 검증됨 (4,976 tris 등) | 서버 정식 경로 반입 또는 ZIP 제공 |
|| Wave 15·17·18·19·20 이미지 ZIP 5종 | 15·17·18·19·20차 | 없음 (Drive/GitHub 링크만) | README: "이미지 ZIP 저장 미확인" | 기존 링크에서 반입 또는 로컬 위치 확인 | 2-3·2-2·2-4·3-1·3-2 레이어 반입 불가 (Wave 16은 18차 교정본으로 대체되어 필수 반입 제외) |
|| DLC31 재료/완성 접시 | `build/submissions/kitchen-dlc/1/` | 있음 (`dlc-ingredients.glb`·`ingredients-manifest.json`) | MASTER HANDOFF·FUBUKI_QA_REQUEST에 명시 | 실제 제작 범위 확정 후 요청 | 제작 범위 미정 시 검수 보류 |
| R40 미측정 근거 | `kitchen-measurement-register-40.partial.json` | 있음 (11/29) | README·QA_C_R 2차와 수치 불일치 | (이미 원본 유지 확인) — 별도 조치 불필요 |
