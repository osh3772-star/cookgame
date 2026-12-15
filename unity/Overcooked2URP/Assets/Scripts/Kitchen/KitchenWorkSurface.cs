using UnityEngine;

namespace Overcooked
{
    // Pose after Animator evaluation so the dish, the spray and the hands share one frame.
    internal sealed class KitchenWorkSurface : MonoBehaviour
    {
        private KitchenStation _station;
        private KitchenMatchDirector _match;
        private Transform _mount;
        private Transform _jet;
        private Transform _impact;
        private float _halfWidth;
        private ChefController _worker;
        private float _time;
        private bool _knifeRaised;
        private Vector3 _jetScale;
        private Transform _spout;
        private Transform _elbow;
        private Vector3 _firstLink;
        private Vector3 _secondLink;
        private float _bendSide;
        private Vector3 _rest;

        internal void Initialize(KitchenStation station, KitchenMatchDirector match, Transform mount,
            float width, Transform jet, Transform impact)
        {
            _station = station;
            _match = match;
            _mount = mount;
            _halfWidth = width * 0.5f;
            _jet = jet;
            _impact = impact;
            _rest = mount.localPosition;
            if (_jet != null && jet.parent != null)
            {
                // Export both as siblings to preserve their metric pivots through FBX import.
                // Bind at the aerator in the imported rest pose before the first swivel.
                _spout = jet.parent.Find("SwivelSpout");
                _elbow = jet.parent.Find("SprayArm");
                if (_spout != null && _elbow != null)
                {
                    _elbow.SetParent(_spout, true);
                    jet.SetParent(_elbow, true);
                    _firstLink = Vector3.ProjectOnPlane(_elbow.localPosition, Vector3.up);
                    _secondLink = Vector3.ProjectOnPlane(jet.localPosition, Vector3.up);
                    _bendSide = Mathf.Sign(Vector3.SignedAngle(_firstLink + _secondLink, _firstLink, Vector3.up));
                    _jetScale = _jet.localScale;
                }
            }
            SetFlow(false);
        }

        private void LateUpdate()
        {
            if (_match == null || _match.State != KitchenMatchState.Playing || _station == null || _station.Item == null)
            {
                Release();
                return;
            }
            bool sink = _station.Spec.kind == StationKind.Sink;
            if (!CanWork(_worker, sink))
            {
                Release();
                foreach (var chef in _match.Chefs)
                {
                    if (!CanWork(chef, sink)) continue;
                    _worker = chef;
                    break;
                }
            }
            if (_worker == null) return;
            _time += Time.deltaTime;
            Vector3 toward = Vector3.ProjectOnPlane(transform.position - _worker.transform.position, Vector3.up).normalized;
            if (toward.sqrMagnitude < 0.5f) toward = _worker.transform.forward;
            Vector3 local = transform.InverseTransformDirection(toward);
            float rim = _halfWidth / Mathf.Max(Mathf.Abs(local.x), Mathf.Abs(local.z), 0.5f);
            var pose = _worker.WorkMotion;
            pose.ApproachWorktop(transform.position, toward, rim + (sink ? 0.075f : 0.19f));
            if (sink)
            {
                bool cup = _station.Item.kind == HeldItemKind.Cup;
                if (!pose.PoseAtBasin(toward, cup, _time, out Vector3 center, out Quaternion tilt)) return;
                _mount.SetPositionAndRotation(center, tilt);
                _mount.localScale = Vector3.one * (cup ? 0.82f : 0.77f);
                _station.ItemView.SetWashProgress(_station.Item.progress01);
                UpdateFlow(_mount.TransformPoint(cup ? new Vector3(0,0.20f,0) : new Vector3(0,0.053f,0.065f)));
                return;
            }

            // Slide the food into the near half of the board while the supporting hand steadies it.
            var cut = transform.TransformPoint(_rest) - toward * (rim * 0.39f);
            _station.PositionWorkGauge(toward);
            _mount.position = cut;
            if (!pose.PoseAtBoard(cut, toward, _time, out var edge))
            {
                // A roster skin without a blade rig still gets its timed preparation cue.
                if (Mathf.FloorToInt(_time * 4f) != Mathf.FloorToInt((_time - Time.deltaTime) * 4f))
                    _worker.PlayChopContact(_station.Item.ingredientId, cut);
                return;
            }
            float height = edge.y - cut.y;
            if (height > .085f) _knifeRaised = true;
            if (_knifeRaised && height < .05f)
            {
                _knifeRaised = false;
                _worker.PlayChopContact(_station.Item.ingredientId, edge);
            }
        }

        private bool CanWork(ChefController chef, bool sink)
        {
            if (chef == null || !chef.isActiveAndEnabled || chef.WorkMotion == null ||
                chef.TargetStation != _station || !chef.IsChopping || chef.IsWashing != sink) return false;
            return sink ? _station.Item.isDirty : _station.Item.prepState == IngredientPrepState.Whole;
        }

        private void UpdateFlow(Vector3 end)
        {
            if (_jet == null || _impact == null || _spout == null || _elbow == null) return;
            SetFlow(true);
            // Fit the model in station space, including non-uniform scale on compact maps.
            AimSpout(end);
            var delta = _elbow.InverseTransformPoint(end) - _jet.localPosition;
            _jet.localRotation = Quaternion.FromToRotation(Vector3.down, delta);
            float pulse = 1f + 0.08f * Mathf.Sin(_time * 29f);
            _jet.localScale = Vector3.Scale(_jetScale, new Vector3(pulse, delta.magnitude, pulse));
            _impact.position = end;
            _impact.rotation = _mount.rotation;
            _impact.localScale = Vector3.one * Mathf.Lerp(0.72f, 1.17f, Mathf.Repeat(_time * 5f, 1f));
        }

        private void AimSpout(Vector3 end)
        {
            var target = _spout.parent.InverseTransformPoint(end) - _spout.localPosition;
            target.y = 0f;
            float a = _firstLink.magnitude;
            float b = _secondLink.magnitude;
            float r = Mathf.Clamp(target.magnitude, Mathf.Abs(a - b) + 0.001f, a + b - 0.001f);
            float cosine = Mathf.Clamp((a * a + r * r - b * b) / (2f * a * r), -1f, 1f);
            var direction = Quaternion.AngleAxis(_bendSide * Mathf.Acos(cosine) * Mathf.Rad2Deg, Vector3.up) * target.normalized;
            _spout.localRotation = Quaternion.AngleAxis(Vector3.SignedAngle(_firstLink, direction, Vector3.up), Vector3.up);
            var fore = _spout.InverseTransformPoint(end) - _elbow.localPosition;
            fore.y = 0f;
            _elbow.localRotation = Quaternion.AngleAxis(Vector3.SignedAngle(_secondLink, fore, Vector3.up), Vector3.up);
        }

        private void SetFlow(bool running)
        {
            if (_jet != null && _jet.gameObject.activeSelf != running) _jet.gameObject.SetActive(running);
            if (_impact != null && _impact.gameObject.activeSelf != running) _impact.gameObject.SetActive(running);
        }

        private void Release()
        {
            if (_worker == null && _time == 0f) return;
            _worker = null;
            _knifeRaised = false;
            _station.PositionWorkGauge(Vector3.zero);
            _time = 0f;
            _mount.localPosition = _rest;
            if (_spout != null) _spout.localRotation = Quaternion.identity;
            if (_elbow != null) _elbow.localRotation = Quaternion.identity;
            _mount.localRotation = Quaternion.identity;
            _mount.localScale = Vector3.one;
            SetFlow(false);
        }

        private void OnDisable() => Release();
    }
}
