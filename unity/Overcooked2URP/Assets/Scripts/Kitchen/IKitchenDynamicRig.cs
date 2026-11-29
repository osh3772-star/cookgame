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

    /// <summary>
    /// Optional rig hook: floor hazards (spread fires and the like) that a chef
    /// holding a fire extinguisher can douse, aimed by position and facing.
    /// Returns true while the extinguisher is actively working a hazard.
    /// </summary>
    public interface IHazardExtinguishRig
    {
        bool TryExtinguishHazard(Vector3 chefPosition, Vector3 facing, float dt);
    }

    /// <summary>
    /// Final QA step 4: a rig with joystick-driven platforms (5-1 raft, 5-3
    /// mine cart, 5-5 mirror platforms, 6-4 crate platform, and their reviewed
    /// 7-x / 8-x twins). While a chef works a StationKind.Joystick station,
    /// their movement input is routed here instead of walking: the chef stays
    /// at the lever and the linked platform moves. Tests drive the same entry
    /// point directly.
    /// </summary>
    public interface IJoystickRig
    {
        void DriveJoystick(ChefController chef, KitchenStation station, Vector2 input, float dt);
    }

    /// <summary>
    /// Final QA step 4: a rig with environment floor fires (5-2 / 7-2 deck
    /// fires). Burning zones block their floor tile until a chef sprays them
    /// down; the chef controller forwards extinguisher work that is not
    /// aimed at a burning station to TryExtinguishNear (a point at the
    /// spray's tip), and water-gun work to TryExtinguishInCone (the gun's
    /// facing cone, beach-10).
    /// </summary>
    public interface IFloorFireRig
    {
        bool AnyBurning { get; }
        int BurningZoneCount { get; }
        Vector3 FirstBurningZoneCenter { get; }
        bool TryExtinguishNear(Vector3 point, float dt);
        bool TryExtinguishInCone(Vector3 origin, Vector3 facing, float range, float minDot, float dt);
    }

    /// <summary>
    /// Final QA step 4: a rig whose scenery blocks thrown ingredients (6-1 /
    /// 8-1 tall belt walls). A throw that would cross the barrier lands at the
    /// wall base on the thrower's side instead of passing through.
    /// </summary>
    public interface IThrowBarrierRig
    {
        bool CanThrowAcross(Vector3 from, Vector3 to);
        Vector3 ClampThrowLanding(Vector3 from, Vector3 land);
    }

    /// <summary>
    /// Winter expansion rig hook: wearable ingredient backpacks (xmas-08) and
    /// directional bridge wind gusts (xmas-05).
    /// </summary>
    public interface IWinterInteractRig
    {
        bool TryPullFromPartnerBackpack(ChefController pullingChef);
        bool TryExtractOwnBackpack(ChefController wearingChef);
        Vector3 GetWindVelocityAt(Vector3 position);
    }
}
