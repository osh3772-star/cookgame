using UnityEngine;

#if UNITY_EDITOR || DEVELOPMENT_BUILD
using System;
using System.IO;
using UnityEngine.SceneManagement;
#endif

namespace Overcooked
{
    internal sealed class Oc2OnlineKitchenProbe
    {
#if UNITY_EDITOR || DEVELOPMENT_BUILD
        [Serializable]
        private sealed class InputRequest
        {
            public int sequence;
            public float moveX;
            public float moveY;
            public int durationMs;
            public bool grabPressed;
        }

        [Serializable]
        private sealed class ChefState
        {
            public int slot;
            public float x;
            public float y;
            public float z;
            public float yaw;
            public string heldItem;
            public string targetStation;
        }

        [Serializable]
        private sealed class StationState
        {
            public string id;
            public string kind;
            public float x;
            public float y;
            public float z;
            public string storedItem;
            public float progress;
            public float burn;
        }

        [Serializable]
        private sealed class Snapshot
        {
            public string scene;
            public string stage;
            public string status;
            public string matchState;
            public float remaining;
            public int score;
            public int orders;
            public string orderIds;
            public int hudTx;
            public int hudRx;
            public bool connected;
            public int localSlot;
            public int lastInputSequence;
            public bool inputActive;
            public ChefState[] chefs;
            public StationState[] stations;
            public int dynTx;
            public int dynTxStations;
            public int dynRx;
            public int dynRxStations;
            public float dynLastProgress;
            public float dynLastBurn;
            public int collectStations;
            public int collectMaxProgress;
            public int collectMaxBurn;
            public int collectPacket;
            public int dynPktTx;
            public int dynPktLastEntries;
            public int dynPktMaxBytes;
            public int dynPktFail;
            public int dynPktRx;
        }

        private readonly string _inputPath;
        private readonly string _statePath;
        private readonly string _historyPath;
        private readonly string _joinCodePath;
        private readonly int _localSlot;
        private readonly DateTime _createdAt = DateTime.UtcNow;
        private DateTime _lastRequestWriteTime;
        private double _nextPollAt;
        private double _nextSnapshotAt;
        private double _inputExpiresAt;
        private int _sequence;
        private Vector2 _move;
        private bool _grabPending;
        private bool _reportedError;

        private Oc2OnlineKitchenProbe(string directory, bool isHost, bool recordHistory)
        {
            string role = isHost ? "host" : "client";
            _inputPath = Path.Combine(directory, role + "-input.json");
            _statePath = Path.Combine(directory, role + "-state.json");
            _historyPath = recordHistory ? Path.Combine(directory, role + "-events.ndjson") : null;
            _joinCodePath = isHost ? Path.Combine(directory, "join-code.txt") : null;
            _localSlot = isHost ? 0 : 1;
        }

        public static Oc2OnlineKitchenProbe TryCreate(bool isHost)
        {
            string[] args = Environment.GetCommandLineArgs();
            int index = Array.IndexOf(args, "-oc2poc-test-dir") + 1;
            if (index == 0 || index >= args.Length)
                return null;

            try
            {
                string path = Path.GetFullPath(args[index]);
                Directory.CreateDirectory(path);
                bool recordHistory = Array.IndexOf(args, "-oc2poc-record-history") >= 0;
                return new Oc2OnlineKitchenProbe(path, isHost, recordHistory);
            }
            catch (Exception exception) when (IsProbeError(exception))
            {
                Debug.LogWarning("[Oc2KitchenProbe] Could not open evidence directory: " + exception.GetType().Name);
                return null;
            }
        }

        public void WriteJoinCode(string code)
        {
            if (_joinCodePath == null || string.IsNullOrWhiteSpace(code))
                return;
            try
            {
                WriteAtomic(_joinCodePath, code);
            }
            catch (Exception exception) when (IsProbeError(exception))
            {
                ReportError(exception);
            }
        }

        public ChefPadState? ReadInput()
        {
            double now = Time.realtimeSinceStartupAsDouble;
            if (now >= _nextPollAt)
            {
                _nextPollAt = now + 0.05;
                ReadRequest(now);
            }

            bool active = now < _inputExpiresAt;
            if (!active && !_grabPending)
                return null;

            Vector2 move = active ? _move : Vector2.zero;
            bool grab = _grabPending;
            _grabPending = false;
            return new ChefPadState
            {
                move = move,
                interactPressed = grab,
                anyInput = grab || move.sqrMagnitude > 0.01f,
                joinInput = grab || move.sqrMagnitude > 0.01f,
            };
        }

        public void Tick(KitchenMatchDirector director, bool connected, string status, bool force = false)
        {
            double now = Time.realtimeSinceStartupAsDouble;
            if (now < _nextSnapshotAt && !force)
                return;
            _nextSnapshotAt = now + 0.15;

            var chefs = director != null ? new ChefState[director.Chefs.Count] : Array.Empty<ChefState>();
            for (int i = 0; i < chefs.Length; i++)
            {
                var chef = director.Chefs[i];
                Vector3 position = chef.transform.position;
                chefs[i] = new ChefState
                {
                    slot = chef.ChefIndex,
                    x = position.x,
                    y = position.y,
                    z = position.z,
                    yaw = chef.transform.eulerAngles.y,
                    heldItem = DescribeItem(chef.HeldData),
                    targetStation = chef.TargetStation != null ? chef.TargetStation.Spec.stationId : string.Empty,
                };
            }

            var stations = director != null ? new StationState[director.Stations.Count] : Array.Empty<StationState>();
            for (int i = 0; i < stations.Length; i++)
            {
                var station = director.Stations[i];
                Vector3 position = station.transform.position;
                stations[i] = new StationState
                {
                    id = station.Spec.stationId,
                    kind = station.Spec.kind.ToString(),
                    x = position.x,
                    y = position.y,
                    z = position.z,
                    storedItem = DescribeItem(station.Item),
                    progress = station.Item != null ? station.Item.progress01 : 0f,
                    burn = station.OnlineBurnProgress,
                };
            }

            var snapshot = new Snapshot
            {
                scene = SceneManager.GetActiveScene().name,
                stage = director != null ? director.Course?.stageId : string.Empty,
                status = status,
                matchState = director != null ? director.State.ToString() : string.Empty,
                remaining = director != null ? director.RemainingSeconds : -1f,
                score = director != null && director.RecipeEngine != null ? director.RecipeEngine.Score : -1,
                orders = director != null && director.RecipeEngine != null ? director.RecipeEngine.ActiveOrders.Count : -1,
                orderIds = director != null && director.RecipeEngine != null ? OrderIds(director.RecipeEngine) : string.Empty,
                hudTx = Oc2OnlineDynamics.ProbeHudPacketsSent,
                hudRx = Oc2OnlineDynamics.ProbeHudPacketsReceived,
                connected = connected,
                localSlot = _localSlot,
                lastInputSequence = _sequence,
                inputActive = now < _inputExpiresAt || _grabPending,
                chefs = chefs,
                stations = stations,
                dynTx = Oc2OnlineDynamics.ProbePacketsSent,
                dynTxStations = Oc2OnlineDynamics.ProbeLastSentStationCount,
                dynRx = Oc2OnlineDynamics.ProbePacketsReceived,
                dynRxStations = Oc2OnlineDynamics.ProbeLastStationCount,
                dynLastProgress = Oc2OnlineDynamics.ProbeLastAppliedProgress,
                dynLastBurn = Oc2OnlineDynamics.ProbeLastAppliedBurn,
                collectStations = Oc2OnlineDynamics.ProbeCollectStationCount,
                collectMaxProgress = Oc2OnlineDynamics.ProbeCollectMaxProgress,
                collectMaxBurn = Oc2OnlineDynamics.ProbeCollectMaxBurn,
                collectPacket = Oc2OnlineDynamics.ProbeCollectPacketCount,
                dynPktTx = Oc2OnlineDynamics.ProbeDynPacketsSent,
                dynPktLastEntries = Oc2OnlineDynamics.ProbeDynLastEntryCount,
                dynPktMaxBytes = Oc2OnlineDynamics.ProbeDynMaxPacketBytes,
                dynPktFail = Oc2OnlineDynamics.ProbeDynSendFailures,
                dynPktRx = Oc2OnlineDynamics.ProbeDynPacketsReceived,
            };

            try
            {
                string json = JsonUtility.ToJson(snapshot);
                WriteAtomic(_statePath, json);
                if (_historyPath != null) File.AppendAllText(_historyPath, json + Environment.NewLine);
            }
            catch (Exception exception) when (IsProbeError(exception))
            {
                ReportError(exception);
            }
        }

        private void ReadRequest(double now)
        {
            try
            {
                if (!File.Exists(_inputPath))
                    return;

                DateTime written = File.GetLastWriteTimeUtc(_inputPath);
                if (written < _createdAt || written <= _lastRequestWriteTime)
                    return;

                var request = JsonUtility.FromJson<InputRequest>(File.ReadAllText(_inputPath));
                _lastRequestWriteTime = written;
                if (request == null || request.sequence <= _sequence ||
                    !float.IsFinite(request.moveX) || !float.IsFinite(request.moveY))
                {
                    return;
                }

                _sequence = request.sequence;
                _move = Vector2.ClampMagnitude(new Vector2(request.moveX, request.moveY), 1f);
                _inputExpiresAt = now + Mathf.Clamp(request.durationMs, 0, 2000) / 1000.0;
                _grabPending = request.grabPressed;
            }
            catch (Exception exception) when (IsProbeError(exception))
            {
                ReportError(exception);
            }
        }

        private static string OrderIds(Oc2RecipeEngine engine)
        {
            var sb = new System.Text.StringBuilder();
            foreach (var o in engine.ActiveOrders) sb.Append(o.ticketId).Append(':').Append(o.recipe?.recipeId).Append(' ');
            return sb.ToString().TrimEnd();
        }

        private static string DescribeItem(KitchenItemData item)
        {
            if (item == null)
                return string.Empty;
            return string.IsNullOrEmpty(item.ingredientId) ? item.kind.ToString() : item.kind + ":" + item.ingredientId;
        }

        private static void WriteAtomic(string path, string text)
        {
            string pending = path + ".pending";
            File.WriteAllText(pending, text);
            if (File.Exists(path))
                File.Replace(pending, path, null);
            else
                File.Move(pending, path);
        }

        private static bool IsProbeError(Exception exception) =>
            exception is IOException || exception is UnauthorizedAccessException ||
            exception is ArgumentException || exception is NotSupportedException;

        private void ReportError(Exception exception)
        {
            if (_reportedError)
                return;
            _reportedError = true;
            Debug.LogWarning("[Oc2KitchenProbe] Evidence I/O failed: " + exception.GetType().Name);
        }
#else
        public static Oc2OnlineKitchenProbe TryCreate(bool isHost) => null;
        public void WriteJoinCode(string code) { }
        public ChefPadState? ReadInput() => null;
        public void Tick(KitchenMatchDirector director, bool connected, string status, bool force = false) { }
#endif
    }
}
