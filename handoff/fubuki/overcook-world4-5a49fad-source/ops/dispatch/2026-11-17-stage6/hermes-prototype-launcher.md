# 구현: Windows 프로토타입 실행 런처

현재 Hermes+OMH 세션에서 코드 구현한다. 새 `scripts/start-prototype.ps1`, 루트 `프로토타입-실행.cmd`, 10줄 이내 `ops/dispatch/2026-11-17-stage6/hermes-prototype-launcher-result.md`만 수정한다. 이 작업의 상위 AGENTS.md는 적용하며 다른 프로젝트 소스나 검증 문서를 읽거나 수정할 필요 없다.

목표: H255 PC에서 cmd 더블클릭으로 이미 설치된 repo root Vite 개발 서버를 켜고 `/prototype.html`을 기본 브라우저로 여는 런처. 서버는 `node node_modules/vite/bin/vite.js --host 127.0.0.1 --port 5173 --strictPort --open /prototype.html`. `public/prototype.html`은 Gemini가 별도 구현한다.

- cmd는 `%~dp0` 기준 powershell.exe -NoProfile -ExecutionPolicy Bypass -File 로 스크립트를 실행하고 사용자에게 실패 메시지를 읽을 시간을 제공한다. PS는 `$PSScriptRoot`의 부모를 작업 루트로 결정, 공백·한글 경로에 안전하게 literal path 사용.
- PowerShell 5.1 호환. node와 Vite가 없으면 자동설치/시스템설정 변경 없이 필요한 명령을 친절하게 안내하고 비0 반환.
- 5173가 이미 사용 중이면 임의 종료나 다른 포트 자동변경 금지. 한 번 HTTP GET하여 이 프로젝트의 페이지인지 고유 `overcook-prototype-launcher` 마커를 확인한다(시작페이지에 들어갈 marker). 일치하면 기존 `/prototype.html`만 열고 반환. 불일치/요청 실패면 충돌 안내하고 비0. 이 GET은 런처의 서버 식별 동작이지 제작 중 QA 실행이 아니다.
- 서버 구동은 현재 실행 창 foreground에서 `& node ...`로 유지해 Ctrl+C로 중지할 수 있게 한다. 숨은 잔류 프로세스/별도 백그라운드 작업/작업 스케줄러를 만들지 않는다. `-NoBrowser` 선택적 PS 스위치를 지원하면 Orca 터미널에서도 서버를 쉽게 기동할 수 있다. 이 스위치일 때 --open 생략, 기존 서버도 브라우저 열지 않기.
- 사용자 지시대로 테스트/스크립트 실행/검증/빌드/브라우저 QA 금지. 구현만 하고 사용 명령·수정 파일·검증 대기 상태를 10줄 이내 보고. commit/push는 Astra.
