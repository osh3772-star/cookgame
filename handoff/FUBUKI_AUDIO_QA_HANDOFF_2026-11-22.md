# Fubuki 오디오 QA 인수인계서 (Audio QA Handoff)

- **작성 일자:** 2026-11-22
- **수신:** Fubuki (오디오/에셋 총괄 QA), Pickle, Muse
- **현재 상태:** **구현·외부 CC0 음원 교체·자동 검증 완료 / 후부키 실청취 QA 대기**
  - Freesound CC0 1.0 실녹음/외부 음원 기반 전체 **144/144 SFX 큐 (163 WAV)** 및 **11/11 BGM 트랙 (11 WAV)** 교체와 `KitchenAudioBus.ts`, `Story16PlayableApp.ts`, `Kitchen34PlayController.ts`, `Story16OnlineClientApp.ts` 런타임 연동을 완료했습니다.
  - 본 문서는 **자동화 검증(파일 포맷·SHA-256·피크·루프 경계·단위 테스트·브라우저 런타임)** 결과까지만 기록하며, **사람 귀 기반 실청취 QA PASS는 Fubuki/Pickle/Muse 검수 후 판정**합니다.

---

## 1. Freesound CC0 1.0 납품 인벤토리 요약

| 구분 | 큐/트랙 수 | WAV 파일 수 | 매니페스트 / 출처 대장 | 비고 |
| :--- | :---: | :---: | :--- | :--- |
| **P0 SFX** | **55 / 55** | **74 WAV** | `audio_manifest.json` / `source_ledger.csv` | Story 1-6 + Kitchen34 핵심 SFX (50/55 WIRED, 90.9%) |
| **Extended SFX (P1/P2/OPT/DLC)** | **89 / 89** | **89 WAV** | `extended_audio_manifest.json` / `extended_source_ledger.csv` | 멀티플레이·테마·기믹·확장 주방 SFX |
| **SFX 합계** | **144 / 144** | **163 WAV** | `extended_validation.json` (`totalUniqueSfxCues: 144`) | 48kHz / 16-bit / Mono PCM, CC0 1.0 |
| **P0 BGM** | **4 / 4** | **4 WAV** | `bgm_manifest.json` (`bgm_validation.json`) | `bgm.menu`, `bgm.worldmap`, `bgm.kitchen_base`, `bgm.kitchen_hurry` |
| **테마 BGM (MUS04~MUS10)** | **7 / 7** | **7 WAV** | `bgm_themes_manifest.json` | 7종 스테이지 테마 BGM (`runtime/music_themes/`) |
| **BGM 합계** | **11 / 11** | **11 WAV** | `bgm_manifest.json` + `bgm_themes_manifest.json` | 루프 경계 불연속 ≤ 0.02, 피크 제한 준수 |

- **출처 대장 (CC0 1.0):**
  - P0 SFX 74개 변형: `public/assets/audio/metadata/source_ledger.csv` (Freesound CC0 1.0 `source_url`, `original_sha256`, `edit_history` 기록)
  - 확장 SFX 89개 변형: `public/assets/audio/metadata/extended_source_ledger.csv` (Freesound CC0 1.0 `source_url`, `original_sha256`, `edit_history` 기록)

---

## 2. 자동화 검증 명령어 및 결과 (전원 Exit Code 0)

아래 5개 자동화 검증을 실행해 모두 정상 통과했음을 확인했습니다.

### 1) P0 SFX 스펙 검증
```sh
node tools/audio/validate-audio.mjs
```
- **결과:** `[validate] summary: PASS, failures: 0` (`asset_validation.json`: 55 cues, 74 files, failureCount 0)
- **검증 내용:** 55개 P0 큐 매핑, WAV 포맷(48kHz/16bit/Mono PCM), 피크 제한(목표 ±2dB, -3dBFS 상한), 루프 경계 불연속 ≤ 0.02, SHA-256 해시 일치.

### 2) P0 BGM 스펙 검증
```sh
node tools/audio/validate-bgm.mjs
```
- **결과:** `pass: true` (`bgm_validation.json`: 4 tracks, 4 files, totalSizeBytes 5,760,176 < 8MB)
- **검증 내용:** 파일 존재, WAV 헤더, SHA-256, 피크(-7 dBFS), 클리핑(0건), 루프 경계(0.0022~0.0079 ≤ 0.02).

### 3) 확장 SFX + 테마 BGM 통합 검증
```sh
node tools/audio/validate-extended-audio.mjs
```
- **결과:** `[validate-extended] summary: PASS, totalSFX=144/144, themeBGM=7/7, failures=0` (`extended_validation.json`)
- **검증 내용:** P0 55 + Extended 89 = 144 고유 SFX 큐, 테마 BGM 7트랙(MUS04~MUS10), `extended_source_ledger.csv` 행 수 정합성, 48kHz/16bit/Mono·SHA-256·피크(-3dBFS 이하)·클리핑·루프 경계 전수 통과.

### 4) 오디오 로직·무결성·테마·버스 Vitest 스위트
```sh
npx vitest run src/visual/audio
```
- **결과:** `Test Files 6 passed (6) / Tests 70 passed (70)`
  - `audio-logic.test.ts` (42), `manifest-coverage.test.ts` (7), `audio-assets-integrity.test.ts` (5), `audio-multiplayer-theme.test.ts` (4), `audio-extended-integrity.test.ts` (4), `kitchen-audio-bus.test.ts` (8)

### 5) 브라우저 런타임 통합 검증 (Playwright Headless)
```sh
node tools/verify-audio-runtime.mjs
```
- **결과:** `RESULT: PASS` (Exit Code 0)
- **검증 내용:** `AudioContext` 사용 가능(`true`), 4종 매니페스트(`audio_manifest.json`, `bgm_manifest.json`, `bgm_themes_manifest.json`, `extended_audio_manifest.json`) + 프리로드/트리거 WAV 등 `/assets/audio/` 리소스 **12건 전부 HTTP 200**, 일시정지 UI 소리 토글(`overcook.s16.audioMuted`) 리로드 영속화(`ok=true`), 콘솔/페이지 오디오 오류 `0건`.

---

## 3. 실청취 QA 체크리스트 (Ch. 22 & 23 기반 — Fubuki / Pickle / Muse 검수용)

Fubuki, Pickle, Muse 검수팀은 실제 스피커 및 헤드폰 환경에서 아래 5개 항목과 **개별 샘플 교체 검토 대상 큐**를 중점 점검해 주십시오.

### ① 도마 손질 반복 피로도 (Chopping Repetition Fatigue)
- **점검 대상:** `station.chop_crisp`, `station.chop_wet`, `station.chop_soft`
- **점검 요령:** 양배추, 토마토, 생선 등을 연속 10회 이상 손질할 때 기계총 효과(machine-gun effect)로 인한 귀의 피로도가 없는지 확인.
- **기준:** 4개 변형의 라운드로빈 순환과 미세 피치 가변(±1.5%)이 자연스럽게 어우러지는지 청취.

### ② 5대 루프 사운드 연결부 (Loop Seams)
- **점검 대상:**
  1. `cook.boil` (냄비 물 끓는 소리)
  2. `cook.fry` (팬 프라이 요리 소리 — Kitchen34 연동)
  3. `fire.loop` (화재 연소 소리 — Kitchen34 연동)
  4. `wash.water` (싱크대 수돗물 분사 소리)
  5. `tool.extinguisher_loop` (소화기 분사 소리 — Kitchen34 연동)
- **점검 요령:** 각 루프를 30초 이상 지속 청취하며 루프 경계에서 '뚝' 하는 클릭 노이즈(click/pop)나 부자연스러운 위상 캔슬링이 없는지 확인.
- **기준:** 크로스페이드 연결부에서 청감상 끊김 없는 연속성 유지.

### ③ 긴급 경고음 가청성 (Alert Audibility)
- **점검 대상:** `cook.warning` (과열 경고 비프 — Kitchen34 연동), `round.time_warning` (30초 전 시간 경고), `round.time_up` (타임업 종료 휘슬)
- **점검 요령:** 여러 조리 소리와 BGM이 동시에 믹싱되는 혼잡한 플레이 상황에서 경고음이 마스킹을 뚫고 명확히 전달되는지 확인.
- **기준:** 우선순위 80 이상의 ALERT 버스 사운드가 긴급도를 청자에게 직관적으로 전달해야 함.

### ④ 재질감 구분 (Material Distinction)
- **점검 대상:** `ingredient.place`, `plate.place`, `trash.food`, `plate.return`
- **점검 요령:** 목재 도마, 세라믹 접시, 금속 냄비, 음식 쓰레기 폐기음 간의 타격 재질감이 명확히 구별되는지 점검.

### ⑤ 믹스 밸런스·왜곡 및 실청취 후 샘플 교체 검토 대상 (Sample Swap Candidates)
- **점검 대상:** 전체 믹스 (`UI` / `WORLD` / `MACHINES` / `ALERT` / `MUSIC`, 32 SFX 보이스 상한) 및 CC0 원음 적합성.
- **개별 샘플 교체 검토 권장 큐 (실청취 후 우선 판단):**
  - `player.step` (구두/타일 발걸음 톤 이질감 여부)
  - `ingredient.throw` / `player.dash` (공기 가르는 스우시 톤의 주방 톤 적합성)
  - `cook.warning` / `ui.invalid` (경고/거부 비프의 게임 톤 일관성)
  - `bgm.kitchen_base` / `bgm.kitchen_hurry` 및 테마 BGM `MUS04~MUS10` (장시간 플레이 시 반복 피로도 및 1.07x 급박 템포 전환감)
  - 위 큐를 포함해 청감상 어색한 샘플은 `source_ledger.csv` / `extended_source_ledger.csv`의 CC0 교체 및 리샘플링으로 즉시 개별 스왑 가능합니다.

---

## 4. 관련 산출물 위치

- **오디오 매니페스트:**
  - `public/assets/audio/metadata/audio_manifest.json` (P0 55 SFX)
  - `public/assets/audio/metadata/extended_audio_manifest.json` (Extended 89 SFX)
  - `public/assets/audio/metadata/bgm_manifest.json` (P0 4 BGM)
  - `public/assets/audio/metadata/bgm_themes_manifest.json` (테마 7 BGM)
- **CC0 출처 대장:**
  - `public/assets/audio/metadata/source_ledger.csv`
  - `public/assets/audio/metadata/extended_source_ledger.csv`
- **자동화 유효성 리포트:**
  - `public/assets/audio/reports/asset_validation.json`
  - `public/assets/audio/reports/bgm_validation.json`
  - `public/assets/audio/reports/extended_validation.json`
- **연동 매트릭스 및 런타임 검증:**
  - `ops/dispatch/2026-11-22-audio/audio-cue-integration-matrix.md` (50/55 P0 WIRED, 90.9%)
  - `tools/verify-audio-runtime.mjs` (Playwright 브라우저 런타임 검증)
  - `src/visual/audio/__tests__/` (Vitest 6파일 70테스트)
