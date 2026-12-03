using UnityEngine;

namespace Overcooked.Minigame
{
    /// <summary>
    /// Authoritative 1v1 match: clock phases, score, win rules and the game
    /// module. Pure C# — runs on the host (or locally) and in EditMode tests.
    ///
    /// Rules (design v3 §2-2, user-confirmed 2026-12-02): 180 s; reaching the
    /// target ends the match on that tick; at time-up the higher score wins;
    /// a tie opens a 30 s sudden death where the first score wins; no score
    /// in sudden death is a draw. Points are never deducted.
    /// </summary>
    public sealed class MgMatch
    {
        public MinigameSpec Spec { get; }
        public MgGame Game { get; }
        public MgWorld World { get; } = new MgWorld();
        public MgEventQueue Events { get; } = new MgEventQueue();
        public MgRandom Rng;

        public MgPhase Phase { get; private set; } = MgPhase.Intro;
        public int Tick { get; private set; }
        public int PhaseTicksLeft { get; private set; }
        /// <summary>Ticks spent in Playing/SuddenDeath (difficulty ramps read this).</summary>
        public int PlayTicks { get; private set; }

        public readonly MgSlotKind[] Kinds = new MgSlotKind[MgRules.Slots];
        public readonly byte[] Roster = new byte[MgRules.Slots];
        public readonly int[] Score = new int[MgRules.Slots];
        public int Winner { get; private set; } = -1;
        public MgOutcome Outcome { get; private set; }

        private readonly MgPressTracker _press = new MgPressTracker();
        private readonly MgButtons[] _pressed = new MgButtons[MgRules.Slots];
        private readonly MgInput[] _inputs = new MgInput[MgRules.Slots];
        private bool _decidedThisTick;

        public MgMatch(MinigameSpec spec, uint seed)
        {
            Spec = spec;
            Game = MgGameFactory.Create(spec.family);
            Reset(seed);
        }

        /// <summary>"한 판 더": fresh match on the same arena; slot kinds and rosters are kept.</summary>
        public void Reset(uint seed)
        {
            Rng = new MgRandom(seed ^ MgRandom.Hash(Spec.stageId));
            World.Clear();
            Events.Clear();
            for (int i = 0; i < MgRules.Slots; i++) { Score[i] = 0; _press.Reset(i); }
            Winner = -1;
            Outcome = MgOutcome.None;
            Tick = 0;
            PlayTicks = 0;
            Phase = MgPhase.Intro;
            PhaseTicksLeft = MgRules.IntroTicks;
            Game.Setup(this);
        }

        /// <summary>Forget a slot's press counters (its input source changed: local P2 joined, AI took over).</summary>
        public void ResetInput(int slot) => _press.Reset(slot);

        /// <summary>Skips the rules card (tests, rematch with the card already read).</summary>
        public void SkipIntro(int introTicks = 0)
        {
            if (Phase == MgPhase.Intro) PhaseTicksLeft = Mathf.Max(1, introTicks);
        }

        public void Step(MgInput[] inputs)
        {
            Tick++;
            Events.CurrentTick = Tick;
            _decidedThisTick = false;
            for (int s = 0; s < MgRules.Slots; s++)
            {
                MgInput inp = inputs != null && s < inputs.Length ? inputs[s] : default;
                if (Spec.variant == MgVariant.MirrorInput) inp.moveX = (sbyte)(-inp.moveX);
                _inputs[s] = inp;
                _pressed[s] = _press.Consume(s, inp);
            }

            switch (Phase)
            {
                case MgPhase.Intro:
                    if (--PhaseTicksLeft <= 0) Enter(MgPhase.Countdown, MgRules.CountdownTicks);
                    break;
                case MgPhase.Countdown:
                    if (--PhaseTicksLeft <= 0) Enter(MgPhase.Playing, MgRules.MatchTicks);
                    break;
                case MgPhase.Playing:
                case MgPhase.SuddenDeath:
                    PlayTicks++;
                    Game.Step(this, _inputs, _pressed);
                    if (Phase == MgPhase.Result) break;
                    if (--PhaseTicksLeft > 0) break;
                    if (Phase == MgPhase.Playing) EndRegulation();
                    else Finish(-1, MgOutcome.Draw);
                    break;
            }
        }

        /// <summary>
        /// Adds points. Returns true when this award decided the match (callers
        /// should stop processing the tick). Ignored outside play and after
        /// the match was decided earlier in the same tick.
        /// </summary>
        public bool Award(int slot, int points, float x = 0f, float z = 0f)
        {
            if ((uint)slot >= MgRules.Slots || points <= 0) return false;
            if (_decidedThisTick || (Phase != MgPhase.Playing && Phase != MgPhase.SuddenDeath)) return false;
            Score[slot] += points;
            Events.Push(MgEventKind.Score, slot, -1, points, x, z);
            if (Phase == MgPhase.SuddenDeath || Score[slot] >= Spec.targetScore)
            {
                Finish(slot, MgOutcome.Winner);
                return true;
            }
            return false;
        }

        /// <summary>
        /// Points both slots earned at the same instant (a round scored for
        /// both boards at once). Slot order must not decide the match: when the
        /// award could end it for both, the higher resulting total wins (in
        /// sudden death: the bigger gain), and a dead heat scores nobody.
        /// Returns true if the match was decided.
        /// </summary>
        public bool AwardBoth(int p0, float x0, float z0, int p1, float x1, float z1)
        {
            bool sd = Phase == MgPhase.SuddenDeath;
            int t0 = Score[0] + p0, t1 = Score[1] + p1;
            bool bothCanWin = p0 > 0 && p1 > 0 && (sd || (t0 >= Spec.targetScore && t1 >= Spec.targetScore));
            if (bothCanWin && (sd ? p0 == p1 : t0 == t1)) return false;
            bool oneFirst = bothCanWin && (sd ? p1 > p0 : t1 > t0);
            if (oneFirst)
            {
                if (Award(1, p1, x1, z1)) return true;
                return Award(0, p0, x0, z0);
            }
            if (Award(0, p0, x0, z0)) return true;
            return Award(1, p1, x1, z1);
        }

        /// <summary>A player left mid-match: the other one wins by forfeit.</summary>
        public void Forfeit(int leavingSlot)
        {
            if (Phase == MgPhase.Result) return;
            Finish(MgRules.Other(leavingSlot), MgOutcome.Forfeit);
        }

        /// <summary>Debug / test hook: end the match now on the current scores.</summary>
        public void ForceTimeUp()
        {
            if (Phase == MgPhase.Result) return;
            if (Phase == MgPhase.SuddenDeath) Finish(-1, MgOutcome.Draw);
            else EndRegulation();
        }

        private void EndRegulation()
        {
            if (Score[0] != Score[1])
            {
                Finish(Score[0] > Score[1] ? 0 : 1, MgOutcome.Winner);
                return;
            }
            Enter(MgPhase.SuddenDeath, MgRules.SuddenDeathTicks);
        }

        private void Finish(int winner, MgOutcome outcome)
        {
            Winner = winner;
            Outcome = outcome;
            _decidedThisTick = true;
            Enter(MgPhase.Result, 0);
            Events.Push(outcome == MgOutcome.Draw ? MgEventKind.Draw
                : outcome == MgOutcome.Forfeit ? MgEventKind.Forfeit : MgEventKind.Win, winner);
        }

        private void Enter(MgPhase phase, int ticks)
        {
            Phase = phase;
            PhaseTicksLeft = ticks;
            Events.Push(MgEventKind.Phase, -1, -1, (int)phase);
            Game.OnPhase(this, phase);
        }
    }
}
