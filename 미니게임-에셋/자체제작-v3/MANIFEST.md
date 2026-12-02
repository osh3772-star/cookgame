# 미니게임 에셋 v3 (2026-12-02) — Blender MCP + Higgsfield

1대1 미니게임 11종(설계 v3.1)에 실제로 연결된 에셋 세트입니다. 기존 1차/v2/기성품 폴더의 아이디어(범퍼볼, 클로슈, 마법진 원판, 운석 3종, 눈덩이, 배구 네트, 크레인 집게)를 게임 규칙 치수에 맞춰 다시 만들었고, 비어 있던 7개 게임(하늘 낙하, 뗏목, 광산, 크레인 상자, 썰기, 배구 주변, 눈싸움 요새)의 소품을 새로 채웠습니다.

- **게임에 들어간 파일**: `unity/Overcooked2URP/Assets/Resources/MinigameArt/*.fbx` (59개) + Higgsfield 텍스처 5장 (`*_Color.png`, 1024²)
- **다시 만드는 스크립트**: `tools/blender/minigame/` — `mglib.py`(공용 도구), `build_castle_snow_sushi.py`, `build_sky_raft_mine_volley.py`, `build_rune_meteor_crane_chop.py`, `build_tripo.py`. Blender MCP(`execute_code`)로 열린 Blender 5.3에서 실행했습니다. `load_mglib.py`를 앞에 붙여 실행하면 됩니다.
- **미리보기**: `previews/<에셋>.png`, 묶음 시트 `시트-1~3.png`
- **Higgsfield 원본**: `higgsfield-원본/*_tripo.glb` (Tripo text-to-3D, 표준 품질, 5크레딧씩 총 25크레딧. 잔액 15) — 로컬 보관, 공개 저장소에는 올리지 않음 (`게임화면/` 원본 캡처도 동일)

## 규칙

- 단위 m, 정면 = Blender -Y = Unity +Z, FBX는 `bake_space_transform` + `FBX_SCALE_ALL`로 Unity 스케일 1. EditMode 테스트(`MinigameArtEditModeTests`)가 크기·축·소재 이름을 검사합니다.
- 단색 소재 이름 `MG_<역할>_<RRGGBB>` (sRGB). 게임이 이름을 읽어 공용 URP 소재로 바꿉니다.
  - `Plain` 무광, `Gloss` 유광, `Metal` 금속, `Gold` 금(약한 발광), `Glow` 발광, `Glass` 반투명
  - `Slot` → 플레이어 색(파랑/코랄)으로 교체 (낙하산·뗏목 깃발·범퍼볼 패드·바구니 테·크레인 트롤리)
  - `Tint`/`Shade` → 개체 색과 그 어두운 색으로 교체 (마법진 타일 문양/석판)
- Higgsfield(텍스처) 모델은 자체 소재 유지, URP Lit 보장.
- 모든 호출부에 기본 도형 대체가 남아 있어, 파일이 빠져도 경기는 돌아갑니다.

## 목록

| 게임 | 에셋 | 방식 |
|---|---|---|
| 성 범퍼볼 | MgCastleTable(반지름 5 m, 줄어드는 판 — 실제 반지름에 맞춰 XZ 축소), MgCastlePedestal, MgTorch, MgBumperBall(아바타 외피) | Blender |
| 회전초밥 기억 | MgSushiPlate(Plate + Lid, 뚜껑 열림 애니메이션), MgSushi0~4(연어·새우·참치·오이김밥·달걀), MgBeltSegment | Blender |
| 하늘 낙하 | MgParasolOpen/Closed(슬롯색), MgSkyToken0~5(토마토·당근·양상추·새우·빵·가지), MgGoldenStar, MgCloud, **MgSeagull** | Blender + **Higgsfield** |
| 뗏목 물고기 | MgRaft(슬롯 깃발), **MgGoldenFish**, MgLilyPad, MgPondRock, MgReeds | Blender + **Higgsfield** |
| 광산 수레 | **MgMineCart**, MgGem, MgMineLantern, MgMineArch | **Higgsfield** + Blender |
| 마법진 | MgRuneTile(문양 Tint + 석판 Shade), **MgCauldron**, MgCandles | Blender + **Higgsfield** |
| 운석 받기 | MgMeteor, MgMeteorGold, MgMeteorSpiked | Blender |
| 시장 크레인 | **MgProduceCrate**, MgCrateHeavy, MgCrateGold, MgCraneClaw(갈퀴 4개 개폐), MgCraneTrolley, MgBasket | **Higgsfield** + Blender |
| 박자 썰기 | MgKnife, MgCuttingBoard, MgChopFood0~5(소시지·당근·오이·생선·바게트·가지), MgChopRotten | Blender |
| 비치발리 | MgVolleyball, MgVolleyNet(높이 1.6 m), MgPalmTree | Blender |
| 눈싸움 | MgSnowball(지름 1, 크기별 스케일), MgSnowFort(벽 장애물 치수 맞춤), MgPineTree, MgSnowman | Blender |

## 라이선스 메모

- 자체 제작(Blender 절차 생성)과 Higgsfield 생성물만 사용했습니다. 기성품 폴더의 CC BY 클로슈와 출처 불명 가시공(Greed Urchin)은 쓰지 않았습니다.
