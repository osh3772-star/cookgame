# Gemini 모닥불 시각 모듈 구현 결과 (`구현 완료 / 검증 대기`)

- 파일: `src/visual/fx/KitchenCampfireVisual.ts`, `ops/dispatch/2026-11-17-stage6/gemini-campfire-visual-result.md`
- 공개 API: `CampfireVisualState`, `KitchenCampfireVisual` (`root`, `workAnchor` y=0.80m, `setState`, `update`, `dispose`)
- 3D 구성(제작 개발값 · 승인 GLB 아님): 지름 ~0.65m 돌 테두리, 숯·재 바닥, 교차 장작+연료 장작 4조각, 철제 삼각 거치대·상단 링
- 동적 효과: `heatEnabled && fuelUnits > 0` 및 연료 비율에 따라 숯 emissive·불꽃 5개·불티 풀(14)·연기 풀(10) 구동, 연료 0 시 소멸
- 소유권: 매 프레임 재할당 없음, `update(dt)`만 사용(음수/비유한 무시), 반복 `dispose()` 시 자체 자원·`root`만 해제(외부 자식 무해)
- 미실행: 테스트·타입체크·빌드·렌더/시각 확인·해시조사·QA문서 미실행 (후부키 검수 대기)
