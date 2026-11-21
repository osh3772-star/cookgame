# Gemini 작업 결과 보고: DLC 용기(`cup`, `grill_rack`) GLB·매니페스트 생성 및 `KitchenDlcVesselLibrary` 구현

- **작업자**: Gemini (Orca 보조 구현 워커)
- **태스크 ID**: `task_20521276a170`
- **상태**: `구현 및 생성 완료 / 검증 대기`
  - *참고: Blender B(`C:\Program Files\Blender Foundation\Blender 5.3\blender.exe`)를 사용해 자산 생성 작업을 수행했으며, 운영 지침에 따라 테스트·타입검사·빌드·렌더 검수·GLB 검증은 실행하지 않고 후부키(Fubuki) 팀에 검수를 인계합니다.*

## 1. 생성 파일 목록

1. `ops/domains/E/build_dlc_vessels.py` (Blender B 자산 생성 스크립트)
2. `build/submissions/kitchen-dlc-vessels/1/vessels.glb` (독립 `cup`, `grill_rack` GLB)
3. `build/submissions/kitchen-dlc-vessels/1/manifest.json` (호환 제작 치수·그립·바닥 restAnchor 명세)
4. `src/visual/fx/KitchenDlcVesselLibrary.ts` (`KitchenDlcVesselLibrary` 로더 및 타입 정의)
5. `ops/dispatch/2026-11-17-stage5/gemini-vessels-result.md` (본 결과 보고서)

## 2. GLB 루트 및 좌표·치수·앵커 명세

- **릴리스**: `kitchen-dlc-vessels-v1` (`specVersion: "1.0.0"`)
- **좌표계**: glTF `+Y up, +Z front`, 각 루트 원점 `(0, 0, 0)` 바닥 기준 (`restAnchor.position = [0, 0, 0]`)
- **치수 기록 기준**: `COMPATIBLE_AUTHORED_VALUES` (`compatible_authored`) — 원작 실측 치수가 아닌 `0.80u` 조리대·음료 디스펜서·바비큐 그릴 호환 제작값임을 manifest에 명시.

| Root ID | 형태 설명 | 치수 (`width × height × depth`, m) | `restAnchor.position` | `gripAnchor` (`carry_socket`) | `gripAnchors.hand_r_socket` | 부착 포인트 (`points`) |
|---|---|---|---|---|---|---|
| `cup` | 손잡이 없는 음료/스무디용 텀블러 컵 (`isMug: false`, `vesselType: "drinking_cup"`) | `0.182 × 0.180 × 0.182` | `[0, 0, 0]` | `[0, 0.09, 0.08]` | `[0.078, 0.095, 0]` | `contents: [0, 0.11, 0]`, `rim: [0, 0.18, 0]` |
| `grill_rack` | 받침 다리·스테인리스 창살·양측 단열 핸들을 갖춘 구이/꼬치 그릴 랙 (`vesselType: "grill_skewer_rack"`) | `0.440 × 0.068 × 0.286` | `[0, 0, 0]` | `[0, 0.045, 0.15]` | `[0.205, 0.052, 0]` | `contents: [0, 0.042, 0]` |

- 각 루트 하위에 `<id>_surface` 배칭 메시(4 PBR 재질 프리미티브) 및 `<id>_restAnchor`, `<id>_grip_carry_socket`, `<id>_grip_hand_r_socket`, `<id>_contents` (및 `cup_rim`) 자식 노드 포함.

## 3. `KitchenDlcVesselLibrary` 공개 API (`src/visual/fx/KitchenDlcVesselLibrary.ts`)

- **Export 타입** (공용 `contracts/**` 무수정, 파일 내부 정의):
  - `DlcVesselId = 'cup' | 'grill_rack'`
  - `DlcVesselSocket = 'carry_socket' | 'hand_r_socket'`
  - `DlcVesselAnchor`, `DlcVesselDimensions`, `DlcVesselSpec`, `DlcVesselManifest`
  - `KitchenDlcVesselAvailability` (`DlcVesselAvailability`)
- **클래스 멤버 및 메서드**:
  - `readonly manifest: DlcVesselManifest`
  - `static async load(glbUrl = defaultUrl): Promise<KitchenDlcVesselLibrary>`
  - `createVessel(id: 'cup' | 'grill_rack'): Object3D`
    - 라이브러리가 `dispose()` 되었거나, 알 수 없는 ID이거나, GLB 내 해당 루트(`cup`, `grill_rack`)가 존재하지 않을 경우 자동 절차 폴백으로 성공을 가장하지 않고 즉시 `Error`를 던집니다.
    - 복제된 인스턴스는 자체 트랜스폼을 소유하며 geometry/material은 라이브러리가 공유 소유합니다.
  - `hasVessel(id: string): boolean`
  - `getAvailability(): KitchenDlcVesselAvailability`
  - `grip(id: DlcVesselId, instance: Object3D, socket: Object3D, socketName?: DlcVesselSocket): void`
  - `rest(id: DlcVesselId, instance: Object3D, surface: Object3D): void`
  - `point(id: DlcVesselId, instance: Object3D, name: string): Object3D`
  - `dispose(): void` (`disposeStory16Objects`를 통해 공유 geometry/material 해제)

## 4. 후부키(Fubuki) 팀 검수 요청 항목

1. **GLB 구조 및 시각 검수 (Pickle / Muse)**
   - `build/submissions/kitchen-dlc-vessels/1/vessels.glb` 내 `cup`, `grill_rack` 루트 존재 여부, 원점 `(0, 0, 0)` 바닥 정렬(`Ymin = 0`), PBR 재질 및 저폴리 주방 스타일 적합성 검수.
   - `cup`이 머그(측면 루프 손잡이)가 아닌 마시는 용기(텀블러 컵) 형태인지 확인.
2. **매니페스트 및 치수·앵커 검수 (Meta / Muse)**
   - `build/submissions/kitchen-dlc-vessels/1/manifest.json`의 치수(`dimensions`), `restAnchor`, `gripAnchor`, `points` 및 `measurementBasis: "COMPATIBLE_AUTHORED_VALUES"` 표기 확인.
   - `0.80u` 조리대, 음료 디스펜서(`drink_dispenser`), 바비큐 그릴(`grill`) 및 캐릭터 `carry_socket` 장착 시 간섭 여부 검수.
3. **로더 API 및 타입체크 검수 (Muse / Meta)**
   - `src/visual/fx/KitchenDlcVesselLibrary.ts`의 TypeScript 타입체크, `load()`, `createVessel('cup' | 'grill_rack')`, `getAvailability()`, `dispose()` 동작 및 누락 루트 시 예외 발생 여부 검수.
