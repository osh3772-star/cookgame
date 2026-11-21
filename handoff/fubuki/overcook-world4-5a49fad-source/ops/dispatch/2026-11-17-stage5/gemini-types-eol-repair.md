# Astra 배정: 타입 오류 2건과 아카이브 줄바꿈 처리

기존 Gemini Hydrogen 세션에서 실제 코드 수정을 수행한다. 후부키 FAIL 원문 요약 `handoff/receipts/FUBUKI_STAGE5_FAIL_ff997f4_2026-11-17.md`를 읽는다. 최신 main b85a047의 컵/랙·풀무 FX·연속 입력을 보존한다.

## 독점 소유

- `src/visual/kitchen/Kitchen34InteractiveScene.ts`
- 새 `.gitattributes` (필요 시, 전역 규칙으로 대량 변환 금지)
- 새 `scripts/materialize-hash-pinned-text.mjs` (정확한 바이트 산출에 필요할 때만)
- `ops/dispatch/2026-11-17-stage5/gemini-types-eol-repair-result.md`

contracts/runtime-contract.ts 및 확장 계약은 Claude 소유다. src의 다른 파일, test 파일, 원장/기대 해시, 고정 입력/잠금 파일, data manifest 원본은 이번 직접 수정 대상이 아니다. 추가 대상이 필요하면 경로와 이유를 Astra에 보고한다.

## 구현

1. ff997f4 당시 :725 장비 조회 TS2345: EquipmentKey에 dlc_appliance가 포함되므로 기본 라이브러리 조회 전에 기본 키로 실제 좁힌다. any/ts-ignore 또는 의미 없는 강제 단언으로 덮지 않는다.
2. 당시 :844 앵커 Map의 Group 요구와 bind의 Object3D 반환 불일치: 실제 소비자가 필요한 공통 타입에 맞춰 선언/함수 경계를 수정한다. 최신 코드에서는 줄 번호가 달라졌으니 동작 기준으로 찾는다. 원 장비/용기/FX 부착 동작을 보존한다.
3. 후부키가 보고한 바이트 문제: clip-events/FX LF 대 pilot 환경/소품 manifest CRLF. fixtures/scenarios/pilot.config.mjs, 관련 소스·메타데이터를 **읽어** 기존 기대 바이트를 안정적으로 제공하는 변경을 준비한다. Git 아카이브는 checkout EOL 속성을 그대로 따르지 않을 수 있으므로 .gitattributes만으로 모두 해결했다고 단정하지 않는다.
4. 허용 파일 안에서 해결되지 않으면 타입 수정은 완료하고, 필요한 정확한 파일·기대 EOL·최소 변경안을 보고한다. manifest 기대 해시 갱신, 해시검사 제거/정규화 비교로 실패 숨기기, 승인 자산 의미 변경은 금지다. 보조 materializer를 만든다면 지정된 격리 대상만 다루고 활성 작업 폴더/저장소의 잠금 원본을 덮어쓰지 않도록 구현한다. 도구 실행은 후부키에게 맡긴다.

테스트·타입체크·린트·빌드·검증 스크립트·코드 리뷰·브라우저 QA 금지. 코드를 읽고 수정하되 새 검증을 실행하지 않는다. commit/push는 Astra 담당이다. 결과서에서 구현한 부분과 EOL 미해결 부분을 분리하고, 후부키 재검증 절차를 명시한다. 부분 완료이면 전체 문제가 해결됐다고 보고하지 않는다.
