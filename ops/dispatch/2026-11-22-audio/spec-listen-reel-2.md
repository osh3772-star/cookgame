# Task: Listening QA — Reel 2 (P0 Kitchen & Alerts, 39 clips)

## What You Own (Allowed Edits ONLY)
- Create `public/assets/audio/reports/listening_qa_reel_2.md`

## Instructions
1. Read `public/assets/audio/external_raw/reels/reel_2_p0_kitchen_alerts.json` to see the exact 39 clips and their `[startSec - endSec]` timestamps (each clip is preceded by a quiet 1400Hz marker pip).
2. Use `read_file` on `public/assets/audio/external_raw/reels/reel_2_p0_kitchen_alerts.wav` to ACTUALLY LISTEN to the audio reel.
3. Pay extra attention to the 5 core roles from design doc Ch. 7.1 (chopping, boiling, frying, warning, delivery) plus fire/extinguisher/washing/round/result cues:
   - Role accuracy, unwanted speech/music/noise, loop steadiness, warning clarity.
   - If a specific clip sounds suspicious or mismatched, also `read_file` that individual WAV under `public/assets/audio/runtime/...` to confirm!
4. Write `public/assets/audio/reports/listening_qa_reel_2.md` with PASS/WARN/REPLACE summary, 39-row table with concise Korean listening notes, and explicit `REPLACE` list.
5. Report via `worker_done` with exact PASS/WARN/REPLACE counts and any `REPLACE` cueIds.
