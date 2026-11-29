using System;
using System.Collections.Generic;
using System.Linq;
using NUnit.Framework;
using UnityEngine;

namespace Overcooked.Tests
{
    /// <summary>
    /// Unit 1 (Audio On-Demand) EditMode verification: ensures top-level theme
    /// BGM manifest matches Assets/Resources/Audio/MusicThemes while excluding
    /// the 78 per-stage tracks under Audio/MusicThemes/Stages.
    /// </summary>
    public sealed class AudioOnDemandTests
    {
        [Test]
        public void PreloadedMusicThemeManifestMatchesTopLevelThemeClipsAndExcludesStageTracks()
        {
            var allMusicThemes = Resources.LoadAll<AudioClip>("Audio/MusicThemes");
            var stageClips = Resources.LoadAll<AudioClip>("Audio/MusicThemes/Stages");
            var stageNames = new HashSet<string>(stageClips.Select(c => c.name), StringComparer.OrdinalIgnoreCase);

            var expectedTopLevel = allMusicThemes
                .Where(c => c != null && !stageNames.Contains(c.name))
                .Select(c => c.name)
                .OrderBy(n => n, StringComparer.Ordinal)
                .ToArray();

            var configured = Oc2AudioDirector.PreloadedMusicThemeClipNames
                .OrderBy(n => n, StringComparer.Ordinal)
                .ToArray();

            Assert.That(configured, Is.EqualTo(expectedTopLevel),
                "PreloadedMusicThemeClipNames must list every non-stage clip in Audio/MusicThemes and zero stage clips.");
            Assert.That(configured.Any(Oc2AudioDirector.IsStageBgmKey), Is.False,
                "No bgm_stage_* track may be in the preloaded manifest.");
        }
    }
}
