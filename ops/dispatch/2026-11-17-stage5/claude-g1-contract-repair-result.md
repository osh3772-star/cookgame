# Claude Opus 결과서 — G1 runtime 계약 잠금 복원

- 작업자: Claude Opus 5.5 (`claude-opus-5-5`), effort high
- 상태: **원인 확정 · 승인 바이트 식별 완료 / 저장소 반영 미해결(타 소유자 조치 필요)**. 저장소에 반영되기 전이므로 G1 해결로 보고하지 않는다.
- 실행한 것: 이 파일과 그 복원 후보에 대한 개별 SHA-256 대조만 했다(`sha256sum`, Python `hashlib`, `git cat-file`). 전체 검증기, 회귀, 테스트, 타입 검사, 빌드, 코드 리뷰는 실행하지 않았다.
- 변경 파일: **이 결과서 하나**. `contracts/runtime-contract.ts`는 이미 승인 바이트와 같아서 수정하지 않았다. `runtime-extensions.ts`도 필요 없어 만들지 않았다(사후 추가 타입이 없음). 원장, 기대 해시, 검사 방식, `.gitattributes`, 다른 워커 파일은 손대지 않았다. 커밋하지 않았다.

## 1. 근거 기록
| 기록 | 대상 경로 | 기재 해시 |
|---|---|---|
| `ops/runs/O/T03/1/result.json` (T03 발행) | `ops/proposals/T03-v0.1/runtime-contract.ts` | `2f489c5f…6f07bbd` |
| `ops/runs/O/T03/2/result.json` | `contracts/runtime-contract.ts` | `2f489c5f…6f07bbd` |
| `ops/runs/W/T05/1/result.json` | `contracts/runtime-contract.ts` | `2f489c5f…6f07bbd` |
| `evidence/T04-roundtrip/G1/source-files.json` | `contracts/runtime-contract.ts` | `2f489c5f…6f07bbd` |

파일 머리말: "T03-v0.1 · G0 baseline interfaces … Source: Gemini PROP-DW-001, ops/proposals/runtime-contract.proposal.ts". `ops/proposals/runtime-contract.proposal.ts`(`c2be596f…`)는 발행 전 제안본이다. 승인 해시와 다르므로 복원 원본이 아니다.

## 2. 개별 파일 식별 결과 (SHA-256 앞 16자)
| 대상 | 원래 바이트 | 전부 LF | 전부 CRLF |
|---|---|---|---|
| 작업 폴더 `contracts/runtime-contract.ts` | **`2f489c5f2f5a61e0` (= 승인)** | `311afd93c5162279` | `a01302a77183bb89` |
| `ops/proposals/T03-v0.1/runtime-contract.ts` | **`2f489c5f2f5a61e0` (= 승인)**, 위 파일과 `cmp` 동일 | 같음 | 같음 |
| Git blob `HEAD`(b85a047)·`6b51b1e`·전 커밋 | `311afd93c5162279`, CR 0바이트 | — | — |

- 이 파일의 Git 이력은 `6b51b1e Initial project snapshot` 하나뿐이다. 이후 어떤 커밋도 내용을 바꾸지 않았다(`git diff HEAD`에 내용 차이 없음).
- 승인 바이트의 정체: 5,803바이트, LF 171개 중 **5행(` */`)과 6행(빈 줄)만 CRLF**인 혼합 줄바꿈이다. 그 외 내용은 Git blob과 같다.
- `git ls-files --eol` 결과는 `i/lf w/mixed`이고 `.gitattributes`는 없으며 `core.autocrlf=true`다.
- 따라서 Git은 커밋할 때 CR을 정규화해 LF blob(`311a…`)만 저장한다. checkout·archive는 전부 LF(`311a…`)이거나 전부 CRLF(`a013…`)만 만들 수 있고, 승인 바이트 `2f489c5f…`는 어떤 클린 아카이브로도 재현되지 않는다.
- 후부키가 본 두 해시가 이 두 형태와 정확히 일치한다. "단순 줄바꿈 차이만으로 설명되지 않는다"는 판단은 전부 LF·전부 CRLF 두 형태만 비교한 결과로 보인다. 실제 차이는 **부분 CRLF(2줄)** 이고 내용 변경은 아니다.
- 이 활성 OneDrive 작업 폴더 사본만 초기 스냅샷 이전의 원래 바이트를 갖고 있다.

## 3. 결론
- 정확한 승인본은 존재한다. 작업 폴더의 `contracts/runtime-contract.ts`와 `ops/proposals/T03-v0.1/runtime-contract.ts`, 두 사본이 같은 바이트다.
- 내용 복원이나 타입 분리는 필요 없다. b85a047의 후속 기능(kitchen 계약 등)은 이 파일을 바꾸지 않았다.
- 미해결 지점은 저장소가 그 바이트를 보존하지 못한다는 것이다. 해결하려면 `.gitattributes`(Gemini 소유)와 재커밋(Astra)이 필요하며, 내 소유 범위 밖이다.

## 4. 필요한 결정과 선택지
**선택지 A (권장, 승인값 유지)** — 이 두 파일만 Git 텍스트 변환에서 뺀다.
1. Gemini의 `.gitattributes`에 두 줄을 추가한다(전역 규칙 아님, 대량 변환 없음):
   ```
   contracts/runtime-contract.ts -text
   ops/proposals/T03-v0.1/runtime-contract.ts -text
   ```
2. Astra가 **현재 작업 폴더 바이트 그대로**(재저장·편집기 정규화 금지) `git add --renormalize contracts/runtime-contract.ts ops/proposals/T03-v0.1/runtime-contract.ts` 후 커밋한다.
3. 커밋 후 확인할 것(후부키):
   - `git ls-files --eol`이 두 파일 모두 `i/mixed ... attr/-text`
   - `git cat-file blob <commit>:contracts/runtime-contract.ts | sha256sum` = `2f489c5f…`
   - `git archive`(LF/Windows 두 환경) 결과물의 해당 파일 = `2f489c5f…`

   `-text` 파일은 archive·checkout 때 EOL 변환을 받지 않으므로 원리상 재현된다. 다만 실행 확인 전이다.
- 위험: 누군가 이 파일을 편집기로 저장하면 줄바꿈이 다시 바뀐다. 잠금 파일이므로 편집 대상이 아니다.

**선택지 B (소유자 결정 필요)** — 승인 해시를 LF 형태 `311afd93…`로 재발행한다. 수락 원장 변경에 해당하므로 내가 수행하거나 권고 판정하지 않는다.

**하면 안 되는 것**: 검증기를 정규화 비교로 완화하는 것, 내용을 고쳐 해시를 맞추는 것.

## 5. 관련 관찰 (조치 안 함)
- 같은 원리로 다른 잠금 파일도 클린 아카이브에서 CRLF/LF 불일치를 보일 수 있다. `git ls-files --eol` 기준 `w/crlf`가 다수 있다(예: `contracts/toolchain-manifest.json`, `contracts/export-settings.json`, pilot environment/prop manifest). 후부키가 보고한 pilot 매니페스트 CRLF 기대(5건)는 Gemini EOL 작업 범위다. 지침대로 이번에는 다른 파일의 해시 대조를 하지 않았다.

## 6. 후부키 재검증 항목
1. 선택지 A 반영 후, 반영 커밋에서 LF·Windows 두 아카이브의 `contracts/runtime-contract.ts` 해시가 `2f489c5f…`인지(G1).
2. `ops/proposals/T03-v0.1/runtime-contract.ts`도 `2f489c5f…`인지(O/T03/1 기록).
3. G1 전체 게이트 재실행, 타입 검사·전체 회귀(Gemini 타입·EOL 수정과 함께).
4. 원장·기대 해시·검사 방식이 바뀌지 않았는지.
