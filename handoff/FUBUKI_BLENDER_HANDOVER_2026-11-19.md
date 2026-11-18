# 후부키 Blender 교체 작업 인수인계 — 2026-11-19

상태: Three.js 임시 모델 → Blender 교체 설계 완료. **이 작업의 소유권이 후부키 팀으로 넘어간다.**
설계서: `handoff/BLENDER_REPLACEMENT_DESIGN_2026-11-18.md`
· Drive: https://drive.google.com/file/d/1ta1QnaxvLeR92vsdFTF9ioY2obdSetnb/view

전달 경로: 사용자가 GPT DOTS AI의 후부키에게 직접 전달한다. 현재 Astra에는
해당 세션의 직접 명령 통로가 연결되어 있지 않다. 아래 "후부키에게 복사해서 보낼 지시"를
사용자가 후부키에게 그대로 붙여넣으면 인수인계가 완료된다.

## 후부키에게 복사해서 보낼 지시

```text
전체 총괄은 Astra야. 너는 GPT DOTS AI의 후부키로서 Orca 밖에서 에셋 제작·검수팀을 독립 운영해.
Claude와 너는 동급이고, Muse·Meta·Pickle은 네가 직접 지휘해.

Three.js 임시 모델을 Blender 정식 GLB 모델로 교체하는 작업이 이제 네 책임이야.
설계서는 handoff/BLENDER_REPLACEMENT_DESIGN_2026-11-18.md에 있어
(Drive: https://drive.google.com/file/d/1ta1QnaxvLeR92vsdFTF9ioY2obdSetnb/view).
파이프라인은 모델 1개당 Blender 모델링 → GLB 내보내기 → AssetLoader 작성 →
비주얼 파일 연결 → 검증 → 검증 후 절차 코드 제거 순이고, 본뜰 패턴은
Story24MineShellAssetLoader / Story24MineVisual의 proceduralMeshes Set 방식이야.
GLB 검증 전에는 절차 코드를 지우지 말고, GLB가 안 뜨면 절차 모델이 그대로 보이는
폴백을 유지해.

우선순위는 설계서 표대로야. 1순위 주방 공용(Kitchen34InteractiveScene, 절차 27)은
kitchen.glb / props.glb가 이미 있어서 먼저 이 GLB가 어디까지 커버하는지 확인하고
남는 부분만 Blender로 만들어. 2순위는 스토리 1-6 플레이 경로(Story12 23, Story13 19,
Story14 18 순). 3순위는 이미 GLB가 있는 스토리의 나머지 절차 부분, 4순위는 큰 절차 파일들,
5순위는 나머지야.

Astra가 모델 1개 = 워커 1명 = 파일 1개로 워커들에게 배정해. 같은 비주얼 파일은
두 명이 건드리지 않아. 워커는 커밋/푸시하지 않고 Astra만 커밋해.
네 팀은 모델마다 GLB 로딩, 절차 모델 숨김, 충돌/스폰 위치, 화면 캡처 비교를 검수하고,
검증 전에는 구현 완료 / 검증 대기로 보고해. 결과는 내가 Astra에게 전달할게.
```

## 소유권 정리 (사용자 확인용)

| 담당 | 범위 |
|---|---|
| 후부키 팀 | Blender 교체 작업 전체 소유. 모델링·GLB·AssetLoader·비주얼 연결·검증. Muse·Meta에게 코드 검수, Pickle에게 이미지 검수를 배정 |
| Astra (총괄) | 모델 1개 = 워커 1명 = 파일 1개로 워커 배정. 완료 코드 통합·main 반영(커밋/푸시는 Astra만). 배정 지시서: `handoff/ASTRA_BLENDER_DISPATCH_2026-11-19.md` |
| Muse | 멀티플레이 구현 (2026-11-19 00:23 착수). Blender 파일은 건드리지 않음 |
| Meta | 코드 전체 오딧 계속. Blender 파일은 건드리지 않음 |

## 모델 1개당 완료 기준 (설계서 체크리스트 요약)

- [ ] .blend가 `build/submissions/astra-<스토리>-<이름>/v1/`에 있음
- [ ] GLB가 `public/assets/astra/<이름>-v1.glb`에 있음 (되도록 2MB 이하, 교체 시 `-v2`)
- [ ] AssetLoader가 있고 `load*()`가 GLB를 불러옴
- [ ] 비주얼 파일이 GLB 성공 시 절차 메시를 숨김, 실패 시 절차 모델 그대로 보임
- [ ] `tsc --noEmit` 0개, esbuild 통과, Playwright 스토리 페이지 로딩 확인
- [ ] Fubuki QA 통과 후 절차 코드 제거 (별도 커밋)

## 참고

- 본뜰 로더: `src/visual/levels/Story24MineShellAssetLoader.ts`
- 본뜰 연결: `src/visual/levels/Story24MineVisual.ts`
- GLB 목록: `public/assets/astra/` (11개), `public/assets/sets/`, `public/assets/story-1-6/`
- Blender 원본: `art/`, `build/submissions/astra-*/v1/`
- 주의: 노드 이름·스케일·원점을 함부로 바꾸지 말 것 (충돌 박스·스폰 위치·장비 부착점 의존).
  바꾸면 Kitchen34PlayController 쪽도 같이 봐야 함.
