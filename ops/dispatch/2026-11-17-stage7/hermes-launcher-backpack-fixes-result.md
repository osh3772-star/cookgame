# 결과 요약

- `scripts/start-prototype.ps1`: PS 5.1 호환으로 재작성. Join-Path 인자 축소, $Host 자동변수 회피, Get-NetTCPConnection으로 포트 5173 확인, Invoke-WebRequest GET + `-UseBasicParsing -TimeoutSec 3` + `overcook-prototype-launcher` 마커 검증, Push-Location/try/finally로 작업 디렉토리 관리, 실패 시 오류 메시지 출력.
- `프로토타입-실행.cmd`: 기존 유지 (ASCII, `%~dp0` 기준 quoted -File 호출, 오류 시 pause).
- `src/visual/kitchen/KitchenBackpackSupply.ts`: takeFor에서 stock===null(공급∞)일 때 재고 감소 없이 ingredientId 반환. 생성자가 유한/무한 initialStock을 저장해 reset이 원래 상태로 복원. 기타 정책(음수0, NaN/Infinity→0) 유지.
