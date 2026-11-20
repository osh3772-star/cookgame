`startTimerOnFirstServe` is optional/default-false; only Story 2-6 enables it.
During prep, valid `advance(dt)` returns the full `dt` without reducing 04:00; first new `OrderServed` starts the clock on the next advance.
Timeout/wrong events do not start it; reset and event-cursor rewind rearm prep.
Existing countdown clamping, ENDED sequence, score capture, and other stories' timers are unchanged.
Implementation complete / verification pending; only `src/visual/campaign/KitchenCampaignRound.ts` and this report changed.
