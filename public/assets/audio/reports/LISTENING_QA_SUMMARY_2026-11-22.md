# 174개 오디오 전수 실청취 검수 종합 보고서 (Orca + 4 Antigravity 워커)

- **검수 일시:** 2026-11-22
- **검수 범위:** P0 SFX 74개 + Extended P1/P2/DLC SFX 89개 + BGM 11종 = **총 174개 WAV 전수 실청취**
- **최종 상태:** **1차 실청취 검수 및 교체 재청취 완료 (REPLACE 0건 잔존)** *(Fubuki 팀 최종 독립 검수는 별도)*

## 1. 1차 전수 청취 집계
| 릴 | 담당 | 클립 수 | 1차 PASS | 1차 WARN | 1차 REPLACE | 세부 보고서 |
| :--- | :--- | :-: | :-: | :-: | :-: | :--- |
| Reel 1 (P0 UI & Foley) | Antigravity W1 | 35 | 35 | 0 | 0 | `listening_qa_reel_1.md` |
| Reel 2 (P0 Kitchen & Alerts) | Antigravity W2 | 39 | 31 | 4 | 4 | `listening_qa_reel_2.md` |
| Reel 3 (Extended P1) | Antigravity W3 | 51 | 50 | 0 | 1 | `listening_qa_reel_3.md` |
| Reel 4 (Extended Env & DLC) | Antigravity W4 | 38 | 33 | 2 | 3 | `listening_qa_reel_4.md` |
| Reels 5–6 (BGM 11종) | Orca | 11 | 9 | 1 | 1 | `listening_qa_reels_5_6_bgm.md` |
| **합계** | **5명 병렬** | **174** | **158** | **7** | **9** | — |

## 2. 적발 10건 교체 및 재청취 결과 (10/10 PASS)
| # | cueId | 1차 적발 사유 | 교체 조치 | 재청취 판정 |
| :-: | :--- | :--- | :--- | :---: |
| 1 | `cook.warning` | 0.09초 미약한 클릭음 | 설계서 7.2장·R24 기준 880Hz 경고 펄스 | **PASS** |
| 2 | `round.time_warning` | 축하 차임으로 들림 | 설계서 7.2장·R32 기준 660→880Hz 2연음 경고 | **PASS** |
| 3 | `round.time_up` | 기계식 타이머 틱톡 | 설계서 7.2장·R32 기준 220/330/440Hz 종료 종 | **PASS** |
| 4 | `result.failure` | 밝은 팡파르 | 설계서 7.2장·MUS12 기준 G4→E4→C4 하강 말렛 | **PASS** |
| 5 | `mechanism.conveyor` | 신스/오르간 코드 드론 | Freesound CC0 기계 모터 연속음 교체 | **PASS** |
| 6 | `ambient.room` | 사람 말소리 혼입 | 말소리 없는 Freesound CC0 실내 룸톤 교체 | **PASS** |
| 7 | `ambient.wind` | 배경 음악 혼입 | 순수 Freesound CC0 바람 소리 교체 | **PASS** |
| 8 | `tool.bellows_release` | 여성 기합 음성 혼입 | 순수 Freesound CC0 공기 분출음 교체 | **PASS** |
| 9 | `bgm.water` | 어두운 저주파 드론 | 흐르는 피아노/패드 물 테마 CC0 BGM 교체 | **PASS** |
| 10 | `bgm.beach` | 중간 공백(멈춤) WARN | 연속 리듬 우쿨렐레 CC0 BGM 교체 | **PASS** |

## 3. 교체 후 자동 검증 결과
- `node tools/audio/validate-audio.mjs`: **PASS (failures: 0)**
- `node tools/audio/validate-bgm.mjs`: **PASS**
- `node tools/audio/validate-extended-audio.mjs`: **PASS (totalSFX=144/144, themeBGM=7/7, failures=0)**
- `node tools/audio/audit-audio-quality.mjs`: **PASS (totalFiles=174, totalMB=24.86, anomalies=0, errors=0)**
- `npx vitest run src/visual/audio/`: **6 files, 70/70 PASS**
