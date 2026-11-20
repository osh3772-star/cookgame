# Story 3-6 floor and rider support

- Added `src/visual/levels/Story36FloorGeometry.ts`; poses use imported `Story36GroupId`/`Story36GroupOffset` and local floor/station transforms.
- Aliases: `Story36GroupPoses`, `Story36PositionXZ`, `Story36WorldPosition`, `Story36RiderPose`, `Story36RiderCarryProposal`, `Story36MovementOptions`, `Story36OccupiedActorPosition`, `Story36SafeSpawnOptions`, `Story36SafeSpawnPose`.
- Floor signatures: `story36WorldFloorRectsAt(poses?: Story36GroupPoses): Readonly<Record<Story36GroupId, Story36FloorRectDev>> | null`; `story36GroupAt(x,z,poses?,preferredGroup?): Story36GroupId | null`; `story36FloorHeightAt(x,z,poses?,preferredGroup?): number | null`.
- Support signatures: `isStory36PointOnFloor(x,z,poses?,preferredGroup?): boolean`; `isStory36PositionWalkable(x,z,poses?,radius?,preferredGroup?): boolean`; `story36GroundItemSupportHeightAt(x,z,referenceY,poses?,preferredGroup?,heightTolerance?): number | null`.
- Collision signatures: `story36WorldStationCollidersAt(poses?): readonly StaticBoxXZ[] | null`; `resolveStory36Movement(current: Story36PositionXZ,desired: Story36PositionXZ,poses?,options?): Story36PositionXZ`.
- Rider/spawn signatures: `isStory36GroundItemSupported(x,y,z,poses?,preferredGroup?): boolean`; `carryStory36RiderPose(rider,previousPoses,currentPoses): Story36RiderCarryProposal | null`; `findStory36SafeSpawnPose(poses?,options?): Story36SafeSpawnPose | null`.
- Whole-disc support partitions current floor-union edges and rejects water gaps/height changes; movement locks to its starting height and checks transformed course station boxes. All contact, occupancy and search tolerances are exported DEV values.
- Updated authored initial lane offsets (north x=-2.1/z=-3.15, south x=2.1/z=3.15, supply x=6.3/z=0; source images place supply right despite conflicting README prose) and movement/view bounds per Astra's shared-lane direction; dimensions remain imported DEV data.
- Refreshed metadata from the PRIMARY README/manifest: source timer samples and names, 250-second policy, authored non-source-exact two-order seed, and no-wash automatic clean-plate-return DEV policy with unknown timing.
- Implementation complete / verification pending; no tests, typecheck, lint, build, browser QA, hash check, or commit performed.
