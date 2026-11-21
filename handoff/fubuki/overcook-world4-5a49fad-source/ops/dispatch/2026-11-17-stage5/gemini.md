# Astra 배정: Gemini — Stage 5 공개 에셋 동기화

프로젝트: `C:/Users/eric5/OneDrive/Desktop/오버쿡`. Astra가 유일한 총괄이고 너는 Orca의 보조 구현 워커다. 루트 `AGENTS.md`를 따른다. Claude Opus가 kitchen/story16 런타임을 독점 수정 중이므로 그 파일에 손대지 않는다.

다음 현재 로컬 입력을 지정 공개 경로로 복사한다. 테스트·해시 대조·GLB 검사·빌드·브라우저 실행은 하지 않는다.

| 읽기 전용 원본 | 수정/생성 허용 목적지 |
|---|---|
| `handoff/fubuki/kitchen-measurement-register-40.partial.json` | `public/assets/story-1-6/kitchen-measurement-register-40.partial.json` |
| `build/submissions/kitchen-dlc/1/dlc-ingredients.glb` | `public/assets/story-1-6/dlc-ingredients.glb` |
| `build/submissions/kitchen-dlc/1/ingredients-manifest.json` | `public/assets/story-1-6/dlc-ingredients-manifest.json` |

최신 R40 원본의 현재 기재는 11 PARTIAL / 29 NOT_RUN이다. 구 인수인계서의 v3 9/31로 되돌리지 않는다. 원본 숫자나 근거를 편집하지 않는다. 기존 build 산출물과 수락 원장은 변경하지 않는다. 복사는 같은 미니 PC 안에서만 수행하고 git commit/push/reset/clean은 하지 않는다.

유일한 추가 작성 파일: `ops/dispatch/2026-11-17-stage5/gemini-result.md`. 원본→목적지 경로, 제공 URL(`/assets/story-1-6/...`), 복사 성공/실패, 후부키에게 넘길 일치성 검수 항목을 적는다. 파일 복사 완료는 기능 검증 통과가 아니다. `동기화 완료 / 검증 대기`로 Orca worker_done을 통해 Astra에 보고한다.
