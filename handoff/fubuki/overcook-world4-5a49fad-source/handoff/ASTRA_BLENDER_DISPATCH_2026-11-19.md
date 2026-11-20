# Astra 배정 지시 — Blender 교체 작업 (2026-11-19)

작성: 뮤즈 (사용자 지시, 2026-11-19 00:23). Astra가 Codex 세션에서 읽고 워커들에게 배정한다.
설계서: `handoff/BLENDER_REPLACEMENT_DESIGN_2026-11-18.md`
후부키 인수인계서: `handoff/FUBUKI_BLENDER_HANDOVER_2026-11-19.md` (사용자가 후부키에게 직접 전달)

## 배정해줘 (사용자 지시 — 잊지 말 것)

Blender 모델링 작업을 워커들에게 배정해줘. **모델 1개 = 워커 1명 = 파일 1개.**
한 워커가 한 모델의 .blend + GLB + AssetLoader + 비주얼 연결까지 책임진다.
워커가 알아서 가져가지 말고 네가 할당해. 같은 비주얼 파일은 두 명이 건드리지 않게 해.
한 번에 여러 모델을 병렬로 하되, 파일 소유권이 겹치지 않게 나눠줘.

## 우선순위 (설계서 표대로)

1. **주방 공용** — Kitchen34InteractiveScene (절차 27). 단, `kitchen.glb`/`props.glb`가
   이미 있으니 먼저 이 GLB가 어디까지 커버하는지 확인하고 남는 부분만 Blender로 만든다.
   이 확인부터 워커 1명에게 맡겨줘.
2. **스토리 1-6 플레이 경로** — Story12 (23) → Story13 (19) → Story14 (18) 순.
3. **이미 GLB가 있는 스토리의 나머지 절차 부분** — Story22 (14), Story24 (14),
   Story31 (12), Story32 (6), Story35 (12). GLB 로더가 이미 있어서 연결만 하면 됨.
4. **큰 절차 파일들** — Story25 (29), Story42 (22), Story36 (22), Story15 (22),
   Story23 (21), Story41 (18), Story26 (18), RotatingIsland (18), SurfStory34 (16).
5. **나머지** — Story21 (3), Story11 (3), RiverEnvironment (3) 등 작은 것들.

## 모델 1개당 파이프라인 (워커 작업서에 그대로 넣어줘)

1. Blender 모델링 — `build/submissions/astra-<스토리>-<이름>/v1/<이름>.blend`.
   스케일·원점·축을 게임 좌표계에 맞추고, 노드 이름을 계약대로 짓는다.
2. GLB 내보내기 — `public/assets/astra/<이름>-v1.glb` (텍스처 포함, Draco는 기존과 동일하게).
3. AssetLoader 작성 — `src/visual/levels/<이름>AssetLoader.ts`.
   Story24MineShellAssetLoader를 그대로 본뜬다.
4. 비주얼 파일 연결 — 해당 `<이름>Visual.ts`에서 절차 메시를 `proceduralMeshes` Set에 모으고,
   GLB 성공 시 숨기고 실패 시 절차 모델을 그대로 둔다.
5. 검증 — 스토리 페이지에서 GLB 표시·절차 숨김·충돌/스폰 위치 확인.
   `tsc --noEmit` 0개, esbuild 통과, Playwright 로딩 확인.
6. 절차 코드 제거 — 검증이 끝난 뒤에만, 별도 커밋으로.

## 규칙

- 워커는 커밋/푸시하지 않는다. Astra만 커밋한다.
- GLB 검증 전에 절차 코드를 지우지 않는다. 검증 전 결과는 `구현 완료 / 검증 대기`로 보고한다.
- 노드 이름·스케일·원점을 함부로 바꾸지 않는다. 바꾸면 Kitchen34PlayController 쪽도 같이 본다.
- 새 GLB는 되도록 2MB 이하. 바꾸면 파일명을 `-v2`로 올리고 로더 URL도 같이 바꾼다.
- Fubuki QA가 모델마다 검수한다 (GLB 로딩, 절차 숨김, 충돌/스폰, 캡처 비교).
  QA 통과 전에는 절차 코드를 제거하지 않는다.
- Muse는 멀티플레이 구현 중이라 Blender 파일을 건드리지 않는다.
  Meta는 코드 오딧 중이라 Blender 파일을 건드리지 않는다. 배정에서 제외해줘.
