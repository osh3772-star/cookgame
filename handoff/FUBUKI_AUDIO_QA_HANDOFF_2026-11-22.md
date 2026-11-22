# Fubuki 오디오 QA 인수인계서 (Audio QA Handoff)

- **작성 일자:** 2026-11-22
- **작성자:** Worker B (Gemini / 오디오 테스트 및 QA 인수인계)
- **수신:** Fubuki (오디오/에셋 총괄 QA), Pickle, Muse
- **현재 상태:** **런타임·검증 파이프라인 구현 완료 / 실제 음원 외부 제작 대기** (2026-11-22 사용자 지시로 "100% Node 순수 코드 합성" 방침 폐기. 현재 `public/assets/audio/`의 합성 WAV 74개+BGM 4개는 임시 플레이스홀더이며, 최종 SFX/BGM은 외부 제작분으로 교체 후 청취 QA 진행)

---

## 1. 개요 및 현재 상태

P0 55개 오디오 큐, 74개 사운드 파일 합성 파이프라인(`public/assets/audio/**`), `KitchenAudioBus` Web Audio 런타임, `audio-logic` 순수 함수, 그리고 Story 1-6 게임 엔진과의 이벤트 연동이 완료되었습니다.
모든 오디오 자산 및 메타데이터는 무결성 검증을 마쳤으며, Fubuki 및 검수팀의 실기 청취 및 인간 귀(human-ear) 기반 QA 평가를 위해 인수인계합니다.

---

## 2. 자동화 검증 명령어 및 결과

아래 명령어들은 CI 및 로컬 환경에서 전원 정상 통과(Exit Code 0)함을 확인했습니다.

### 1) 오디오 자산 스펙 검증 스크립트
```sh
node tools/audio/validate-audio.mjs
```
- **결과:** `PASS (55 cues, 74 files, failureCount: 0)`
- **검증 내용:** 55개 P0 큐 매핑, WAV 포맷(48kHz, 16bit, 모노 PCM), 파일 크기 및 피크 제한(목표 대비 ±2dB, -3dBFS 상한), 루프 경계 불연속성($\le 0.02$), sha256 해시 일치.

### 2) 오디오 에셋 무결성 영구 테스트 (Vitest CI)
```sh
npx vitest run src/visual/audio/__tests__/audio-assets-integrity.test.ts
```
- **결과:** `5 passed (5)`
- **검증 내용:** 매니페스트 및 스펙 동기화, 74개 WAV 바이너리의 RIFF/WAVE 헤더 직접 파싱, `source_ledger.csv`(헤더+74행) 및 `generation_log.jsonl`(74행) 레저 정합성 검증.

### 3) 오디오 로직 및 매니페스트 커버리지 테스트
```sh
npx vitest run src/visual/audio
```
- **결과:** 전원 통과 (단위 로직 58건, 매니페스트 커버리지, 버스 연동 등)

### 4) 브라우저 런타임 통합 검증 (Playwright Headless)
```sh
node tools/audio/verify-audio-runtime.mjs
```
- **결과:** 실제 브라우저 환경에서 첫 제스처 오디오 언락, UI 큐 및 도마 손질/플레이트 사운드 재생, 쿨다운/중복 제거 정상 동작 확인 완료.

### 5) 정적 타입 검사
```sh
npx tsc --noEmit
```
- **결과:** 오류 0건 (Exit Code 0)

---

## 3. 청취 QA 체크리스트 (Ch. 22 & 23 기반)

Fubuki, Pickle, Muse 검수팀은 실제 스피커 및 헤드폰 환경에서 아래 5개 항목을 중점 점검해 주십시오.

### ① 도마 손질 반복 피로도 (Chopping Repetition Fatigue)
- **점검 대상:** `station.chop_crisp`, `station.chop_wet`, `station.chop_soft`
- **점검 요령:** 양배추, 토마토, 생선 등을 연속 10회 이상 손질할 때 기계총 효과(machine-gun effect)로 인한 귀의 피로도가 없는지 확인.
- **기준:** 4개 변형의 라운드로빈 순환과 미세 피치 가변($\pm 1.5\%$)이 자연스럽게 어우러지는지 청취.

### ② 5대 루프 사운드 연결부 (Loop Seams)
- **점검 대상:**
  1. `cook.boil` (냄비 물 끓는 소리)
  2. `cook.fry` (팬 프라이 요리 소리)
  3. `fire.loop` (화재 연소 소리)
  4. `wash.water` (싱크대 수돗물 분사 소리)
  5. `tool.extinguisher_loop` (소화기 분사 소리)
- **점검 요령:** 각 루프를 30초 이상 지속 청취하며, 루프 반복 시점에서 '뚝' 하는 클릭 노이즈(click/pop)나 부자연스러운 위상 캔슬링이 발생하는지 확인.
- **기준:** 크로스페이드 연결부에서 청감상 끊김 없는 연속성 유지.

### ③ 긴급 경고음 가청성 (Alert Audibility)
- **점검 대상:** `cook.warning` (과열 경고 비프), `round.time_warning` (30초 전 시간 경고), `round.time_up` (타임업 종료 휘슬)
- **점검 요령:** 여러 조리 소리와 BGM이 동시에 믹싱되는 혼잡한 플레이 상황에서 경고음이 명확히 마스킹을 뚫고 전달되는지 확인.
- **기준:** 우선순위 80 이상의 ALERT 버스 사운드가 긴급도를 청자에게 직관적으로 전달해야 함.

### ④ 재질감 구분 (Material Distinction)
- **점검 대상:** `ingredient.place`, `plate.place`, `trash.food`, `plate.return`
- **점검 요령:** 목재 도마, 세라믹 접시, 금속 냄비, 음식 쓰레기 폐기음 간의 타격 재질감이 명확히 구별되는지 점검.

### ⑤ 믹스 밸런스 및 왜곡 (Mix Balance & Distortion)
- **점검 대상:** 전체 믹스 (UI / WORLD / MACHINES / ALERT / MUSIC)
- **점검 요령:** 4인 코옵 시 다수의 큐가 중첩될 때 출력단에서 디지털 클리핑(0 dBFS 초과 디스토션)이나 불쾌한 펌핑 현상이 없는지 확인.
- **기준:** 마스터 버스 및 32보이스 상한 내에서 스틸 동작이 청감상 거슬리지 않아야 함.

---

## 4. 관련 산출물 위치

- **오디오 매니페스트:** `public/assets/audio/metadata/audio_manifest.json`
- **합성 WAV 파일:** `public/assets/audio/sfx/` (74개 파일)
- **에셋 인벤토리 명세:** `public/assets/audio/reports/audio_inventory.md`
- **자동화 유효성 리포트:** `public/assets/audio/reports/asset_validation.json`
- **CI 무결성 테스트:** `src/visual/audio/__tests__/audio-assets-integrity.test.ts`
- **오디오 통합 테스트 계획서:** `ops/dispatch/2026-11-22-audio/audio-test-plan.md`
