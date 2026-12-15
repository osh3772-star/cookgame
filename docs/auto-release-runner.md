# 자동 릴리스 (GitHub Actions + 셀프 호스티드 러너)

main에 푸시가 올라오면 `.github/workflows/release.yml`이 Unity가 깔린 Windows PC에서
`tools/release.ps1`을 돌린다. EditMode와 PlayMode 테스트가 모두 통과해야 빌드하고
런처가 받는 GitHub 릴리스를 올린다. 테스트가 하나라도 실패하면 릴리스는 나가지 않는다.
docs/, handoff/, .md 파일만 바뀐 푸시는 릴리스를 만들지 않는다.
Actions 탭의 Release > Run workflow로 직접 돌릴 수도 있다 (초안 릴리스, PlayMode 생략 선택 가능).

## PC에 한 번 해 둘 것

1. 준비물: Unity 6000.3.29f1 (기본 경로), Git, GitHub CLI(`gh`)가 PATH에 있어야 한다.
   `gh` 로그인은 필요 없다. 워크플로가 저장소 전용 토큰을 넘겨준다.
   디스크 여유는 30GB 이상 (저장소 전체 기록 약 4GB, 릴리스용 작업 폴더와 Unity Library, 빌드).
2. GitHub 저장소 Settings > Actions > Runners > New self-hosted runner > Windows x64를 고르고,
   화면에 나오는 PowerShell 명령을 그대로 실행한다. 폴더는 `C:\actions-runner`처럼 짧은 경로로,
   OneDrive 밖에 둔다. 라벨은 기본값(self-hosted, Windows, X64) 그대로 두면 된다.
3. "Run as service?" 질문에는 N으로 답하고 `run.cmd`로 실행한다.
   Unity 라이선스는 Windows 사용자 계정에 묶여 있고 PlayMode 테스트는 화면(GPU)이 필요해서,
   서비스 계정(NETWORK SERVICE)으로 돌리면 실패한다. PC가 켜져 있고 로그인돼 있을 때만 릴리스가 돈다.
4. Unity가 기본 경로가 아니면 Settings > Secrets and variables > Actions > Variables에
   `UNITY_EXE` 변수를 만들고 Unity.exe 전체 경로를 넣는다.
5. 이 저장소는 공개 저장소다. Settings > Actions > General > "Fork pull request workflows from
   outside collaborators"를 "Require approval for all outside collaborators"로 둔다.
   모르는 사람의 PR이 이 PC에서 코드를 돌리지 못하게 막는 설정이다.

## 처음 한 번은 오래 걸린다

첫 실행은 저장소 전체를 받고, 러너 폴더 안의 `oc2-release-wt`에서 Unity가 프로젝트 전체를
처음부터 가져온다(import). 이후 실행은 바뀐 부분만 처리한다.

## 결과 보기

Actions 탭의 실행 기록마다 `release-logs-<번호>` 묶음에 테스트 결과 XML과 Unity 로그가 남는다(14일).
손으로 `tools/release.ps1`을 돌리는 기존 방법도 그대로 쓸 수 있다.
