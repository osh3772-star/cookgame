# Gemini 작업 결과 보고: 풀무 바람 FX 모듈 (`KitchenBellowsFx`)

- **작업자**: Gemini (Orca 보조 구현 워커)
- **태스크 ID**: `task_8a4ae44b3017`
- **상태**: `구현 완료 / 검증 대기`
  - *참고: 운영 지침에 따라 테스트·타입체크·빌드·린트·코드 리뷰·렌더·브라우저 QA·성능 측정은 실행하지 않았으며, 기존 `KitchenApplianceFx.ts`, 계약, `kitchen`/`story16` 파일, 공용 원장, 잠금 파일은 수정하지 않았습니다. 아래 수치는 모두 미검증 제작값입니다.*

## 1. 생성 파일

1. `src/visual/fx/KitchenBellowsFx.ts`
2. `ops/dispatch/2026-11-17-stage5/gemini-bellows-fx-result.md`

## 2. 공개 API (`src/visual/fx/KitchenBellowsFx.ts`)

```ts
export class KitchenBellowsFx {
  constructor(anchor: Object3D);
  setActive(active: boolean): void;
  update(deltaSeconds: number): void;
  dispose(): void;
}
```

- **`constructor(anchor: Object3D)`**: 전달받은 `bellows_nozzle` 앵커 아래에 `KitchenBellowsFx` 이름의 자체 `Group`을 생성해 부착하고(`visible = false`), 바람 선분(`LineSegments`) 12개 슬롯과 공기 입자(`InstancedMesh`) 8개 슬롯 및 동적 버퍼·재질을 1회 선할당합니다.
- **`setActive(active: boolean)`**: `true` 동안만 새 입자를 방출합니다. 이미 같은 `active` 상태일 때는 즉시 반환해 진행 중인 입자를 재시작하거나 자원을 재할당하지 않습니다. `false`로 전환하면 새 방출을 멈추고, `false -> true` 전환 시에만 첫 `update(dt)`에서 지연 없이 방출되도록 누산기를 1회 프라임합니다.
- **`update(deltaSeconds: number)`**: 호출자가 넘긴 `deltaSeconds`만으로 입자 수명과 방출을 진행합니다(자체 `requestAnimationFrame` 루프나 타이머 없음). `deltaSeconds <= 0`이나 비유한값, `dispose()` 이후 호출은 무시합니다. 활성 입자가 모두 수명 종료(`<= 0.36초`)로 사라지면 버퍼를 0으로 정리한 뒤 `group.visible = false`로 숨깁니다.
- **`dispose()`**: 자체 `Group`을 `anchor`에서 분리(`removeFromParent()`)하고 `KitchenBellowsFx`가 생성한 자원만 해제합니다. 반복 `dispose()`와 `dispose()` 이후 `setActive()`/`update()`는 안전하게 무시합니다.

## 3. 향후 호출부 연결 예시

> 본 작업 범위에는 씬/컨트롤러 연결 수정이 포함되지 않으며, 아래는 후속 연결용 예시입니다.

```ts
// 1) 씬 생성(또는 풀무 GLB 마운트) 시 1회 생성
const nozzleAnchor = dlcLibrary.point('bellows', bellowsObj, 'nozzle');
const bellowsFx = new KitchenBellowsFx(nozzleAnchor);

// 2) 프레임 루프에서 bellowsActive 상태 전달 및 시간 진행
const { bellowsActive } = controller.getGrillHeatSnapshot();
bellowsFx.setActive(bellowsActive);
bellowsFx.update(dtSec);

// 3) 씬/컨트롤러 종료 시(GLB 라이브러리 dispose 이전) 1회 해제
bellowsFx.dispose();
```

## 4. 자원 소유권 및 비간섭 경계

- **모듈 소유 및 해제 자원**:
  - 자체 `Group`(`KitchenBellowsFx`)
  - 바람 선분 `LineSegments` + `BufferGeometry` (`Float32Array` 동적 `BufferAttribute`) + `LineBasicMaterial`
  - 공기 입자 `InstancedMesh` (`moteMesh.dispose()`) + `OctahedronGeometry(1, 0)` + `MeshBasicMaterial`
  - 고정 크기 슬롯 풀 배열 및 재사용 포즈 객체(`tempPose: Object3D`) — 매 프레임 geometry/material/Vector3 할당 없음
- **비소유 자원(해제·변경 금지)**:
  - 생성자에 전달된 외부 `anchor`(`bellows_nozzle`) 및 부모 `bellows` GLB 인스턴스
  - 외부 GLB의 geometry/material (`dispose()`는 `this.group.removeFromParent()` 후 자체 생성 자원 5종만 해제)

## 5. 미검증 시각 파라미터 (제작값 · 원작 실측값 아님)

> 기존 소화기 분말(`#f9fcff`, 40개 고밀도 구름, 중력 낙하) 및 스테이션 불꽃(`#f66531` / `#ffcb50`)과 구분되도록 중립 회청색 저밀도 바람 선·입자로 저작한 **제작값**입니다. 원작 실측 수치가 아닙니다.

| 레이어 | 항목 | 제작값 | 비고 |
|---|---|---|---|
| 바람 선 (`LineSegments`) | 풀 크기 / 방출 간격 | `12`개 / `0.032s` | `unitHash` + 황금각(`GOLDEN_ANGLE`) 분포 |
| 바람 선 (`LineSegments`) | 수명 / 진행 거리 (`+Z`) | `0.24 ~ 0.32s` / `0.46 ~ 0.62m` | 노즐 시작 오프셋 `+0.015m`, 꼬리-머리 길이 `sin(π·u)` 감쇠 |
| 바람 선 (`LineSegments`) | 방사 확산 / 상승 | `0.055 ~ 0.100m` / `0.015 ~ 0.040m` | 로컬 `+Z` 원뿔형 바람 결 |
| 바람 선 (`LineSegments`) | 색상 / 불투명도 | `0xcbd5e1` / `0.36` | 중립 쿨슬레이트 톤, `depthWrite: false` |
| 공기 입자 (`InstancedMesh`) | 풀 크기 / 방출 간격 | `8`개 / `0.048s` | `OctahedronGeometry(1, 0)` (8면체 저폴리) |
| 공기 입자 (`InstancedMesh`) | 수명 / 진행 거리 (`+Z`) | `0.26 ~ 0.36s` / `0.42 ~ 0.58m` | 반경 `0.006 ~ 0.010m`, Z축 `2.4`배 신장 |
| 공기 입자 (`InstancedMesh`) | 색상 / 불투명도 | `0xd8e0e6` / `0.22` | 저밀도 반투명 공기 입자, `depthWrite: false` |

## 6. 후부키(Fubuki) 팀 검수 항목

1. **타입체크 및 API 시그니처 검수 (Meta / Muse)**
   - `src/visual/fx/KitchenBellowsFx.ts`가 프로젝트 TypeScript 설정에서 오류 없이 컴파일되는지, `constructor(anchor: Object3D)`, `setActive(active: boolean)`, `update(deltaSeconds: number)`, `dispose()` 공개 시그니처가 일치하는지 확인.
2. **상태·풀·시간 진행 단위 검수 (Muse / Meta)**
   - `setActive(true)`를 매 프레임 반복 호출해도 기존 입자가 초기화되거나 버퍼/재질이 재할당되지 않는지 확인.
   - `setActive(false)` 전환 시 신규 방출이 즉시 멈추고, `update(dt)`를 통해 최대 `0.36s` 내에 기존 입자가 소멸해 그룹이 숨겨지는지(`visible === false`) 확인.
   - `deltaSeconds <= 0` 또는 `NaN`, 반복 `dispose()`, `dispose()` 이후 `setActive`/`update` 호출 시 예외 없이 무시되는지 확인.
3. **자원 소유권 검수 (Muse)**
   - `dispose()` 호출 후 `anchor.children`에서 `KitchenBellowsFx` 그룹만 제거되고, `anchor` 자체와 다른 형제 노드 또는 외부 GLB geometry/material의 `dispose`가 호출되지 않는지 확인.
4. **시각 구분 및 방향 검수 (Pickle, 후속 씬 연결 시)**
   - `bellows_nozzle` 로컬 `+Z` 방향으로 짧고 옅은 바람 선/입자가 분출되는지, 소화기 분말·그릴 불꽃과 색·밀도·형태가 명확히 구분되는지 확인.
