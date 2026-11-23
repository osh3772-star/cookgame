# Screen Audio Wiring Audit Report

Date: 2026-11-23T09:59:43.689Z
Root: C:\Users\eric5\OneDrive\Desktop\오버쿡
Known cues: 159 (SFX: 144, BGM: 11 + 4 aliases)

## Manifest Summary

| Manifest | Cue Count |
|---|---|
| audio_manifest.json | 55 |
| extended_audio_manifest.json | 89 |
| bgm_manifest.json | 4 |
| bgm_themes_manifest.json | 7 |

## Audit Results

| Screen/File | Status | Audio Hooks | Emitted Cues | Unknown Cues |
|---|---|---|---|---|
| src/visual/frontend/title.ts | WIRED | frontend-audio, playUi, setScreenBgm | 2 | 0 |

| src/visual/frontend/main-menu.ts | WIRED | frontend-audio, playUi, setScreenBgm | 7 | 0 |

| src/visual/frontend/chef-select.ts | WIRED | frontend-audio, playUi, setScreenBgm | 5 | 0 |

| src/visual/frontend/map-select.ts | WIRED | frontend-audio, playUi, setScreenBgm | 6 | 0 |

| src/visual/frontend/world-map-drive.ts | SILENT | — | 0 | 0 |

| src/visual/frontend/frontend-audio.ts | WIRED | KitchenAudioBus, playUi, playEvent, setMusic, setScreenBgm | 0 | 0 |

| src/visual/campaign/CampaignSelectApp.ts | WIRED | KitchenAudioBus, playEvent, setMusic | 8 | 0 |

| src/online/OnlineLobbyOverlay.ts | WIRED | onUiCue | 0 | 0 |

| src/online/Story16OnlineClientApp.ts | WIRED | KitchenAudioBus, playEvent, setMusic, onUiCue | 6 | 0 |

| src/visual/story16/Story16PlayableApp.ts | WIRED | KitchenAudioBus, playUi, playEvent, setMusic, setAudioEventListener | 6 | 0 |

| src/visual/story16/Story16StateEngine.ts | WIRED | KitchenAudioBus, emitAudioCue, emitAudioLoopStart, setAudioEventListener | 27 | 0 |

| src/visual/story16/Story16PauseOverlay.ts | SILENT | — | 0 | 0 |

| src/visual/story16/Story16RoundEndOverlay.ts | SILENT | — | 0 | 0 |

| src/visual/kitchen/Kitchen34PlayController.ts | WIRED | KitchenAudioBus, emitAudioCue, emitAudioLoopStart, setAudioEventListener | 10 | 0 |


## Summary

| Metric | Count |
|---|---|
| Total files scanned | 14 |
| Wired | 11 |
| Silent (no hooks) | 3 | src/visual/frontend/world-map-drive.ts, src/visual/story16/Story16PauseOverlay.ts, src/visual/story16/Story16RoundEndOverlay.ts |
| Unknown cues | 0 | — |
| Exit status | 0 |
