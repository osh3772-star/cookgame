# Windows 프로토타입 실행 런처 결과

기준 커밋 `ff997f4`. 새 `scripts/start-prototype.ps1`와 루트 `프로토타입-실행.cmd`만 추가. 테스트/스크립트 실행/검증/빌드 없음.

- cmd는 `%~dp0` 기준 PS 실행 후 실패 시 일시 멈춤. PS는 `$PSScriptRoot` 부모로 경로 결정, 공백·한글 경로 안전.
- node/Vite 없으면 설치 안내 후 비0. 5173 사용 중이면 marker `overcook-prototype-launcher` 확인, 일치 시 기존 `/prototype.html`만 열고 반환, 불일치/요청 실패면 충돌 안내 비0.
- 서버 foreground `& node` 실행, Ctrl+C 가능. `-NoBrowser` 스위치 시 브라우저 안 엶. Orca 터미널에서도 사용 가능.

검수는 후부키 담당. `구현 완료 / 검증 대기`.
