# Task: Listening QA — Reel 1 (P0 UI & Foley, 35 clips)

## What You Own (Allowed Edits ONLY)
- Create `public/assets/audio/reports/listening_qa_reel_1.md`

## Instructions
1. Read `public/assets/audio/external_raw/reels/reel_1_p0_ui_foley.json` to see the exact 35 clips and their `[startSec - endSec]` timestamps (each clip is preceded by a quiet 1400Hz marker pip).
2. Use `read_file` on `public/assets/audio/external_raw/reels/reel_1_p0_ui_foley.wav` to ACTUALLY LISTEN to the audio reel.
3. Evaluate every clip for:
   - Role accuracy (does it sound like the intended UI click/confirm/back/footstep/dash/pickup/place/plate/pot/trash?)
   - Unwanted speech, music, loud noise, or harsh clicking
   - If a specific clip sounds suspicious or mismatched, also `read_file` that individual WAV under `public/assets/audio/runtime/...` to confirm!
4. Write `public/assets/audio/reports/listening_qa_reel_1.md` listing:
   - Summary: `PASS` count / `WARN` count / `REPLACE` count out of 35
   - Table of all 35 clips with verdict (`PASS` | `WARN` | `REPLACE`) and concise Korean listening notes
   - Explicit list of any `REPLACE` clips and what sound they actually need.
5. Report via `worker_done` with exact PASS/WARN/REPLACE counts and any `REPLACE` cueIds.
