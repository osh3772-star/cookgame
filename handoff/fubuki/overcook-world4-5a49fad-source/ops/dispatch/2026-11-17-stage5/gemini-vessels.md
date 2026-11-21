# Astra 배정: 컵·그릴 랙 GLB와 로더 제작

로더 API 구현 완료 후의 후속 구현 작업이다. 현재 Stage 5의 cup·grill_rack이 절차 폴백으로 보이므로 실제 자산을 준비한다. 총괄 Astra, 검수 후부키. 테스트·타입검사·빌드·렌더 검수·GLB 검증은 실행하지 않는다. Blender로 자산을 생성하는 것은 제작 작업으로 수행한다.

수정/생성 허용 파일:
- `ops/domains/E/build_dlc_vessels.py`
- `build/submissions/kitchen-dlc-vessels/1/vessels.glb`
- `build/submissions/kitchen-dlc-vessels/1/manifest.json`
- `src/visual/fx/KitchenDlcVesselLibrary.ts`
- `ops/dispatch/2026-11-17-stage5/gemini-vessels-result.md`

기존 `ops/domains/E/build_dlc_ingredients.py`, `Kitchen34AssetLibrary.ts`, `KitchenDlcAssetLibrary.ts` 및 규격을 필요한 범위만 읽는다. Blender 경로는 기존 toolchain/execution manifest에서 찾는다. 별도 설치는 하지 않는다.

1. 기존 저폴리 주방 스타일에 맞는 독립 cup, grill_rack 루트를 제작한다. 컵은 마시는 용기이며 머그로 바꾸지 않는다. 기존 Base34·DLC 팩은 수정하지 않는다. 원작 실측 치수로 표시하지 않고 호환 제작값으로 manifest에 기록한다.
2. GLB는 +Y up, +Z front, 루트 원점 (0,0,0). 물체 크기·그립·바닥 rest anchor를 manifest에 기록한다. 기존 0.80u 조리대와 담기·들기 사용을 고려한다. 텍스처가 필수가 아니면 현재 팩의 PBR 재질을 참고해 코드로 생성한다.
3. 로더는 `KitchenDlcVesselLibrary.load(url?)`, `createVessel(id: 'cup' | 'grill_rack')`, readonly manifest, dispose()를 제공한다. 기존 라이브러리와 같은 geometry/material 공유·해제 소유권을 따른다. 새 파일에서 타입을 정의하고 공용 contracts는 변경하지 않는다. 실제 root가 없으면 명확한 오류를 남기며 자동 폴백으로 성공을 가장하지 않는다.
4. 생성 스크립트를 실행해 실제 GLB와 manifest를 납품한다. 생성 후 검사/테스트를 별도로 실행하지 않는다. 구현·자산 생성 완료와 검수 통과를 구분한다.

Claude는 kitchen/story16의 풀무·열원 코드를 수정 중이다. 그 파일과 기존 두 DLC 로더를 수정하지 않는다. 새 팩 연결은 Astra가 별도 배정한다. 완료 시 파일·root·API·좌표/치수·후부키 검수 요청을 결과서에 적고 worker_done으로 보고한다. commit/push는 Astra 담당이다.
