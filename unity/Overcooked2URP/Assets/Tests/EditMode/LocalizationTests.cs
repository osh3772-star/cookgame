using System.Collections.Generic;
using System.Text.RegularExpressions;
using NUnit.Framework;
using UnityEngine;

namespace Overcooked.Tests
{
    /// <summary>
    /// Japanese localization wiring (2026-12-02): the generated table
    /// (Resources/Loc/strings-ja.json, from tools/localization/strings-jp.csv)
    /// must load completely, every entry must resolve through Oc2Loc with
    /// matching format placeholders and no Hangul left in the Japanese text,
    /// missing keys must fall back to the Korean original, and the static
    /// label tables (roster names, ingredient labels) must follow the
    /// language instead of freezing at first access.
    /// </summary>
    public sealed class LocalizationTests
    {
        private Oc2Language _originalLanguage;

        [SetUp]
        public void SetUp()
        {
            _originalLanguage = Oc2GameSession.Language;
        }

        [TearDown]
        public void TearDown()
        {
            Oc2GameSession.Language = _originalLanguage;
        }

        private static bool HasHangul(string s)
        {
            foreach (char c in s)
            {
                if ((c >= '\u1100' && c <= '\u11FF') || (c >= '\uAC00' && c <= '\uD7A3')) return true;
            }
            return false;
        }

        private static List<string> FormatItems(string s)
        {
            var items = new List<string>();
            foreach (Match m in Regex.Matches(s, @"\{(\d+(?:,[^{}]*)?(?::[^{}]*)?)\}"))
                items.Add(m.Groups[1].Value);
            return items;
        }

        [Test]
        public void TableLoadsCompletely()
        {
            // 726 translated strings at extraction + split of the merged
            // online prompt (2) + post-extraction additions (5) - key
            // collisions between identical format strings (2) = 731, then
            // batch 8 (minigame, 131 rows) - 1 intra-batch collision
            // (나 · {n0} / 나 · {n1} share the runtime key 나 · {0}) = 861,
            // + batch 9 (service receipt, 7 rows) = 868,
            // + batch 10 (minigame beacons/cards + popups/hints + 10 theme labels) = 893.
            // Keyboard remapping adds the settings labels and live control prompts = 937,
            // + batch 12 (low-spec mode toggle, 3 rows) = 940.
            // Later additions (room list, missing-string fixes) brought main to 960
            // without updating this count; + batch 14 (star unlock reasons, 3 rows) = 963,
            // + batch 15 (explicit 2P player count, 5 rows) = 968,
            // + batch 16 (development unlock room, 2 rows) = 970
            // + batch 17 (combo banners, shake/rumble setting, 5 rows) = 975.
            Assert.That(Oc2Loc.EntryCount, Is.EqualTo(975), "strings-ja.json entry count");
        }

        [Test]
        public void LowSpecStringsTranslateInJapanese()
        {
            Oc2GameSession.Language = Oc2Language.Korean;
            Assert.That(Oc2Loc.T("저사양 모드"), Is.EqualTo("저사양 모드"));
            Assert.That(Oc2Loc.T("켜짐"), Is.EqualTo("켜짐"));
            Assert.That(Oc2Loc.T("꺼짐"), Is.EqualTo("꺼짐"));

            Oc2GameSession.Language = Oc2Language.Japanese;
            Assert.That(Oc2Loc.T("저사양 모드"), Is.EqualTo("低スペックモード"));
            Assert.That(Oc2Loc.T("켜짐"), Is.EqualTo("ON"));
            Assert.That(Oc2Loc.T("꺼짐"), Is.EqualTo("OFF"));
        }

        [Test]
        public void MinigameStringsTranslateInJapanese()
        {
            Oc2GameSession.Language = Oc2Language.Korean;
            Assert.That(Overcooked.Minigame.MinigameCatalog.TitleKo(
                Overcooked.Minigame.MinigameFamily.MarketCrane), Is.EqualTo("시장 크레인 집기"));
            Assert.That(Oc2Loc.T("목표 {0}점", 100), Is.EqualTo("목표 100점"));

            Oc2GameSession.Language = Oc2Language.Japanese;
            // Catalog accessors localize at the return site.
            Assert.That(Overcooked.Minigame.MinigameCatalog.TitleKo(
                Overcooked.Minigame.MinigameFamily.MarketCrane), Is.EqualTo("市場クレーンつかみ"));
            Assert.That(Overcooked.Minigame.MinigameCatalog.TitleKo(
                Overcooked.Minigame.MinigameFamily.Snowball), Is.EqualTo("雪玉スコア戦"));
            Assert.That(Overcooked.Minigame.MinigameCatalog.ControlsKo(
                Overcooked.Minigame.MinigameFamily.Snowball).a, Is.EqualTo("投げる"));
            // Name arrays stay Korean at the source; the HudHint access
            // site localizes the picked element.
            Assert.That(Oc2Loc.T(Overcooked.Minigame.RuneFloorGame.ColourNamesKo[0]), Is.EqualTo("赤"));
            Assert.That(Oc2Loc.T(Overcooked.Minigame.SushiMemoryGame.DishNamesKo[0]), Is.EqualTo("サーモン寿司"));
            // World-map minigame prompt: format and title both localized.
            Assert.That(Oc2Loc.T("미니게임 · {0}", Overcooked.Minigame.MinigameCatalog.TitleKo(
                Overcooked.Minigame.MinigameFamily.MarketCrane)), Is.EqualTo("ミニゲーム ・ 市場クレーンつかみ"));
            Assert.That(Oc2Loc.T("목표 {0}점", 100), Is.EqualTo("目標 100点"));
            // Themed minigame beacon & card strings.
            Assert.That(Oc2Loc.T("{0} · 미니게임", Oc2Loc.T("초밥 마을")), Is.EqualTo("すしの村 ・ ミニゲーム"));
            Assert.That(Oc2Loc.T("윈터 광장"), Is.EqualTo("ウィンター広場"));
            Assert.That(Oc2Loc.T("비치 라군"), Is.EqualTo("ビーチラグーン"));
            Assert.That(Oc2Loc.T("미니게임 시작 (Enter)"), Is.EqualTo("ミニゲーム開始 (Enter)"));
            Assert.That(Oc2Loc.T("미니게임 시작 (A)"), Is.EqualTo("ミニゲーム開始 (A)"));
            Assert.That(Oc2Loc.T("난이도 {0}", Oc2Loc.T("하")), Is.EqualTo("難易度 低"));
            Assert.That(Oc2Loc.T("트로피 획득"), Is.EqualTo("トロフィー獲得"));
            Assert.That(Oc2Loc.T("승리 기록 있음"), Is.EqualTo("勝利記録あり"));
        }

        [Test]
        public void EveryEntryResolvesWithMatchingPlaceholdersAndNoHangul()
        {
            int checkedCount = 0;
            foreach (string key in Oc2Loc.AllKeys)
            {
                Assert.That(Oc2Loc.TryGetJapanese(key, out string ja), Is.True, $"unresolved key: {key}");
                Assert.That(string.IsNullOrEmpty(ja), Is.False, $"empty ja for key: {key}");
                Assert.That(FormatItems(ja), Is.EqualTo(FormatItems(key)), $"placeholder mismatch for key: {key}");
                string jaTextOnly = Regex.Replace(ja, @"\{[^{}]*\}", string.Empty);
                Assert.That(HasHangul(jaTextOnly), Is.False, $"Hangul remains in ja for key: {key} -> {ja}");
                checkedCount++;
            }
            Assert.That(checkedCount, Is.EqualTo(Oc2Loc.EntryCount));
        }

        [Test]
        public void KoreanModeReturnsOriginals()
        {
            Oc2GameSession.Language = Oc2Language.Korean;
            Assert.That(Oc2Loc.T("계속하기"), Is.EqualTo("계속하기"));
            Assert.That(Oc2Loc.T("준비 {0:00}:{1:00}", 1, 5), Is.EqualTo("준비 01:05"));
        }

        [Test]
        public void JapaneseModeTranslatesAndFormats()
        {
            Oc2GameSession.Language = Oc2Language.Japanese;
            Assert.That(Oc2Loc.T("계속하기"), Is.EqualTo("つづける"));
            Assert.That(Oc2Loc.T("준비 {0:00}:{1:00}", 1, 5), Is.EqualTo("準備 01:05"));
            Assert.That(Oc2Loc.T("팁 ×{0}", 3), Is.EqualTo("チップ ×3"));
        }

        [Test]
        public void MissingKeyFallsBackToKorean()
        {
            Oc2GameSession.Language = Oc2Language.Japanese;
            Assert.That(Oc2Loc.T("테이블에 없는 문장"), Is.EqualTo("테이블에 없는 문장"));
        }

        [Test]
        public void StaticLabelTablesFollowLanguage()
        {
            Oc2GameSession.Language = Oc2Language.Korean;
            Assert.That(Oc2GameSession.ChefRosterNamesKo[0], Is.EqualTo("안경 셰프"));
            Assert.That(Oc2CourseData.IngredientLabelsKo["lettuce"], Is.EqualTo("양상추"));

            Oc2GameSession.Language = Oc2Language.Japanese;
            Assert.That(Oc2GameSession.ChefRosterNamesKo[0], Is.EqualTo("メガネシェフ"));
            Assert.That(Oc2CourseData.IngredientLabelsKo["lettuce"], Is.EqualTo(Oc2Loc.T("양상추")));
            Assert.That(Oc2GameSession.GetChefRosterLabel(0), Is.EqualTo("メガネシェフ"));

            Oc2GameSession.Language = Oc2Language.Korean;
            Assert.That(Oc2GameSession.ChefRosterNamesKo[0], Is.EqualTo("안경 셰프"));
        }

        [Test]
        public void OldSaveWithoutLanguageFieldLoadsAsKorean()
        {
            var oldJson = "{\"lastStageId\":\"story-1-1\",\"musicDb\":-4,\"sfxDb\":-2,\"partnerAiEnabled\":false,\"records\":[]}";
            var payload = JsonUtility.FromJson<Oc2SavePayload>(oldJson);
            Assert.That(payload, Is.Not.Null);
            Assert.That(payload.language, Is.EqualTo((int)Oc2Language.Korean));
        }

        [Test]
        public void LanguageRoundTripsThroughSaveJson()
        {
            var payload = new Oc2SavePayload { language = (int)Oc2Language.Japanese };
            var parsed = JsonUtility.FromJson<Oc2SavePayload>(JsonUtility.ToJson(payload));
            Assert.That(parsed.language, Is.EqualTo((int)Oc2Language.Japanese));
        }
    }
}
