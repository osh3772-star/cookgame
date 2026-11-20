import json

salad = json.load(open('ops/dispatch/2026-11-20-asset-sets/salad-summary.json'))
maptools = json.load(open('ops/dispatch/2026-11-20-asset-sets/map-summary.json'))

def s3(v):
    return f"{v:.3f}"

def mk_table(rows, cols):
    out = [f"| {' | '.join(cols)} |"]
    out.append("|" + "|".join(["---"] * len(cols)) + "|")
    for r in rows:
        out.append("| " + " | ".join(str(x) for x in r) + " |")
    return "\n".join(out)

def recipes_rows_A(entries):
    out = []
    for e in entries:
        for n in e['mesh_nodes']:
            name = n['name']
            size = n['size']
            if 'surface' in name:
                use = "조리대 위 소품 (면 앵커)"
            elif 'dock' in name or 'restAnchor' in name or 'workPoint' in name:
                use = "소품 거치대 / 핸드피니시 앵커"
            elif name in ('blender_pitcher','coal_bucket','fire_extinguisher','fuel_bucket','wood_log','bellows'):
                use = "조리대 위 소품 (자체 베이스)"
            elif name in ('lettuce_whole','lettuce_chopped','tomato_whole','tomato_chopped','cucumber_whole','cucumber_chopped','knife','plate'):
                use = "상품 구성품 (전체 패키지)"
            else:
                use = "기타 소품"
            scale, rot, collider = 1.0, "0,0,0", ("예" if size[0] > 0.4 else "아니오")
            out.append([name, use, scale, rot, collider])
    return out

def recipes_rows_B(entries):
    out = []
    for e in entries:
        for n in e['mesh_nodes']:
            name = n['name']
            size = n['size']
            if name == 'S23_ShuttleBasket_Skin':
                use = "셔틀바스켓 전체 (프레임 상단 배치)"
            elif name == 'Wicker_Base':
                use = "받침 (바닥 접촉탑)"
            elif name == 'Bamboo_Cream':
                use = "바구니 살 (지지 프레임)"
            elif name == 'Rope_Amber':
                use = "로프 보강 리브"
            elif name in ('Weave_Darker','Weave_Lighter'):
                use = "직조 표면 (위브)"
            elif name == 'S43_Frame':
                use = "벨트 프레임 (타일 위)"
            elif name == 'S43_Rubber':
                use = "고무 벨트 주행면"
            elif name.startswith('S43_'):
                use = "상판 부품 (체브론/리벳)"
            elif name == 'S44_Hemp_Spine' or name == 'S44_Hemp_Spine.001':
                use = "다리 척추 (고정)"
            elif name in ('S44_Hemp_Lashing','S44_Hemp_Lashing.001'):
                use = "로프 결속 밴드"
            elif name.startswith('S44_Log_'):
                use = "다리 줄 (로그 기둥, 바닥 이격)"
            elif name.startswith('S44_'):
                use = "브리지 부품"
            elif name.startswith('S45_'):
                if name.startswith('Glyph_'):
                    use = "네온 사시 문자"
                else:
                    use = "간판 하우징/리어프레임"
            elif name.startswith('S12_'):
                if name == 'Wood_Post':
                    use = "지지 기둥 (지면 고정)"
                elif name == 'Top':
                    use = "랜턴 상부 마감"
                elif name == 'Interior':
                    use = "내부 반사면"
                elif name.startswith('Panel_'):
                    use = "투광 패널 (각도 조정)"
                else:
                    use = "지지/마감 부품"
            elif name.startswith('S33_'):
                if name == 'Grout reference base':
                    use = "격자 기준점 (렌더 전용)"
                elif name.startswith('West') or name.startswith('East'):
                    use = "슬레이트/인레이 (바닥 타일)"
                else:
                    use = "타일 인레이 (바닥 깔림)"
            elif name.startswith('S41_'):
                if name == 'S41_Pole':
                    use = "지지 폴 (벽걸이/기둥)"
                elif name == 'S41_Housing':
                    use = "본체 하우징 (충돌체 포함)"
                elif name.startswith('S41_Visor'):
                    use = "바이저 (광각 쉐이드)"
                elif name.startswith('S41_Lens'):
                    use = "렌즈 (조명구)"
                elif name == 'S41_Foot':
                    use = "발/고정 플랜지"
                else:
                    use = "배지/하우징 부품"
            else:
                use = "기타 메시"
            if name == 'S41_Pole':
                rot, collider = "0,0,0", "예"
            elif name == 'Wicker_Base':
                rot, collider = "0,0,0", "예"
            elif name == 'S43_Frame':
                rot, collider = "0,0,0", "예"
            else:
                rot, collider = "0,0,0", "아니오"
            scale, _ = 1.0, None
            out.append([name, use, scale, rot, collider])
    return out

L = []
L.append("# 마운트 레시피 — 신규 에셋 세트 (2026-11-20)")
L.append("")
L.append("## 로더 사용법")
L.append("")
L.append("`?set=<setId>`는 main.ts에서 `switchAssetSet('/assets/sets/<setId>/asset-set.json')`으로 연결된다. AssetStore.loadSet는 매니페스트 6개 역할(chef_glb, kitchen_glb, props_glb, clip_events, environment_manifest, prop_manifest)의 SHA-256을 검증한 뒤 GLTFLoader로 전체 씬을 생성하므로, 노드 선별 마운트는 필요 없다. 아래 표의 노드 이름은 배치·앵커·충돌체 설계용 참조다.")
L.append("")
L.append("## w12-salad-equipment-v0.1 (Set A)")
L.append("")
L.append(mk_table(recipes_rows_A(salad), ['노드 이름','권장 용도','권장 스케일','권장 회전(°)','충돌체(Collider)']))
L.append("")
L.append("## map-tools-v0.1 (Set B)")
L.append("")
L.append(mk_table(recipes_rows_B(maptools), ['노드 이름','권장 용도','권장 스케일','권장 회전(°)','충돌체(Collider)']))
L.append("")
L.append("## 마운트 시 주의 노드")
L.append("")
L.append("| 노드 | 주의점 | 권장 조치 |")
L.append("|---|---|---|")
L.append("| story23-shuttle-basket.glb `S23_ShuttleBasket_Skin` | 루트가 바닥 아래(y=-0.206)까지 내려가고, 바스켓 프레임이 4m급 대형 | Wicker_Base 바닥이 y=0에 오도록 0.2m 들어올려 설치 |")
L.append("| story41-traffic-signal.glb `S41_Pole` | 폴 베이스가 y=1.24에서 시작 (지면 위 1.24m) | 폴을 지면 위 1.24m에서 벽에 걸어 장착 |")
L.append("| story33-floor-seam.glb `Grout reference base` | 기준점이 타일 평면보다 0.047m 높음 | 타일 평면 기준으로 오프셋 0.05m 보정 |")
L.append("| story44-rope-bridge.glb `S44_Log_00..11` | 로그가 1.36~1.39m로 바닥에서 떠 있음 | 지면(y=0)에 닿도록 약 1.37m 스케일 적용 |")
L.append("| story45-sushi-neon.glb `Housing_Rounded` | 패키지 높이 0.385m로 표준 간판보다 큼 | 설치면 기준 0.38x0.136m 랙 스케일 |")
L.append("")
L.append("## 스케일 역산 기준")
L.append("")
L.append("모든 바운딩 박스는 glTF 원본(미터) 기준. 세트는 `unit-scale [1,1,1]` 그대로 사용하므로 노드 크기 = 실제 설치 크기다. 별도 스케일 오버라이드는 마운트 지점에서만 적용(예: 대형 셔틀바구니는 0.35).")
L.append("")
with open('ops/dispatch/2026-11-20-asset-sets/mount-recipes.md', 'w', encoding='utf-8') as fh:
    fh.write("\n".join(L))
print("mount-recipes.md written")
