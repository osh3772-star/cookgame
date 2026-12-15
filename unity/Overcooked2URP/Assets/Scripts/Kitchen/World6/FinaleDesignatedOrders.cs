using System;

namespace Overcooked
{
    /// <summary>
    /// Fixed designated-order tracker for the World 6 finale (story 6-6 and
    /// its Reviewed twin, story 8-6). The finale is passed by serving every
    /// designated order inside the time limit, regardless of score (Team17
    /// support answer; development reference, 6-6 exception): the score only
    /// decides the star rating when the round ends. This tracker owns the
    /// counting so the rule stays identical in both finale rigs and can be
    /// unit-tested without a scene.
    ///
    /// The original's exact fixed order list is not evidenced in the capture
    /// material, so the per-wave counts are derived from this stage's own
    /// pacing data: each wave's score gate divided by that wave menu's
    /// average recipe points (500 / ~94 fry = 5, 500 / ~125 wrap = 4,
    /// 900 / ~133 cake = 7). Completing the full set therefore takes about
    /// the same workload as the old 1900-point finish line, but the pass
    /// criterion is the orders themselves, not the points they produced.
    ///
    /// Wave menus rotate as the round advances, so a wave whose quota is
    /// still open when the kitchen moves on would become impossible to
    /// finish. To keep the fixed total reachable, a departing wave's
    /// unserved count rolls forward into the next wave: the banquet still
    /// expects the same number of designated covers, served from the new
    /// menu. The total never changes.
    /// </summary>
    public sealed class FinaleDesignatedOrders
    {
        private readonly int[] _remainingByWave;

        public FinaleDesignatedOrders(int[] quotaByWave)
        {
            if (quotaByWave == null || quotaByWave.Length == 0)
                throw new ArgumentException("At least one wave quota is required.", nameof(quotaByWave));
            _remainingByWave = (int[])quotaByWave.Clone();
            int total = 0;
            foreach (int quota in quotaByWave)
            {
                if (quota < 0) throw new ArgumentException("Wave quotas must not be negative.", nameof(quotaByWave));
                total += quota;
            }
            Total = total;
        }

        /// <summary>The finale's fixed designated set: 5 fry + 4 wrap + 7 cake.</summary>
        public static FinaleDesignatedOrders CreateFinaleSet() => new FinaleDesignatedOrders(new[] { 5, 4, 7 });

        public int Total { get; }

        public int Completed
        {
            get
            {
                int remaining = 0;
                foreach (int count in _remainingByWave) remaining += count;
                return Total - remaining;
            }
        }

        public bool IsComplete => Completed >= Total;

        public int RemainingInWave(int wave)
            => wave >= 0 && wave < _remainingByWave.Length ? _remainingByWave[wave] : 0;

        /// <summary>
        /// Wave index of a finale recipe id (finale_fry_ / finale_wrap_ /
        /// finale_cake_), or -1 for anything else.
        /// </summary>
        public static int WaveOfRecipe(string recipeId)
        {
            if (string.IsNullOrEmpty(recipeId)) return -1;
            if (recipeId.StartsWith("finale_fry_", StringComparison.Ordinal)) return 0;
            if (recipeId.StartsWith("finale_wrap_", StringComparison.Ordinal)) return 1;
            if (recipeId.StartsWith("finale_cake_", StringComparison.Ordinal)) return 2;
            return -1;
        }

        /// <summary>
        /// Counts one served order against its wave's quota. Serves beyond a
        /// wave's quota still score normally but do not count here, and
        /// recipes outside the finale set are ignored.
        /// </summary>
        public void RecordServe(string recipeId)
        {
            int wave = WaveOfRecipe(recipeId);
            if (wave < 0 || wave >= _remainingByWave.Length) return;
            if (_remainingByWave[wave] > 0) _remainingByWave[wave]--;
        }

        /// <summary>
        /// Moves every earlier wave's unserved count into the wave being
        /// entered, keeping the designated total reachable after the menu
        /// rotates. Called on each wave transition.
        /// </summary>
        public void RollForwardInto(int nextWave)
        {
            if (nextWave <= 0 || nextWave >= _remainingByWave.Length) return;
            for (int wave = 0; wave < nextWave; wave++)
            {
                _remainingByWave[nextWave] += _remainingByWave[wave];
                _remainingByWave[wave] = 0;
            }
        }
    }
}
