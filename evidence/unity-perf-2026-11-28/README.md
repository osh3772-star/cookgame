# 실행 파일 CPU·RAM 최적화와 버그 수정 — 설계와 결과 (2026-11-28, Claude)

브랜치 `claude/perf-cpu-ram`. 병합과 검증은 뮤즈가 맡는다.

## 1. 한눈에 보기

| 화면 | 항목 | 수정 전 | 수정 후 |
|---|---|---|---|
| 타이틀·월드맵 | CPU (코어 몇 개분) | 4.10 | **1.18** (−71%) |
| 타이틀·월드맵 | RAM (작업 집합) | 1,282 MB | **1,210 MB** (−6%) |
| 타이틀·월드맵 | GPU 3D 사용률 | 85% | **37%** |
| 스테이지 1-3 | CPU / RAM / GPU | 2.87 / 1,243 MB / 96% | **0.74 / 1,203 MB / 49%** (CPU −74%) |
| 스테이지 4-4 | CPU / RAM / GPU | 3.81 / 1,394 MB / 71% | **1.26 / 1,336 MB / 45%** (CPU −67%) |
| 비치 06 | CPU / RAM / GPU | 2.97 / 1,269 MB / 91% | **0.69 / 1,213 MB / 43%** (CPU −77%) |

- RAM은 3~6%만 줄었다. RAM을 크게 줄이려면 4장 1번(월드별 카탈로그 분리)이 필요하다. CPU와 GPU는 프레임 제한과 매 프레임 작업 정리로 크게 줄었다.
- CPU 4.10은 "코어 4개가 쉬지 않고 도는 만큼"이라는 뜻이다(논리 CPU 16개 PC 기준).
- 측정: 1280×720 창 모드, 시작 후 15초(스테이지는 25초) 기다린 뒤 1초 간격으로 45초 동안 기록한 평균이다.
- 측정 PC: AMD Radeon 780M 내장 GPU. 그래픽 메모리도 시스템 RAM을 쓴다.
- 측정 시간대는 메일박스 CLAUDE.md 보드에 미리 적었고, 그동안 Unity 배치는 돌지 않았다.
- 수정 전 수치는 본진 main(c2a1ba8)에 측정 훅만 넣은 빌드로 쟀다. 원래 쓰던 프로덕션 exe 폴더(`Overcooked2URP_production\Builds`)는 측정 시점에 지워져 있어 쓸 수 없었다.

## 2. 원인

1. **프레임 제한이 없다 (가장 큰 원인).** 품질 설정 두 단계 모두 vSyncCount가 0이고, 코드 어디에서도 targetFrameRate를 정하지 않는다. 그래서 타이틀 화면에서도 GPU가 버티는 만큼 프레임을 계속 그린다. runInBackground가 켜져 있어서 창이 뒤로 가도 똑같이 돈다.
2. **매 프레임 같은 값을 다시 쓰는 코드가 많다.** 월드맵 비컨 70개가 매 프레임 크기와 색을 다시 쓰고, 타이틀 "눌러서 시작" 문구는 매 프레임 TMP 색을 바꿔 글자 메시를 새로 만든다. 주방 HUD는 점수·시간·조작 안내 문자열을 매 프레임 새로 만들고, 주문표 막대는 매 프레임 Transform.Find를 부른다. 입력 모듈은 매 프레임 델리게이트 4개를 할당하고, 2-5 광차는 매 프레임 GetComponentsInChildren을 20번 부른다.
3. **부팅 때 모든 걸 올린다.** Resources의 Oc2AssetCatalog가 FBX 40여 개, 셰프 로스터, 머티리얼, 스프라이트를 직접 참조한다. 그래서 타이틀에서 모든 월드의 모델이 메모리에 올라가 끝날 때까지 남는다(구조 변경이라 이번 범위 밖, 4장 참고).
4. **BGM이 재생할 때 PCM으로 풀려 메모리에 남는다.** 14~30초짜리 WAV 18개가 DecompressOnLoad로 들어와 있다.
5. **URP 설정.** 쓰는 곳이 없는 Opaque Texture를 매 프레임 화면 크기로 복사한다. 확인 결과 커스텀 셰이더가 없고 소프트 파티클도 꺼져 있다.

재진입 누수 검사: 1-3에 들어갔다 나오기를 12번 반복했다. 머티리얼(1,334~1,339개)·메시·텍스처 개수가 일정했고, 엔진 할당량은 12번 동안 약 0.5 MB만 늘었다. 스테이지를 다시 불러올 때 생기는 큰 누수는 없다.

## 3. 이번에 고친 것

### CPU·RAM
| 파일 | 내용 | 화면 변화 |
|---|---|---|
| `Core/Oc2FramePacing.cs` (신규) | 창이 앞에 있을 때는 vSync로 약 60fps에 맞춘다(60Hz→60, 120Hz→60, 144Hz→72, 240Hz→60). 뒤로 가거나 최소화되면 30fps로 낮춘다. 에디터와 테스트에서는 동작하지 않는다. | 없음(60fps 기준) |
| `WorldMap/WorldMapStageBeacon.cs` | 포커스 없는 비컨은 왕관 흔들림만 갱신하고, 나머지 값은 한 번만 쓴다. | 없음 |
| `UI/WorldMapHudView.cs` | 타이틀 문구 깜빡임을 TMP 색 대신 CanvasGroup 알파로 바꿨다. 나침반 바늘은 방향이 바뀔 때만 쓴다. | 없음 |
| `UI/KitchenHudView.cs` | 점수·팁·시간·조작 안내 문자열은 값이 바뀔 때만 새로 만든다. 주문표 막대 Image를 캐시하고, 1픽셀보다 작은 변화는 건너뛴다. | 없음 |
| `Core/Oc2PadInput.cs` | 입력 훅 델리게이트를 캐시해 매 프레임 할당을 없앴다. 매 프레임 재등록은 에디터(테스트)에서만 한다. | 없음 |
| `Kitchen/Story2WorldRigs.cs` | 2-5 광차: 무대에 계속 있는 카트는 다시 검사하지 않는다. 검사할 때도 할당 없는 List 오버로드를 쓴다. | 없음 |
| `Kitchen/KitchenStation.cs`, `Kitchen/EnvironmentFire.cs` | 소화기 거품 버스트를 프레임마다가 아니라 1/60초마다 낸다. | 60fps에서 같음 |
| `Kitchen/BeachProcessStations.cs`, `Core/BeachProcessRules.cs` | 믹서기 레시피 판정 결과를 저그 내용이 바뀔 때까지 재사용한다. 꼬치 판정의 LINQ를 일반 루프로 바꿨다. | 없음 |
| `Core/Oc2GameSession.cs` | 볼륨 값이 그대로면 저장하지 않는다(슬라이더를 끌 때 디스크 쓰기 횟수 감소). | 없음 |
| `Assets/Resources/Audio/Music*/…wav.meta` (18개) | BGM을 CompressedInMemory로 바꿨다(PCM 상주 대신 압축 상태로 보관). | 없음 |
| `Assets/Settings/PC_RPAsset.asset` | 쓰지 않는 Opaque Texture를 껐다. Depth는 SSAO가 쓰므로 그대로 뒀다. | 없음 |

### 버그
| 파일 | 증상 | 수정 |
|---|---|---|
| `Kitchen/KitchenMatchDirector.cs` | 스무디 컵을 틀린 음료로 내면 컵이 사라지고 돌아오지 않는다(beach-12는 컵이 1개뿐이라 진행 불가). | 접시처럼 결과와 상관없이 컵이 돌아온다. |
| `Kitchen/ChefController.cs`, `KitchenMatchDirector.cs` | 소화기 분사음이 2P가 키를 뗐을 때, 일시정지 중, 월드맵으로 나갔을 때 계속 난다. | 대기 상태, 일시정지, 파괴 시 루프를 끈다. 주방이 사라질 때 남은 루프도 모두 끈다. |
| `Kitchen/ChefController.cs` (+6-2/8-2 조수 리그가 사용) | 가라앉는 둑길에서 들고 있던 접시·냄비·소화기가 영구 삭제되어 진행이 막힐 수 있다. | 음식만 잃는다. 접시·컵은 반납 주기로 돌아오고, 조리 도구와 도구는 손에 남는다. |
| `UI/Oc2UiFactory.cs`, `UI/WorldMapHudView.cs` | 마우스로 누른 버튼이 선택 상태로 남는다. 그래서 게임 중 Enter나 패드 A를 누르면 그 버튼이 다시 눌린다(1P 집기 때 일시정지, 셰프 재교체 등). | 버튼과 슬라이더가 클릭으로 선택되지 않게 했다(Navigation None). |
| `UI/KitchenHudView.cs` | 일시정지 메뉴 셰프 교체 버튼의 "↻"가 폰트에 없어 □로 보이고 로그에 경고가 찍힌다. | 폰트에 있는 "↔"로 바꿨다. 전체 스크립트를 폰트 cmap과 대조해 보니 빠진 글자는 이것 하나였다. |
| `Kitchen/KitchenMatchDirector.cs` | 정적 Instance가 지워지지 않아, 파괴된 주방 객체 그래프가 월드맵에서도 남는다. | OnDestroy에서 지운다. |

### 측정 도구 (추가)
- `Core/Oc2BenchLaunch.cs`: `-oc2stage <id>`를 주면 월드맵을 거쳐 바로 그 스테이지로 들어간다. `-oc2cycle <초>`를 더하면 스테이지와 월드맵을 반복하면서 Player.log에 `[Oc2Bench]` 메모리 줄을 남긴다. 인자가 없으면 아무 일도 하지 않는다.
- `Tests/PlayMode/PerfBudgetPlayModeTests.cs`: Explicit 테스트라 일반 테스트 실행에는 끼지 않는다. 스테이지 11곳의 프레임당 GC 할당과 메인 스레드 시간, 재진입 때 에셋 개수를 기록한다.
  실행: `-runTests -testPlatform PlayMode -testFilter Overcooked.Tests.PerfBudgetPlayModeTests` (결과 파일은 `OC2_PERF_OUT` 경로).

## 4. 다음 단계 설계 (이번 범위 밖, 구조 변경)

효과가 큰 순서다.

1. **에셋 카탈로그를 월드별로 나눠 필요할 때 불러오기 (RAM 가장 큼).**
   - 지금 `Oc2AssetCatalog` 하나가 모든 FBX와 머티리얼을 붙잡고 있어서, 타이틀에서 1-3 한 스테이지만 해도 70개 스테이지 모델이 모두 상주한다.
   - 설계: 공통(UI·셰프 2명·주방 기본 세트)과 월드별(World1~8·Kevin·비치) 카탈로그 ScriptableObject로 나눈다. 월드별 카탈로그는 `Resources/Catalogs/<world>.asset`나 Addressables 그룹으로 두고, `KitchenCourseBuilder`가 코스의 월드를 보고 하나만 불러온다. 월드맵으로 돌아오면 참조를 끊고 `Resources.UnloadUnusedAssets()`를 부른다.
   - 셰프 로스터 FBX 10종은 선택된 2명만 불러온다.
   - 순서: (a) 카탈로그 필드 사용처를 grep해 월드별로 분류한다. (b) 공통과 월드별 SO를 만들고 GUID 참조를 옮긴다(에셋 이동 없음). (c) 빌더 진입점에서 불러오고 해제한다. (d) `-oc2cycle`로 RAM과 객체 수를 재서 확인한다.
2. **월드맵 메시 Read/Write 끄기.** `WorldMapDirector`의 런타임 지면 맞추기가 `WorldMapConnected.fbx`(약 25MB)의 CPU 사본을 요구한다. 결과는 FBX가 같으면 늘 같으므로, 에디터에서 오프셋 3개를 미리 계산해 상수로 저장한다. 그러면 isReadable을 끌 수 있다(`WrmCapture.cs`도 함께 수정).
3. **셰프 선택 미리보기를 늦게 만들기.** 1024×512 RenderTexture와 FK 셰프 2명이 타이틀 부팅 때 만들어진다. 캐릭터 선택 화면에 처음 들어갈 때 만들고, 나가면 해제하도록 바꾼다.
4. **SRP 배처를 막는 MaterialPropertyBlock 정리 (GPU·CPU 렌더 스레드).**
   - 비컨 280개, 비치·Kevin 장식, `Oc2SurfaceMats`로 텍스처를 입힌 표면은 MPB 때문에 SRP Batcher에서 빠지고, 그림자 캐스케이드 2개에서도 따로 그려진다.
   - 색과 타일링 조합별 공유 머티리얼 캐시(`Oc2SurfaceMats.GetShared(key, tint, tiling)`)로 바꾸고, 바닥 높이에 있는 얇은 판(타일·판자 수백 개)은 `shadowCastingMode = Off`로 둔다.
   - 화면이 미세하게 달라질 수 있어서 캡처 대조가 필요하다.
5. **남은 매 프레임 할당(작음).**
   - 믹서 토큰 파싱(`Oc2RecipeEngine.MixedResultIngredientId`)에 파싱 캐시를 둔다.
   - World5/6 리그의 `ClampPosition`이 람다 클로저를 만드는 부분은 정적 메서드에 인자를 넘기는 방식으로 바꾼다. 원본과 Reviewed 사본 두 벌을 함께 고쳐야 한다.
   - `foreach (IList<ChefController>)` 박싱은 for 루프로 바꾼다.
   - `Oc2VfxDirector.SpawnBurst`의 코루틴과 WaitForSeconds 할당은 수동 해제 목록으로 바꾼다.
6. **품질 단계(내장 GPU).** PC 단계의 MSAA 4x, 2048 그림자 두 개, 소프트 섀도는 780M에서 부담이 크다. 해상도가 1080p를 넘으면 MSAA 2x로 낮추거나 render scale 0.9를 두는 "Low PC" 단계를 추가하고, 설정 메뉴에서 고를 수 있게 하는 걸 권장한다(화면 변화가 있으니 사용자 판단이 필요하다).

## 5. 확인이 필요한 것 (코드에서 찾았지만 이번에 고치지 않은 것)

- beach-07·beach-08: 불이 붙을 수 있는 조리대가 있는데 소화기가 없다(beach-08은 진행이 막힐 수 있다). 스테이지 설계 판단이 필요하다. 위치: `Core/BeachCourses.cs` 208~275행.
- `Oc2GameSession.PlaytestUnlockAllStages = true`가 출시 빌드에도 켜져 있다. 의도된 것인지 확인이 필요하다.
- 클라우드 저장 병합이 기록마다 `RecordStageResult`를 불러서, 마지막 스테이지를 덮어쓰고 저장을 N번 한다(`Oc2GameSession.cs` 251행).
- 6-5/8-5 화물 벨트: 레인 끝 판정이 레인 폭을 보지 않아, 멀리 던진 재료도 버려지거나 순간이동한다(`World6AlienRig.cs` 323행, 두 사본).
- 6-3/8-3 링 벨트: 역회전 중에 생긴 재료는 첫 프레임에 한 바퀴로 세어져, 두 바퀴가 아니라 한 바퀴 만에 사라진다(`World6AlienRig.cs` 261행).
- 월드맵 트럭: Rigidbody 보간이 transform을 직접 쓰는 코드 때문에 꺼져서 50Hz로 끊겨 움직인다(`WorldMapTruckController.cs` 284행).
- VFX 풀: 재사용한 버스트가 이전 머티리얼과 형태 반경을 그대로 가져간다(`Oc2VfxDirector.cs` 160행).

## 6. 검증

- 컴파일: Win64 빌드 성공(Unity 6000.3.29f1). EditMode 241/241 통과. PlayMode 관련 묶음(비치 3종·World6·Reviewed World6·메인메뉴·World1 2단계) 46개 중 45개 통과. 실패 1개는 `-nographics`에서 RenderTexture를 만들 수 없어 생기는 환경 문제다(MainMenu 셰프 선택 미리보기). World6/Reviewed World6의 "월드맵 복귀" 대기는 220프레임에서 실시간 마감으로 바꿨다. 수정 후 프레임이 빨라져 페이드(실시간 0.24초)보다 먼저 시간이 끝났기 때문이다(11-25에 W3~W6에서 고친 것과 같은 경합). 바꾼 뒤 16/16 통과.
- 수정 후 재진입 검사: 1-3 재진입 12회: 머티리얼 1,334~1,338개·메시·텍스처 개수가 일정하다. 엔진 할당량은 월드맵 기준 약 195 MB로, 수정 전(약 203 MB)보다 8 MB 적다. Player.log에 예외와 글꼴 누락 경고가 없다.
- 테스트: 사용량 한도 때문에 EditMode·PlayMode 전체 실행은 뮤즈 검증에 맡긴다. 인수인계 문서 `HANDOFF.md`를 참고.

## 7. 후속 작업 (2026-11-28 오후, main 병합 뒤)

### 남은 매 프레임 할당 정리 (4장 5번)
| 파일 | 내용 |
|---|---|
| `Core/Oc2RecipeEngine.cs` | 믹서 판정: 토큰마다 Split·ToLowerInvariant·Enum.TryParse를 매 프레임 하던 것을 토큰별 1회 파싱 캐시로 바꿨다. 결과 반죽 id 문자열도 캐시한다. `CanonicalTokenEquals`(문자열을 만들지 않고 비교)를 추가했다. |
| `Kitchen/World1/World1ProgressionRigs.cs` | 튜토리얼 1단계 판정이 재료마다 토큰 문자열을 만들던 것을 `CanonicalTokenEquals`로 바꿨다. |
| `Kitchen/World6/World6AlienRig.cs` (+Reviewed 사본) | 링 벨트가 매 프레임 List 2개를 할당하던 것을 재사용 컬렉션으로 바꿨다. O(n²) `Contains`는 HashSet으로 바꿨다. 이동 판정 클로저도 없앴다. |
| `Kitchen/World6/World6Air.cs`, `Kitchen/World5/World5PhaseRig.cs` (+Reviewed 사본) | `ClampPosition`이 호출마다 클로저를, 샘플마다 델리게이트를 만들던 것을 캐시된 델리게이트 하나로 바꿨다. |
| `VFX/Oc2VfxDirector.cs` | 버스트마다 코루틴과 WaitForSeconds를 할당하던 것을 해제 목록 하나로 바꿨다(시간 기준은 이전과 같은 scaled time). |

### 버그 (5장에 있던 것)
| 파일 | 증상 | 수정 |
|---|---|---|
| `World6AlienRig.cs` (+사본) | 6-5/8-5: 레인 끝 판정이 사분면 전체를 덮어서, 끝 상자 근처에 던진 재료가 버려지거나 반환 레인으로 순간이동했다. | 레인 폭(±0.30)과 끝 구간 안에 있는 것만 처리한다. 벨트 화물의 동작은 이전과 같다. |
| `World6AlienRig.cs` (+사본) | 6-3/8-3: 벨트가 역회전할 때 생긴 재료는 첫 프레임에 한 바퀴로 세어져, 한 바퀴 만에 사라졌다. | 펼친 호 길이가 공급 지점을 실제로 지날 때만 센다. |
| `WorldMap/WorldMapTruckController.cs` | 트럭이 매 물리 스텝마다 위치를 직접 덮어써서 Rigidbody 보간이 꺼졌고, 50Hz로 끊겨 움직였다. | 키네마틱 바디로 바꾸고, 플레이어 주행은 MovePosition/MoveRotation을 쓴다. 자동 이동과 순간이동은 이전처럼 바로 놓는다. |

### 검증 (후속 작업)
- EditMode 245/245 통과.
- PlayMode World5·World6과 Reviewed 사본: 28/28 통과(-nographics).
- PlayMode 게임패드·월드맵 배치(트럭 주행 포함)·메인메뉴·세이브 슬롯: 25/25 통과. 그래픽 모드로 돌렸다. main에서 병합된 새 월드맵이 RenderTexture를 쓰기 때문에, 이 묶음은 -nographics에서는 환경 문제로 실패한다.
- World5 두 테스트의 "월드맵 복귀" 대기도 220프레임에서 실시간 마감으로 바꿨다(World6과 같은 경합).
- 처음에는 6-5 레인 끝 x 허용 범위를 +0.15로 잡았다. 그러자 벨트 화물이 끝을 조금 지나서 멈추는 바람에 넘겨주기 테스트가 실패해서, +0.60으로 넓혔다(끝 상자 x=±5.2는 여전히 제외된다).
