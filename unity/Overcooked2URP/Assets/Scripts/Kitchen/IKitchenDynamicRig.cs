using System.Collections.Generic;
using UnityEngine;

namespace Overcooked
{
    /// <summary>
    /// Abstraction for moving/segmented kitchen rigs (1-5 Gondola, 2-1 River Rafts,
    /// 2-2 Sky Gondolas, 2-3 Service Shuttle, 2-4 Mine Chasm, 2-5 Rail Cart, 2-6 Turntable).
    /// </summary>
    public interface IKitchenDynamicRig
    {
        void Step(float dt, IList<ChefController> chefs);
        Vector3 ClampPosition(Vector3 prevPos, Vector3 nextPos, float chefRadius);
        bool IsWalkable(Vector3 worldPos);
        Transform GetSurfaceParent(Vector3 worldPos);
    }

    public interface IWorld5Elevation
    {
        float HeightAt(Vector3 position);
    }
}
