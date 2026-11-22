# Task: Listening QA — Reel 4 (Extended Env & DLC SFX, 38 clips)

## What You Own (Allowed Edits ONLY)
- Create `public/assets/audio/reports/listening_qa_reel_4.md`

## Instructions
1. Read `public/assets/audio/external_raw/reels/reel_4_ext_env_dlc.json` to see the exact 38 clips and their `[startSec - endSec]` timestamps (each clip is preceded by a quiet 1400Hz marker pip).
2. Use `read_file` on `public/assets/audio/external_raw/reels/reel_4_ext_env_dlc.wav` to ACTUALLY LISTEN to the audio reel.
3. Evaluate all 38 clips for role accuracy (ambience water/wind/forest/rain/traffic, bellows, watergun, backpack, wood/coal, guillotine, sauce, drink, cannon, horde), unwanted speech/music/noise, and volume balance. If any clip sounds suspicious, also `read_file` that individual WAV to confirm.
4. Write `public/assets/audio/reports/listening_qa_reel_4.md` with PASS/WARN/REPLACE summary, 38-row table with concise Korean listening notes, and explicit `REPLACE` list.
5. Report via `worker_done` with exact PASS/WARN/REPLACE counts and any `REPLACE` cueIds.
