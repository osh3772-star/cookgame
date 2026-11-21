# DLC 용기 GLB 런타임 연결 결과서

- 실제 작업자: **Claude Opus 5.5** (`claude-opus-5-5`, effort high). 파일명의 gemini는 작업서 경로 호환용이다(Task `task_d45e9d64d9d9` 재배정).
- 상태: **구현 완료 / 검증 대기** (후부키 판정 전)
- 기준: `596671e` 위의 작업 트리. 기존 풀무·열원 변경(`KitchenHeatSource.ts`, 걸이·grip, 가열률)은 그대로 유지했다.
- 실행하지 않은 것: 테스트, 타입 검사, 린트, 빌드, 코드 리뷰, GLB 검사, 브라우저 실행, 해시 대조. 공개 사본은 `cp` 후 파일 크기만 확인했다(165,356 / 6,540 바이트, 원본과 같음).
- 커밋·푸시하지 않음(Astra 담당). fx 로더·contracts·`kitchen-simulation.ts`·`KitchenHeatSource.ts`·잠금 파일은 수정하지 않음.

## 1. 변경 파일

| 파일 | 변경 |
|---|---|
| `src/visual/kitchen/Kitchen34InteractiveScene.ts` | `attachDlcVesselLibrary`, `hasDlcVesselLibrary`, `getDlcVesselMountSummary`, `syncVesselContents`. cup·grill_rack GLB를 생성하고 rest/grip/contents 앵커로 배치. 엔티티 해제 공통화(`releaseEntry`). mountSummary 선택 필드 추가. |
| `src/visual/kitchen/Kitchen34PlayController.ts` | 생성 옵션 `dlcVesselLibrary`, `attachDlcVesselLibrary`. 시뮬레이션 용기 내용물을 표시 토큰으로 변환해 씬에 전달. 스냅샷 `dlcVessels`. |
| `src/visual/kitchen/FubukiVerificationPanel.ts` | 상태 줄 "용기 GLB" 1줄 추가(루트 일치 수, 컵·그릴 랙 GLB/폴백 수). |
| `src/visual/story16/Story16PlayableApp.ts` | `loadDlcVesselLibraryOnce`(공개 → 번들 순서, 오류 보존), 컨트롤러에 전달·재연결, 보고 필드 추가, 해제 순서. |
| `public/assets/story-1-6/dlc-vessels.glb` | `build/submissions/kitchen-dlc-vessels/1/vessels.glb` 복사본 |
| `public/assets/story-1-6/dlc-vessels-manifest.json` | `build/submissions/kitchen-dlc-vessels/1/manifest.json` 복사본 |
| `ops/dispatch/2026-11-17-stage5/gemini-vessel-integration-result.md` | 이 문서 |

## 2. 새 공개 심볼
- `Story16PlayableApp.ts`: `STAGE5_PUBLIC_DLC_VESSEL_GLB_URL = '/assets/story-1-6/dlc-vessels.glb'`
- `Kitchen34InteractiveScene.ts`:
  - `DlcVesselMountSummary`, `VesselContentsTokens`
  - 메서드 `attachDlcVesselLibrary()`, `hasDlcVesselLibrary()`, `getDlcVesselMountSummary()`, `syncVesselContents()`
  - `Kitchen34MountSummary`의 선택 필드 `dlcVesselLibraryAttached`, `dlcVesselsExpected`, `dlcVesselsMatched`. 용기 라이브러리가 연결됐을 때만 들어가므로 W-Stage 3/4의 `toEqual` 형태는 바뀌지 않는다.
- `Kitchen34PlayController.ts`:
  - 메서드 `attachDlcVesselLibrary()`
  - 생성 옵션 `dlcVesselLibrary`
  - `Kitchen34PlaySnapshot.dlcVessels: DlcVesselMountSummary`

## 3. 표시 규칙 (manifest 앵커 사용)
- **로딩 조건**: 시뮬레이션의 `cup`·`grill_rack` 엔티티는 `KitchenDlcVesselLibrary.hasVessel(id)`가 참이면 `createVessel(id)` GLB 클론으로 그린다. 엔티티마다 홀더 Group이 하나 있고, 클론은 아래 앵커 규칙으로 붙는다.
- **작업대에 놓임** → `rest(id, inst, 해당 스테이션 앵커)`
  - 그릴: `grill_workPoint` 노드
  - 음료 기계: `drink_dispenser_workPoint` 노드
  - 그 외 Base 작업대: 기존 `fx_anchor_<stationId>`
  - 앵커가 없으면 홀더(월드 workPoint)
- **들고 있음** → `grip(id, inst, carry_socket, 'carry_socket')`. 셰프의 carry_socket이 없으면(헤드리스) 홀더에 rest한다.
- **내용물** → `point(id, inst, 'contents')` 노드에 표시한다. 노드가 없으면 manifest `points.contents` 좌표에 프레임을 만들고 개수를 센다.
  - 재료 잎: Base/DLC 재료 GLB를 축소해서 쓰고, 없으면 팔레트 색 상자.
  - 블렌드 결과(`blend:<재료>`): 액체 원통.
  - 탄산·소스: 기계 FX와 같은 색의 액체·방울.
  - 그릴 랙 내용물 상태: 조리 중·완료는 `cooking`, 경고는 `warning`, 탄 것은 `ruined`. 컵은 `prepared`.
- **GLB 용기는 클론을 유지**한다. 상태가 바뀌어도 클론을 다시 만들지 않고 내용물만 갱신한다. 폴백 용기는 기존처럼 상태 시그니처로 다시 만든다.
- **바꾸지 않은 동작**: Base34 용기, `blender_pitcher`(도킹 소품 / 들 때 GLB), 풀무 걸이·grip.
- **절차 폴백**은 라이브러리 미로딩이나 루트 누락일 때만 쓴다. `createVessel`이 예외를 던지면 `createFailures`와 `lastCreateError`에 기록한다.

## 4. 보고 필드 (`runFubukiFullQaSuite()` 추가, 판정 없음)
`dlcVesselLibraryLoaded`, `dlcVesselSource`, `dlcVesselLoadError`, `dlcVesselAvailability`(라이브러리 `getAvailability()` 원값), `dlcVesselLiveGlb` / `dlcVesselLiveFallback`(현재 화면의 `{cup, grill_rack}` 수, 주방이 열려 있지 않으면 null), `dlcVesselCreateFailures`, `dlcVesselLastCreateError`, `dlcVesselContentsAnchorFallbacks`.

두 경로가 모두 실패하면 `dlcVesselLibraryLoaded:false`, `dlcVesselSource:null`, `dlcVesselLoadError`에 경로별 실제 오류 메시지가 남는다. 성공 상수나 PASS 판정은 없다.

## 5. 자원 소유·해제 순서
- 라이브러리는 앱이 한 번만 로드해 컨트롤러·씬에 빌려준다. 코스 전환은 새 시뮬레이션만 만들고 라이브러리를 재사용한다.
- 씬은 클론의 지오메트리·재질을 해제하지 않는다. 절차 메시(`proceduralOwned`)만 해제한다. 클론이 셰프 carry_socket이나 스테이션 앵커 밑에 있을 수 있어 `releaseEntry`가 명시적으로 `removeFromParent()` 한다(엔티티 소멸, 시그니처 변경, 라이브러리 재연결, 씬 dispose 때 모두).
- 앱 종료 순서(`disposeSceneResources`): 컨트롤러·씬 dispose → **용기 라이브러리** → DLC 재료 라이브러리 → DLC 기구 라이브러리 → Base34 라이브러리. 용기 라이브러리는 한 번만 해제한다.

## 6. 미검증·남은 사항
- carry_socket 뼈의 축 방향에 따라 grip된 컵·랙이 기울 수 있다. Base 항목은 위치만 따라가고 회전하지 않으므로 두 방식이 섞여 있다. 시각 확인이 필요하다.
- 컵·랙의 더러운(DIRTY) 외형은 GLB에 없어 같은 모델로 표시한다(Base 용기도 별도 더러운 모델 없음).
- 블렌더 피처 내용물은 이번 범위 밖이다(cup·grill_rack만).
- 헤드리스(셰프 소켓 없음)에서는 들고 있는 용기를 홀더 위치(기존 오프셋 규칙)에 rest한다.

## 7. 후부키 검수 항목
1. 타입 검사, 기존 테스트 회귀(W-Stage 3/4 mountSummary `toEqual`, 코스 순회, 풀무 관련 동작).
2. `/assets/story-1-6/dlc-vessels.glb`·`dlc-vessels-manifest.json` 응답과 원본 일치(해시).
3. 음료 기계 위 `cup_1`, 보조대 `cup_2`, 그릴 위 `grill_rack_1`이 GLB로 보이는지. 바닥 정렬(rest), 들 때 carry_socket 위치·방향(grip), 다시 내려놓기, 반납대·싱크로 이동.
4. 내용물: 꼬치 재료가 랙 contents 위치에 줄지어 보이고 조리 단계에 따라 바뀌는지. 스무디·탄산·플로트가 컵 contents에 액체로 보이는지.
5. 코스 전환·모드 전환·앱 종료 뒤 셰프 소켓에 클론이 남지 않는지, 해제된 지오메트리 사용 오류가 없는지.
6. 라이브러리 로드 실패(공개·번들 경로 둘 다)를 흉내 냈을 때 절차 폴백 표시, `dlcVesselLoadError`, 패널 "미연결" 표기.
7. 보고 필드 값이 화면 상태와 맞는지(GLB/폴백 수, contents 앵커 폴백 수).
