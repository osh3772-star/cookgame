# Task: Listening QA — Reel 3 (Extended P1 SFX, 51 clips)

## What You Own (Allowed Edits ONLY)
- Create `public/assets/audio/reports/listening_qa_reel_3.md`

## Instructions
1. Read `public/assets/audio/external_raw/reels/reel_3_ext_p1.json` to see the exact 51 clips and their `[startSec - endSec]` timestamps (each clip is preceded by a quiet 1400Hz marker pip).
2. Use `read_file` on `public/assets/audio/external_raw/reels/reel_3_ext_p1.wav` to ACTUALLY LISTEN to the audio reel.
3. Evaluate all 51 clips for role accuracy (UI/player/mixer/oven/conveyor/portal/multiplayer), unwanted speech/music/noise, and volume balance. If any clip sounds suspicious, also `read_file` that individual WAV to confirm.
4. Write `public/assets/audio/reports/listening_qa_reel_3.md` with PASS/WARN/REPLACE summary, 51-row table with concise Korean listening notes, and explicit `REPLACE` list.
5. Report via `worker_done` with exact PASS/WARN/REPLACE counts and any `REPLACE` cueIds.
