# Story 2-1 뗏목 GLB 장착·상태 수정 후보
5a49fad/d77b058/main의 동일한 Story21RiverVisual.ts blob aeeb109ff49355c124ee13416eb3ea4932d99685 기준. 기존 GLB 재사용, Blender/게임 자산 변경 없음.
원본 격리: 성공해도 부착 0개 및 상태 loading, 실패도 loading, 이탈 뒤 늦게 완료된 자산 해제 0회. 후보 격리 3/3: 정상 두 루트는 기존 앵커 부모에 붙고 폴백만 숨김, 실패 시 임시 외형 유지, 이탈 뒤 응답은 미부착 및 1회 해제. 실제 모델 렌더 및 지오메트리/셰프 접촉은 전체 게임에서 별도 검증. 전체 타입검사·빌드·브라우저 미실행.
integration.patch 경로 적용 dry-run 통과. verify.cjs는 TypeScript 5.9.3와 Three/asset loader 대역으로 재현 (실제 GLB/Three를 사용하지 않음). 증거 proof.json.
