using System;
using System.Collections.Generic;
using System.Linq;
using NUnit.Framework;
using Overcooked.Minigame;
using UnityEngine;

namespace Overcooked.Tests
{
    /// <summary>Shared headless harness: runs a match exactly like the host director does.</summary>
    internal static class MgHarness
    {
        public static MgMatch NewMatch(MinigameFamily family, MgDifficulty d = MgDifficulty.Normal, uint seed = 7, string stage = "test")
        {
            var spec = new MinigameSpec
            {
                stageId = stage, family = family, targetScore = MinigameCatalog.TargetScore(family), difficulty = d,
            };
            var m = new MgMatch(spec, seed);
            m.Kinds[0] = m.Kinds[1] = MgSlotKind.Ai;
            return m;
        }

        public static void Run(MgMatch m, int maxTicks, Action<MgFrame> onFrame = null, MgDifficulty? d0 = null, MgDifficulty? d1 = null)
        {
            var hist = new MgFrameHistory(32);
            hist.Push(m);
            var diff = new[] { d0 ?? m.Spec.difficulty, d1 ?? m.Spec.difficulty };
            var ais = new[] { m.Game.CreateAi(0, diff[0], 11), m.Game.CreateAi(1, diff[1], 23) };
            var inputs = new MgInput[2];
            while (m.Phase != MgPhase.Result && m.Tick < maxTicks)
            {
                for (int s = 0; s < 2; s++)
                    inputs[s] = ais[s].Think(new MgAiContext(hist.Latest, hist.Ago(MgAiProfile.For(diff[s]).reactionTicks), s, m.Spec, m.Game.Layout));
                m.Step(inputs);
                var f = hist.Push(m);
                onFrame?.Invoke(f);
            }
        }

        public static void ToPlaying(MgMatch m)
        {
            m.SkipIntro(1);
            var none = new MgInput[2];
            int guard = 0;
            while (m.Phase != MgPhase.Playing && guard++ < 500) m.Step(none);
        }

        public static readonly MinigameFamily[] Families =
            Enum.GetValues(typeof(MinigameFamily)).Cast<MinigameFamily>().Where(f => f != MinigameFamily.None).ToArray();
    }

    public sealed class MinigameCatalogTests
    {
        private static IEnumerable<string> AllStageIds()
        {
            yield return "tutorial";
            for (int w = 1; w <= 8; w++) for (int i = 1; i <= 6; i++) yield return $"story-{w}-{i}";
            for (int i = 1; i <= 8; i++) yield return $"kevin-{i}";
            for (int i = 1; i <= 13; i++) yield return $"beach-{i:00}";
            foreach (var x in new[] { "01", "02", "03", "04", "05", "06", "08", "10" }) yield return $"xmas-{x}";
            for (int i = 1; i <= 6; i++) yield return $"city-market-3-{i}";
        }

        [Test]
        public void Every_course_maps_to_a_minigame_and_family_counts_match_design()
        {
            var ids = AllStageIds().ToList();
            Assert.AreEqual(84, ids.Count);
            var counts = new Dictionary<MinigameFamily, int>();
            foreach (var id in ids)
            {
                var f = MinigameCatalog.FamilyFor(id);
                Assert.AreNotEqual(MinigameFamily.None, f, id);
                Assert.IsNotNull(MinigameCatalog.Resolve(id), id);
                counts[f] = counts.TryGetValue(f, out int n) ? n + 1 : 1;
            }
            // Design v3 §3 counts; worlds 7/8 fold into the world 5/6 families.
            var expected = new Dictionary<MinigameFamily, int>
            {
                [MinigameFamily.CastleShove] = 6 + 1,      // + 8-6
                [MinigameFamily.SushiMemory] = 6 - 1,      // story-1-3 runs the crane
                [MinigameFamily.SkyDive] = 7 + 3,          // + 7-2, 8-1, 8-4
                [MinigameFamily.RaftKeepAway] = 7 + 1,     // + 7-1
                [MinigameFamily.MineCartRace] = 5 + 1,     // + 7-3
                [MinigameFamily.RuneFloor] = 2 + 2,        // + 7-4, 7-5
                [MinigameFamily.MeteorCatch] = 4 + 4,      // + 7-6, 8-2, 8-3, 8-5
                [MinigameFamily.MarketCrane] = 6 + 2,      // + kevin-2, story-1-3 (beacons; city-market has none)
                [MinigameFamily.ChopTiming] = 8 - 1,       // kevin-2 runs the crane
                [MinigameFamily.BeachVolley] = 13,
                [MinigameFamily.Snowball] = 8,
            };
            foreach (var kv in expected) Assert.AreEqual(kv.Value, counts.TryGetValue(kv.Key, out int c) ? c : 0, kv.Key.ToString());
        }

        [Serializable] private sealed class MapStage { public string id; }
        [Serializable] private sealed class MapData { public MapStage[] stages; }

        [Test]
        public void Every_minigame_is_reachable_from_a_world_map_beacon()
        {
            var json = Resources.Load<TextAsset>("Data/worldmap_connected");
            Assert.IsNotNull(json, "world map data");
            var data = JsonUtility.FromJson<MapData>(json.text);
            var reachable = new HashSet<MinigameFamily>();
            foreach (var s in data.stages)
            {
                var f = MinigameCatalog.FamilyFor(s.id);
                Assert.AreNotEqual(MinigameFamily.None, f, s.id + " beacon has no minigame");
                if (!Oc2CourseData.IsStageUnderDevelopment(s.id)) reachable.Add(f);
            }
            foreach (MinigameFamily f in Enum.GetValues(typeof(MinigameFamily)))
                if (f != MinigameFamily.None) Assert.IsTrue(reachable.Contains(f), f + " cannot be reached from any open beacon");
            Assert.AreEqual(MinigameFamily.MarketCrane, MinigameCatalog.FamilyFor("kevin-2"));
            Assert.AreEqual(MinigameFamily.MarketCrane, MinigameCatalog.FamilyFor("story-1-3"));
        }

        [Test]
        public void Worlds_7_and_8_inherit_5_and_6()
        {
            for (int i = 1; i <= 6; i++)
            {
                Assert.AreEqual(MinigameCatalog.FamilyFor($"story-5-{i}"), MinigameCatalog.FamilyFor($"story-7-{i}"), $"7-{i}");
                Assert.AreEqual(MinigameCatalog.FamilyFor($"story-6-{i}"), MinigameCatalog.FamilyFor($"story-8-{i}"), $"8-{i}");
            }
        }

        [Test]
        public void Mirror_variant_only_on_mirror_kitchen()
        {
            Assert.AreEqual(MgVariant.MirrorInput, MinigameCatalog.Resolve("story-5-5").variant);
            Assert.AreEqual(MgVariant.MirrorInput, MinigameCatalog.Resolve("story-7-5").variant);
            Assert.AreEqual(MgVariant.None, MinigameCatalog.Resolve("story-5-4").variant);
        }

        [Test]
        public void Difficulty_follows_progression()
        {
            Assert.AreEqual(MgDifficulty.Easy, MinigameCatalog.DifficultyFor("story-1-1"));
            Assert.AreEqual(MgDifficulty.Normal, MinigameCatalog.DifficultyFor("story-4-3"));
            Assert.AreEqual(MgDifficulty.Hard, MinigameCatalog.DifficultyFor("kevin-2"));
            Assert.AreEqual(MgDifficulty.Easy, MinigameCatalog.DifficultyFor("beach-03"));
            Assert.AreEqual(MgDifficulty.Hard, MinigameCatalog.DifficultyFor("beach-12"));
            Assert.AreEqual(MgDifficulty.Normal, MinigameCatalog.DifficultyFor("xmas-02"));
            Assert.AreEqual(MgDifficulty.Hard, MinigameCatalog.DifficultyFor("xmas-08"));
        }
    }

    public sealed class MgMatchRulesTests
    {
        [Test]
        public void Reaching_the_target_ends_the_match_on_that_tick()
        {
            var m = MgHarness.NewMatch(MinigameFamily.Snowball);
            MgHarness.ToPlaying(m);
            Assert.IsFalse(m.Award(0, 40));
            Assert.IsTrue(m.Award(0, 10));
            Assert.AreEqual(MgPhase.Result, m.Phase);
            Assert.AreEqual(0, m.Winner);
            Assert.AreEqual(MgOutcome.Winner, m.Outcome);
        }

        [Test]
        public void Second_award_in_the_same_tick_cannot_steal_the_win()
        {
            var m = MgHarness.NewMatch(MinigameFamily.Snowball);
            MgHarness.ToPlaying(m);
            m.Award(0, 40);
            m.Award(1, 40);
            Assert.IsTrue(m.Award(1, 10));
            Assert.IsFalse(m.Award(0, 10));
            Assert.AreEqual(1, m.Winner);
            Assert.AreEqual(50, m.Score[1]);
            Assert.AreEqual(40, m.Score[0]);
        }

        [Test]
        public void Time_up_with_a_lead_wins_tie_goes_to_sudden_death_then_first_score_wins()
        {
            var m = MgHarness.NewMatch(MinigameFamily.Snowball);
            MgHarness.ToPlaying(m);
            m.Award(0, 30);
            m.ForceTimeUp();
            Assert.AreEqual(MgPhase.Result, m.Phase);
            Assert.AreEqual(0, m.Winner);

            m = MgHarness.NewMatch(MinigameFamily.Snowball);
            MgHarness.ToPlaying(m);
            m.Award(0, 20);
            m.Award(1, 20);
            m.ForceTimeUp();
            Assert.AreEqual(MgPhase.SuddenDeath, m.Phase);
            m.Step(new MgInput[2]);
            Assert.IsTrue(m.Award(1, 5));
            Assert.AreEqual(1, m.Winner);
        }

        [Test]
        public void Scoreless_sudden_death_is_a_draw_and_clock_runs_out_naturally()
        {
            var m = MgHarness.NewMatch(MinigameFamily.Snowball);
            MgHarness.ToPlaying(m);
            var none = new MgInput[2];
            int guard = 0;
            while (m.Phase != MgPhase.Result && guard++ < MgRules.MatchTicks + MgRules.SuddenDeathTicks + 10) m.Step(none);
            Assert.AreEqual(MgPhase.Result, m.Phase);
            Assert.AreEqual(MgOutcome.Draw, m.Outcome);
            Assert.AreEqual(-1, m.Winner);
        }

        [Test]
        public void Forfeit_gives_the_other_player_the_win()
        {
            var m = MgHarness.NewMatch(MinigameFamily.RuneFloor);
            MgHarness.ToPlaying(m);
            m.Forfeit(1);
            Assert.AreEqual(0, m.Winner);
            Assert.AreEqual(MgOutcome.Forfeit, m.Outcome);
        }

        [Test]
        public void Points_are_never_negative_or_awarded_outside_play()
        {
            var m = MgHarness.NewMatch(MinigameFamily.Snowball);
            Assert.IsFalse(m.Award(0, 10));   // Intro
            Assert.AreEqual(0, m.Score[0]);
            MgHarness.ToPlaying(m);
            Assert.IsFalse(m.Award(0, -5));
            Assert.AreEqual(0, m.Score[0]);
        }
    }

    public sealed class MgNetCodecTests
    {
        [Test]
        public void Press_counters_survive_loss_and_duplication()
        {
            var t = new MgPressTracker();
            var i = new MgInput();
            Assert.IsFalse(t.Consume(0, i).a);              // priming
            i.pressA = 1;
            Assert.IsTrue(t.Consume(0, i).a);
            Assert.IsFalse(t.Consume(0, i).a);              // duplicate packet
            i.pressA = 3;                                    // packet with press #2 lost, #3 arrives
            Assert.IsTrue(t.Consume(0, i).a);
            for (int k = 4; k <= 255; k++) { i.pressA = (byte)k; t.Consume(0, i); }
            i.pressA = 0;                                    // wrap-around 255 → 0
            Assert.IsTrue(t.Consume(0, i).a);
            i.pressA = 250;                                  // stale (reordered) counter
            Assert.IsFalse(t.Consume(0, i).a);
        }

        [Test]
        public void Frame_roundtrip_and_worst_case_size()
        {
            var m = MgHarness.NewMatch(MinigameFamily.MeteorCatch);
            MgHarness.ToPlaying(m);
            for (int i = 0; i < MgRules.MaxEntities; i++) m.World.Spawn(1, new Vector3(i * 0.1f, 5f, -i * 0.1f), default, (byte)i, 1);
            m.World.Bodies[0].pos = new Vector2(-3.21f, 4.56f);
            m.World.Bodies[0].yaw = 123f;
            m.World.Bodies[0].flags = MgBodyFlags.Stunned | MgBodyFlags.Holding;
            var f = new MgFrame();
            MgFrame.Capture(m, f);
            f.echoSeq = 4242;
            var buf = new byte[2048];
            int len = MgFrameCodec.Write(f, buf);
            Assert.LessOrEqual(len, MgRules.MaxFrameBytes);
            Assert.AreEqual(MgFrameCodec.MaxBytes, len);
            var g = new MgFrame();
            Assert.IsTrue(MgFrameCodec.Read(buf, len, g));
            Assert.AreEqual(f.tick, g.tick);
            Assert.AreEqual(f.phase, g.phase);
            Assert.AreEqual(4242, g.echoSeq);
            Assert.AreEqual(f.entityCount, g.entityCount);
            Assert.AreEqual(-3.21f, g.bodies[0].x, 0.011f);
            Assert.AreEqual(4.56f, g.bodies[0].z, 0.011f);
            Assert.AreEqual(123f, g.bodies[0].yaw, 1.5f);
            Assert.IsTrue(g.bodies[0].Has(MgBodyFlags.Stunned) && g.bodies[0].Has(MgBodyFlags.Holding));
            Assert.AreEqual(f.entities[7].pos.x, g.entities[7].pos.x, 0.011f);
            Assert.AreEqual(f.entities[7].aux, g.entities[7].aux);
            buf[0] = 99;
            Assert.IsFalse(MgFrameCodec.Read(buf, len, g), "version mismatch must be refused");
        }

        [Test]
        public void Input_and_event_codecs_roundtrip()
        {
            var buf = new byte[64];
            var i = MgInput.FromMove(new Vector2(0.5f, -1f), MgInput.HeldY, 3, 250, 7, 1234);
            MgInputCodec.Write(77, i, 88, buf);
            Assert.IsTrue(MgInputCodec.Read(buf, MgInputCodec.Bytes, out ushort seq, out MgInput o, out ushort rtt));
            Assert.AreEqual(77, seq); Assert.AreEqual(88, rtt);
            Assert.AreEqual(i.moveX, o.moveX); Assert.AreEqual(i.moveY, o.moveY);
            Assert.AreEqual(250, o.pressY); Assert.AreEqual(1234, o.viewTick); Assert.IsTrue(o.IsHeld(MgInput.HeldY));

            var events = new List<MgEvent>
            {
                new MgEvent { kind = MgEventKind.Score, tick = 300, slot = 1, other = -1, value = 15, x = -120, z = 330 },
                new MgEvent { kind = MgEventKind.Win, tick = 301, slot = 0, other = -1 },
            };
            var eb = new byte[MgEventCodec.MaxBytes];
            int len = MgEventCodec.Write(events, 0, eb, out int written);
            Assert.AreEqual(2, written);
            var back = new List<MgEvent>();
            MgEventCodec.Read(eb, len, back);
            Assert.AreEqual(2, back.Count);
            Assert.AreEqual(MgEventKind.Score, back[0].kind);
            Assert.AreEqual(15, back[0].value);
            Assert.AreEqual(-120, back[0].x);
            Assert.AreEqual(MgEventKind.Win, back[1].kind);
        }

        [Test]
        public void Guest_pipeline_follows_host_through_codec_with_packet_loss()
        {
            // Host simulates; every 2nd tick its frame goes through the codec with
            // 25% loss into the guest interpolator. The guest must stay close.
            var m = MgHarness.NewMatch(MinigameFamily.Snowball, MgDifficulty.Hard, 5);
            var interp = new MgFrameInterpolator();
            var decoded = new MgFrame();
            var shown = new MgFrame();
            var buf = new byte[2048];
            var rng = new System.Random(3);
            float clock = 0f;
            int maxDrift = 0;
            long driftSum = 0;
            int samples = 0;
            MgHarness.Run(m, 1500, f =>
            {
                clock += MgRules.Dt;
                if (f.tick % MgRules.FrameSendEveryTicks == 0 && rng.NextDouble() > 0.25)
                {
                    int len = MgFrameCodec.Write(f, buf);
                    Assert.IsTrue(MgFrameCodec.Read(buf, len, decoded));
                    interp.Push(decoded, clock);
                }
                if (interp.Sample(MgRules.Dt, shown))
                {
                    maxDrift = Math.Max(maxDrift, f.tick - shown.tick);
                    driftSum += f.tick - shown.tick;
                    samples++;
                    Assert.AreEqual(f.score[0] >= shown.score[0], true);
                }
            });
            Assert.Greater(interp.Count, 0);
            // 25% random loss is far worse than Relay in practice; the view must
            // still trail by a fraction of a second on average and recover from bursts.
            Assert.LessOrEqual(driftSum / (float)Math.Max(1, samples), 10f, "average guest delay");
            Assert.LessOrEqual(maxDrift, 26, "worst guest delay under a loss burst");
        }
    }

    public sealed class MgGameSmokeTests
    {
        /// <summary>
        /// Every game, every difficulty: two AIs play a whole match headless.
        /// It must end (win or draw), points must flow, and every frame must
        /// fit the network budget. The printed line doubles as the balance
        /// report (early-win tick vs. the 180 s clock).
        /// </summary>
        [Test]
        public void Every_game_plays_to_a_result_with_two_ais([ValueSource(nameof(Families))] MinigameFamily family)
        {
            var buf = new byte[2048];
            var lines = new List<string>();
            foreach (MgDifficulty d in Enum.GetValues(typeof(MgDifficulty)))
            {
                var m = MgHarness.NewMatch(family, d, 1234 + (uint)d);
                int maxBytes = 0;
                MgHarness.Run(m, MgRules.IntroTicks + MgRules.CountdownTicks + MgRules.MatchTicks + MgRules.SuddenDeathTicks + 10, f =>
                {
                    maxBytes = Math.Max(maxBytes, MgFrameCodec.Write(f, buf));
                });
                Assert.AreEqual(MgPhase.Result, m.Phase, $"{family}/{d} never finished");
                Assert.Greater(m.Score[0] + m.Score[1], 0, $"{family}/{d}: nobody scored");
                Assert.LessOrEqual(maxBytes, MgRules.MaxFrameBytes);
                float seconds = m.PlayTicks / (float)MgRules.TickRate;
                lines.Add($"{family,-13} {d,-6} {m.Outcome,-8} winner P{m.Winner + 1} {m.Score[0],3}:{m.Score[1],-3} at {seconds,5:0.0}s  frame≤{maxBytes}B");
            }
            foreach (var l in lines) TestContext.WriteLine(l);
        }

        [Test]
        public void Hard_ai_beats_easy_ai_more_often_than_not([ValueSource(nameof(Families))] MinigameFamily family)
        {
            int hardWins = 0, easyWins = 0;
            for (uint seed = 1; seed <= 4; seed++)
            {
                var m = MgHarness.NewMatch(family, MgDifficulty.Normal, seed * 97);
                MgHarness.Run(m, 7000, null, MgDifficulty.Hard, MgDifficulty.Easy);
                if (m.Winner == 0) hardWins++;
                else if (m.Winner == 1) easyWins++;
            }
            TestContext.WriteLine($"{family}: hard {hardWins} / easy {easyWins}");
            Assert.GreaterOrEqual(hardWins, easyWins, $"{family}: difficulty knobs should matter");
        }

        private static IEnumerable<MinigameFamily> Families() => MgHarness.Families;
    }

    public sealed class MgGameRuleTests
    {
        private static MgMatch Playing(MinigameFamily f)
        {
            var m = MgHarness.NewMatch(f);
            MgHarness.ToPlaying(m);
            return m;
        }

        private static MgInput Press(ref byte counter, Vector2 move = default, byte held = 0)
        {
            counter++;
            return MgInput.FromMove(move, held, counter, 0, 0, 0);
        }

        [Test]
        public void Snowball_hit_scores_freezes_and_frozen_target_is_immune()
        {
            var m = Playing(MinigameFamily.Snowball);
            var w = m.World;
            w.Bodies[0].pos = new Vector2(-2f, -1.6f); w.Bodies[0].yaw = 90f;
            w.Bodies[1].pos = new Vector2(1.5f, -1.6f);
            var inputs = new MgInput[2];
            // Roll a ball (Y held while moving), then throw (A).
            for (int i = 0; i < 12; i++) { inputs[0] = MgInput.FromMove(new Vector2(0f, 0.01f), MgInput.HeldY, 0, 0, 0, 0); m.Step(inputs); }
            inputs[0] = MgInput.FromMove(Vector2.zero, 0, 0, 0, 0, 0);
            m.Step(inputs);
            w.Bodies[0].pos = new Vector2(-2f, -1.6f); w.Bodies[0].yaw = 90f;
            Assert.Greater(w.Bodies[0].aux0, 0, "a snowball should have formed");
            inputs[0] = MgInput.FromMove(Vector2.zero, 0, 1, 0, 0, 0);
            for (int i = 0; i < 20 && m.Score[0] == 0; i++) { m.Step(inputs); w.Bodies[1].pos = new Vector2(1.5f, -1.6f); }
            Assert.AreEqual(10, m.Score[0]);
            Assert.IsTrue(w.Bodies[1].Has(MgBodyFlags.Frozen));
            // A second ball into the frozen target does nothing.
            w.Spawn(SnowballGame.KindBall, new Vector3(0.5f, 0.9f, -1.6f), new Vector3(13f, 0f, 0f), 1, 0);
            for (int i = 0; i < 5; i++) m.Step(inputs);
            Assert.AreEqual(10, m.Score[0]);
        }

        [Test]
        public void Castle_ringout_credits_the_last_toucher_within_three_seconds()
        {
            var m = Playing(MinigameFamily.CastleShove);
            var w = m.World;
            w.Bodies[1].pos = new Vector2(CastleShoveGame.TableRadius - 0.3f, 0f);
            w.Bodies[1].vel = new Vector2(6f, 0f);
            w.Bodies[1].lastHitBy = 0;
            w.Bodies[1].lastHitTick = m.Tick;
            var none = new MgInput[2];
            for (int i = 0; i < 10; i++) m.Step(none);
            Assert.AreEqual(10, m.Score[0]);
            Assert.IsTrue(w.Bodies[1].Has(MgBodyFlags.Fallen));

            // Falling off alone (no recent contact) scores nothing.
            var m2 = Playing(MinigameFamily.CastleShove);
            m2.World.Bodies[0].pos = new Vector2(-CastleShoveGame.TableRadius + 0.3f, 0f);
            m2.World.Bodies[0].vel = new Vector2(-6f, 0f);
            for (int i = 0; i < 10; i++) m2.Step(none);
            Assert.AreEqual(0, m2.Score[0] + m2.Score[1]);
        }

        [Test]
        public void Sushi_hides_closed_plates_from_every_viewer()
        {
            var m = Playing(MinigameFamily.SushiMemory);
            var none = new MgInput[2];
            for (int i = 0; i < 100; i++) m.Step(none);   // past the 3 s reveal
            var f = new MgFrame();
            MgFrame.Capture(m, f);
            int hidden = 0;
            for (int i = 0; i < f.entityCount; i++)
                if ((f.entities[i].flags & SushiMemoryGame.FlagOpen) == 0) { Assert.AreEqual(0xFF, f.entities[i].aux); hidden++; }
            Assert.Greater(hidden, 0);
        }

        [Test]
        public void Sushi_round_cycle_uses_shortened_state_ticks()
        {
            var m = Playing(MinigameFamily.SushiMemory);
            var h = m.World.Header;
            var none = new MgInput[2];
            // Reveal (memorize the plates) lasts 60 ticks, then the belt rush lasts 25.
            Assert.AreEqual(SushiMemoryGame.StateReveal, (int)h[0]);
            Assert.AreEqual(60, MgHeader.U16(h, 2));
            for (int i = 0; i < 60; i++) m.Step(none);
            Assert.AreEqual(SushiMemoryGame.StateRush, (int)h[0]);
            Assert.AreEqual(25, MgHeader.U16(h, 2));
            for (int i = 0; i < 25; i++) m.Step(none);
            Assert.AreEqual(SushiMemoryGame.StateOrder, (int)h[0]);
            Assert.AreEqual(600, MgHeader.U16(h, 2));
            // Open the ordered dish: resolve lasts 18 ticks, then a fresh round begins.
            int target = -1;
            for (int i = 0; i < SushiMemoryGame.Plates; i++)
                if (m.World.Entities[i].aux == h[1]) { target = i; break; }
            Assert.GreaterOrEqual(target, 0);
            m.World.Bodies[0].pos = MgKin.XZ(m.World.Entities[target].pos);
            var inputs = new MgInput[2];
            inputs[0] = MgInput.FromMove(Vector2.zero, 0, 1, 0, 0, 0);
            m.Step(inputs);
            Assert.AreEqual(SushiMemoryGame.StateResolve, (int)h[0]);
            Assert.AreEqual(18, MgHeader.U16(h, 2));
            for (int i = 0; i < 18; i++) m.Step(none);
            Assert.AreEqual(SushiMemoryGame.StateReveal, (int)h[0]);
            Assert.AreEqual(60, MgHeader.U16(h, 2));
        }

        [Test]
        public void Volley_out_of_bounds_scores_for_the_side_that_did_not_touch_last()
        {
            var m = Playing(MinigameFamily.BeachVolley);
            var w = m.World;
            MgHeader.U8(w.Header, 0, BeachVolleyGame.StatePlay);
            MgHeader.S8(w.Header, 2, 0);                  // P1 touched last
            w.Entities[0].pos = new Vector3(6.5f, 0.3f, 0f); // lands out, on P2's side
            w.Entities[0].vel = new Vector3(0f, -3f, 0f);
            var none = new MgInput[2];
            for (int i = 0; i < 5; i++) m.Step(none);
            Assert.AreEqual(10, m.Score[1]);
            Assert.AreEqual(0, m.Score[0]);
        }

        [Test]
        public void Chop_judges_a_remote_press_at_the_tick_the_player_saw()
        {
            var m = Playing(MinigameFamily.ChopTiming);
            var none = new MgInput[2];
            int guard = 0;
            while (m.World.Header[0] != ChopTimingGame.StateActive && guard++ < 200) m.Step(none);
            float line0 = ChopTimingGame.LineTick(m.World.Header, 0);
            while (m.Tick < Mathf.CeilToInt(line0) + 5) m.Step(none);   // 5 ticks late on arrival…
            var inputs = new MgInput[2];
            inputs[0] = MgInput.FromMove(Vector2.zero, 0, 0, 0, 0, 0);
            m.Step(inputs);                                                // prime counters
            inputs[0] = MgInput.FromMove(Vector2.zero, 0, 0, 1, 0, (ushort)Mathf.RoundToInt(line0));   // …but seen on time
            m.Step(inputs);
            Assert.AreNotEqual(0, m.World.Bodies[0].aux0 & 1, "lag-compensated press should be perfect");
        }

        [Test]
        public void Raft_holder_scores_every_two_seconds()
        {
            var m = Playing(MinigameFamily.RaftKeepAway);
            var w = m.World;
            w.Entities[0].owner = 0;
            w.Bodies[1].pos = new Vector2(5f, 0f);
            var none = new MgInput[2];
            for (int i = 0; i < 61; i++) { m.Step(none); w.Bodies[1].pos = new Vector2(5f, 0f); }
            Assert.AreEqual(5, m.Score[0]);
        }
    }
}
