# 구현 수정: Windows 런처와 배낭 상태

기존 Hermes+OMH 세션에서 바로 코드 수정한다. 소유 파일은 `scripts/start-prototype.ps1`, `프로토타입-실행.cmd`, `src/visual/kitchen/KitchenBackpackSupply.ts`, 10줄 이내 `ops/dispatch/2026-11-17-stage7/hermes-launcher-backpack-fixes-result.md`뿐이다. 새 조사를 배정하지 않는다. 알려진 문제를 수정한다.

## 런처
현재 파일에는 PS 5.1에서 파싱되지 않는 `??`, 읽기 전용 자동변수 `$Host` 재할당, PS 5.1 미지원 세 인자 Join-Path, 실제 Vite가 node 프로세스인데 vite라는 프로세스를 찾는 코드, GET 대신 HEAD/잘못된 루트 마커 조회가 있다. 이 부분을 제거하고 다음 실행 흐름으로 다시 구현한다.

- PS 5.1 문법만 사용. 모든 변수는 prototype 접두사 등 작업 전용 이름 사용. `$Host`/`$HOME`/`$PID` 등 자동변수 재사용 금지. PowerShell 한글 문자열은 UTF-8 BOM으로 저장한다. cmd 내용은 ASCII로 쓸 수 있으며 `%~dp0` 기준 quoted -File 호출, 실패시 메시지를 읽을 수 있게 한다.
- `$PSScriptRoot`의 부모를 repo root로, Vite 경로는 중첩 Join-Path 또는 두 인자로 결합. Test-Path는 -LiteralPath. node/Vite 미설치 안내 후 비0. 자동 설치·시스템 설정 변경 없음.
- 5173 listen 여부를 Windows Get-NetTCPConnection 등으로 확인한다. 사용 중이면 GET `http://127.0.0.1:5173/prototype.html`을 `-UseBasicParsing -TimeoutSec 3`으로 한번 요청해 content의 `overcook-prototype-launcher` 마커로 식별한다. 일치하면 재기동 없이 기존 URL만 연다(-NoBrowser면 열지 않는다). 일치하지 않거나 응답 실패면 충돌 안내 후 비0. 다른 프로세스 kill 금지.
- repo root로 Push-Location/try/finally Pop-Location을 사용한다. 서버는 현재 창 foreground `& node <vitePath> --config <repoRoot/vite.prototype.config.ts> --host 127.0.0.1 --port 5173 --strictPort` 실행. 일반 실행만 `--open /prototype.html` 추가. -NoBrowser 지원. 분리 background process/예약작업 없음.
- 새 vite.prototype.config.ts는 Astra 소유이며 이미 main에 있다. 그 파일을 수정하지 말고 런처에서 사용한다. EBUSY로 종료된 이전 서버는 Astra가 별도로 복구 중이다. 직접 서버를 실행하거나 브라우저를 열지 않는다.

## 배낭
- takeFor: 본인/빈 requester 거부를 먼저 유지. 무한 재고(capacity null)면 재고 감소 없이 ingredientId 반환. 현재 stock===null이면 거부하는 오류를 고친다.
- 생성자에서 유한/무한 initialStock을 올바르게 보관해 reset이 원래 소유자+원래 capacity 재고로 복원되게 한다. finite 소수 내림/음수·NaN·Infinity→0 기존 정책 유지. refill은 capacity 복원, setOwner는 재고를 리셋하지 않는다. getSnapshot 새 객체 유지.

테스트·타입체크·린트·검증·스크립트 실행·브라우저 QA 금지. 구현과 10줄 이내 결과 보고만 하고 worker_done. commit/push는 Astra. 다른 워커 소스, 수락 잠금, ops/runs/**, 프로젝트 원장 변경 금지.
