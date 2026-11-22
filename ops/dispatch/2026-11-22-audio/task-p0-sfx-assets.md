> **[폐기됨 / DEPRECATED — 2026-11-22 사용자 지시]**
> 본 작업서의 **"외부 음원·다운로드·모델 금지, 100% Node 순수 코드 합성"** 방침은 **폐기**되었습니다.
> 실제 음원(SFX·BGM)은 `Overcooked2_Audio_Production_Design_KO.md`(7.2장·8장·12장) 원칙에 따라 **외부에서 제작(직접 녹음·확인된 공개 폴리·생성 모델·DAW)** 하여 `public/assets/audio/`에 교체 반영합니다.
> 현재 `tools/audio/`로 생성된 합성 WAV는 런타임 연동·검증용 임시 플레이스홀더일 뿐 최종 음원이 아니며, 이후 워커는 본 작업서의 순수 코드 합성 금지/강제 규칙을 따르지 않습니다.

# [폐기] 작업서 — P0 효과음 74개 합성 파이프라인 제작

작성: 2026-11-22 / 상태: **폐기 (외부 음원 제작으로 전환)** / 총괄: Orca

## 0. 한 줄 목표

`Overcooked2_Audio_Production_Design_KO.md`의 P0 효과음 팔레트를 **외부 음원 다운로드 없이 순수 코드 합성**으로 만들어, 게임 런타임이 바로 읽을 수 있는 WAV 74개와 매니페스트·출처 장부·검증 보고서를 낸다.

## 1. 먼저 읽을 것

1. `Overcooked2_Audio_Production_Design_KO.md`
   - 5장(공통 음색·재질), 7장(우선 제작), 10장(제작 카드 R01~R32), 13장(편집·음량), 14장(루프), 15장(파일·폴더), 20장(매니페스트), 21장(명령 예시).
2. `ops/dispatch/2026-11-22-audio/p0-sfx-spec.json` — **이 파일이 계약이다.** 큐 ID, 파일명, 길이, seed, peak, 루프 경계가 모두 여기 있다.
3. `src/visual/audio/KitchenAudioBus.ts` — 기존 5큐 합성 방식 참고(직접 수정 금지).

## 2. ~~절대 규칙~~ (폐기됨 — 외부 제작으로 전환)

- ~~**새 결제·다운로드·외부 샘플 금지.** Freesound/Pixabay/모델 가중치를 쓰지 않는다. 모든 소리는 `tools/audio/` 안의 코드로 합성한다.~~ → **폐기 (2026-11-22)**: 실제 음원은 외부에서 제작해 도입한다. `public/assets/audio/metadata/audio_manifest.json` 및 `source_ledger.csv` 계약만 유지한다.
- `src/**`, `index.html`, `fixtures/**`, `package.json`, `package-lock.json`을 **수정하지 않는다.** 의존성 추가 금지. Node 내장 모듈만 쓴다.
- 네트워크 접근 금지. `Math.random()` 금지(시드 PRNG만). 실행 시각은 메타데이터에만 기록하고 **오디오 샘플에는 영향이 없어야 한다.**
- 같은 seed로 두 번 실행하면 WAV 바이트가 같아야 한다(결정적).
- `p0-sfx-spec.json`의 큐 ID·파일명·길이를 임의로 바꾸지 않는다. 바꿔야 하면 작업을 멈추고 보고한다.
- 다른 워커가 `src/visual/audio/**`를 동시에 만든다. 그 폴더를 읽기만 하고 쓰지 않는다.

## 3. 산출물

```
tools/audio/
  dsp.mjs               # 시드 PRNG, 노이즈, biquad, 모달 합성, 엔벨로프, WAV writer
  recipes.mjs           # recipe 이름 → 샘플 배열 함수
  build-audio.mjs       # spec 읽고 masters/runtime/metadata/reports 생성
  validate-audio.mjs    # 산출물 자체 검증(아래 6장)

public/assets/audio/
  masters/              # 48kHz 24-bit PCM WAV, 파일명 그대로
  runtime/
    ui/                 # ui_*
    foley/              # player_*, ingredient_*, plate_*, container_*, trash_*
    kitchen/            # chop_*, cook_*, wash_*
    alerts/             # order_*, deliver_*, round_*, result_*, fire_*, extinguisher_*
  metadata/
    audio_manifest.json
    source_ledger.csv
    generation_log.jsonl
  reports/
    audio_inventory.md
    asset_validation.json
```

- runtime WAV는 **48kHz 16-bit PCM mono**. masters는 **48kHz 24-bit PCM mono**. 루프도 mono.
- 파일명은 spec의 `file` 값 + `.wav`. 예: `public/assets/audio/runtime/kitchen/chop_crisp_01.wav`.
- 파일 크기 합계가 25MB를 넘으면 안 된다(예상 6~10MB).

## 4. 매니페스트 형식 (정확히 이 모양)

`metadata/audio_manifest.json`:

```json
{
  "schemaVersion": "1.0.0",
  "generatedAt": "2026-11-22T00:00:00.000Z",
  "generator": "tools/audio/build-audio.mjs",
  "sampleRate": 48000,
  "bitDepth": 16,
  "channels": 1,
  "cues": {
    "ui.click": {
      "cueId": "ui.click",
      "bus": "UI",
      "mode": "ONE_SHOT",
      "gainDb": -2,
      "variants": [
        {
          "variantId": "ui_click_01",
          "uri": "/assets/audio/runtime/ui/ui_click_01.wav",
          "sha256": "<64 hex>",
          "durationSec": 0.075,
          "channels": 1,
          "sampleRate": 48000,
          "peakDbfs": -11.0,
          "loop": null
        }
      ]
    },
    "cook.boil": {
      "cueId": "cook.boil",
      "bus": "MACHINES",
      "mode": "LOOP",
      "gainDb": -8,
      "variants": [
        {
          "variantId": "cook_boil_loop_01",
          "uri": "/assets/audio/runtime/kitchen/cook_boil_loop_01.wav",
          "sha256": "<64 hex>",
          "durationSec": 4.0,
          "channels": 1,
          "sampleRate": 48000,
          "peakDbfs": -14.0,
          "loop": { "startSec": 0, "endSec": 4.0 }
        }
      ]
    }
  }
}
```

- `cues`는 **객체**(키 = cueId)다. 배열이 아니다.
- `peakDbfs`는 실제 측정값(소수 1자리). spec의 목표값과 ±2dB 안이어야 한다.
- `durationSec`는 실제 샘플 수 / 48000. spec 값과 ±2% 안.

`metadata/source_ledger.csv` 헤더:

```csv
asset_id,role,source_type,author,source_url,checked_at,license,original_sha256,edit_history
```

- 모든 행 `source_type=synthesized`, `author=Orca audio pipeline`, `source_url` 빈칸, `license=original`, `checked_at=2026-11-22`.
- `edit_history`에 `recipe=<name>; seed=<n>; peak=<x>dBFS` 정도를 남긴다.

`metadata/generation_log.jsonl` 한 줄 예:

```json
{"jobId":"P0-ui.click-01","status":"GENERATED","audioEventId":"ui.click","productionCardId":"R01","file":"ui_click_01","recipe":"ui_click","seed":102,"sampleRate":48000,"durationSec":0.075,"peakDbfs":-11.0,"sourceSha256":"<runtime wav sha>","masterSha256":"<master wav sha>","generatedAt":"2026-11-22T00:00:00.000Z"}
```

`reports/audio_inventory.md`: 큐 ID별 파일 수·길이·peak·용량 표. 상단에 총 파일 수, 총 용량, 실패 0건 여부.

## 5. 합성 레시피 (구현 지침)

`recipes.mjs`는 `recipe` 이름을 받아 **Float32Array 모노 샘플**을 반환한다. 공통 원칙:

- 어택 1~15ms, 끝에 2~10ms 페이드. 클릭·팝 금지.
- 단발은 dry(잔향 없음). 넓은 룸 리버브 금지.
- 금속·도자기는 **모달 합성**(감쇠하는 사인 여러 개)으로 만든다. 긴 종소리는 금지.
- 물·불·모터는 **필터된 노이즈 + 느린 진폭 변조**로 만든다. 말소리·음악성 음정 진행 금지.
- 저역은 작은 주방 스케일에 맞춘다. 80Hz 이하 과도한 서브우퍼 금지.
- 고역 8kHz 이상은 과하지 않게. 반복 피로를 줄인다.
- 각 파일은 `peakDbfs` 목표로 정규화한 뒤 24-bit/16-bit로 양자화한다.

레시피별 핵심(자세한 수치는 spec의 길이·seed·peak를 따른다):

| recipe | 구현 |
|---|---|
| `ui_hover` | 880Hz 삼각파 30ms + 4kHz 노이즈 틱 8ms, 아주 작게 |
| `ui_click` | 220Hz 사인 thump 50ms + 1.8kHz 대역 노이즈 틱 12ms |
| `ui_confirm` | 1046→1318Hz 두 음(사인/삼각), 10ms 어택, 150ms 감쇠 |
| `ui_back` | 1318→1046Hz 내려가는 두 음, 더 짧게 |
| `ui_invalid` | 180Hz 둔한 사각+140Hz, 120ms, 경보 아님 |
| `step_tile` | 100Hz thump + 1.5~4kHz 짧은 스커프, 4개 seed 변형 |
| `dash` | 400→2000Hz 밴드패스 노이즈 스윕, 160ms, 빠른 감쇠 |
| `take_source` | 200Hz bump + 3~6kHz 잎/종이 러슬 40ms |
| `pickup` | 180Hz bump + 아주 짧은 천/잎 접촉 |
| `place_soft` | 120Hz thump + 800Hz damped tap |
| `place_firm` | 180Hz thump + 900Hz 나무 tick |
| `throw_whoosh` | 600→1800Hz 공기 스윕, 130ms |
| `catch` | 150Hz 손 접촉 + 2kHz 천 마찰 |
| `insert_dry` | 2~6kHz 촘촘한 알갱이 20~30개 + 300Hz 용기 울림 |
| `insert_wet` | 400→120Hz plop + 작은 물방울 1~2개 |
| `combine` | 부드러운 squish + 도자기 tick |
| `transfer` | 음식 plop + 짧은 도자기 접촉 |
| `plate_pickup` | 2.2k/3.1kHz 세라믹 모달, 60ms |
| `plate_place` | 1.8k/2.7k/4.1k 모달 80ms + 120Hz thump |
| `plate_stack` | 세라믹 tick 두 번(40ms 간격) |
| `container_pickup` | 1.2kHz 금속 tick + 손잡이 접촉 |
| `container_place` | 300Hz 금속 clunk + 1.1k/1.7k 짧은 모달 |
| `chop_crisp` | 700/1100/1600Hz 나무 도마 모달 40ms + 2~5kHz 섬유질 크런치 60ms(80~150Hz 진폭 변조) |
| `chop_wet` | 도마 tick + 800Hz 이하 젖은 squish |
| `chop_soft` | 400Hz 둔한 도마 + 젖은 천 |
| `chop_complete` | 나무 tick + 1.3kHz 작은 벨 150ms |
| `boil_loop` | 4초. 900Hz 로우패스 브라운 노이즈 + 300~700Hz 기포 chirp 8~14개/초. 200ms 크로스페이드로 루프 경계 |
| `sizzle_contact` | 3~8kHz 하이패스 노이즈 버스트 + 크래클 + 낮은 whoosh |
| `fry_loop` | 4초. 2~9kHz 촘촘한 지글 + 랜덤 크래클 + 120Hz 온기 |
| `cook_ready` | 1568/2093Hz 작은 벨, 250ms 감쇠 |
| `warning_pulse` | 880Hz 90ms 단일 펄스. 반복은 런타임이 한다 |
| `ruined` | 낮은 둔탁음 + 짧은 hiss, 불소리 아님 |
| `ignite` | whoosh + 크래클 버스트 400ms |
| `fire_loop` | 4초. 500Hz 로우패스 브라운 노이즈 + 드문 크래클 |
| `extinguish` | 젖은 푸슥 300ms |
| `ext_start` | 레버 클릭 + 압력 상승 180ms |
| `ext_loop` | 2초. 1~6kHz 넓은 hiss + 낮은 공기 몸통 |
| `ext_stop` | 압력 해제 200ms |
| `wash_start` | 물 튀김 시작 180ms |
| `water_loop` | 4초. 400~3000Hz 물 노이즈 + 작은 기포 |
| `scrub` | 1~3kHz 스펀지 마찰 + 느린 진폭 wobble |
| `wash_stop` | 물 감쇠 180ms |
| `complete` | 깨끗한 tick + 작은 chime |
| `trash` | 부드러운 thump + 종이 러슬 |
| `order_new` | 종이 flick + 작은 클릭 |
| `order_expired` | 440→330Hz 내려가는 둔한 두 음 |
| `deliver_success` | 밝은 벨 + C6/E6/G6 상승 3음, 600ms |
| `deliver_reject` | 200→150Hz 낮은 둔탁 |
| `beep_low` | 660Hz 100ms |
| `beep_high` | 880Hz 220ms + 밝은 꼬리 |
| `time_warning` | 660/880Hz 두 번 |
| `time_up` | 220/330Hz 낮은 종 700ms |
| `marimba_note` | 1046Hz 말렛 한 음 200ms |
| `success_stinger` | C5/E5/G5/C6 말렛 아르페지오 + 작은 반짝임 1.4초 |
| `failure_stinger` | G4/E4/C4 내려가는 말렛 1.2초, 조롱 없이 |

루프 4종(`boil_loop`, `fry_loop`, `fire_loop`, `water_loop`)과 `ext_loop`는:
- 정확히 spec 길이의 정수 샘플.
- 시작 5ms와 끝 5ms의 파형이 이어지도록 200ms 크로스페이드를 파일에 baked.
- 시작·종료 동작(펌프·점화·수도꼭지)을 넣지 않는다.
- 60초 반복 상상 검수: 주기적 큰 방울/크래클이 두드러지지 않게 랜덤화.

## 6. 검증 (필수)

`node tools/audio/build-audio.mjs` 실행 후 `node tools/audio/validate-audio.mjs`를 실행한다. validate는:

1. spec의 모든 큐·파일이 존재하는지.
2. WAV 헤더가 48kHz/16-bit/mono인지, 길이가 spec ±2%인지.
3. sha256이 매니페스트와 일치하는지.
4. peak가 목표 ±2dB이고 -3dBFS를 넘지 않는지, 클리핑 샘플 0인지.
5. 루프 5종의 경계 불연속(첫 샘플과 끝 샘플 차이)이 0.02 이하인지.
6. 매니페스트 큐 수가 spec과 같은지(55개), 파일 수가 74개인지.
7. 실패 시 exit code 1, `reports/asset_validation.json`에 실패 목록.

그리고 `ffprobe`로 대표 5개 파일을 확인해 보고서에 붙인다:

```bash
ffprobe -v error -select_streams a:0 -show_entries stream=codec_name,sample_rate,channels,bits_per_raw_sample:format=duration,size -of json public/assets/audio/runtime/kitchen/chop_crisp_01.wav
```

## 7. 완료 조건

- `node tools/audio/build-audio.mjs`가 에러 없이 끝난다.
- `node tools/audio/validate-audio.mjs`가 `PASS`와 함께 exit 0.
- `public/assets/audio/runtime/**`에 WAV 74개, `masters/**`에 74개.
- `metadata/audio_manifest.json` 큐 55개, 파일 74개.
- `reports/audio_inventory.md`와 `asset_validation.json` 생성.
- 총 용량 25MB 이하.
- 위 파일 외 게임 소스 변경 없음.

## 8. 보고 형식

`구현 완료 / 검증 대기`로 시작하고:

- 생성 파일 수, 총 용량, 큐 수.
- validate 결과(통과/실패 항목).
- 대표 5개 ffprobe 출력.
- spec에서 벗어난 파일이 있으면 목록과 이유.
- 후부키/Orca가 실제 청취로 확인해야 할 것(칼질 반복 피로, 루프 경계, 경고 식별성).
- 실행한 명령과 exit code.

## 9. 하지 말 것

- 게임 코드·테스트·package.json 수정.
- 외부 음원·모델·샘플 다운로드.
- BGM 제작(별도 작업).
- spec에 없는 큐 추가.
- `Math.random`, `Date.now`를 오디오 샘플 생성에 사용.
- 실패한 검증을 "통과"로 보고.
