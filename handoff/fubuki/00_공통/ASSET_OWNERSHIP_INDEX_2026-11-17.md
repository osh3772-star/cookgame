# 오버쿡2 에셋 분담·인계 | 2026-11-17

기준: [Astra·후부키 에셋 제작 분담](https://drive.google.com/file/d/1V3rTXujkTdbHVwXIOyVYt_d-ncQ32obG/view). 이 파일은 중복 제작 방지용 인덱스다. 에셋 원본·승인 파일·게임 코드는 변경하지 않는다.

- Astra/구현팀: 모닥불·장작·스모어와 게임 연결. 새 Blender 결과는 `build/submissions/astra-campfire/` 아래 새 버전으로 분리한다. 기존 승인 파일은 덮어쓰지 않는다.
- 후부키: C/T08 셰프와 접촉 검수, Surf 맵 레퍼런스·시안, 독립 QA. 현재 범위의 같은 셰프·맵 원본은 양쪽에서 병행 수정하지 않는다. 시안 참고와 게임 반입은 별개다.
- 새 에셋은 착수 전에 담당·파일/프로젝트 경로를 기록한다. 같은 도구를 써도 산출물은 별도로 저장하며, 치수·배치·타이밍 근거가 모자라면 추정으로 남긴다.

## 작업물 찾아보기

- [후부키 R/C 작업실](https://drive.google.com/drive/folders/1hVslU3wxpj5wVX0PL0Qum3wCT2o56DEj) · [전체 이미지 카탈로그](https://drive.google.com/drive/folders/1XbkhjZOaXDvDkWxhkQzKHTiJE3TivZHJ)
- Surf 3-3 W21 [Drive ZIP](https://drive.google.com/file/d/1JMJETztqnLQJttNR64xNV3B0LFYFx629/view) · [GitHub 커밋](https://github.com/osh3772-star/overcook/commit/84eb992a23adfc2b84737b872e5c126bbb36b8d9)
- Surf 3-4 W22 [교정본 v2](https://drive.google.com/file/d/1kVkivo66UxWsWm40HaJdGVacj3Y2jNq9/view) 사용. v1은 보관용.
- Surf 보너스 Kevin 1 W23 [Drive ZIP](https://drive.google.com/file/d/1e_267O660V2nX5VYdEEuAVjWHP5IkNWV/view). W21~23은 시각 검수만 통과; 실제 반입이나 충돌은 미검증.
- T08: `handoff/candidates/T08/c-t08-submission-candidate.zip`은 후보이며 ZIP·내부 GLB 해시 확인까지 완료. 정식 반입과 실기 접촉 검증은 남아 있다.
- Stage 5 QA: [f009c9e 재검수](https://drive.google.com/file/d/1h0xp1ws_EFaonUeDQu-5Zinc9fdDsV-5/view). 타입·86회귀·빌드 통과, G1 줄바꿈 해시 불일치, 브라우저 미실행. 별도 수정 후보는 공식 인계 문서 기준으로 확인한다.
|- B세트 신규 등록 (담당: 너=상혁): w12-salad-equipment-v0.1 — w12_salad_props.glb, equipment.glb, appliances.glb → public/assets/sets/w12-salad-equipment-v0.1/ (소스: handoff/fubuki) | 생성일: 2026-11-20 | 검증: 해시 일치
|- B세트 반입·검증 절차: 카피 후 해시·glTF 헤더 재파싱 → asset-set.json 등록 → 통합(예정) | 담당: 너=상혁 | 생성일: 2026-11-20 | 검증: 해시 일치
|- C세트 신규 등록 (담당: 너=상혁): map-tools-v0.1 — w12-waterside-lantern.glb, story41-traffic-signal.glb, story43-belt-tile.glb, story44-rope-bridge.glb, story45-sushi-neon.glb, story23-shuttle-basket.glb, story33-floor-seam.glb → public/assets/sets/map-tools-v0.1/ (소스: handoff/fubuki) | 생성일: 2026-11-20 | 검증: 해시 일치
- D세트 신규 등록 (담당: 너=상혁): story-replacements-v0.1 — story33-floor-swatch.glb, story44-rope-bridge.glb, story45-sushi-neon-v01.glb → public/assets/sets/story-replacements-v0.1/ (소스: handoff/fubuki) | 생성일: 2026-11-20 | 검증: sha256 3/3一致, glTFヘッダーOK
