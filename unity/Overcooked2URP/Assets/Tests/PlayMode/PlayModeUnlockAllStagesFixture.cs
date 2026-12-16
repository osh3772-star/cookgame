using NUnit.Framework;
using Overcooked;

/// <summary>
/// Assembly-wide setup for PlayMode tests (no namespace on purpose, so it
/// covers every test in this assembly). Until 2026-12-16 the game shipped
/// with Oc2GameSession.PlaytestUnlockAllStages = true, and the map-launch
/// tests (beach, Kevin, loading screen, input gate...) open stages from a
/// fresh save. The release default is now false (cumulative star unlock), so
/// this fixture opens every stage for the run; tests about locks set the flag
/// to false themselves and restore it afterwards.
/// </summary>
[SetUpFixture]
public sealed class PlayModeUnlockAllStagesFixture
{
    private bool _previous;

    [OneTimeSetUp]
    public void OpenEveryStage()
    {
        _previous = Oc2GameSession.PlaytestUnlockAllStages;
        Oc2GameSession.PlaytestUnlockAllStages = true;
    }

    [OneTimeTearDown]
    public void RestoreFlag()
    {
        Oc2GameSession.PlaytestUnlockAllStages = _previous;
    }
}
