# 신규 에셋 세트 등록 보고서 — story-replacements-v0.1

## 1. 등록 대상

후보 목록(`unused-candidates.md`)에서 중복이 아니고 씬에서 교체용으로 쓸 수 있는 3종을 골랐다.

| # | 파일 | 출처 | 용도 |
|---|---|---|---|
| 1 | story33-floor-swatch.glb | handoff/fubuki/Story33_StoneFloorSwatch_v01 | Story 3-3 스톤 타일 바닥 교체용 |
| 2 | story44-rope-bridge.glb | handoff/fubuki/Story44_RopeBridge_Blender_v01 | Story 4-4 밧줄다리 교체용 |
| 3 | story45-sushi-neon-v01.glb | handoff/fubuki/Story45_Neon_Placement_QA_v01 | Story 4-5 네온 사인 교체용 |

기존 `map-tools-v0.1`의 동명 파일과 **다른 해시**다. 기존 승인 산출물을 교체하지 않고 새 세트로만 등록했다.

## 2. 등록 파일

- 디렉터리: `public/assets/sets/story-replacements-v0.1/`
- 파일 크기: story33-floor-swatch 111,244 B / story44-rope-bridge 187,536 B / story45-sushi-neon-v01 223,408 B
- 매니페스트: `asset-set.json` (assetSetId=story-replacements-v0.1, schemaVersion=1.0, isProxy=true, role=map_tool_glb)
- 원본은 삭제·이동하지 않았다.

## 3. sha256 검증 (복사 후 재계산 vs 매니페스트) — 3/3 일치

- story33-floor-swatch.glb: `496ae65d5b0109137fa31c0a31225ade8a050b831b4374d85984a1e0e060e3ad`
- story44-rope-bridge.glb: `bde9ec8017a6fb086e47436e90926f6ca9f593c192d5d6844374d1e98836f545`
- story45-sushi-neon-v01.glb: `184c3100b211bead3afc9ff2c5c8598d4e1a9f2e83d42823f1a870a983610c69`

## 4. glTF 헤더 검사 (매직/버전/청크 길이) — 3/3 정상

- story33-floor-swatch.glb: magic=glTF(0x46546C67), version=2.0, chunk_len=111244 (= 파일 크기)
- story44-rope-bridge.glb: magic=glTF(0x46546C67), version=2.0, chunk_len=187536 (= 파일 크기)
- story45-sushi-neon-v01.glb: magic=glTF(0x46546C67), version=2.0, chunk_len=223408 (= 파일 크기)

## 5. 로더 경로

`?set=story-replacements-v0.1` → `src/main.ts`가 `params.get('set')`을 읽어 `/assets/sets/story-replacements-v0.1/asset-set.json`을 `switchAssetSet()`으로 로드한다.

## 6. 사후 확인

- `src/**` 미변경, 기존 승인 콘텐츠 수정·삭제 없음.
- tsc/vitest/vite build는 실행하지 않았다.
- 이 세트는 아직 어떤 씬에도 장착되지 않았다. 장착은 별도 배정에서 진행한다.
- 상태: 구현 완료 / 검증 대기
