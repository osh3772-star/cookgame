# VIDEO_TO_BLENDER_AI_PIPELINE.md

> **상태:** 실행 전 작업 명세서 (실행 성공을 의미하지 않음)  
> **작성 기준일:** 2026-11-16  
> **목표:** 레퍼런스 게임플레이 영상에서 캐릭터 외형, 관절 움직임, 애니메이션, 시각 이펙트와 카메라 표현을 분석한다. 분석 결과를 Blender 3D 자산으로 재현한다. 웹 게임용 `.glb`와 이펙트 자산까지 검증한다.  
> **예시 대상:** 오버쿡2와 유사한 탑다운/아이소메트릭 스타일의 SD 캐릭터와 주방 장면.  
> **현재 범위에서 제외:** 게임 규칙, 점수, 주문 처리, 물리 충돌 판정, 네트워크 멀티플레이, UI 로직.

---

## 0. AI 에이전트 최상위 실행 지시

이 문서는 **사람이 읽는 소개문이 아니라 에이전트가 실행할 작업 계약**이다.

1. 원본 영상을 확보한다. 사용자가 제공하지 않은 영상 경로, 길이, FPS, 해상도, 실제 동작은 추정하지 않는다.
2. 실행 환경을 조사한다. 설치된 프로그램과 버전을 실제 명령 또는 UI로 확인한다.
3. **1개 캐릭터, 1개 동작, 1개 이펙트, 5~10초 분량**으로 파일럿 작업을 먼저 수행한다.
4. 영상의 **직접 관찰 사실**과 **모델의 추정**을 분리해 기록한다. 추정에 근거가 부족하면 `UNKNOWN`으로 기록한다.
5. 원본 영상은 읽기 전용으로 보존한다. 변환·크롭·마스킹은 별도 디렉터리에서 수행한다.
6. 각 단계의 산출물을 파일로 저장한다. 해당 산출물이 없으면 다음 단계에서 성공으로 인정하지 않는다.
7. 여러 에이전트는 병렬 실행할 수 있다. **동일한 `.blend` 파일을 여러 에이전트가 동시에 수정하지 않는다.**
8. `rea-video`의 분석 결과, SAM 2의 마스크, MediaToPose의 포즈 결과를 **서로 다른 데이터 종류**로 취급한다. 자동으로 호환된다고 가정하지 않는다.
9. 명시된 작업은 사용 가능한 도구로 직접 시도한다. 도구·권한·리소스 부족이 있으면 `BLOCKED`와 원인을 기록한다.
10. 확인되지 않은 실행 결과를 성공으로 보고하지 않는다. 검증에 실패하면 해당 단계만 수정한다.
11. 상용 또는 공개 배포 시 원작의 캐릭터 디자인·텍스처·음원·영상 등을 그대로 재사용하지 않는다. 원본은 내부 분석 레퍼런스로 사용하고 배포용 자산의 권리를 별도로 검토한다.

**최종 성공 조건:** Blender에서 캐릭터와 리그가 정상 작동하고, 분리된 Animation Action을 재생할 수 있어야 한다. 주요 이펙트가 참조 영상의 타이밍에 맞춰 실행되어야 한다. 웹용으로 내보낸 파일을 다시 불러와 결과를 검증해야 한다.

### 입력 변숫값

실행 에이전트는 아래 항목을 `config/project.yaml`에 기록한다.

```yaml
project_id: kitchen_video_reconstruction
reference_video: ""          # 실제 절대경로를 확인한 후 입력
reference_rights: unknown    # owned | licensed | reference_only | unknown
platform: windows
blender_version: null         # 실제 설치 버전
ffmpeg_available: null
python_version: null
media_to_pose_installed: null
nvidia_cuda_available: null
pilot_character_id: null
pilot_action: null
pilot_clip_start_s: null
pilot_clip_end_s: null
working_fps: null            # 원본 FPS 확인 후 결정
output_target: [blender, glb, web_preview]
```

공란이 있더라도 가능한 검증 작업은 진행한다. 필수 영상 파일이 없으면 `INPUT_MISSING`을 기록한다.

---

## 1. 전체 파이프라인

```text
[0 입력 및 환경 검증]
      │
      ▼
[1 영상 메타데이터·프레임 추출]
      │
      ├─────────────────┬─────────────────────┐
      ▼                 ▼                     ▼
[2 rea-video 분석] [3 캐릭터 추적·마스크] [4 이펙트·카메라 분석]
      │                 │                     │
      └────────┬────────┘                     │
               ▼                              │
      [5 3D 캐릭터 모델링]                     │
               │                              │
               ▼                              │
      [6 Blender Armature 제작]                │
               │                              │
               ▼                              │
      [7 MediaToPose 동작 추출]                │
               │                              │
               ▼                              │
      [8 리타기팅·키프레임 보정]                │
               │                              │
               ├──────────────────────────────┘
               ▼
      [9 캐릭터·이펙트·카메라 통합]
               │
               ▼
      [10 원본 대조 및 품질 검사]
               │
               ▼
      [11 .blend / .glb / VFX 자산 내보내기]
               │
               ▼
      [12 Three.js 불러오기·애니메이션 재생 검증]
```

**주의:** 레퍼런스 게임 영상에는 3D 관절 데이터가 들어 있지 않다. 모든 관절 회전과 깊이는 영상에서 추정한 값이다. `MediaToPose`를 사용해도 원래 게임의 리그를 그대로 복원할 수는 없다.

### 도구별 역할 / 설치 우선순위

| 우선 | 도구 | 담당 | 실제 결과물 | 제약 |
|---|---|---|---|---|
| 필수 | **Blender 5.2** | 메시, Armature, Action, 렌더, 이펙트 | `.blend`, `.glb` | 5.2를 기준 환경으로 고정 |
| 필수 | **FFmpeg / ffprobe** | 메타데이터, 클립, 프레임 추출 | `.mp4`, `.png`, `.json` | 원본 보존 |
| 필수 | **rea-video** | 영상의 장면, 카메라, 조명, 재현 방식 분석 | `VIDEO.md`, `report.html` | 관절 좌표를 직접 제공하는 도구가 아님 |
| 필수 | **MediaToPose** | 영상 → 자세 추정 → 기존 Armature에 애니메이션 적용 | Blender Action, 캡처/평가 JSON | SD 캐릭터는 감지 실패 가능 |
| 선택 | **SAM 2** | 캐릭터 분할 및 프레임 간 추적 | 바이너리 마스크·트랙 | 공식 구현은 NVIDIA CUDA 환경 권장. 필요할 때만 설치 |
| 기본 제공 | **Blender Geometry Nodes / Shader Nodes** | 연기, 불꽃, 충격, 궤적 등 이펙트 | `.blend` 내 VFX 구성 | 절차적 효과가 glTF로 그대로 이전되는 것은 아님 |
| 선택 | **SAM 3D Objects** | 한 이미지에서 3D 형상 참고물 추정 | 3D 표현·참고 모델 | 리그가 결합된 게임용 메시를 바로 보장하지 않음 |
| 보류 | **video2rig** | **이미 보유한 모델**의 시작 이미지에서 생성한 AI 영상 → 해당 모델의 Action | Blender Action | 외부 게임플레이 영상 직접 변환용 기본 도구가 아님. 학습 시 NVIDIA RTX 필요 |

### 도구 공식 저장소

- rea-video: https://github.com/JuneYaooo/rea-video
- MediaToPose: https://github.com/KitsuMate/MediaToPose
- MediaToPose 배포 ZIP: https://github.com/KitsuMate/MediaToPose/releases
- MediaToPose 에이전트/API 문서: https://github.com/KitsuMate/MediaToPose/blob/main/docs/agents.md
- SAM 2: https://github.com/facebookresearch/sam2
- SAM 3D Objects: https://github.com/facebookresearch/sam-3d-objects
- video2rig (보조): https://github.com/canitcode/video2rig
- Blender glTF 매뉴얼: https://docs.blender.org/manual/en/latest/addons/scene_gltf2.html

---

## 2. 프로젝트 폴더 및 산출물 계약

아래 파일명은 **본 프로젝트의 표준 이름**이다. 외부 도구가 동일한 이름으로 출력한다는 뜻이 아니다. AI 에이전트가 외부 도구의 실제 결과를 확인한 다음 지정 경로로 복사하거나 연결한다.

```text
kitchen_video_reconstruction/
├─ README.md
├─ config/
│  ├─ project.yaml
│  ├─ asset_conventions.md
│  └─ tool_versions.json
├─ 00_source/
│  ├─ source_video.mp4            # mp4 입력 예시. 실제로는 원본 확장자 유지
│  ├─ source_manifest.json        # 원본 경로, SHA256, 메타데이터
│  └─ references/                # 추가 시점·스크린샷
├─ 01_video/
│  ├─ video_info.json
│  ├─ frames/                    # 프레임 PNG
│  ├─ contact_sheets/
│  ├─ clips/                     # 동작별 5~10초 클립
│  ├─ rea_video/                 # 실제 rea-video 출력물 복사
│  │  ├─ VIDEO.md
│  │  └─ report.html
│  ├─ shot_timeline.csv
│  └─ action_timeline.csv
├─ 02_tracking/
│  ├─ characters.json
│  ├─ masks/                     # 선택 사항: 프레임별 마스크
│  ├─ tracks/                    # 캐릭터 ID별 좌표 기록
│  ├─ pose_feasibility.md
│  └─ reference_sheets/          # 정면·측면·후면 참고 이미지
├─ 03_character/
│  ├─ model/chef_A_model.blend
│  ├─ rig/chef_A_rig.blend
│  ├─ textures/
│  ├─ character_spec.json
│  └─ rig_map.json
├─ 04_animation/
│  ├─ captures/                  # MediaToPose 캡처 JSON
│  ├─ evaluations/               # 품질 평가 JSON
│  ├─ actions/                   # idle, walk, pickup 등의 Action
│  ├─ chef_A_animated.blend
│  └─ animation_manifest.json
├─ 05_vfx/
│  ├─ vfx_timeline.json
│  ├─ vfx_spec.json
│  ├─ effects.blend
│  ├─ textures/
│  └─ exported/                 # PNG 시퀀스, 스프라이트 등
├─ 06_scene/
│  ├─ environment.blend
│  ├─ camera_spec.json
│  ├─ lights_spec.json
│  └─ integrated_scene.blend
├─ 07_qa/
│  ├─ compare_side_by_side.mp4
│  ├─ qa_report.md
│  ├─ error_log.json
│  └─ evidence/
├─ 08_export/
│  ├─ chef_A.glb
│  ├─ environment.glb
│  ├─ animation_manifest.json
│  ├─ vfx_manifest.json
│  └─ preview.mp4
└─ agents/
   ├─ status.json
   └─ handoffs/
```

### 공통 기록 규칙

- 모든 이벤트 시간의 기준은 **원본 영상 시작점 = 0초**이다.
- `source_time_s`, `source_frame`, `working_frame`을 구별한다.
- 작업 FPS가 달라지면 변환 규칙을 문서화한다. FPS를 조용히 변경하지 않는다.
- 캐릭터 ID는 추적 과정에서 변경하지 않는다. 예: `chef_A`.
- 좌표계: **Blender Z-up**, 세계 중심은 장면 기준점, 캐릭터 정면은 로컬 **-Y**로 정의한다.
- 크기와 속도는 영상만으로 절대값을 알 수 없다. 기본 1 unit = 1 m를 작업용으로 사용하되 **절대 실측값이라고 표시하지 않는다**.
- `observed`, `inferred`, `unknown`의 세 가지 근거 수준을 사용한다.
- `confidence`는 도구 원래 값을 그대로 보존한다. 도구마다 다른 신뢰도를 억지로 같은 척도로 바꾸지 않는다.

### 작업 상태

`NOT_STARTED`, `IN_PROGRESS`, `BLOCKED`, `NEEDS_REVIEW`, `PASSED`, `FAILED` 중 하나만 사용한다.

---

## 3. 단계 0 — 환경·입력 검증 (AGENT_ENV)

**선행조건:** 레퍼런스 영상 경로 또는 사용자 제공 영상.

작업:

1. 원본 파일이 실제 존재하는지 확인한다.
2. 입력 파일의 SHA-256 해시를 구한다.
3. 운영체제, CPU, GPU, RAM, 저장 공간을 실제 확인한다.
4. Blender 5.2, FFmpeg, Python, `rea-video`, MediaToPose의 설치 여부와 버전을 확인한다.
5. 원본 영상을 작업용 사본으로 복사한다. 사본을 재인코딩하지 않는다.
6. Windows에서는 PowerShell을 기본 실행 환경으로 사용한다. 새 터미널을 강제로 요구하지 않는다.
7. SAM 2, SAM 3D Objects, video2rig를 한꺼번에 설치하지 않는다.
8. 필요한 설치가 실패하면 실패 이유와 수정안을 기록한다.

`ffprobe` 확인 예시:

```powershell
ffprobe -v error -show_format -show_streams -of json "00_source/source_video.mp4"
```

산출물: `source_manifest.json`, `tool_versions.json`, `status.json`.

통과 조건: 영상 파일의 존재, 실제 읽기 가능 여부, FPS·길이·해상도, Blender 버전이 확인되어야 한다.

---

## 4. 단계 1 — 영상 정규화 및 분석 단위 생성 (AGENT_VIDEO)

**선행조건:** 단계 0 `PASSED`.

실행 순서:

1. `ffprobe`에서 원본 길이, 영상 FPS, 해상도, 영상 회전 메타데이터를 수집한다.
2. 시작·중단·전환 장면을 찾는다. 카메라 고정 게임 영상에는 컷이 없어도 **행동 구간**을 별도로 만든다.
3. 캐릭터가 충분히 크게 보이는 구간을 찾는다. **파일럿 동작 하나를 선택**한다.
4. 키프레임과 균등 간격 프레임을 추출한다. 손·발이 움직이는 순간은 추가로 추출한다.
5. 동작 단위로 영상 클립을 만든다. 원본 타임스탬프와 클립 내 타임스탬프의 매핑을 저장한다.
6. 접촉 시점, 가려짐, 화면 이탈, 모션 블러를 기록한다.
7. 캐릭터·이펙트·카메라를 분리해서 관찰한다.

필수 분석 범주:

| 범주 | 기록 항목 |
|---|---|
| 캐릭터 | 고유 ID, 화면 위치, 크기, 색, 옷, 모자, 신체 비율 |
| 관절 | 머리·어깨·팔꿈치·손·골반·무릎·발의 가시성 |
| 행동 | 시작, 준비, 최대 동작, 복귀, 반복 여부 |
| 상호작용 | 손-물체 접촉, 집기, 놓기, 던지기 |
| 이펙트 | 생성 시점, 위치, 색, 크기, 형태, 수명, 소멸 방식 |
| 카메라 | 고정/이동, 시야각 추정, 정사영/원근법 가능성 |
| 가시성 | 겹침, 화면 이탈, 그림자에 가려짐 |

`action_timeline.csv` 열 정의:

```csv
character_id,action_id,source_start_s,source_end_s,action_label,critical_frame_s,visible_joints,occlusion,confidence_note,evidence_frame
```

**주의:** CSV의 실제 내용은 영상을 분석한 뒤 채운다. 예시 동작명을 관찰 결과로 보고하지 않는다.

FFmpeg 명령 예시(원본이 MP4일 때, `fps=2`는 **분석용 샘플링**이지 동작 캡처 FPS가 아님):

```powershell
ffmpeg -i "00_source/source_video.mp4" -vf "fps=2" "01_video/frames/sample_%06d.png"
```

파일럿 클립을 만들 때는 실제 시작 시각과 길이를 대입한다. 아래 값은 **실제 영상에서 확인한 뒤** 입력한다.

```powershell
ffmpeg -ss <시작초> -i "00_source/source_video.mp4" -t <길이초> -an -c:v libx264 -crf 18 -pix_fmt yuv420p "01_video/clips/chef_A_pilot.mp4"
```

FFmpeg 실행 후 클립을 직접 열어 타이밍과 화질을 확인한다. 입력이 MP4가 아니면 원본 확장자를 유지하고 명령의 경로만 바꾼다. 원본 FPS와 클립 FPS를 모두 기록한다.

### rea-video 사용

AI 에이전트에게 다음 작업을 지시한다.

```text
공식 GitHub https://github.com/JuneYaooo/rea-video 의 README를 확인하고
현재 환경에 맞는 설치 방법을 적용하라.
00_source/source_video.mp4를 분석하라.
카메라, 장면 구성, 조명, 시각 효과 및 재현 방법을 중심으로
VIDEO.md와 report.html을 생성하라.
실제 생성된 경로를 확인하고 01_video/rea_video/에 결과를 복사하라.
관절 좌표 또는 리깅 데이터가 없는 경우 추정해 생성하지 마라.
```

rea-video의 장면 분석은 **관찰을 구조화하는 보조 단계**다. 고정 카메라 아래에서 반복되는 게임 동작은 별도의 `action_timeline.csv`로 분석한다.

산출물: `video_info.json`, 프레임 및 클립, `VIDEO.md`, `action_timeline.csv`.

**통과 조건:** 선택한 5~10초 파일럿 구간을 원본에서 정확히 재생할 수 있고, 해당 구간의 캐릭터 ID와 행동 시작·끝이 기록되어야 한다.

---

## 5. 단계 2 — 캐릭터 식별·추적 및 포즈 추출 가능성 검사 (AGENT_TRACK)

**선행조건:** 단계 1의 파일럿 클립 및 프레임.

1. 각 캐릭터에 안정적인 ID를 부여한다.
2. 캐릭터를 중심으로 `bounding box`를 추출한다.
3. 움직임이 빠른 구간과 느린 구간을 구별한다.
4. 가려진 관절, 화면 밖 관절은 `UNKNOWN`으로 표시한다.
5. 필요한 경우 캐릭터 마스크를 생성한다.
6. 마스크와 원본 프레임을 나란히 비교한다. 모자나 손이 잘렸는지 확인한다.
7. 신체 부위가 충분히 보이는지 판정한다. 추정이 어렵다면 자동 포즈 추출을 강행하지 않는다.

### 분할 방식 선택

- **경량 경로(우선):** 정적인 장면에서 프레임 크롭·색상 마스크·수동 지정 등으로 캐릭터를 분리한다.
- **정밀 경로(선택):** NVIDIA CUDA GPU 또는 사용 가능한 외부 GPU 환경이 있을 때 SAM 2를 이용해 시간축 추적 마스크를 만든다.
- **실패 경로:** 캐릭터가 너무 작거나 겹치면 단일 캐릭터가 뚜렷한 다른 영상 구간을 찾는다.

**중요:** 분할 마스크는 실루엣을 보여줄 뿐 **팔꿈치·무릎 관절 좌표를 제공하지 않는다**.

`characters.json` 예시 형식(값은 실제 관찰 후 작성):

```json
{
  "schema_version": "1.0",
  "characters": [
    {
      "character_id": "chef_A",
      "appearance_reference_frames": [],
      "tracked_clip_ids": [],
      "estimated_body_type": "stylized_biped",
      "motion_capture_feasibility": "unknown",
      "known_occlusions": [],
      "notes": ""
    }
  ]
}
```

`pose_feasibility.md`에 다음 질문을 평가한다.

- 머리, 어깨, 골반, 양손, 양발의 위치를 영상에서 구별할 수 있는가?
- 팔꿈치와 무릎을 가릴 때 동작을 추론해야 하는가?
- 캐릭터의 화면 크기가 관절 추정에 충분한가?
- 탑다운 카메라 때문에 신체 깊이가 모호한가?
- 오버쿡2형 짧은 팔다리 때문에 사람 대상 MediaPipe가 오작동할 가능성이 있는가?

**통과 조건:** 자동 포즈 추적 시험에 적합한 클립인지, 수동 키프레임 경로가 필요한지 결정한다.

---

## 6. 단계 3 — 캐릭터 외형 분석 및 Blender 메시 제작 (AGENT_MODEL)

**선행조건:** 캐릭터 레퍼런스 프레임·외형 정의. 단계 2가 완전히 끝나기 전에도 착수 가능.

### 모델 분석

- 머리 / 몸통 / 팔 / 손 / 다리 / 발 / 모자 / 옷 / 얼굴을 분리해 기록한다.
- 머리-몸통 비율과 팔다리의 상대 길이를 관찰한다.
- 정면·측면·후면이 모두 보이지 않으면 관찰된 시점만 정확히 정의한다.
- 가려진 뒷면은 추정임을 표시한다.
- 피부, 천, 금속, 플라스틱 등의 재질은 화면상 광택과 색을 기준으로 추정한다.

### 제작 순서

1. 몸통·머리·팔다리의 단순한 3D 블록 모델을 만든다.
2. 기준 카메라에서 레퍼런스 실루엣과 비교한다.
3. 비율을 수정한다.
4. 모자와 의상 등 부속물을 만든다.
5. 손·팔꿈치·무릎 변형 부위의 메시 토폴로지를 검토한다.
6. UV, 색상, 기본 머티리얼을 정리한다.
7. 캐릭터 `chef_A_model.blend`를 저장한다.

**선택 사항:** SAM 3D Objects 같은 단일 이미지 3D 복원 모델을 참고용으로 사용할 수 있다. 생성 결과는 메시·토폴로지·리깅 적합성을 확인해야 한다. 생성 결과를 완성된 게임 리그로 간주하지 않는다.

`character_spec.json`에 필수 필드:

```json
{
  "character_id": "chef_A",
  "coordinate_up": "Z",
  "character_forward_local": "-Y",
  "style": "stylized_biped",
  "mesh_parts": ["head", "torso", "left_arm", "right_arm", "left_leg", "right_leg"],
  "relative_proportions": {},
  "materials": [],
  "unobserved_geometry": [],
  "source_evidence": []
}
```

**통과 조건:** 관절을 구부려도 메시가 크게 깨지지 않도록 제작 가능한 3D 메시가 존재해야 한다.

---

## 7. 단계 4 — Blender Armature, 웨이트 및 리그 매핑 (AGENT_RIG)

**선행조건:** `chef_A_model.blend`.

기본 뼈대(실제 모델 비율에 맞게 수정):

```text
root
└─ pelvis
   ├─ spine
   │  ├─ chest
   │  │  ├─ neck ─ head
   │  │  ├─ clavicle.L ─ upper_arm.L ─ forearm.L ─ hand.L
   │  │  └─ clavicle.R ─ upper_arm.R ─ forearm.R ─ hand.R
   ├─ thigh.L ─ shin.L ─ foot.L
   └─ thigh.R ─ shin.R ─ foot.R
```

필수 점검:

1. `chef_A`의 Armature를 만든다.
2. 본 이름을 일관된 규칙으로 저장한다.
3. 메시를 리그에 결합한다. 웨이트를 조정한다.
4. 양팔과 양발의 극단적 포즈를 테스트한다.
5. 손-도구 부착용 빈 객체(Empty) 또는 본 소켓을 정의한다.
6. `Rig Setup`에서 MediaToPose가 사용할 관절 매핑을 확인한다.
7. `rig_map.json`에 원본 본 이름과 역할을 기록한다.
8. `chef_A_rig.blend`를 새 파일로 저장한다.

**통과 조건:** 기본 포즈, 굽힘, 회전이 정상 동작하고, MediaToPose가 필요한 본을 찾거나 수동으로 매핑할 수 있어야 한다.

---

## 8. 단계 5 — MediaToPose로 영상 기반 애니메이션 추정 (AGENT_MOTION)

**선행조건:** 실제 파일럿 클립 + `chef_A_rig.blend` + MediaToPose 설치 검증.

### 설치 및 확인

1. 공식 GitHub Releases에서 **현재 운영체제용 ZIP**을 다운로드한다.
2. Blender 5.2에서 `Edit > Preferences > Get Extensions > Install from Disk`로 설치한다.
3. ZIP을 사전에 압축 해제하지 않는다.
4. Blender 3D View의 `Sidebar > Media to Pose` 패널 존재 여부를 확인한다.
5. 설치 실패 시 로그와 실제 Blender 버전을 기록한다.

### 우선 사용할 설정

| 항목 | 파일럿 기본값 | 이유 |
|---|---|---|
| Provider | **MediaPipe** | 오프라인 기본 경로부터 시험 |
| Body parts | **Body**부터 시작 | 손/얼굴 인식이 어려운 SD 캐릭터에서 복잡도 감소 |
| Character Movement | **In Place**를 먼저 시험 | 카메라 이동과 신체 동작을 구분하기 쉬움 |
| Rig Setup | 사용자 본 매핑 확인 | SD 캐릭터 본 이름·구조가 다를 수 있음 |
| Cleanup | 원본 캡처 보관 후 선택적으로 사용 | 과한 스무딩이 동작을 바꿀 수 있음 |

원본에서 이동 자체가 중요하면 `From Video`로 비교 실험한다. `Keep Existing`은 원래 리그의 이동을 유지해야 할 때 사용한다.

### GUI 실행 절차

1. Blender에서 `chef_A_rig.blend`를 연다.
2. 해당 Armature를 선택한다.
3. `Media to Pose > Create from Media`를 연다.
4. `Source Video`로 **캐릭터가 중심에 있는 파일럿 클립**을 선택한다.
5. Provider에서 `MediaPipe`를 선택한다.
6. 우선 Body를 선택한다. 손과 얼굴은 기본 동작 성공 후 추가한다.
7. `Character Movement`를 `In Place`로 설정한다.
8. 타임라인을 출력 시작 프레임으로 이동한다.
9. `Apply Video Motion`을 실행한다.
10. 생성된 Animation Action 및 경고를 확인한다.
11. 수정 전 결과를 `04_animation/captures/`와 작업용 `.blend`에 보존한다.
12. `Rig Setup`에서 누락된 본 매핑을 수정하고 재평가한다.

### CLI / 에이전트 실행(선택)

공식 README는 헤드리스 Blender CLI를 지원한다. 아래는 **공식 문법을 프로젝트 경로로 바꾼 예시**다. `blender` 실행 파일이 PATH에 존재하고 확장이 설치되어 있어야 한다. 실제 경로와 Armature 이름을 먼저 확인한다.

```powershell
blender -b "03_character/rig/chef_A_rig.blend" -c media_to_pose capture --media "01_video/clips/chef_A_pilot.mp4" --armature "ChefRig" --parts body,hands --out "04_animation/captures/chef_A_pilot.json" --save
```

```powershell
blender -b "03_character/rig/chef_A_rig.blend" -c media_to_pose evaluate --armature "ChefRig" --result "04_animation/captures/chef_A_pilot.json" --json
```

**주의:** `ChefRig`는 예시 이름이다. 실제 `.blend` 파일에 있는 Armature 이름을 조회하고 교체한다. `capture` 결과의 정확한 JSON 필드와 평가 지표는 설치된 버전의 `docs/agents.md`를 확인한다. 캡처에 실패하면 GUI 경로를 사용한다.

### 결과 검증

- Action이 실제 생성되었는가?
- 유효한 프레임이 들어 있는가?
- 신체 전체가 고정되어 있거나 비정상적으로 뒤집히지 않았는가?
- 팔꿈치·무릎 방향이 뒤집히지 않는가?
- 손이 대상 물체를 관통하지 않는가?
- 발이 바닥을 비정상적으로 미끄러지지 않는가?
- 도구가 알려준 confidence, 누락, 보간, jitter, foot sliding 경고를 기록했는가?

**중요:** MediaToPose의 정확한 복원은 보장하지 않는다. 게임 캐릭터의 관절 비율이 사람과 크게 다르면 잘못된 포즈가 나올 수 있다.

### 실패 분기

| 원인 | 판단 신호 | 후속 조치 |
|---|---|---|
| 팔·다리 인식 실패 | Action이 비거나 신체가 비정상 회전 | 더 큰 화면 크기의 클립으로 교체 |
| 캐릭터 가림 | 가려진 프레임의 회전 급변 | 해당 구간 분리, 수동 키프레임 |
| 작은 SD 신체 | 사람형 관절 검출이 일관되지 않음 | 수동 관절 정의·리타기팅 경로 |
| 화면상 이동과 카메라 이동 혼합 | root가 부자연스럽게 옆으로 이동 | `In Place`와 `From Video` 비교 |
| 손-물체 상호작용 실패 | 도구가 손과 떨어짐 | 손 소켓과 제약, 접촉 프레임 수동 보정 |
| GPU / 메모리 문제 | 모델 로드 실패 또는 OOM | MediaPipe 기본 경로로 복귀, 큰 모델 비활성 |

**통과 조건:** 파일럿 동작 하나가 Blender 타임라인에서 재생된다. 실루엣과 주요 관절 방향이 원본과 비교 가능한 수준이어야 한다.

---

## 9. 단계 6 — 리타기팅, 손-물체 상호작용, 애니메이션 라이브러리 (AGENT_ANIM)

**선행조건:** MediaToPose 캡처 결과 또는 수동 키프레임 원본.

1. 자동 캡처 결과를 새 Action으로 복사한다. 원본 Action은 수정하지 않는다.
2. 팔/다리의 비정상적인 트위스트를 보정한다.
3. 발 고정 구간을 지정한다. 발 미끄러짐을 보정한다.
4. 이동 동작은 root motion과 in-place 버전을 필요한 경우 따로 저장한다.
5. 물체를 집거나 내려놓는 동작은 접촉 프레임을 표시한다.
6. 손 소켓과 도구 객체를 적절한 프레임에서 연결·해제한다.
7. 정면/측면/원본 카메라 뷰에서 움직임을 점검한다.
8. `idle`, `walk`, `pickup`, `carry`, `throw`, `interact` 등은 **영상에 확인된 동작만** Action으로 등록한다.
9. 반복 루프일 때 첫 프레임·마지막 프레임의 자세와 속도 불연속을 확인한다.
10. Blender Action/NLA 이름을 명확하게 설정한다.

`animation_manifest.json` 예시 스키마:

```json
{
  "schema_version": "1.0",
  "character_id": "chef_A",
  "source_fps": null,
  "working_fps": null,
  "actions": [
    {
      "name": "pickup",
      "source_clip": "01_video/clips/chef_A_pilot.mp4",
      "source_time_range_s": [null, null],
      "frame_range": [null, null],
      "loop": false,
      "root_motion": "in_place",
      "source": "media_to_pose_plus_manual_edit",
      "needs_review": true
    }
  ]
}
```

**통과 조건:** 각 Action을 독립적으로 재생할 수 있다. 의도하지 않은 본 변형과 손-물체 관통이 없다.

---

## 10. 단계 7 — VFX 분석 및 Blender 재현 (AGENT_VFX)

**선행조건:** 단계 1의 프레임과 타임라인. 캐릭터 리그 제작과 **동시에 시작 가능**.

### 이펙트 분석 항목

각 효과마다 다음 항목을 확인한다.

- `vfx_id`: 효과 ID
- `effect_type`: steam, smoke, spark, impact, splash, trail 등
- `source_start_s`, `source_end_s`: 원본 타임스탬프
- `trigger`: 프레임에서 보이는 발생 동작(추정은 `inferred`)
- `anchor`: 세계 좌표 / 캐릭터 본 / 도구 / 조리대
- `shape`: 입자, 원판, 기둥, 빌보드, 메쉬 등
- `color`: 원본을 참조한 대표 색상
- `radius_relative`: 캐릭터 키 대비 상대 크기
- `lifetime_s`: 나타난 뒤 사라지기까지의 시간
- `opacity_curve`: 시간에 따른 투명도 변화
- `velocity_direction`: 이동 방향
- `count_or_density`: 입자 밀도
- `occlusion`: 다른 오브젝트에 가려지는 방식
- `evidence_frames`: 실제 근거가 되는 프레임 번호

### VFX 제작 방식 결정

| 이펙트 | Blender 구현 예시 | 웹 엔진 이전 시 |
|---|---|---|
| 연기·수증기 | Geometry Nodes + 투명 머티리얼 | 스프라이트 시퀀스나 Three.js 파티클로 별도 구현 |
| 튀는 물방울 | 인스턴스 메시 + 키프레임 | 소형 메시·파티클로 변환 |
| 충격/팝업 | Scale 애니메이션 + 셰이더 | 스프라이트 또는 메쉬 애니메이션 |
| 궤적 | 커브 + 가변 두께·투명도 | 곡선 메시 또는 런타임 Trail |
| 그림자·발광 | 조명·재질 연출 | 런타임 조명·후처리 검증 |

**중요:** Blender Geometry Nodes, 파티클 설정, 임의 셰이더 애니메이션은 `.glb` 내보내기만으로 Three.js에서 동일하게 동작하지 않는다. 웹 재생이 필요하면 베이크된 메시 애니메이션, 스프라이트, 텍스처 시퀀스 또는 Three.js용 로직으로 별도 변환한다.

`vfx_timeline.json` 예시 스키마:

```json
{
  "schema_version": "1.0",
  "events": [
    {
      "vfx_id": "vfx_001",
      "effect_type": "unknown",
      "source_start_s": null,
      "source_end_s": null,
      "anchor_type": "unknown",
      "anchor_id": null,
      "evidence_frames": [],
      "implementation": "pending",
      "observation_level": "unknown"
    }
  ]
}
```

**통과 조건:** 파일럿 구간의 주요 이펙트가 원본과 비슷한 발생 시점, 위치, 지속시간으로 보인다.

---

## 11. 단계 8 — 카메라·조명·배경 재현 (AGENT_SCENE)

**선행조건:** 단계 1 영상 분석. 단순 장면 구성은 모델링과 병렬로 진행 가능.

1. 레퍼런스 카메라가 고정인지 이동하는지 기록한다.
2. 원근(Perspective)과 정사영(Orthographic) 두 후보를 필요 시 비교한다.
3. 수평·수직 화면 좌표를 기준으로 카메라 기울기와 방향을 조정한다.
4. 캐릭터 머리·발의 화면상 위치와 크기를 비교한다.
5. 배경의 실루엣과 주요 오브젝트 위치를 블록 모델로 구현한다.
6. 주요 조명, 환경광, 그림자 방향을 조정한다.
7. 레퍼런스와 같은 시간대 프레임을 렌더링해 비교한다.

**제약:** 단일 2D 영상에서는 카메라 FOV와 3D 물체 깊이의 조합이 여러 개 존재할 수 있다. 카메라의 진짜 내부 파라미터를 확정했다고 주장하지 않는다.

**통과 조건:** 원본과 작업 장면의 카메라 시점, 캐릭터 상대 위치, 주방 대략적 구도가 비교 가능해야 한다.

---

## 12. 단계 9 — 씬 통합 및 프레임별 검증 (AGENT_INTEGRATE)

**선행조건:** 리그·애니메이션·VFX·카메라 산출물.

1. 별도 작업 `.blend` 파일을 보존한다.
2. 통합용 `integrated_scene.blend`를 새로 생성한다.
3. 캐릭터 Armature 및 메시를 가져온다.
4. 검증된 Action을 연결한다.
5. 효과의 본 소켓 또는 세계 좌표 부착 위치를 연결한다.
6. 애니메이션의 참조 시간과 VFX 시간을 동일한 기준으로 변환한다.
7. 카메라·조명·주방 블록 모델을 통합한다.
8. 원본 FPS 또는 명시된 작업 FPS에 맞춰 렌더링한다.
9. 원본 영상과 Blender 렌더를 좌우 분할 또는 반투명 오버레이로 비교한다.
10. 발견한 차이를 **모델 / 관절 / 카메라 / VFX / 타이밍** 5가지 원인으로 분류한다.

평가 항목:

| 항목 | 측정 또는 확인 방법 | 파일럿 목표(프로젝트 기준, 성능 보장 아님) |
|---|---|---|
| 파일 완전성 | 파일 존재 및 읽기 검사 | 필수 결과 100% 존재 |
| 동작 범위 | Action 시작·끝 타임스탬프 비교 | 누락 없음 |
| 이벤트 타이밍 | 효과 시작 시각의 절대 오차 | 가급적 0.1초 이내 |
| 발 슬라이딩 | 접지 중 발의 세계 좌표 변화 | 눈에 띄는 미끄러짐 없음 |
| 실루엣 | 동일 시점에서 원본/재현 렌더 겹쳐 보기 | 큰 머리·팔·발 위치 차이 식별 및 수정 |
| 리그 안정성 | 포즈별 관절·메시 검사 | 뼈 뒤집힘, 피부 뚫림 등 중대 오류 0건 |
| VFX | 발생·소멸·부착 위치 확인 | 파일럿 주요 효과 누락 0건 |
| 재현성 | 다른 사람이 같은 입력으로 다시 작업 가능 여부 | 버전·설정·입출력 기록 |

정량화가 어려운 항목에는 임의의 정확도 백분율을 만들지 않는다. 비교 가능한 경우에만 수치화한다.

`qa_report.md` 형식:

```markdown
# QA 보고서
- 검사 대상:
- 검사 시각:
- 입력 파일 SHA256:
- 사용 도구 및 버전:
- 확인한 동작:
- 성공한 항목:
- 미충족 항목:
- 실제 실행 근거(파일/로그/영상):
- 원인 추정:
- 수정할 에이전트/작업 ID:
- 재검사 결과:
- 최종 판정: PASSED | FAILED | BLOCKED
```

---

## 13. 단계 10 — 내보내기 및 웹용 검증 (AGENT_EXPORT)

**선행조건:** 단계 9 통합 검증 완료.

1. 최종 `.blend`를 저장한다.
2. 각 동작을 Action/NLA로 정리한다.
3. 게임 런타임에서 필요한 본과 메시만 선택한다.
4. `.glb`로 내보낸다. Skinned Mesh, 본 계층, 애니메이션, 텍스처를 포함한다.
5. `.glb`를 **새 Blender 파일에 다시 가져와** 메시와 애니메이션이 유지되는지 확인한다.
6. Three.js `GLTFLoader`로 시험 로딩한다.
7. `AnimationMixer`가 내보낸 액션 이름을 읽고 재생하는지 검증한다.
8. Geometry Nodes 기반 VFX는 별도 스프라이트/런타임 구현을 검증한다.
9. 로컬 브라우저에서 카메라, 실루엣, 동작 전환을 확인한다.

**주의:** Blender의 모든 재질·절차적 효과·조명 애니메이션이 glTF로 이전되는 것은 아니다. glTF의 애니메이션은 주로 객체 변환, 포즈 본, Shape Key 값을 지원한다. 내보낸 결과를 실제 엔진에서 검사해야 한다.

---

## 14. 병렬 에이전트 오케스트레이션

| 작업 ID | 담당 에이전트 | 의존성 | 병렬 실행 가능 여부 | 필수 출력 |
|---|---|---|---|---|
| T00 | ENV | 없음 | 시작 단계 | 입력/환경 검증 |
| T01 | VIDEO | T00 | 이후 다른 작업의 기초 | `action_timeline.csv`, `VIDEO.md` |
| T02 | TRACK | T01 파일럿 클립 | **T03/T04/T05와 병렬** | `characters.json`, 마스크/추적 |
| T03 | MODEL | T01 레퍼런스 | **T02/T05와 병렬** | `chef_A_model.blend` |
| T04 | VFX | T01 영상 | **T02/T03/T05와 병렬** | `vfx_spec.json`, `effects.blend` |
| T05 | SCENE | T01 영상 | **T02/T03/T04와 병렬** | `camera_spec.json`, `environment.blend` |
| T06 | RIG | T03 | T04/T05와 병렬 | `chef_A_rig.blend`, `rig_map.json` |
| T07 | MOTION | T02, T06 | T04/T05와 병렬 | 캡처 JSON, Action |
| T08 | ANIM | T07 | VFX/SCENE 최종 작업과 병렬 | 검증된 Action 라이브러리 |
| T09 | INTEGRATE | T04, T05, T08 | **단일 통합 담당** | `integrated_scene.blend` |
| T10 | QA | T09 | 단일 판정 담당 | 비교 영상, `qa_report.md` |
| T11 | EXPORT | T10 `PASSED` | 후속 단계 | `.glb`, 테스트 로그 |

### 공유 산출물 계약

1. 각 에이전트는 **자기 담당 폴더**만 쓰기 권한을 갖는다.
2. 다른 에이전트의 파일을 덮어쓰지 않는다.
3. 완료 보고에는 `task_id`, `status`, `output_paths`, `observations`, `unknowns`, `errors`, `next_dependencies`를 포함한다.
4. 에이전트가 산출물을 생성했다고 보고해도 통합 에이전트는 실제 파일 존재와 읽기 가능 여부를 다시 확인한다.
5. `IN_PROGRESS` 작업에 의존하는 작업은 출력이 확정될 때까지 완료 처리하지 않는다.
6. 단일 내장 GPU 미니 PC에서는 무거운 추론 작업을 여러 개 동시에 실행하지 않는다. CPU/RAM 사용량을 측정한 뒤 병렬 수를 제한한다.
7. 수정할 때는 파일을 복제해 버전 번호를 기록한다.

`agents/status.json` 예시:

```json
{
  "schema_version": "1.0",
  "tasks": {
    "T00": {"status": "NOT_STARTED", "outputs": [], "error": null},
    "T01": {"status": "NOT_STARTED", "outputs": [], "error": null},
    "T02": {"status": "NOT_STARTED", "outputs": [], "error": null},
    "T03": {"status": "NOT_STARTED", "outputs": [], "error": null},
    "T04": {"status": "NOT_STARTED", "outputs": [], "error": null},
    "T05": {"status": "NOT_STARTED", "outputs": [], "error": null},
    "T06": {"status": "NOT_STARTED", "outputs": [], "error": null},
    "T07": {"status": "NOT_STARTED", "outputs": [], "error": null},
    "T08": {"status": "NOT_STARTED", "outputs": [], "error": null},
    "T09": {"status": "NOT_STARTED", "outputs": [], "error": null},
    "T10": {"status": "NOT_STARTED", "outputs": [], "error": null},
    "T11": {"status": "NOT_STARTED", "outputs": [], "error": null}
  }
}
```

### 에이전트별 범위 지시

- `AGENT_VIDEO`: 관찰된 프레임·시간·시각 증거만 기록한다. 관절 데이터를 만들어 내지 않는다.
- `AGENT_TRACK`: 인스턴스 ID를 일관되게 유지한다. 가려진 부위를 관찰되었다고 쓰지 않는다.
- `AGENT_MODEL`: 실루엣과 메시 품질 담당. 모션 캡처의 정확도를 평가하지 않는다.
- `AGENT_RIG`: 메시 변형, 본 구조, 리타기팅 매핑 담당.
- `AGENT_MOTION`: MediaToPose 실행과 추적 실패 보고 담당. 원본 Action을 지우지 않는다.
- `AGENT_ANIM`: 결과 Action 분리·접촉·루프·물리적으로 이상한 포즈 보정 담당.
- `AGENT_VFX`: 이펙트 타이밍과 시각 구성 담당. 엔진 이전 가능한 표현을 구별한다.
- `AGENT_SCENE`: 카메라·조명·환경 담당. 확정 불가능한 카메라 파라미터는 추정으로 표시한다.
- `AGENT_INTEGRATE`: 통합만 담당. 개별 에이전트의 `.blend` 파일을 직접 덮어쓰지 않는다.
- `AGENT_QA`: 원본과 결과 비교 담당. 제작자가 보고한 성공을 검증 근거로 인정하지 않는다.
- `AGENT_EXPORT`: Blender와 웹 엔진 양쪽에서 파일 재생 테스트 담당.

---

## 15. 파일럿 실행 순서와 중단 조건

### 1차 파일럿 (가장 작은 성공 단위)

- [ ] 원본 영상 실제 읽기 성공
- [ ] 5~10초 동작 클립 1개 추출
- [ ] `rea-video` 분석 및 `VIDEO.md` 생성
- [ ] 캐릭터 ID 하나 확정
- [ ] 캐릭터 실루엣/외형 레퍼런스 확보
- [ ] Blender에서 단순 메시와 Armature 생성
- [ ] MediaToPose로 `Apply Video Motion` 1회 수행
- [ ] 결과 Action이 실제 프레임에 존재하는지 확인
- [ ] 실패 시 수동 리타기팅 경로로 전환
- [ ] 이펙트 1개 재현
- [ ] 원본 영상과 Blender 렌더 비교
- [ ] `.glb` 내보내기 및 재가져오기 성공

### 자동화 실패 시 대응 우선순위

1. 영상 레퍼런스를 바꾼다(큰 캐릭터·적은 가림·짧은 동작).
2. 캐릭터만 크롭하고 MediaToPose를 다시 시험한다.
3. 리그 매핑을 확인한다.
4. 부정확한 프레임만 수동 키프레임으로 보정한다.
5. 전체 모션이 실패하면 해당 동작을 **영상 참고 수동 애니메이션**으로 구현한다.
6. 캐릭터 외형 추정이 실패하면 블록 모델링으로 전환한다.
7. GPU가 필요한 SAM 2·SAM 3D 도구는 보류하거나 별도 GPU 환경에서 실행한다.
8. `video2rig`는 **사용자 보유 리그의 시작 이미지에서 생성한 AI 영상**을 입력하는 별도 실험일 때만 후보로 검토한다.

### 최종 보고 규칙

반드시 다음 6가지를 기록한다.

1. **실행한 작업**: 명령·UI 조작·파일명.
2. **실제 결과**: 열리는 `.blend`, 재생 가능한 Action, 렌더, 로그.
3. **비교 근거**: 원본 시간대와 같은 시점의 이미지 또는 영상.
4. **남은 문제**: 관절, 크기, 이펙트, 타이밍, 내보내기.
5. **불확실성**: 깊이/가려짐/관절 인식 실패 등.
6. **판정**: `PASSED`, `FAILED`, `BLOCKED`, `NEEDS_REVIEW`.

---

## 16. 오케스트레이터에 바로 전달할 실행 프롬프트

```text
너는 영상 기반 Blender 3D 재현 프로젝트의 오케스트레이터다.
프로젝트 루트에 있는 VIDEO_TO_BLENDER_AI_PIPELINE.md를 처음부터 읽고 따른다.

목표:
- 내가 제공한 게임플레이 영상을 분석한다.
- 캐릭터 외형과 관절 움직임을 재현한다.
- 애니메이션·이펙트·카메라 표현을 Blender에서 재현한다.
- 동작을 개별 Action으로 저장한다.
- 검증된 .blend, .glb, VFX 결과물을 만든다.

실행 규칙:
1. 실제 입력 영상·컴퓨터 환경·설치 도구를 확인한다.
2. 1개 캐릭터, 1개 동작, 1개 이펙트로 먼저 파일럿을 수행한다.
3. 이 명세서의 단계별 실행 순서·파일 규격·검증 기준을 따른다.
4. T02/T03/T04/T05 병렬 실행을 우선한다. 의존성이 걸린 작업은 기다리지 않고 다른 독립 작업을 진행한다.
5. rea-video는 장면 구조화에, MediaToPose는 동작 추정에 사용한다.
6. SAM 2는 필요할 때만 사용한다. NVIDIA CUDA가 없다고 전체 파이프라인을 중단하지 않는다.
7. 자동 포즈 추출이 실패하면 원인을 기록하고 수동 키프레임 경로를 사용한다.
8. 실제 산출물 파일을 열어 확인하기 전에는 완료라고 하지 않는다.
9. 원본 영상과 원본 .blend는 보존한다.
10. 게임 규칙·점수·멀티플레이 코드는 아직 구현하지 않는다.

시작할 때 다음을 보고하라:
- 입력 영상 경로와 메타데이터
- 사용 가능한 도구/버전
- 파일럿 대상으로 선택한 동작과 선택 근거
- 즉시 병렬 실행할 작업 목록
- 막힌 조건과 우회 경로

이후에는 각 작업의 실제 파일 및 검증 결과로 진행 상태를 갱신하라.
```

---

## 17. 중요한 기술적 한계와 사실 확인 기준

- **rea-video:** GitHub README 기준 장면 분해, 제작 방식 추정, `VIDEO.md` 생성. 관절 모션 캡처 엔진이 아님.
- **MediaToPose:** Blender 5.2 확장 기능. MediaPipe 오프라인 경로와 선택적 SAM 3D Body 경로를 제공한다. SAM 3D Body는 추가 모델이 필요하며, 얼굴 캡처는 MediaPipe 경로의 기능이다. 포즈 정리 기능 일부는 실험적이다.
- **SAM 2:** 영상 분할과 객체 추적이 목적이다. 관절 회전을 추출하지 않는다. 공식 코드는 PyTorch 기반이며, Windows에서는 WSL 사용을 권장한다.
- **video2rig:** 기존 모델의 렌더에서 시작한 이미지-투-비디오 결과를 사용해 그 모델 리그에 동작을 복원하는 방식이다. 일반 게임플레이 클립을 바로 관절 애니메이션으로 변환한다고 가정하면 안 된다.
- **SAM 3D Objects:** 단일 이미지에서 형상과 장면 배치를 추정할 수 있지만, 결과물이 자동으로 게임용 스키닝 메시와 리그를 보장하는 것은 아니다.
- **glTF 2.0:** Blender Action/본 변형/Shape Key와 임의의 Geometry Nodes·셰이더 효과는 동일한 수준으로 호환되지 않는다. 실제 `.glb`를 다시 불러와 검증해야 한다.
- **원본 게임 영상:** 2D 프레임만으로 가려진 관절이나 정확한 3D 메시를 고유하게 복원할 수 없다. 추정·수동 보정이 필요하다.

### 검증 출처

- [rea-video README](https://github.com/JuneYaooo/rea-video)
- [MediaToPose README](https://github.com/KitsuMate/MediaToPose)
- [MediaToPose Agents 문서](https://github.com/KitsuMate/MediaToPose/blob/main/docs/agents.md)
- [SAM 2 README](https://github.com/facebookresearch/sam2)
- [SAM 3D Objects README](https://github.com/facebookresearch/sam-3d-objects)
- [video2rig README 및 TUTORIAL](https://github.com/canitcode/video2rig)
- [Blender 5.2 glTF 2.0 Manual](https://docs.blender.org/manual/en/latest/addons/scene_gltf2.html)

> 이 문서는 공식 저장소에 기초한 **실행 설계서**다. 현재 사용자의 컴퓨터에서 실제 설치나 영상 분석, Blender 생성 작업까지 실행했다고 주장하지 않는다.
