# Astra 식당 환경 부품 v1

Higgsfield 3D Jutsu Blender 제작, 최종 revision 2.
https://higgsfield.ai/3d-jutsu/cfa53b13-132c-47b9-9897-c1307b6007dd

본편 1-1 영상의 타일·목재/검은 지붕 테두리·배수구·식당 좌석과 식물을 참고한 자체 제작 환경 부품이다. 원본 이미지 픽셀/모델을 복사하지 않았다. 정확한 원작 치수나 장식 복제품이 아니며 개발 에셋이다. Fubuki 소유 원본/시안/Blender 파일은 변경하지 않았다.

| GLB root | 용도 | 로컬 규격(개발값) |
| --- | --- | --- |
| RST_FloorPatch | 4×4 타일 바닥 | X/Z 2.64, 표면 Y=0 |
| RST_WallPanel | 목재/회벽/검은 지붕 패널 | 폭 1.48(지붕), 높이1.25 |
| RST_Drain | 평평한 바닥 배수구 | .43×.43, 최대높이 .012 |
| RST_DiningSet | 원형 식탁+붉은 의자4 | 1.62×1.62, 높이 .64 |
| RST_BambooPot | 대나무 화분 | 높이 약1.4 |
| RST_LowRail | 낮은 목재 난간 | 폭 .98, 높이 .503 |

각 root는 전시를 위해 이동되어 있다. 런타임 로더는 root world transform을 반영한 뒤 전시 translation만 제거하고 원하는 좌표에 배치해야 한다. glTF Y-up/미터 기준이며 추가 90도 회전 금지. root의 자식 local transform은 보존한다. `PREVIEW_Ground`, 카메라, 조명은 게임 장면에 반입하지 않는다.

정적 부품은 각 root 안에서 재질별로 합쳐 총18개 mesh 파트. 로더의 clone은 geometry/material을 공유한다. 사용자 조작 대상·조리대·음식·셰프·충돌체·게임 로직은 포함하지 않는다.

`blockout.py` → `finish.py`가 제작 코드. `restaurant-environment.blend`는 편집 원본, `.glb`는 런타임 반입본, `preview.png`는 최종 렌더. runtime 복사본은 `public/assets/astra/restaurant-environment-v1.glb`.

Astra는 Blender 렌더에서 전체 형태·프레임·타일 겹침 교정 결과를 확인했다. 게임 내 스케일/접촉/가림/GLB 로딩/자원 해제/H255 성능은 **검증 대기**이며 후부키 담당이다. 코드 타입검사/테스트/빌드/브라우저 QA는 실행하지 않았다.
