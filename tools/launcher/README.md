# Overcooked Launcher

GitHub Releases 기반 자동 업데이트 런처. 설계: `docs/업데이트런처-설계-2026-11-29.md`.

## 파일

- `Program.cs` — 런처 전체 (C# 5, .NET Framework 4.8, WinForms + 헤드리스 CLI)
- `build-launcher.ps1` — csc.exe로 `OvercookedLauncher.exe` 빌드 (SDK 불필요)

## 설치 폴더 구조

```
<설치 폴더>\
├─ OvercookedLauncher.exe
├─ launcher-config.json   (선택) {owner, repo, apiBase, allowDrafts, tokenFile}
├─ launcher-token.txt     (선택, 테스트 전용) draft 릴리스 확인용 토큰 오버라이드.
│                          배포 repo가 public이라 일반 실행에는 토큰이 필요 없다
├─ version.json           현재 설치 버전 포인터
├─ game\                  현재 버전 게임
├─ game.prev\             직전 버전 (롤백용, 1세대만)
└─ .staging\              다운로드·해제 임시 영역
```

## 동작

- 실행 시 최신 릴리스의 `manifest.json`을 받아 `buildNumber`를 비교한다.
  새 버전이 있으면 전체 zip을 받아 SHA256 검증 → `.staging`에 해제 → 폴더 rename으로 교체한다.
- 확인이 실패하면(오프라인 등) 묻지 않고 현재 버전을 실행한다 (fail-open, 강제 업데이트 없음).
- 런처 자체 업데이트: manifest의 `launcherVersion`이 더 크면 새 exe로 rename 교체 후 재실행한다.
  실패해도 게임 실행은 막지 않는다.
- 복원: `game.prev`와 `game`을 맞바꿔 직전 버전으로 되돌린다.
- 방화벽 (1.3.0~): 설치된 게임 exe(`game\Overcooked2URP.exe`)를 커버하는 인바운드 허용 규칙이 없으면, 설치/업데이트 직후와 실행 시점에 관리자 권한(netsh, UAC 1회)으로 규칙 `Overcooked2URP`(private+public)를 등록한다. 이미 규칙이 있으면 승격하지 않고, UAC를 거부해도 설치·실행은 막지 않는다.
- 바탕화면 바로가기 (1.4.0~): 설치/업데이트가 성공하면 바탕화면에 런처 exe(`OvercookedLauncher.exe`)를 대상으로 하는 "오버쿡 런처" 바로가기를 자동 생성한다. 이미 있고 대상이 맞으면 그대로 두고, 대상이 낡었으면 갱신한다. 설치/업데이트 성공 시점에만 만들므로, 사용자가 지운 바로가기가 일반 실행 때 되살아나지는 않는다. 실패해도 설치·실행은 막지 않는다.

## CLI (테스트·진단용)

| 모드 | 동작 | 종료 코드 |
|---|---|---|
| (없음) | GUI | - |
| `--auto` | 자기 업데이트 → 확인 → 업데이트 → 게임 실행 | 0 실행됨 / 2 업데이트 실패했지만 실행됨 / 3 실행할 게임 없음 / 42 자기 업데이트로 재시작됨 |
| `--check` | 로컬·원격 버전만 출력 | 0 최신 / 10 업데이트 있음 / 3 확인 실패 |
| `--update` | 업데이트만 (실행 안 함) | 0 성공·최신 / 2 실패 / 3 확인 실패 |
| `--run` | 설치된 게임만 실행 | 0 / 3 |
| `--restore` | `game.prev`로 복원 | 0 / 3 |
| `--version` | 런처·게임 버전 출력 | 0 |

`allowDrafts: true`는 테스트 전용이다 (draft 릴리스를 최신 후보로 포함). 정식 운용에서는 쓰지 않는다.
