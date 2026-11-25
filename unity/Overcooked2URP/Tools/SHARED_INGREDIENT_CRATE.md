# 공용 재료 상자 FBX 교체

2026-11-25 · Unity 본진과 별도 월드 3 빌드에 적용

기존 `Equipment.fbx`의 공용 상자에는 목재와 양상추 잎이 하나의 메시로 합쳐져 있었다. 상자 모델을 재사용하면서 감자나 닭고기 상자에도 양상추가 보였다.

## 에셋과 연결

- [SharedIngredientCrate.fbx](../Assets/Art/Models/KitchenSet/SharedIngredientCrate.fbx)는 Blender 5.3에서 제작한 뚜껑형 상자다. 모델은 0.88 × 0.88 × 0.80m, 삼각형 1,944개, 재질 3개다.
- `Oc2AssetCatalog.ingredientCrateFbx`를 통해 생선 상자를 포함한 모든 `StationKind.Crate`에 새 FBX를 사용한다. `BuildVisualBaseline.cs`에서도 같은 FBX를 등록한다.
- `KitchenStation`은 실제 상자 높이를 기준으로 재료 아이콘을 띄운다. 아이콘은 상자의 재료 ID에 해당하는 스프라이트를 표시한다.
- Unity는 FBX의 `CrateCase`, `CrateWood`, `CrateHardware`를 각각 `CounterSage`, `ButcherBlock`, `BrassGold` URP 재질로 연결한다.

## 검증

- EditMode에서 본진 20/20, 월드 3 사본 26/26 통과. 새 테스트는 카탈로그 참조, 실제 메시, 세 재질, 바닥 원점과 크기, 충돌체 구성을 확인한다.
- Windows 플레이 검증에서 튜토리얼과 월드 1~3의 19개 스테이지를 열고 상자 69개의 메시·아이콘·간격을 확인했다. 생선, 닭고기, 감자 꺼내기 모두 통과했고 런타임 오류는 0건이었다.
- [1-1 생선 상자](../Screenshots/SharedIngredientCrate/crate-story-1-1.png) · [2-1 닭고기·감자 상자](../Screenshots/SharedIngredientCrate/crate-story-2-1.png) · [3-3 화물 분류장](../Screenshots/SharedIngredientCrate/crate-story-3-3.png). 모두 1280×720.

- 본진과 별도 월드 3의 StandaloneWindows64 빌드가 완료됐다.

## 모델 재생성

Unity 프로젝트 폴더에서 [내보내기 스크립트](export_shared_ingredient_crate.py)를 실행한다.

```powershell
blender --background --factory-startup --python Tools/export_shared_ingredient_crate.py
```

## 실행 파일

[본진 Windows 실행본](../Builds/Overcooked2URP.exe) · [별도 월드 3 Windows 실행본](../Builds/World3/Overcooked2URP.exe)
