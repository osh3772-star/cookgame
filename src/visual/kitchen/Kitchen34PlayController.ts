import type { KitchenAudioCue } from '../audio/KitchenAudioBus';
import { AUDIO_LEGACY_CUE_EVENT } from '../audio/audio-types';
import * as THREE from 'three';
import type { CookingAppliance } from '../../../contracts/kitchen-contract';
import clipContract from '../../../contracts/clip-contract.json';
import type {
  DispatchedActionEvent,
  IFxSystem,
  PropAnchorSpec,
  Vec3Tuple
} from '../contracts-bridge';
import type { Kitchen34AssetLibrary } from '../fx/Kitchen34AssetLibrary';
import type { KitchenDlcAssetLibrary } from '../fx/KitchenDlcAssetLibrary';
import type { KitchenDlcIngredientLibrary } from '../fx/KitchenDlcIngredientLibrary';
import { KitchenPresentationFx, type SurfaceLook } from '../fx/KitchenPresentationFx';
import { ActionEventDispatcher } from '../timeline/ActionEventDispatcher';
import {
  DISPENSER_MODIFIER_LABELS,
  DLC_RECIPE_CANDIDATES,
  INGREDIENT_CATALOG_BY_ID
} from './kitchen-catalog-data';
import type { KitchenDlcVesselLibrary } from '../fx/KitchenDlcVesselLibrary';
import {
  buildBaseCatalog,
  type Combo,
  type FoodNode,
  type Operation,
  type Order,
  type Recipe
} from './kitchen-core';
import {
  KITCHEN_HAZARD_RECOVERY_DELAY_TICKS_DEV,
  KitchenSimulation,
  type ContainerKind,
  type DispenserRuntimeState,
  type KitchenSimulationPolicyConfig,
  type PendingHazardVesselRecovery,
  type StationKind
} from './kitchen-simulation';
import {
  INGREDIENT_5STATE_PALETTE,
  KitchenVisualBridge,
  computeSocketCounterOffsetAnchor,
  computeT08CarrySocketDecomposition,
  type DispatchedVisualBridgeAction,
  type KitchenVisualEntityDescriptor,
  type T08CarrySocketDecomposition
} from './KitchenVisualBridge';
import {
  BellowsWorkTracker,
  CampfireFuelModel,
  resolveGrillBellowsPolicy,
  type BellowsWorkState,
  type FuelState,
  type GrillBellowsPolicy,
  type HeatSourceEvent
} from './KitchenHeatSource';
import { KitchenWoodSupply, type WoodSupplySnapshot } from './KitchenWoodSupply';
import { KitchenBackpackSupply, type BackpackSupplySnapshot } from './KitchenBackpackSupply';
import {
  DEVELOPMENT_EXTINGUISHER_POLICY,
  KitchenExtinguisherState,
  type ExtinguisherEndReason,
  type KitchenExtinguisherSnapshot
} from './KitchenExtinguisherState';
import {
  KITCHEN_ORDER_ARRIVAL_CONFIG_DEV,
  KitchenOrderArrivalState
} from './KitchenOrderArrivalState';
import type { SmoreVariant } from '../fx/KitchenSmoreVisual';
import { ConveyorLaneState } from '../levels/ConveyorLaneState';
import { SurfStory34Runtime } from '../levels/SurfStory34Runtime';
import { Story42RaftRuntime } from '../levels/Story42RaftRuntime';
import {
  STORY42_COURSE_ID,
  STORY42_COURSE_TITLE_KO,
  STORY42_MOVEMENT_BOUNDS_DEV,
  STORY42_RECIPE_IDS,
  STORY42_THROW_BOUNDS_DEV,
  STORY42_VIEW_BOUNDS_DEV
} from '../levels/Story42KitchenCourse';
import {
  STORY43_COLLISION_BOXES_DEV,
  STORY43_COURSE_ID,
  STORY43_COURSE_TITLE_KO,
  STORY43_DOUBLE_SPAN_STATION_HALF_XZ_DEV,
  STORY43_EXTINGUISHER_STAND_ID,
  STORY43_EXTINGUISHER_STAND_XZ_DEV,
  STORY43_MOVEMENT_BOUNDS_DEV,
  STORY43_RECIPE_IDS,
  STORY43_STATIONS,
  STORY43_THROW_BOUNDS_DEV,
  STORY43_VIEW_BOUNDS_DEV,
  getStory43CourseSpawnPose,
  isStory43CourseWalkable
} from '../levels/Story43KitchenCourse';
import { Story43ConveyorRuntime } from '../levels/Story43ConveyorRuntime';
import {
  STORY44_COLLISION_BOXES_DEV,
  STORY44_COURSE_ID,
  STORY44_COURSE_TITLE_KO,
  STORY44_DOUBLE_SPAN_STATION_HALF_XZ_DEV,
  STORY44_MOVEMENT_BOUNDS_DEV,
  STORY44_RECIPE_IDS,
  STORY44_STATIONS_DEV,
  STORY44_THROW_BOUNDS_DEV,
  STORY44_VIEW_BOUNDS_DEV,
  getStory44CourseSpawnPose,
  isStory44PointWalkable,
  type Story44SlidingBankId
} from '../levels/Story44KitchenCourse';
import { Story44SlidingCounters } from '../levels/Story44SlidingCounters';
import {
  STORY45_COLLISION_BOXES_DEV,
  STORY45_COURSE_ID,
  STORY45_COURSE_TITLE_KO,
  STORY45_MOVEMENT_BOUNDS_DEV,
  STORY45_RECIPE_IDS,
  STORY45_STATIONS_DEV,
  STORY45_THROW_BOUNDS_DEV,
  STORY45_VIEW_BOUNDS_DEV,
  getStory45CourseSpawnPose,
  isStory45CourseWalkable
} from '../levels/Story45KitchenCourse';
import {
  STORY46_COLLISION_BOXES_DEV,
  STORY46_COURSE_ID,
  STORY46_COURSE_TITLE_KO,
  STORY46_MOVEMENT_BOUNDS_DEV,
  STORY46_RECIPE_IDS,
  STORY46_STATIONS_DEV,
  STORY46_THROW_BOUNDS_DEV,
  STORY46_VIEW_BOUNDS_DEV,
  getStory46CourseSpawnPose,
  isStory46CourseWalkable
} from '../levels/Story46KitchenCourse';
import {
  getHangryHorde12CourseSpawnPose,
  HANGRY_HORDE12_COLLISION_BOXES_DEV,
  HANGRY_HORDE12_COURSE_ID,
  HANGRY_HORDE12_COURSE_TITLE_KO,
  HANGRY_HORDE12_CRATE_INGREDIENTS,
  HANGRY_HORDE12_MOVEMENT_BOUNDS_DEV,
  HANGRY_HORDE12_RECIPE_CANDIDATES,
  HANGRY_HORDE12_RECIPE_IDS,
  HANGRY_HORDE12_STATIONS_DEV,
  HANGRY_HORDE12_THROW_BOUNDS_DEV,
  HANGRY_HORDE12_VIEW_BOUNDS_DEV,
  isHangryHorde12CourseWalkable
} from '../levels/HangryHorde12KitchenCourse';
import {
  getSurfKevin1CourseSpawnPose,
  isSurfKevin1CourseWalkable,
  SURF_KEVIN1_COLLISION_BOXES_DEV,
  SURF_KEVIN1_COURSE_ID,
  SURF_KEVIN1_COURSE_TITLE_KO,
  SURF_KEVIN1_CRATE_INGREDIENTS,
  SURF_KEVIN1_MOVEMENT_BOUNDS_DEV,
  SURF_KEVIN1_RECIPE_IDS,
  SURF_KEVIN1_STATIONS_DEV,
  SURF_KEVIN1_THROW_BOUNDS_DEV,
  SURF_KEVIN1_VIEW_BOUNDS_DEV
} from '../levels/SurfKevin1KitchenCourse';
import type { TableCourseVisualKey } from './Kitchen34InteractiveScene';
import {
  getStory53CourseSpawnPose,
  isStory53CourseWalkable,
  STORY53_COLLISION_BOXES_DEV,
  STORY53_COURSE_ID,
  STORY53_COURSE_TITLE_KO,
  STORY53_CRATE_INGREDIENTS,
  STORY53_MOVEMENT_BOUNDS_DEV,
  STORY53_RECIPE_IDS,
  STORY53_STATIONS_DEV,
  STORY53_THROW_BOUNDS_DEV,
  STORY53_VIEW_BOUNDS_DEV
} from '../levels/Story53KitchenCourse';
import {
  getStory54CourseSpawnPose,
  isStory54CourseWalkable,
  STORY54_COLLISION_BOXES_DEV,
  STORY54_COURSE_ID,
  STORY54_COURSE_TITLE_KO,
  STORY54_CRATE_INGREDIENTS,
  STORY54_MOVEMENT_BOUNDS_DEV,
  STORY54_RECIPE_IDS,
  STORY54_STATIONS_DEV,
  STORY54_THROW_BOUNDS_DEV,
  STORY54_VIEW_BOUNDS_DEV
} from '../levels/Story54KitchenCourse';
import {
  getStory55CourseSpawnPose,
  isStory55CourseWalkable,
  STORY55_COLLISION_BOXES_DEV,
  STORY55_COURSE_ID,
  STORY55_COURSE_TITLE_KO,
  STORY55_CRATE_INGREDIENTS,
  STORY55_MOVEMENT_BOUNDS_DEV,
  STORY55_OFF_FLOOR_HAZARD,
  STORY55_RECIPE_IDS,
  STORY55_STATIONS_DEV,
  STORY55_THROW_BOUNDS_DEV,
  STORY55_VIEW_BOUNDS_DEV
} from '../levels/Story55KitchenCourse';
import {
  getStory56CourseSpawnPose,
  isStory56CourseWalkable,
  STORY56_COLLISION_BOXES_DEV,
  STORY56_COURSE_ID,
  STORY56_COURSE_TITLE_KO,
  STORY56_CRATE_INGREDIENTS,
  STORY56_MOVEMENT_BOUNDS_DEV,
  STORY56_RECIPE_IDS,
  STORY56_STATIONS_DEV,
  STORY56_THROW_BOUNDS_DEV,
  STORY56_VIEW_BOUNDS_DEV
} from '../levels/Story56KitchenCourse';
import {
  getStory61CourseSpawnPose,
  isStory61CourseWalkable,
  STORY61_COLLISION_BOXES_DEV,
  STORY61_COURSE_ID,
  STORY61_COURSE_TITLE_KO,
  STORY61_CRATE_INGREDIENTS,
  STORY61_MOVEMENT_BOUNDS_DEV,
  STORY61_RECIPE_IDS,
  STORY61_STATIONS_DEV,
  STORY61_THROW_BOUNDS_DEV,
  STORY61_VIEW_BOUNDS_DEV
} from '../levels/Story61KitchenCourse';
import {
  getStory62CourseSpawnPose,
  isStory62CourseWalkable,
  STORY62_COLLISION_BOXES_DEV,
  STORY62_COURSE_ID,
  STORY62_COURSE_TITLE_KO,
  STORY62_CRATE_INGREDIENTS,
  STORY62_MOVEMENT_BOUNDS_DEV,
  STORY62_RECIPE_IDS,
  STORY62_STATIONS_DEV,
  STORY62_THROW_BOUNDS_DEV,
  STORY62_VIEW_BOUNDS_DEV
} from '../levels/Story62KitchenCourse';
import {
  getStory63CourseSpawnPose,
  isStory63CourseWalkable,
  STORY63_COLLISION_BOXES_DEV,
  STORY63_COURSE_ID,
  STORY63_COURSE_TITLE_KO,
  STORY63_CRATE_INGREDIENTS,
  STORY63_MOVEMENT_BOUNDS_DEV,
  STORY63_RECIPE_IDS,
  STORY63_STATIONS_DEV,
  STORY63_THROW_BOUNDS_DEV,
  STORY63_VIEW_BOUNDS_DEV
} from '../levels/Story63KitchenCourse';
import {
  getStory64CourseSpawnPose,
  isStory64CourseWalkable,
  STORY64_COLLISION_BOXES_DEV,
  STORY64_COURSE_ID,
  STORY64_COURSE_TITLE_KO,
  STORY64_CRATE_INGREDIENTS,
  STORY64_MOVEMENT_BOUNDS_DEV,
  STORY64_RECIPE_IDS,
  STORY64_STATIONS_DEV,
  STORY64_THROW_BOUNDS_DEV,
  STORY64_VIEW_BOUNDS_DEV
} from '../levels/Story64KitchenCourse';
import {
  getStory65CourseSpawnPose,
  isStory65CourseWalkable,
  STORY65_COLLISION_BOXES_DEV,
  STORY65_COURSE_ID,
  STORY65_COURSE_TITLE_KO,
  STORY65_CRATE_INGREDIENTS,
  STORY65_MOVEMENT_BOUNDS_DEV,
  STORY65_RECIPE_IDS,
  STORY65_STATIONS_DEV,
  STORY65_THROW_BOUNDS_DEV,
  STORY65_VIEW_BOUNDS_DEV
} from '../levels/Story65KitchenCourse';
import {
  getStory66CourseSpawnPose,
  isStory66CourseWalkable,
  STORY66_COLLISION_BOXES_DEV,
  STORY66_COURSE_ID,
  STORY66_COURSE_TITLE_KO,
  STORY66_CRATE_INGREDIENTS,
  STORY66_MOVEMENT_BOUNDS_DEV,
  STORY66_RECIPE_IDS,
  STORY66_STATIONS_DEV,
  STORY66_THROW_BOUNDS_DEV,
  STORY66_VIEW_BOUNDS_DEV
} from '../levels/Story66KitchenCourse';
import {
  getKevin1CourseSpawnPose,
  isKevin1CourseWalkable,
  KEVIN1_COLLISION_BOXES_DEV,
  KEVIN1_COURSE_ID,
  KEVIN1_COURSE_TITLE_KO,
  KEVIN1_CRATE_INGREDIENTS,
  KEVIN1_MOVEMENT_BOUNDS_DEV,
  KEVIN1_RECIPE_IDS,
  KEVIN1_STATIONS_DEV,
  KEVIN1_THROW_BOUNDS_DEV,
  KEVIN1_VIEW_BOUNDS_DEV
} from '../levels/Kevin1KitchenCourse';
import {
  getKevin2CourseSpawnPose,
  isKevin2CourseWalkable,
  KEVIN2_COLLISION_BOXES_DEV,
  KEVIN2_COURSE_ID,
  KEVIN2_COURSE_TITLE_KO,
  KEVIN2_CRATE_INGREDIENTS,
  KEVIN2_MOVEMENT_BOUNDS_DEV,
  KEVIN2_RECIPE_IDS,
  KEVIN2_STATIONS_DEV,
  KEVIN2_THROW_BOUNDS_DEV,
  KEVIN2_VIEW_BOUNDS_DEV
} from '../levels/Kevin2KitchenCourse';
import {
  getKevin3CourseSpawnPose,
  isKevin3CourseWalkable,
  KEVIN3_COLLISION_BOXES_DEV,
  KEVIN3_COURSE_ID,
  KEVIN3_COURSE_TITLE_KO,
  KEVIN3_CRATE_INGREDIENTS,
  KEVIN3_MOVEMENT_BOUNDS_DEV,
  KEVIN3_RECIPE_IDS,
  KEVIN3_STATIONS_DEV,
  KEVIN3_THROW_BOUNDS_DEV,
  KEVIN3_VIEW_BOUNDS_DEV
} from '../levels/Kevin3KitchenCourse';
import {
  getKevin4CourseSpawnPose,
  isKevin4CourseWalkable,
  KEVIN4_COLLISION_BOXES_DEV,
  KEVIN4_COURSE_ID,
  KEVIN4_COURSE_TITLE_KO,
  KEVIN4_CRATE_INGREDIENTS,
  KEVIN4_MOVEMENT_BOUNDS_DEV,
  KEVIN4_RECIPE_IDS,
  KEVIN4_STATIONS_DEV,
  KEVIN4_THROW_BOUNDS_DEV,
  KEVIN4_VIEW_BOUNDS_DEV
} from '../levels/Kevin4KitchenCourse';
import {
  getKevin5SpawnPose,
  isKevin5CourseWalkable,
  KEVIN5_COURSE_ID,
  KEVIN5_COURSE_TITLE_KO,
  KEVIN5_CRATE_INGREDIENTS,
  KEVIN5_MOVEMENT_BOUNDS_DEV,
  KEVIN5_RECIPE_IDS,
  KEVIN5_STATIC_COLLIDERS_DEV,
  KEVIN5_STATIONS_DEV,
  KEVIN5_THROW_BOUNDS_DEV,
  KEVIN5_VIEW_BOUNDS_DEV
} from '../levels/Kevin5KitchenCourse';
import {
  getKevin6CourseSpawnPose,
  isKevin6CourseWalkable,
  KEVIN6_COLLISION_BOXES_DEV,
  KEVIN6_COURSE_ID,
  KEVIN6_COURSE_TITLE_KO,
  KEVIN6_CRATE_INGREDIENTS,
  KEVIN6_MOVEMENT_BOUNDS_DEV,
  KEVIN6_RECIPE_IDS,
  KEVIN6_STATIONS_DEV,
  KEVIN6_THROW_BOUNDS_DEV,
  KEVIN6_VIEW_BOUNDS_DEV
} from '../levels/Kevin6KitchenCourse';
import {
  getKevin7CourseSpawnPose,
  isKevin7CourseWalkable,
  KEVIN7_COLLISION_BOXES_DEV,
  KEVIN7_COURSE_ID,
  KEVIN7_COURSE_TITLE_KO,
  KEVIN7_CRATE_INGREDIENTS,
  KEVIN7_MOVEMENT_BOUNDS_DEV,
  KEVIN7_RECIPE_IDS,
  KEVIN7_STATIONS_DEV,
  KEVIN7_THROW_BOUNDS_DEV,
  KEVIN7_VIEW_BOUNDS_DEV
} from '../levels/Kevin7KitchenCourse';
import {
  getKevin8CourseSpawnPose,
  isKevin8CourseWalkable,
  KEVIN8_COLLISION_BOXES_DEV,
  KEVIN8_COURSE_ID,
  KEVIN8_COURSE_TITLE_KO,
  KEVIN8_CRATE_INGREDIENTS,
  KEVIN8_MOVEMENT_BOUNDS_DEV,
  KEVIN8_RECIPE_IDS,
  KEVIN8_STATIONS_DEV,
  KEVIN8_THROW_BOUNDS_DEV,
  KEVIN8_VIEW_BOUNDS_DEV
} from '../levels/Kevin8KitchenCourse';
import {
  getTutorialCourseSpawnPose,
  isTutorialCourseWalkable,
  TUTORIAL_COLLISION_BOXES_DEV,
  TUTORIAL_COURSE_ID,
  TUTORIAL_COURSE_TITLE_KO,
  TUTORIAL_CRATE_INGREDIENTS,
  TUTORIAL_MOVEMENT_BOUNDS_DEV,
  TUTORIAL_RECIPE_IDS,
  TUTORIAL_STATIONS_DEV,
  TUTORIAL_THROW_BOUNDS_DEV,
  TUTORIAL_VIEW_BOUNDS_DEV
} from '../levels/TutorialKitchenCourse';
import {
  STORY51_COLLISION_BOXES_DEV,
  STORY51_COURSE_ID,
  STORY51_COURSE_TITLE_KO,
  STORY51_CRATE_INGREDIENTS,
  STORY51_DOUBLE_SPAN_STATION_HALF_XZ_DEV,
  STORY51_EXTINGUISHER_STAND_ID,
  STORY51_FIXED_STATIONS_DEV,
  STORY51_MOVEMENT_BOUNDS_DEV,
  STORY51_RAFT_STATIONS_LOCAL_DEV,
  STORY51_RECIPE_IDS,
  STORY51_STATIONS_DEV,
  STORY51_THROW_BOUNDS_DEV,
  STORY51_VIEW_BOUNDS_DEV,
  getStory51CourseSpawnPose,
  isStory51CourseWalkable
} from '../levels/Story51KitchenCourse';
import { Story51RaftRuntime, type Story51RaftSnapshot } from '../levels/Story51RaftRuntime';
import {
  STORY52_COLLISION_BOXES_DEV,
  STORY52_COURSE_ID,
  STORY52_COURSE_INITIAL_ORDER_RECIPE_IDS,
  STORY52_COURSE_TITLE_KO,
  STORY52_CRATE_INGREDIENTS,
  STORY52_DOUBLE_SPAN_STATION_HALF_XZ_DEV,
  STORY52_EXTINGUISHER_STAND_ID,
  STORY52_MOVEMENT_BOUNDS_DEV,
  STORY52_RECIPE_IDS,
  STORY52_STATIONS_DEV,
  STORY52_THROW_BOUNDS_DEV,
  STORY52_VIEW_BOUNDS_DEV,
  getStory52SpawnPose,
  isStory52CourseWalkable
} from '../levels/Story52KitchenCourse';
import { Story52FireRuntime, type Story52FireSnapshot } from '../levels/Story52FireRuntime';
import {
  evaluateStory52BoardWork,
  evaluateStory52PanInsert,
  evaluateStory52PlateInsert,
  evaluateStory52Serve
} from '../levels/Story52KitchenRules';
import { HangryHorde11SoupRuntime } from '../levels/HangryHorde11SoupKitchen';
import {
  HANGRY_HORDE11_COLLIDERS_DEV,
  HANGRY_HORDE11_COURSE_ID,
  HANGRY_HORDE11_COURSE_TITLE_KO,
  HANGRY_HORDE11_MOVEMENT_BOUNDS_DEV,
  HANGRY_HORDE11_RECIPE_CANDIDATES,
  HANGRY_HORDE11_RECIPE_IDS,
  HANGRY_HORDE11_SOUP_POLICY_PATCH_DEV,
  HANGRY_HORDE11_STATIONS,
  HANGRY_HORDE11_THROW_BOUNDS_DEV,
  HANGRY_HORDE11_VIEW_BOUNDS_DEV,
  getHangryHorde11SpawnPose,
  isHangryHorde11PositionWalkable
} from '../levels/HangryHorde11KitchenCourse';

import {
  SURF34_COURSE_ID,
  SURF34_RECIPE_IDS,
  SURF34_TITLE_KO,
  SURF34_VIEW_BOUNDS_DEV,
  getSurf34SpawnPose
} from '../levels/SurfStory34WaveKitchen';
import { IslandRotationState, type IslandRotationSnapshot } from '../levels/IslandRotationState';
import {
  IslandRiderTransport,
  type IslandPlanarPose,
  type IslandRiderPose
} from '../levels/IslandRiderTransport';
import {
  ISLAND_BUTTON_REACH,
  ISLAND_BUTTON_XZ,
  ISLAND_RETURN_DELAY_SECONDS_DEV,
  ISLAND_TURN_SECONDS_DEV,
  isIslandCourseWalkable,
  isOnIsland,
  islandCourseColliders,
  islandCourseStationsAt,
  islandPlatformPose,
  islandStationPlacementsAt,
  resolveIslandAngleRadians
} from '../levels/RotatingIslandCourse';
import { ShuttlePlatformState, type ShuttlePlatformSnapshot } from '../levels/ShuttlePlatformState';
import {
  SHUTTLE_ALL_BELT_ENDPOINT_IDS,
  SHUTTLE_BELTS,
  SHUTTLE_PLATFORM_CONFIG_DEV,
  SHUTTLE_SPEED_DEV,
  getNearestShuttleLever,
  getShuttleCourseSpawnPose,
  isOnShuttleDeck,
  isShuttleCourseWalkable,
  shuttleBeltSlotWorldPos,
  shuttleCourseColliders,
  shuttleCourseInteractiveStationsAt,
  shuttleReachableStationsAt,
  shuttleMovingStationsAt,
  shuttlePlatformPose,
  type ShuttleBeltEndpointKind,
  type ShuttleBeltId
} from '../levels/ShuttleKitchenCourse';
import { PeriodicAxisMotion, type PeriodicAxisMotionConfig, type PeriodicAxisMotionSnapshot } from '../levels/PeriodicAxisMotion';
import {
  STORY15_COURSE_ID,
  STORY15_PREP_BENCH_MOTION_DEV,
  STORY15_SERVING_DECK_MOTION_DEV,
  getStory15CourseSpawnPose,
  isOnStory15ServingDeck,
  isStory15CourseWalkable,
  resolveStory15PrepBenchPush,
  story15CourseColliders,
  story15CourseInteractiveStationsAt,
  story15MovingStationsAt,
  story15ServingPlatformPose
} from '../levels/Story15KitchenCourse';
import {
  STORY11_COLLIDERS,
  STORY11_COURSE_ID,
  STORY11_INTERACTIVE_STATIONS,
  STORY11_THROW_ROOM_CLAMP_XZ_DEV,
  getStory11CourseSpawnPose,
  isStory11CourseWalkable
} from '../levels/Story11KitchenCourse';
import {
  STORY12_COLLIDERS,
  STORY12_COURSE_ID,
  STORY12_EXTINGUISHER_STAND_ID,
  STORY12_EXTINGUISHER_STAND_XZ_DEV,
  STORY12_INTERACTIVE_STATIONS,
  STORY12_THROW_ROOM_CLAMP_XZ_DEV,
  getStory12CourseSpawnPose,
  isStory12CourseWalkable
} from '../levels/Story12KitchenCourse';
import {
  STORY13_COLLIDERS,
  STORY13_COURSE_ID,
  STORY13_EXTINGUISHER_STAND_ID,
  STORY13_EXTINGUISHER_STAND_XZ_DEV,
  STORY13_INTERACTIVE_STATIONS,
  STORY13_RECIPE_IDS,
  STORY13_THROW_ROOM_CLAMP_XZ_DEV,
  getStory13CourseSpawnPose,
  isStory13CourseWalkable
} from '../levels/Story13KitchenCourse';
import {
  FloorConveyorMotion,
  type FloorConveyorChefPose
} from '../levels/FloorConveyorMotion';
import {
  STORY14_FLOOR_BELTS_DEV,
  STORY14_MOVEMENT_BOUNDS_DEV,
  STORY14_VIEW_BOUNDS_DEV,
  type Story14FloorBeltDefinition
} from '../levels/Story14KitchenLayout';
import {
  STORY14_COLLIDERS,
  STORY14_COURSE_ID,
  STORY14_EXTINGUISHER_STAND_ID,
  STORY14_EXTINGUISHER_STAND_XZ_DEV,
  STORY14_INTERACTIVE_STATIONS,
  STORY14_RECIPE_IDS,
  STORY14_THROW_ROOM_CLAMP_XZ_DEV,
  getStory14CourseSpawnPose,
  isStory14CourseWalkable
} from '../levels/Story14KitchenCourse';
import {
  Story21RiverMotion,
  type Story21RiverMotionSnapshot
} from '../levels/Story21RiverMotion';
import {
  STORY21_COURSE_ID,
  STORY21_EXTINGUISHER_STAND_ID,
  STORY21_EXTINGUISHER_STAND_XZ_DEV,
  STORY21_MOVEMENT_BOUNDS_DEV,
  STORY21_PREP_X_MOTION_DEV,
  STORY21_PREP_Z_MOTION_DEV,
  STORY21_RECIPE_IDS,
  STORY21_VIEW_BOUNDS_DEV,
  getStory21CourseSpawnPose,
  isOnStory21CookFloorPlanks,
  isOnStory21PrepFloorPlanks,
  isOnStory21PrepRaft,
  isStory21CourseWalkable,
  story21CourseColliders,
  story21CourseInteractiveStationsAt,
  story21PrepStationsAt
} from '../levels/Story21KitchenCourse';
import {
  Story22SkyMotion,
  type Story22SkyMotionSnapshot
} from '../levels/Story22SkyMotion';
import {
  STORY22_COURSE_ID,
  STORY22_EXTINGUISHER_STAND_ID,
  STORY22_EXTINGUISHER_STAND_XZ_DEV,
  STORY22_MOVEMENT_BOUNDS_DEV,
  STORY22_PREP_Z_MOTION_DEV,
  STORY22_RECIPE_IDS,
  STORY22_VIEW_BOUNDS_DEV,
  getStory22CourseSpawnPose,
  isOnStory22PrepDeck,
  isStory22CourseWalkable,
  resolveStory22SeamPush,
  sampleStory22FloorPlankZone,
  story22CourseColliders,
  story22CourseInteractiveStationsAt,
  story22PrepStationsAt
} from '../levels/Story22KitchenCourse';
import {
  Story23ServiceShuttleMotion,
  type Story23ServiceShuttleSnapshot
} from '../levels/Story23ServiceShuttleMotion';
import {
  STORY23_COURSE_ID,
  STORY23_EXTINGUISHER_STAND_ID,
  STORY23_EXTINGUISHER_STAND_XZ_DEV,
  STORY23_MOVEMENT_BOUNDS_DEV,
  STORY23_RECIPE_IDS,
  STORY23_SERVICE_X_MOTION_DEV,
  STORY23_VIEW_BOUNDS_DEV,
  getStory23CourseSpawnPose,
  isStory23CourseWalkable,
  sampleStory23FloorZone,
  story23CourseColliders,
  story23CourseInteractiveStationsAt,
  story23ShuttleStationsAt
} from '../levels/Story23KitchenCourse';
import {
  STORY24_COLLISION_BOXES,
  STORY24_COURSE_ID,
  STORY24_COURSE_METADATA,
  STORY24_COURSE_TITLE_KO,
  STORY24_CRATE_INGREDIENTS,
  STORY24_EXTINGUISHER_STAND_ID,
  STORY24_EXTINGUISHER_STAND_XZ_DEV,
  STORY24_MOVEMENT_BOUNDS_DEV,
  STORY24_PLATE_RETURN_ID,
  STORY24_RECIPE_IDS,
  STORY24_STATIONS,
  STORY24_VIEW_BOUNDS_DEV,
  getStory24CourseSpawnPose,
  isStory24PointOnFloorUnion,
  isStory24PositionWalkable
} from '../levels/Story24KitchenCourse';
import {
  STORY25_COLLISION_BOXES,
  STORY25_COURSE_METADATA,
  STORY25_STATIONS,
  getStory25SpawnForIndex
} from '../levels/Story25KitchenCourse';
import {
  Story25RailCartMotion,
  story25CartCellsAt,
  story25CartCollidersAt,
  story25OnStageCartCellsAt,
  type Story25RailCartSnapshot
} from '../levels/Story25RailCart';
import {
  STORY25_COURSE_ID,
  STORY25_EXTINGUISHER_STAND_ID,
  STORY25_MOVEMENT_BOUNDS_DEV,
  STORY25_PLATE_RETURN_ID,
  STORY25_RECIPE_IDS,
  STORY25_VIEW_BOUNDS_DEV
} from '../levels/Story25KitchenLayout';
import {
  isStory25PointOnFloor,
  isStory25PositionWalkable,
  resolveStory25SpawnPose,
  STORY25_CENTER_PLANK_RECT_DEV,
  type Story25FloorRectXZ
} from '../levels/Story25FloorGeometry';
import {
  STORY26_COURSE_METADATA,
  STORY26_COURSE_TITLE_KO,
  STORY26_EXTINGUISHER_STAND_XZ_DEV,
  STORY26_FIXED_COLLISION_BOXES,
  getStory26SpawnForIndex
} from '../levels/Story26KitchenCourse';
import {
  STORY26_COURSE_ID,
  STORY26_EXTINGUISHER_STAND_ID,
  STORY26_MOVEMENT_BOUNDS_DEV,
  STORY26_PLATE_RETURN_ID,
  STORY26_RECIPE_IDS,
  STORY26_VIEW_BOUNDS_DEV
} from '../levels/Story26KitchenLayout';
import { getStory26TurntableSnapshot, type Story26TurntableSnapshot } from '../levels/Story26Turntable';
import {
  isOnStory26Turntable,
  isStory26PointOnFloor,
  isStory26PositionWalkable,
  story26RotatingStationsAt,
  story26StationsAt,
  story26TurntablePlatformPose
} from '../levels/Story26FloorGeometry';
import {
  STORY31_ACTIVE_COLLISION_BOXES,
  STORY31_ACTIVE_STATIONS,
  STORY31_FLOOR_SPEC_DEV,
  isStory31PositionWalkable,
  isStory31StationReachable,
  story31FloorHeightAt,
  type Story31FloorSpec
} from '../levels/Story31FloorGeometry';
import {
  STORY31_COURSE_METADATA,
  STORY31_COURSE_TITLE_KO,
  STORY31_EXTINGUISHER_STAND_XZ_DEV,
  STORY31_MOVING_STATION_IDS,
  getStory31CourseSpawnPose
} from '../levels/Story31KitchenCourse';
import {
  Story31BoardBankMotion,
  story31CollidersWithBank,
  story31PushFromBank,
  story31StationsWithBank,
  type Story31BoardBankSnapshot
} from '../levels/Story31BoardBank';
import {
  STORY31_COURSE_ID,
  STORY31_EXTINGUISHER_STAND_ID,
  STORY31_MOVEMENT_BOUNDS_DEV,
  STORY31_PLATE_RETURN_ID,
  STORY31_BOARD_SLIDE_DEV,
  STORY31_RECIPE_IDS,
  STORY31_VIEW_BOUNDS_DEV
} from '../levels/Story31KitchenLayout';

/** Story 3-1 board bank: the three boards on the sliding vertical counter. */
const STORY31_BANK_ID_SET: ReadonlySet<string> = new Set(STORY31_MOVING_STATION_IDS);
import {
  getStory32BridgeSnapshot,
  type Story32BridgeSnapshot
} from '../levels/Story32BridgeMotion';
import {
  isStory32PointOnFloor,
  isStory32PositionWalkable,
  findStory32SafeRespawnPose,
  story32WalkabilityFromBridgeSnapshot,
  type Story32BridgeWalkability,
  type Story32PlanarPose
} from '../levels/Story32FloorGeometry';
import {
  STORY32_COLLISION_BOXES,
  STORY32_COURSE_METADATA,
  STORY32_COURSE_TITLE_KO,
  STORY32_EXTINGUISHER_STAND_XZ_DEV,
  STORY32_STATIONS,
  getStory32CourseSpawnPose
} from '../levels/Story32KitchenCourse';
import {
  STORY32_COURSE_ID,
  STORY32_EXTINGUISHER_STAND_ID,
  STORY32_ISLANDS_DEV,
  STORY32_LEFT_BRIDGE_DEV,
  STORY32_MOVEMENT_BOUNDS_DEV,
  STORY32_PLATE_RETURN_ID,
  STORY32_PORTALS_DEV,
  STORY32_RECIPE_IDS,
  STORY32_RIGHT_BRIDGE_DEV,
  STORY32_VIEW_BOUNDS_DEV
} from '../levels/Story32KitchenLayout';
import {
  Story32PortalTransit,
  type Story32PortalActorPose
} from '../levels/Story32PortalTransit';
import {
  Story33IngredientOrbit,
  getStory33OrbitSnapshot,
  story33StationsWithOrbit,
  type Story33OrbitSnapshot
} from '../levels/Story33IngredientOrbit';
import {
  isStory33PointOnFloor,
  isStory33PositionWalkable,
  resolveStory33CratePushStep,
  story33AllObstacles
} from '../levels/Story33FloorGeometry';
import {
  STORY33_COURSE_METADATA,
  STORY33_COURSE_TITLE_KO,
  STORY33_CRATE_INGREDIENTS,
  STORY33_EXT_SLOT_DEV,
  STORY33_EXTINGUISHER_STAND_WORLD_POSE_DEV,
  STORY33_MOVING_STATION_IDS,
  STORY33_STATIONS,
  getStory33SpawnForIndex
} from '../levels/Story33KitchenCourse';
import {
  STORY33_COURSE_ID,
  STORY33_EXTINGUISHER_STAND_ID,
  STORY33_INNER_CRATE_ORBIT_RADIUS_DEV,
  STORY33_MOVEMENT_BOUNDS_DEV,
  STORY33_OUTER_CRATE_ORBIT_RADIUS_DEV,
  STORY33_PLATE_RETURN_ID,
  STORY33_RECIPE_IDS,
  STORY33_VIEW_BOUNDS_DEV
} from '../levels/Story33KitchenLayout';

const STORY33_MOVING_ID_SET: ReadonlySet<string> = new Set(STORY33_MOVING_STATION_IDS);
import {
  STORY34_CHEF_COLLIDER_RADIUS_DEV,
  STORY34_STATIC_OBSTACLES_DEV,
  isStory34GroundItemSupported,
  isStory34PointOnFloor,
  isStory34PositionWalkable,
  resolveStory34MovementInRegion,
  sampleStory34FloorRegion,
  story34FloorHeightAt
} from '../levels/Story34FloorGeometry';
import {
  STORY34_COURSE_METADATA,
  STORY34_COURSE_TITLE_KO,
  STORY34_CRATE_INGREDIENTS,
  STORY34_EXT_SLOT_DEV,
  STORY34_EXTINGUISHER_STAND_XZ_DEV,
  STORY34_STATION_REGION_BY_ID,
  STORY34_STATIONS,
  getStory34CourseSpawnPose
} from '../levels/Story34KitchenCourse';
import {
  STORY34_CENTER_FLOOR_Y_DEV,
  STORY34_COURSE_ID,
  STORY34_EXTINGUISHER_STAND_ID,
  STORY34_MOVEMENT_BOUNDS_DEV,
  STORY34_PLATE_RETURN_ID,
  STORY34_PORTALS_DEV,
  STORY34_RECIPE_IDS,
  STORY34_SERVING_STATION_ID,
  STORY34_SINK_ID,
  STORY34_VIEW_BOUNDS_DEV,
  type Story34PortalId,
  type Story34PortalPairId,
  type Story34RegionId
} from '../levels/Story34KitchenLayout';
import {
  Story34PortalTransit,
  type Story34PortalActorPose,
  type Story34PortalExitPose,
  type Story34PortalTransfer
} from '../levels/Story34PortalTransit';
import {
  STORY35_WALK_FOOTPRINT_RADIUS_DEV,
  carryStory35RiderPose,
  findStory35SafeSpawnPose,
  isStory35GroundItemSupported,
  isStory35PositionWalkable,
  resolveStory35Movement,
  story35FloorHeightAt,
  story35RaftAt
} from '../levels/Story35FloorGeometry';
import {
  STORY35_COURSE_ID,
  STORY35_COURSE_TITLE_KO,
  STORY35_INITIAL_CONTAINER_IDS,
  STORY35_INITIAL_FRY_BASKET_COUNT,
  STORY35_INITIAL_PLATE_COUNT,
  STORY35_MOVEMENT_BOUNDS_DEV,
  STORY35_RAFT_INITIAL_OFFSETS_DEV,
  STORY35_RECIPE_IDS,
  STORY35_REQUIRES_WASH_ON_RETURN_DEV,
  STORY35_STATION_IDS,
  STORY35_VIEW_BOUNDS_DEV,
  getStory35CourseSpawnPose,
  type Story35RaftId
} from '../levels/Story35KitchenCourse';
import {
  STORY35_RAFT_MOTION_DEV_METADATA,
  Story35RaftMotion,
  getStory35RaftStationColliders,
  getStory35RaftStationPoses,
  type Story35RaftMotionSnapshot
} from '../levels/Story35RaftMotion';
import {
  STORY36_WALK_FOOTPRINT_RADIUS_DEV,
  carryStory36RiderPose,
  findStory36SafeSpawnPose,
  isStory36GroundItemSupported,
  isStory36PositionWalkable,
  resolveStory36Movement,
  story36FloorHeightAt,
  story36GroupAt
} from '../levels/Story36FloorGeometry';
import {
  STORY36_COURSE_ID,
  STORY36_COURSE_TITLE_KO,
  STORY36_DOUBLE_SPAN_STATION_HALF_XZ_DEV,
  STORY36_INITIAL_CONTAINER_IDS,
  STORY36_INITIAL_ORDER_RECIPE_IDS,
  STORY36_INITIAL_PAN_COUNT,
  STORY36_INITIAL_PLATE_COUNT,
  STORY36_INITIAL_POT_COUNT,
  STORY36_INITIAL_WORLD_OFFSETS_DEV,
  STORY36_MOVEMENT_BOUNDS_DEV,
  STORY36_PLATE_RETURN_POLICY_DEV,
  STORY36_RECIPE_IDS,
  STORY36_RED_PROP_MARKER_ID,
  STORY36_RED_PROP_MARKER_LOCAL_DEV,
  STORY36_ROUND_DURATION_POLICY_SECONDS_DEV,
  STORY36_STATION_IDS,
  STORY36_VIEW_BOUNDS_DEV,
  getStory36CourseSpawnPose,
  type Story36GroupId
} from '../levels/Story36KitchenCourse';
import {
  STORY36_RAFT_MOTION_DEV_METADATA,
  Story36RaftMotion,
  getStory36RaftStationColliders,
  getStory36RaftStationPoses,
  type Story36RaftMotionSnapshot
} from '../levels/Story36RaftMotion';
import type {
  KitchenTrafficPoint,
  KitchenTrafficVehiclePose
} from '../levels/KitchenTrafficMotion';
import {
  STORY41_BELT_CYCLE_DEV,
  STORY41_BELT_REGIONS_DEV,
  STORY41_COLLISION_BOXES_DEV,
  STORY41_COURSE_ID,
  STORY41_COURSE_METADATA,
  STORY41_COURSE_TITLE_KO,
  STORY41_DOUBLE_SPAN_STATION_HALF_XZ_DEV,
  STORY41_EXTINGUISHER_STAND_DEV,
  STORY41_EXTINGUISHER_STAND_ID,
  STORY41_FIXED_CRATE_INGREDIENTS,
  STORY41_FLOOR_RECTS_DEV,
  STORY41_INITIAL_CONTAINER_IDS,
  STORY41_INITIAL_PLATE_COUNT,
  STORY41_INITIAL_POT_COUNT,
  STORY41_MOVEMENT_BOUNDS_DEV,
  STORY41_RECIPE_IDS,
  STORY41_ROUND_DURATION_SECONDS_OBSERVED,
  STORY41_SPAWN_POSES_DEV,
  STORY41_STATIONS_DEV,
  STORY41_STATION_IDS,
  STORY41_THROW_BOUNDS_DEV,
  STORY41_TRAFFIC_LANES_DEV,
  STORY41_VIEW_BOUNDS_DEV
} from '../levels/Story41KitchenCourse';
import {
  Story41IngredientSupply,
  type Story41SupplyItem
} from '../levels/Story41IngredientSupply';
import {
  STORY41_TRAFFIC_ACTOR_RADIUS_DEV,
  STORY41_TRAFFIC_IMPACT_POLICY_DEV,
  Story41StreetTrafficController,
  type Story41TrafficActorInput,
  type Story41TrafficImpact,
  type Story41TrafficSnapshot
} from '../levels/Story41StreetTrafficController';

const STORY35_EXTINGUISHER_STAND_ID_DEV = 's35_prep_north_counter_1';
const STORY35_EXTINGUISHER_STAND_LOCAL_XZ_DEV: readonly [number, number] = [-2.8, -1.4];
const STORY35_FLIGHT_PLATFORM_IDS: Readonly<Record<Story35RaftId, string>> = {
  fryer: 'story35_raft_fryer',
  prep: 'story35_raft_prep'
};
const STORY35_MOTION_MAX_SUBSTEP_SEC = 0.04;
const STORY36_FLIGHT_PLATFORM_IDS: Readonly<Record<Story36GroupId, string>> = {
  northKitchen: 'story36_group_northKitchen',
  southKitchen: 'story36_group_southKitchen',
  supplyPlatform: 'story36_group_supplyPlatform'
};
const STORY36_MOTION_MAX_SUBSTEP_SEC = 0.04;
const STORY41_WALK_FOOTPRINT_RADIUS_DEV = 0.16;
const STORY41_BELT_PICKUP_REACH_DEV = 1.65;
const STORY52_TRASH_REACH_DEV = 1.1;
const STORY52_TRASH_MIN_FACING_DOT_DEV = 0.94;

interface Story41ScenePort {
  setStory41CourseActive?: (active: boolean) => void;
  setStory41State?: (
    vehicles: KitchenTrafficVehiclePose[],
    items: readonly {
      id: string;
      ingredientId: string;
      x: number;
      y: number;
      z: number;
    }[],
    elapsedSeconds: number
  ) => void;
}
import type { StaticBoxXZ } from '../movement/MovementController';
import {
  CHEF_FALL_CONFIG_DEV,
  ChefFallState,
  type ChefFallSnapshot
} from '../movement/ChefFallState';
import {
  FLOOR_PICKUP_REACH_DEV,
  KitchenIngredientFlightManager,
  THROW_STATION_HIT_HALF_XZ_DEV,
  type FlightBoxObstacle,
  type FlightChefTarget,
  type FlightPlatformPose,
  type FloorSurfaceSample
} from '../movement/KitchenIngredientFlight';
import {
  BELLOWS_HOOK_STATION_ID,
  CAMPFIRE_STATION_ID,
  KITCHEN34_CAMPFIRE_COLLIDERS,
  KITCHEN34_CAMPFIRE_STATIONS,
  DLC_APPROACH_MIN_FACING_DOT,
  DLC_APPROACH_RADIUS,
  KITCHEN34_ALL_INTERACTIVE_STATIONS,
  KITCHEN34_INTERACTIVE_STATIONS,
  Kitchen34InteractiveScene,
  type DlcIngredientMountSummary,
  type DlcVesselMountSummary,
  type DlcInteractiveAnchorSummary,
  type Kitchen34MountSummary,
  type Kitchen34StationPlacement
} from './Kitchen34InteractiveScene';
import type {
  Kitchen34AudioEventListener,
  Kitchen34AudioEvent,
  Kitchen34AudioMaterial
} from './kitchen34-audio-events';
export type {
  Kitchen34AudioEventListener,
  Kitchen34AudioEvent,
  Kitchen34AudioMaterial
} from './kitchen34-audio-events';

export type Kitchen34CoursePresetId =
  | 'course_sashimi_sushi_steam'
  | 'course_salad_burger_fried'
  | 'course_pasta_burrito_pizza'
  | 'course_dumpling_pancake_cake'
  | 'course_all_34_freeplay'
  | 'course_dlc_blender_smoothie'
  | 'course_dlc_grill_skewer'
  | 'course_dlc_carnival_hotdog_drink'
  | 'course_dlc_summer_float'
  | 'course_dlc_campfire_smores'
  | 'course_dlc_rotating_pancakes'
  | 'course_dlc_kevin_shuttle'
  | 'course_surf_3_4_wave_beach'
  | 'course_dlc_hangry_horde_1_1_soup'
  | 'course_story_4_2_raft_kitchen'
  | 'course_story_4_3_conveyor_burger'
  | 'course_story_4_4_temple_fry'
  | 'course_story_4_5_sushi_kitchen'
  | 'course_story_4_6_mine_burger'
  | typeof STORY51_COURSE_ID
  | typeof STORY52_COURSE_ID
  | typeof HANGRY_HORDE12_COURSE_ID
  | typeof SURF_KEVIN1_COURSE_ID
  | typeof TUTORIAL_COURSE_ID
  | typeof STORY53_COURSE_ID
  | typeof STORY54_COURSE_ID
  | typeof STORY55_COURSE_ID
  | typeof STORY56_COURSE_ID
  | typeof STORY61_COURSE_ID
  | typeof STORY62_COURSE_ID
  | typeof STORY63_COURSE_ID
  | typeof STORY64_COURSE_ID
  | typeof STORY65_COURSE_ID
  | typeof STORY66_COURSE_ID
  | typeof KEVIN1_COURSE_ID
  | typeof KEVIN2_COURSE_ID
  | typeof KEVIN3_COURSE_ID
  | typeof KEVIN4_COURSE_ID
  | typeof KEVIN5_COURSE_ID
  | typeof KEVIN6_COURSE_ID
  | typeof KEVIN7_COURSE_ID
  | typeof KEVIN8_COURSE_ID
  | 'course_story_1_5_pasta'
  | 'course_story_1_1_sashimi'
  | 'course_story_1_2_sushi'
  | 'course_story_1_3_sushi_wash'
  | 'course_story_1_4_sushi_conveyors'
  | 'course_story_2_1_river_fry'
  | 'course_story_2_2_sky_pasta'
  | 'course_story_2_3_shuttle_pasta'
  | 'course_story_2_4_mine_burrito'
  | 'course_story_2_5_mine_burrito'
  | 'course_story_2_6_mine_burger'
  | 'course_story_3_1_castle_pizza'
  | 'course_story_3_2_castle_portal_burger'
  | 'course_story_3_3_castle_orbit_pizza'
  | 'course_story_3_4_castle_portal_burger'
  | 'course_story_3_5_river_raft_fried'
  | 'course_story_3_6_mine_kitchen'
  | 'course_story_4_1_traffic_sushi';

export interface Kitchen34CoursePreset {
  readonly id: Kitchen34CoursePresetId;
  readonly labelKo: string;
  readonly recipeIds: readonly string[];
  readonly crateIngredients: readonly string[];
  /** DLC courses only: replaces a station's initial container (e.g. a second cup on the prep counter). */
  readonly containerOverrides?: Readonly<
    Record<string, { readonly containerId: string; readonly kind: ContainerKind }>
  >;
  /** Adds the course-only campfire, wood supply and chopping block (Ch. 10.8, 14.4). */
  readonly campfireCourse?: boolean;
  /** Development course: rotating circular island + fixed south dock and yellow button. */
  readonly rotatingIslandCourse?: boolean;
  /** Development course: movable shuttle platform + opposing conveyors + north/south docks. */
  readonly shuttleCourse?: boolean;
  /** Story 1-5 development recreation candidate: fixed main gondola + oscillating prep bench + serving gondola. */
  readonly story15Course?: boolean;
  /** Story 1-1 development recreation candidate: static sashimi kitchen (2 islands, 4 plates, clean return). */
  readonly story11Course?: boolean;
  /** Story 1-2 development recreation candidate: waterside sushi kitchen (3 crates rice/fish/nori, clean return). */
  readonly story12Course?: boolean;
  /** Story 1-3 development recreation candidate: two-zone night sushi kitchen with sink wash loop. */
  readonly story13Course?: boolean;
  /** Story 1-4 development recreation candidate: dual fixed rings, floor conveyors, wash loop + extinguisher. */
  readonly story14Course?: boolean;
  /** Story 2-1 development recreation candidate: river kitchen with X/Z moving prep raft + fixed cook raft. */
  readonly story21Course?: boolean;
  /** Story 2-2 development recreation candidate: three sky gondolas (Z-moving prep basket + fixed serve/cook). */
  readonly story22Course?: boolean;
  /** Story 2-3 development recreation candidate: separated left/right sky kitchens + X-moving service shuttle. */
  readonly story23Course?: boolean;
  /** Story 2-4 development recreation candidate: two fixed mine ledges + lower bridge, burrito, wash return. */
  readonly story24Course?: boolean;
  /** Story 2-5 development recreation candidate: two fixed mine kitchens + connecting passage (gimmick pending). */
  readonly story25Course?: boolean;
  /** Story 2-6 development recreation candidate: rotating central turntable bar + fixed outer kitchen. */
  readonly story26Course?: boolean;
  /** Story 3-1 development recreation candidate: lower kitchen + stairs + elevated service bay. */
  readonly story31Course?: boolean;
  /** Story 3-2 development recreation candidate: 3 fixed castle islands, alternating bridges, north portals. */
  readonly story32Course?: boolean;
  /** Story 3-3 development recreation candidate: castle kitchen with two counter-rotating ingredient-crate rings. */
  readonly story33Course?: boolean;
  /** Story 3-4 development recreation candidate: three disconnected regions with two bidirectional portal pairs. */
  readonly story34Course?: boolean;
  /** Story 3-5 development recreation candidate: moving two-raft river kitchen (fryer passes north of prep). */
  readonly story35Course?: boolean;
  /** Story 3-6 development recreation candidate: mine shuttle, waterfall transition, river rafts, burrito. */
  readonly story36Course?: boolean;
  /** Surf 'n' Turf 3-4: four wave layouts, phase-2 belts into the trash, wind boards, maze (DEV). */
  readonly surf34Course?: boolean;
  /** Night of the Hangry Horde 1-1: soup kitchen with the button prep device (DEV layout/timing). */
  readonly hangryHorde11Course?: boolean;
  /**
   * Course-local recipes registered with the simulation (`extraRecipes`), e.g. the Hangry Horde 1-2
   * roasts. Validated by the simulation; never added to the global catalogs.
   */
  readonly extraRecipes?: readonly Recipe[];
  /** Story 4-2 development recreation candidate: two swamp rafts drifting apart/docked, rim belts into trash. */
  readonly story42Course?: boolean;
  /** Story 4-1 development recreation candidate: fixed street-edge sushi kitchens, two-lane traffic, raised supply belts. */
  readonly story41Course?: boolean;
  /** Story 4-3..4-6 and 5-1 development recreation candidates (shared course table). */
  readonly world4Course?: World4CourseKey;
}

/**
 * Story 4-3..4-6 (+ 5-1, which reuses the same table with its raft runtime): one course table
 * instead of per-course flag chains. Every value is course-data DEV.
 */
export type World4CourseKey =
  | 'story43'
  | 'story44'
  | 'story45'
  | 'story46'
  | 'story51'
  | 'story52'
  /** Night of the Hangry Horde 1-2 roast kitchen (fixed outer ring + inner prep/wash core). */
  | 'horde12'
  /** Surf 'n' Turf Kevin 1 pool kitchen (decks + moored central platform + dock bridges). */
  | 'surfKevin1'
  | TableCourseVisualKey;

const TABLE_COURSE_VISUAL_KEYS: ReadonlySet<World4CourseKey> = new Set<TableCourseVisualKey>([
  'tutorial',
  'story53',
  'story54',
  'story55',
  'story56',
  'story61',
  'story62',
  'story63',
  'story64',
  'story65',
  'story66',
  'kevin1',
  'kevin2',
  'kevin3',
  'kevin4',
  'kevin5',
  'kevin6',
  'kevin7',
  'kevin8'
]);

function isTableCourseVisualKey(key: World4CourseKey | null): key is TableCourseVisualKey {
  return key !== null && TABLE_COURSE_VISUAL_KEYS.has(key);
}

function getKevin5PlanarSpawnPose(actorId: string): IslandPlanarPose {
  const pose = getKevin5SpawnPose(actorId);
  return { x: pose.x, z: pose.z, yaw: pose.yaw };
}

/**
 * Story 5-2 order cycle: the shared arrival state seeds `initialCount` (2) ids from the front, so the
 * two tickets on screen at 03:58 [cheese, lettuce_tomato] come first, then the remaining observed
 * burgers (basic arrives next, matching 03:43). Arrival interval stays the shared DEV value.
 */
const STORY52_ORDER_CYCLE_RECIPE_IDS: readonly string[] = [
  ...STORY52_COURSE_INITIAL_ORDER_RECIPE_IDS,
  ...STORY52_RECIPE_IDS.filter((id) => !(STORY52_COURSE_INITIAL_ORDER_RECIPE_IDS as readonly string[]).includes(id))
];

function getStory52CoursePlanarSpawnPose(actorId: string): IslandPlanarPose {
  const pose = getStory52SpawnPose(actorId);
  return { x: pose.x, z: pose.z, yaw: pose.yaw };
}

interface World4BoundsXZ {
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
}

interface World4ViewBounds extends World4BoundsXZ {
  readonly minY: number;
  readonly maxY: number;
}

interface World4CourseSpec {
  readonly key: World4CourseKey;
  readonly courseId: string;
  readonly titleKo: string;
  /** Home placements (Story 4-4 banks move them through the sliding-counter runtime). */
  readonly stations: readonly Kitchen34StationPlacement[];
  /** Station + wall/chasm colliders at home. */
  readonly colliders: readonly StaticBoxXZ[];
  /** Point-on-floor test (banks, bridges, crossings); off-floor is the course hazard. */
  readonly isPointOnFloor: (x: number, z: number) => boolean;
  readonly spawnPose: (actorId: string) => IslandPlanarPose;
  readonly movementBounds: World4BoundsXZ;
  readonly throwBounds: World4BoundsXZ;
  readonly viewBounds: World4ViewBounds;
  readonly offFloorHazard: 'water' | 'abyss';
  readonly doubleSpanHalfXZ: Readonly<Record<string, readonly [number, number]>>;
  readonly summaryKo: string;
}

const WORLD4_NO_DOUBLE_SPAN: Readonly<Record<string, readonly [number, number]>> = {};

const WORLD4_COURSE_SPECS: Readonly<Record<World4CourseKey, World4CourseSpec>> = {
  story43: {
    key: 'story43',
    courseId: STORY43_COURSE_ID,
    titleKo: STORY43_COURSE_TITLE_KO,
    stations: STORY43_STATIONS,
    colliders: STORY43_COLLISION_BOXES_DEV,
    isPointOnFloor: isStory43CourseWalkable,
    spawnPose: getStory43CourseSpawnPose,
    movementBounds: STORY43_MOVEMENT_BOUNDS_DEV,
    throwBounds: STORY43_THROW_BOUNDS_DEV,
    viewBounds: STORY43_VIEW_BOUNDS_DEV,
    offFloorHazard: 'abyss',
    doubleSpanHalfXZ: STORY43_DOUBLE_SPAN_STATION_HALF_XZ_DEV,
    summaryKo: '좌/우 주방 + 북/남 컨베이어 다리(시계 방향 순환, 요리사·바닥 재료 운반) · 버거 3종 · 더러운 접시 반환→싱크 세척 + 소화기 · 치수/벨트속도 _DEV'
  },
  story44: {
    key: 'story44',
    courseId: STORY44_COURSE_ID,
    titleKo: STORY44_COURSE_TITLE_KO,
    stations: STORY44_STATIONS_DEV,
    colliders: STORY44_COLLISION_BOXES_DEV,
    isPointOnFloor: isStory44PointWalkable,
    spawnPose: getStory44CourseSpawnPose,
    movementBounds: STORY44_MOVEMENT_BOUNDS_DEV,
    throwBounds: STORY44_THROW_BOUNDS_DEV,
    viewBounds: STORY44_VIEW_BOUNDS_DEV,
    offFloorHazard: 'water',
    doubleSpanHalfXZ: STORY44_DOUBLE_SPAN_STATION_HALF_XZ_DEV,
    summaryKo: '좌/우 사원 섬 + 북/남 다리 · 외벽 2칸 작업대 묶음 남↔북 왕복 이동 · 치킨/감자/콤보 튀김 · 우측 반환→좌측 싱크 세척 · 주기/치수 _DEV'
  },
  story45: {
    key: 'story45',
    courseId: STORY45_COURSE_ID,
    titleKo: STORY45_COURSE_TITLE_KO,
    stations: STORY45_STATIONS_DEV,
    colliders: STORY45_COLLISION_BOXES_DEV,
    isPointOnFloor: isStory45CourseWalkable,
    spawnPose: getStory45CourseSpawnPose,
    movementBounds: STORY45_MOVEMENT_BOUNDS_DEV,
    throwBounds: STORY45_THROW_BOUNDS_DEV,
    viewBounds: STORY45_VIEW_BOUNDS_DEV,
    offFloorHazard: 'abyss',
    doubleSpanHalfXZ: WORLD4_NO_DOUBLE_SPAN,
    summaryKo: '단일 초밥 주방 · 북 김/쌀 · 남 오이/새우/생선 · 냄비 밥 + 도마 · 사시미/초밥 4종 · 동측 반환→싱크 세척 · 배치/역할 _DEV'
  },
  story46: {
    key: 'story46',
    courseId: STORY46_COURSE_ID,
    titleKo: STORY46_COURSE_TITLE_KO,
    stations: STORY46_STATIONS_DEV,
    colliders: STORY46_COLLISION_BOXES_DEV,
    isPointOnFloor: isStory46CourseWalkable,
    spawnPose: getStory46CourseSpawnPose,
    movementBounds: STORY46_MOVEMENT_BOUNDS_DEV,
    throwBounds: STORY46_THROW_BOUNDS_DEV,
    viewBounds: STORY46_VIEW_BOUNDS_DEV,
    offFloorHazard: 'abyss',
    doubleSpanHalfXZ: WORLD4_NO_DOUBLE_SPAN,
    summaryKo: '서/동 광산 작업대 + 중앙 수로를 건너는 북/남 고정 돌다리 · 버거 4종 · 서측 반환→싱크 세척 · 다리 이동은 미관찰(고정) · 치수 _DEV'
  },
  story51: {
    key: 'story51',
    courseId: STORY51_COURSE_ID,
    titleKo: STORY51_COURSE_TITLE_KO,
    // Home placements with the raft docked right; the live list comes from `Story51RaftRuntime`.
    stations: STORY51_STATIONS_DEV,
    colliders: STORY51_COLLISION_BOXES_DEV,
    isPointOnFloor: isStory51CourseWalkable,
    spawnPose: getStory51CourseSpawnPose,
    movementBounds: STORY51_MOVEMENT_BOUNDS_DEV,
    throwBounds: STORY51_THROW_BOUNDS_DEV,
    viewBounds: STORY51_VIEW_BOUNDS_DEV,
    offFloorHazard: 'water',
    doubleSpanHalfXZ: STORY51_DOUBLE_SPAN_STATION_HALF_XZ_DEV,
    summaryKo: '좌/우 고정 둑 + 운하 뗏목 1척(X축만 이동, 시작 우측 접안) · 뗏목 조이스틱 앞에서 상호작용으로 조종 잡기/놓기 → 이동 입력이 뗏목을 움직임 · 접안 때만 둑↔뗏목 건너감 · 초밥 3종 + 버거 · 우측 반환→싱크 세척 + 소화기 · 속도/조작 방식/치수 _DEV'
  },
  story52: {
    key: 'story52',
    courseId: STORY52_COURSE_ID,
    titleKo: STORY52_COURSE_TITLE_KO,
    stations: STORY52_STATIONS_DEV,
    colliders: STORY52_COLLISION_BOXES_DEV,
    isPointOnFloor: isStory52CourseWalkable,
    spawnPose: getStory52CoursePlanarSpawnPose,
    movementBounds: STORY52_MOVEMENT_BOUNDS_DEV,
    throwBounds: STORY52_THROW_BOUNDS_DEV,
    viewBounds: STORY52_VIEW_BOUNDS_DEV,
    offFloorHazard: 'abyss',
    doubleSpanHalfXZ: STORY52_DOUBLE_SPAN_STATION_HALF_XZ_DEV,
    summaryKo: '열기구 바구니 주방 · 중앙 5재료 상자 + 버너 구덩이(통과 불가) · 팬 화구 3 · 소고기 팬 조리 버거 4종(첫 주문 치즈·양상추토마토) · 서쪽 2칸 배식 해치 → 동쪽 반환 → 중앙 싱크 세척 + 소화기 · 화염 런타임은 별도 워커(미연결) · 치수 _DEV'
  },
  horde12: {
    key: 'horde12',
    courseId: HANGRY_HORDE12_COURSE_ID,
    titleKo: HANGRY_HORDE12_COURSE_TITLE_KO,
    stations: HANGRY_HORDE12_STATIONS_DEV,
    colliders: HANGRY_HORDE12_COLLISION_BOXES_DEV,
    isPointOnFloor: isHangryHorde12CourseWalkable,
    spawnPose: getHangryHorde12CourseSpawnPose,
    movementBounds: HANGRY_HORDE12_MOVEMENT_BOUNDS_DEV,
    throwBounds: HANGRY_HORDE12_THROW_BOUNDS_DEV,
    viewBounds: HANGRY_HORDE12_VIEW_BOUNDS_DEV,
    offFloorHazard: 'abyss',
    doubleSpanHalfXZ: WORLD4_NO_DOUBLE_SPAN,
    summaryKo: '바깥 고리: 닭고기·감자(서)/고기·당근(동) 상자 + 북쪽 오븐 2 + 남쪽 접시·배식·반환 + 폐기 · 안쪽 핵: 도마 2·싱크·석탄 화덕 작업대 + 양 끝이 열린 전달대 2열 · 로스트 2종(썰기→접시 조합→오븐 굽기) · 석탄 운반 미구현 · 치수 _DEV'
  },
  surfKevin1: {
    key: 'surfKevin1',
    courseId: SURF_KEVIN1_COURSE_ID,
    titleKo: SURF_KEVIN1_COURSE_TITLE_KO,
    stations: SURF_KEVIN1_STATIONS_DEV,
    colliders: SURF_KEVIN1_COLLISION_BOXES_DEV,
    isPointOnFloor: isSurfKevin1CourseWalkable,
    spawnPose: getSurfKevin1CourseSpawnPose,
    movementBounds: SURF_KEVIN1_MOVEMENT_BOUNDS_DEV,
    throwBounds: SURF_KEVIN1_THROW_BOUNDS_DEV,
    viewBounds: SURF_KEVIN1_VIEW_BOUNDS_DEV,
    offFloorHazard: 'water',
    doubleSpanHalfXZ: WORLD4_NO_DOUBLE_SPAN,
    summaryKo: '북쪽 갑판: 찜기 2·배식·접시·반환·밀가루 · 남쪽 갑판: 믹서 2·폐기·당근/소고기/생선 · 수영장 가운데 발판(서 싱크·중앙 전달대 2·동 도마 2)은 고정 정박 + 넓은 부두 다리 4개 · 만두 2종 + 생선찜 · 발판 이동 미측정 · 치수 _DEV'
  },
  tutorial: {
    key: 'tutorial',
    courseId: TUTORIAL_COURSE_ID,
    titleKo: TUTORIAL_COURSE_TITLE_KO,
    stations: TUTORIAL_STATIONS_DEV,
    colliders: TUTORIAL_COLLISION_BOXES_DEV,
    isPointOnFloor: isTutorialCourseWalkable,
    spawnPose: getTutorialCourseSpawnPose,
    movementBounds: TUTORIAL_MOVEMENT_BOUNDS_DEV,
    throwBounds: TUTORIAL_THROW_BOUNDS_DEV,
    viewBounds: TUTORIAL_VIEW_BOUNDS_DEV,
    offFloorHazard: 'abyss',
    doubleSpanHalfXZ: WORLD4_NO_DOUBLE_SPAN,
    summaryKo: '양파 왕의 성 튜토리얼 주방 · 양상추/토마토 샐러드 · 썰기→접시 조합→배식→설거지 입문 · 치수 _DEV'
  },
  story53: {
    key: 'story53',
    courseId: STORY53_COURSE_ID,
    titleKo: STORY53_COURSE_TITLE_KO,
    stations: STORY53_STATIONS_DEV,
    colliders: STORY53_COLLISION_BOXES_DEV,
    isPointOnFloor: isStory53CourseWalkable,
    spawnPose: getStory53CourseSpawnPose,
    movementBounds: STORY53_MOVEMENT_BOUNDS_DEV,
    throwBounds: STORY53_THROW_BOUNDS_DEV,
    viewBounds: STORY53_VIEW_BOUNDS_DEV,
    offFloorHazard: 'abyss',
    doubleSpanHalfXZ: WORLD4_NO_DOUBLE_SPAN,
    summaryKo: '증기 만두 주방 · 서쪽 반죽·손질 + 동쪽 대나무 찜기·배식 · 목재 통로 2개 연결 · 만두 3종 + 생선찜 · 치수 _DEV'
  },
  story54: {
    key: 'story54',
    courseId: STORY54_COURSE_ID,
    titleKo: STORY54_COURSE_TITLE_KO,
    stations: STORY54_STATIONS_DEV,
    colliders: STORY54_COLLISION_BOXES_DEV,
    isPointOnFloor: isStory54CourseWalkable,
    spawnPose: getStory54CourseSpawnPose,
    movementBounds: STORY54_MOVEMENT_BOUNDS_DEV,
    throwBounds: STORY54_THROW_BOUNDS_DEV,
    viewBounds: STORY54_VIEW_BOUNDS_DEV,
    offFloorHazard: 'abyss',
    doubleSpanHalfXZ: WORLD4_NO_DOUBLE_SPAN,
    summaryKo: '팬케이크 주방 · 북쪽 반죽·초콜릿 손질 + 남쪽 프라이팬 화구 3·배식 · 기본/초콜릿 팬케이크 · 치수 _DEV'
  },
  story55: {
    key: 'story55',
    courseId: STORY55_COURSE_ID,
    titleKo: STORY55_COURSE_TITLE_KO,
    stations: STORY55_STATIONS_DEV,
    colliders: STORY55_COLLISION_BOXES_DEV,
    isPointOnFloor: isStory55CourseWalkable,
    spawnPose: getStory55CourseSpawnPose,
    movementBounds: STORY55_MOVEMENT_BOUNDS_DEV,
    throwBounds: STORY55_THROW_BOUNDS_DEV,
    viewBounds: STORY55_VIEW_BOUNDS_DEV,
    offFloorHazard: STORY55_OFF_FLOOR_HAZARD,
    doubleSpanHalfXZ: WORLD4_NO_DOUBLE_SPAN,
    summaryKo: '파스타 & 초밥 늪지 주방 · 서쪽 냄비·손질 + 동쪽 프라이팬·배식 · 다리 2개 연결 · 파스타 3종 + 초밥 2종 · 치수 _DEV'
  },
  story56: {
    key: 'story56',
    courseId: STORY56_COURSE_ID,
    titleKo: STORY56_COURSE_TITLE_KO,
    stations: STORY56_STATIONS_DEV,
    colliders: STORY56_COLLISION_BOXES_DEV,
    isPointOnFloor: isStory56CourseWalkable,
    spawnPose: getStory56CourseSpawnPose,
    movementBounds: STORY56_MOVEMENT_BOUNDS_DEV,
    throwBounds: STORY56_THROW_BOUNDS_DEV,
    viewBounds: STORY56_VIEW_BOUNDS_DEV,
    offFloorHazard: 'abyss',
    doubleSpanHalfXZ: WORLD4_NO_DOUBLE_SPAN,
    summaryKo: '월드 5 종합 주방 · 서쪽 피자 오븐 2 + 동쪽 부리토 냄비·팬 · 피자 3종 + 부리토 2종 · 치수 _DEV'
  },
  story61: {
    key: 'story61',
    courseId: STORY61_COURSE_ID,
    titleKo: STORY61_COURSE_TITLE_KO,
    stations: STORY61_STATIONS_DEV,
    colliders: STORY61_COLLISION_BOXES_DEV,
    isPointOnFloor: isStory61CourseWalkable,
    spawnPose: getStory61CourseSpawnPose,
    movementBounds: STORY61_MOVEMENT_BOUNDS_DEV,
    throwBounds: STORY61_THROW_BOUNDS_DEV,
    viewBounds: STORY61_VIEW_BOUNDS_DEV,
    offFloorHazard: 'abyss',
    doubleSpanHalfXZ: WORLD4_NO_DOUBLE_SPAN,
    summaryKo: '케이크 베이커리 · 하단 반죽·손질 + 상단 오븐 2 · 꿀/초콜릿/당근 케이크 3종 · 치수 _DEV'
  },
  story62: {
    key: 'story62',
    courseId: STORY62_COURSE_ID,
    titleKo: STORY62_COURSE_TITLE_KO,
    stations: STORY62_STATIONS_DEV,
    colliders: STORY62_COLLISION_BOXES_DEV,
    isPointOnFloor: isStory62CourseWalkable,
    spawnPose: getStory62CourseSpawnPose,
    movementBounds: STORY62_MOVEMENT_BOUNDS_DEV,
    throwBounds: STORY62_THROW_BOUNDS_DEV,
    viewBounds: STORY62_VIEW_BOUNDS_DEV,
    offFloorHazard: 'abyss',
    doubleSpanHalfXZ: WORLD4_NO_DOUBLE_SPAN,
    summaryKo: '케이크 & 팬케이크 주방 · 믹서 2 + 오븐 2 + 팬 화구 2 · 케이크 2종 + 팬케이크 2종 · 치수 _DEV'
  },
  story63: {
    key: 'story63',
    courseId: STORY63_COURSE_ID,
    titleKo: STORY63_COURSE_TITLE_KO,
    stations: STORY63_STATIONS_DEV,
    colliders: STORY63_COLLISION_BOXES_DEV,
    isPointOnFloor: isStory63CourseWalkable,
    spawnPose: getStory63CourseSpawnPose,
    movementBounds: STORY63_MOVEMENT_BOUNDS_DEV,
    throwBounds: STORY63_THROW_BOUNDS_DEV,
    viewBounds: STORY63_VIEW_BOUNDS_DEV,
    offFloorHazard: 'abyss',
    doubleSpanHalfXZ: WORLD4_NO_DOUBLE_SPAN,
    summaryKo: '마법성 버거 & 파스타 주방 · 냄비 2 + 팬 2 + 중앙 손질 섬 · 버거 2종 + 파스타 2종 · 치수 _DEV'
  },
  story64: {
    key: 'story64',
    courseId: STORY64_COURSE_ID,
    titleKo: STORY64_COURSE_TITLE_KO,
    stations: STORY64_STATIONS_DEV,
    colliders: STORY64_COLLISION_BOXES_DEV,
    isPointOnFloor: isStory64CourseWalkable,
    spawnPose: getStory64CourseSpawnPose,
    movementBounds: STORY64_MOVEMENT_BOUNDS_DEV,
    throwBounds: STORY64_THROW_BOUNDS_DEV,
    viewBounds: STORY64_VIEW_BOUNDS_DEV,
    offFloorHazard: 'abyss',
    doubleSpanHalfXZ: WORLD4_NO_DOUBLE_SPAN,
    summaryKo: '만두 & 피자 마법 주방 · 두 플랫폼 + 돌다리 2개 · 찜기 2 + 오븐 2 · 만두 2종 + 피자 2종 · 치수 _DEV'
  },
  story65: {
    key: 'story65',
    courseId: STORY65_COURSE_ID,
    titleKo: STORY65_COURSE_TITLE_KO,
    stations: STORY65_STATIONS_DEV,
    colliders: STORY65_COLLISION_BOXES_DEV,
    isPointOnFloor: isStory65CourseWalkable,
    spawnPose: getStory65CourseSpawnPose,
    movementBounds: STORY65_MOVEMENT_BOUNDS_DEV,
    throwBounds: STORY65_THROW_BOUNDS_DEV,
    viewBounds: STORY65_VIEW_BOUNDS_DEV,
    offFloorHazard: 'abyss',
    doubleSpanHalfXZ: WORLD4_NO_DOUBLE_SPAN,
    summaryKo: '부리토 & 케이크 마법 회랑 · 냄비 1 + 팬 2 + 믹서 2 + 오븐 2 · 부리토 2종 + 케이크 2종 · 치수 _DEV'
  },
  story66: {
    key: 'story66',
    courseId: STORY66_COURSE_ID,
    titleKo: STORY66_COURSE_TITLE_KO,
    stations: STORY66_STATIONS_DEV,
    colliders: STORY66_COLLISION_BOXES_DEV,
    isPointOnFloor: isStory66CourseWalkable,
    spawnPose: getStory66CourseSpawnPose,
    movementBounds: STORY66_MOVEMENT_BOUNDS_DEV,
    throwBounds: STORY66_THROW_BOUNDS_DEV,
    viewBounds: STORY66_VIEW_BOUNDS_DEV,
    offFloorHazard: 'abyss',
    doubleSpanHalfXZ: WORLD4_NO_DOUBLE_SPAN,
    summaryKo: '언브레드 최종 결전 주방 · 버거/피자/파스타/팬케이크/케이크 5종 종합 코스 · 치수 _DEV'
  },
  kevin1: {
    key: 'kevin1',
    courseId: KEVIN1_COURSE_ID,
    titleKo: KEVIN1_COURSE_TITLE_KO,
    stations: KEVIN1_STATIONS_DEV,
    colliders: KEVIN1_COLLISION_BOXES_DEV,
    isPointOnFloor: isKevin1CourseWalkable,
    spawnPose: getKevin1CourseSpawnPose,
    movementBounds: KEVIN1_MOVEMENT_BOUNDS_DEV,
    throwBounds: KEVIN1_THROW_BOUNDS_DEV,
    viewBounds: KEVIN1_VIEW_BOUNDS_DEV,
    offFloorHazard: 'abyss',
    doubleSpanHalfXZ: WORLD4_NO_DOUBLE_SPAN,
    summaryKo: 'Kevin 1 고속 사시미 & 초밥 주방 · 냄비 2 + 도마 3 · 사시미 2종 + 초밥 3종 · 치수 _DEV'
  },
  kevin2: {
    key: 'kevin2',
    courseId: KEVIN2_COURSE_ID,
    titleKo: KEVIN2_COURSE_TITLE_KO,
    stations: KEVIN2_STATIONS_DEV,
    colliders: KEVIN2_COLLISION_BOXES_DEV,
    isPointOnFloor: isKevin2CourseWalkable,
    spawnPose: getKevin2CourseSpawnPose,
    movementBounds: KEVIN2_MOVEMENT_BOUNDS_DEV,
    throwBounds: KEVIN2_THROW_BOUNDS_DEV,
    viewBounds: KEVIN2_VIEW_BOUNDS_DEV,
    offFloorHazard: 'abyss',
    doubleSpanHalfXZ: WORLD4_NO_DOUBLE_SPAN,
    summaryKo: 'Kevin 2 버거 & 튀김 보너스 주방 · 팬 2 + 튀김기 2 + 플랫폼 2 · 버거 2종 + 튀김 3종 · 치수 _DEV'
  },
  kevin3: {
    key: 'kevin3',
    courseId: KEVIN3_COURSE_ID,
    titleKo: KEVIN3_COURSE_TITLE_KO,
    stations: KEVIN3_STATIONS_DEV,
    colliders: KEVIN3_COLLISION_BOXES_DEV,
    isPointOnFloor: isKevin3CourseWalkable,
    spawnPose: getKevin3CourseSpawnPose,
    movementBounds: KEVIN3_MOVEMENT_BOUNDS_DEV,
    throwBounds: KEVIN3_THROW_BOUNDS_DEV,
    viewBounds: KEVIN3_VIEW_BOUNDS_DEV,
    offFloorHazard: 'abyss',
    doubleSpanHalfXZ: WORLD4_NO_DOUBLE_SPAN,
    summaryKo: 'Kevin 3 파스타 & 피자 특급 주방 · 오븐 2 + 냄비 2 + 팬 2 · 파스타 2종 + 피자 2종 · 치수 _DEV'
  },
  kevin4: {
    key: 'kevin4',
    courseId: KEVIN4_COURSE_ID,
    titleKo: KEVIN4_COURSE_TITLE_KO,
    stations: KEVIN4_STATIONS_DEV,
    colliders: KEVIN4_COLLISION_BOXES_DEV,
    isPointOnFloor: isKevin4CourseWalkable,
    spawnPose: getKevin4CourseSpawnPose,
    movementBounds: KEVIN4_MOVEMENT_BOUNDS_DEV,
    throwBounds: KEVIN4_THROW_BOUNDS_DEV,
    viewBounds: KEVIN4_VIEW_BOUNDS_DEV,
    offFloorHazard: 'abyss',
    doubleSpanHalfXZ: WORLD4_NO_DOUBLE_SPAN,
    summaryKo: 'Kevin 4 광산 부리토 & 팬케이크 주방 · 믹서 2 + 냄비 1 + 팬 2 · 부리토 3종 + 팬케이크 2종 · 치수 _DEV'
  },
  kevin5: {
    key: 'kevin5',
    courseId: KEVIN5_COURSE_ID,
    titleKo: KEVIN5_COURSE_TITLE_KO,
    stations: KEVIN5_STATIONS_DEV,
    colliders: KEVIN5_STATIC_COLLIDERS_DEV,
    isPointOnFloor: isKevin5CourseWalkable,
    spawnPose: getKevin5PlanarSpawnPose,
    movementBounds: KEVIN5_MOVEMENT_BOUNDS_DEV,
    throwBounds: KEVIN5_THROW_BOUNDS_DEV,
    viewBounds: KEVIN5_VIEW_BOUNDS_DEV,
    offFloorHazard: 'abyss',
    doubleSpanHalfXZ: WORLD4_NO_DOUBLE_SPAN,
    summaryKo: 'Kevin 5 도로주방 · 중앙 횡단보도 + 좌/우 식당 · 믹서 2 + 찜기 2 · 만두 3종 + 생선찜 · 치수 _DEV'
  },
  kevin6: {
    key: 'kevin6',
    courseId: KEVIN6_COURSE_ID,
    titleKo: KEVIN6_COURSE_TITLE_KO,
    stations: KEVIN6_STATIONS_DEV,
    colliders: KEVIN6_COLLISION_BOXES_DEV,
    isPointOnFloor: isKevin6CourseWalkable,
    spawnPose: getKevin6CourseSpawnPose,
    movementBounds: KEVIN6_MOVEMENT_BOUNDS_DEV,
    throwBounds: KEVIN6_THROW_BOUNDS_DEV,
    viewBounds: KEVIN6_VIEW_BOUNDS_DEV,
    offFloorHazard: 'abyss',
    doubleSpanHalfXZ: WORLD4_NO_DOUBLE_SPAN,
    summaryKo: 'Kevin 6 케이크 & 딤섬 보너스 주방 · 믹서 2 + 오븐 2 + 찜기 2 · 케이크 2종 + 만두 2종 · 치수 _DEV'
  },
  kevin7: {
    key: 'kevin7',
    courseId: KEVIN7_COURSE_ID,
    titleKo: KEVIN7_COURSE_TITLE_KO,
    stations: KEVIN7_STATIONS_DEV,
    colliders: KEVIN7_COLLISION_BOXES_DEV,
    isPointOnFloor: isKevin7CourseWalkable,
    spawnPose: getKevin7CourseSpawnPose,
    movementBounds: KEVIN7_MOVEMENT_BOUNDS_DEV,
    throwBounds: KEVIN7_THROW_BOUNDS_DEV,
    viewBounds: KEVIN7_VIEW_BOUNDS_DEV,
    offFloorHazard: 'abyss',
    doubleSpanHalfXZ: WORLD4_NO_DOUBLE_SPAN,
    summaryKo: 'Kevin 7 샐러드 & 치즈버거 급행 주방 · 팬 2 + 튀김기 2 · 샐러드 + 버거 2종 + 콤보 튀김 · 치수 _DEV'
  },
  kevin8: {
    key: 'kevin8',
    courseId: KEVIN8_COURSE_ID,
    titleKo: KEVIN8_COURSE_TITLE_KO,
    stations: KEVIN8_STATIONS_DEV,
    colliders: KEVIN8_COLLISION_BOXES_DEV,
    isPointOnFloor: isKevin8CourseWalkable,
    spawnPose: getKevin8CourseSpawnPose,
    movementBounds: KEVIN8_MOVEMENT_BOUNDS_DEV,
    throwBounds: KEVIN8_THROW_BOUNDS_DEV,
    viewBounds: KEVIN8_VIEW_BOUNDS_DEV,
    offFloorHazard: 'abyss',
    doubleSpanHalfXZ: WORLD4_NO_DOUBLE_SPAN,
    summaryKo: 'Kevin 8 그랜드 챌린지 주방 · 초밥/해산물 파스타/닭고기 피자/초콜릿 케이크 4종 종합 · 치수 _DEV'
  }
};

export interface Kitchen34World4Snapshot {
  readonly active: true;
  readonly key: World4CourseKey;
  readonly courseId: string;
  readonly titleKo: string;
  /** Story 4-3 belt travel per segment (scene scrolling); empty for other courses. */
  readonly beltTravel: Readonly<Record<string, number>>;
  /** Story 4-4 bank offsets along Z; null for other courses. */
  readonly bankOffsetsZ: Readonly<Record<Story44SlidingBankId, number>> | null;
  /** Story 5-1 canal raft (offset, dock, steering chef); null for other courses. */
  readonly story51Raft: Story51RaftSnapshot | null;
  readonly simSeconds: number;
}

/**
 * Scene hooks for Story 4-3..4-6, owned by the scene worker (Copilot). Called through this port so
 * the controller follows the agreed names; the contract is recorded in the stage36 closeout report.
 */
interface World4ScenePort {
  setStory43CourseActive?: (active: boolean) => void;
  setStory43BeltTravel?: (travel: Readonly<Record<string, number>>) => void;
  setStory44CourseActive?: (active: boolean) => void;
  setStory44BankOffsets?: (offsetsZ: Readonly<Record<Story44SlidingBankId, number>>) => void;
  setStory45CourseActive?: (active: boolean) => void;
  setStory46CourseActive?: (active: boolean) => void;
  setStory46AtmosphereTime?: (simulationSeconds: number) => void;
  setStory51CourseActive?: (active: boolean) => void;
  setStory51RaftSnapshot?: (snapshot: Story51RaftSnapshot) => void;
  setStory52CourseActive?: (active: boolean) => void;
  setHangryHorde12CourseActive?: (active: boolean) => void;
  setHangryHorde12AtmosphereTime?: (simulationSeconds: number) => void;
  setSurfKevin1CourseActive?: (active: boolean) => void;
  setSurfKevin1AtmosphereTime?: (simulationSeconds: number) => void;
  setTableCourseActive?: (activeKey: TableCourseVisualKey | null) => void;
  setTableCourseAtmosphereTime?: (key: TableCourseVisualKey, simulationSeconds: number) => void;
  setStory52FireSnapshot?: (snapshot: Story52FireSnapshot, dtSec?: number) => void;
  /** True while the scene actually draws floor fire; false (or missing) → floor fire never blocks. */
  isStory52FireVisible?: () => boolean;
}

export interface Kitchen34CampfireSnapshot {
  readonly stationId: string;
  /** Campfire fuel ledger (M-DLC-02 development values). Separate from the grill/bellows heat source. */
  readonly fuel: FuelState;
  readonly heatRate: number;
  /** Wood the chef carries; never part of the food tree. */
  readonly wood: WoodSupplySnapshot;
  readonly recentEvents: readonly HeatSourceEvent[];
}

const DLC_CANDIDATE_ID_SET = new Set(DLC_RECIPE_CANDIDATES.map((c) => c.id));
const PREP_COUNTER_CUP_OVERRIDE = {
  k34_counter_prep: { containerId: 'cup_2', kind: 'cup' }
} as const;

export const KITCHEN34_COURSE_PRESETS: Readonly<Record<Kitchen34CoursePresetId, Kitchen34CoursePreset>> = {
  course_sashimi_sushi_steam: {
    id: 'course_sashimi_sushi_steam',
    labelKo: '사시미 · 초밥 · 생선찜 (J1·J2)',
    recipeIds: [
      'base.sashimi.fish',
      'base.sashimi.shrimp',
      'base.sushi.fish',
      'base.sushi.cucumber',
      'base.sushi.mixed',
      'base.steam.fish'
    ],
    crateIngredients: ['fish', 'shrimp', 'rice', 'nori', 'cucumber', 'lettuce']
  },
  course_salad_burger_fried: {
    id: 'course_salad_burger_fried',
    labelKo: '샐러드 · 버거 · 튀김',
    recipeIds: [
      'base.salad.lettuce',
      'base.salad.tomato',
      'base.salad.cucumber',
      'base.burger.basic',
      'base.burger.cheese',
      'base.burger.cheese_lettuce',
      'base.burger.lettuce_tomato',
      'base.fried.potato',
      'base.fried.chicken',
      'base.fried.combo'
    ],
    crateIngredients: ['lettuce', 'tomato', 'cucumber', 'beef', 'burger_bun', 'cheese']
  },
  course_pasta_burrito_pizza: {
    id: 'course_pasta_burrito_pizza',
    labelKo: '파스타 · 부리토 · 피자',
    recipeIds: [
      'base.pasta.tomato',
      'base.pasta.beef',
      'base.pasta.mushroom',
      'base.pasta.seafood',
      'base.burrito.beef',
      'base.burrito.chicken',
      'base.burrito.mushroom',
      'base.pizza.cheese',
      'base.pizza.pepperoni',
      'base.pizza.chicken'
    ],
    crateIngredients: ['pasta', 'tomato', 'beef', 'tortilla', 'rice', 'pizza_dough']
  },
  course_dumpling_pancake_cake: {
    id: 'course_dumpling_pancake_cake',
    labelKo: '만두 · 팬케이크 · 케이크 (J3)',
    recipeIds: [
      'base.dumpling.beef',
      'base.dumpling.carrot',
      'base.dumpling.shrimp',
      'base.pancake.plain',
      'base.pancake.chocolate',
      'base.cake.honey',
      'base.cake.chocolate',
      'base.cake.carrot'
    ],
    crateIngredients: ['flour', 'egg', 'honey', 'chocolate', 'carrot', 'beef']
  },
  course_all_34_freeplay: {
    id: 'course_all_34_freeplay',
    labelKo: '본편 34종 전수 자유 조리 (J4·J5)',
    recipeIds: buildBaseCatalog().map((r) => r.id),
    crateIngredients: ['fish', 'rice', 'nori', 'lettuce', 'tomato', 'beef']
  },
  // W-Stage 5 DLC courses: catalog candidates only (needs_measurement), development-playable timings.
  course_dlc_blender_smoothie: {
    id: 'course_dlc_blender_smoothie',
    labelKo: 'DLC 블렌더 · 스무디 5종 (Surf)',
    recipeIds: [
      'surf.smoothie.strawberry',
      'surf.smoothie.banana',
      'surf.smoothie.watermelon',
      'surf.smoothie.banana_pineapple',
      'surf.smoothie.tropical'
    ],
    crateIngredients: ['strawberry', 'banana', 'watermelon', 'pineapple', 'banana', 'strawberry'],
    containerOverrides: PREP_COUNTER_CUP_OVERRIDE
  },
  course_dlc_grill_skewer: {
    id: 'course_dlc_grill_skewer',
    labelKo: 'DLC 그릴 · 꼬치 4종 (Surf)',
    recipeIds: [
      'surf.skewer.pineapple_mushroom_tomato',
      'surf.skewer.pineapple_mushroom_beef',
      'surf.skewer.tomato_chicken_beef',
      'surf.skewer.tomato_chicken'
    ],
    crateIngredients: ['pineapple', 'mushroom', 'tomato', 'beef', 'chicken', 'pineapple']
  },
  course_dlc_carnival_hotdog_drink: {
    id: 'course_dlc_carnival_hotdog_drink',
    labelKo: 'DLC 소스·음료 기계 · 핫도그 4종 + 음료 3색 (Carnival)',
    recipeIds: [
      'carnival.hotdog.plain',
      'carnival.hotdog.ketchup',
      'carnival.hotdog.mustard',
      'carnival.hotdog.ketchup_mustard',
      'carnival.drink.soda_red',
      'carnival.drink.soda_yellow',
      'carnival.drink.soda_green'
    ],
    crateIngredients: ['hotdog_bun', 'sausage', 'hotdog_bun', 'sausage', 'hotdog_bun', 'sausage'],
    containerOverrides: PREP_COUNTER_CUP_OVERRIDE
  },
  course_dlc_summer_float: {
    id: 'course_dlc_summer_float',
    labelKo: 'DLC 블렌더+음료 기계 · 아이스크림 플로트 4종 (Summer)',
    recipeIds: [
      'summer.float.vanilla_orange',
      'summer.float.vanilla_cherry',
      'summer.float.chocolate_orange',
      'summer.float.chocolate_cherry'
    ],
    crateIngredients: ['ice', 'milk', 'vanilla', 'chocolate', 'ice', 'milk'],
    containerOverrides: PREP_COUNTER_CUP_OVERRIDE
  },
  course_dlc_campfire_smores: {
    id: 'course_dlc_campfire_smores',
    labelKo: 'DLC 모닥불 · 스모어 2종 (Campfire · 장작 손질→연료)',
    recipeIds: ['campfire.smores.chocolate', 'campfire.smores.banana'],
    crateIngredients: ['graham_cracker', 'marshmallow', 'chocolate', 'banana', 'graham_cracker', 'marshmallow'],
    campfireCourse: true
  },
  course_dlc_rotating_pancakes: {
    id: 'course_dlc_rotating_pancakes',
    labelKo: '회전섬 팬케이크 · 개발 코스',
    recipeIds: ['base.pancake.plain', 'base.pancake.chocolate'],
    crateIngredients: ['flour', 'egg', 'chocolate', 'flour', 'egg', 'chocolate'],
    rotatingIslandCourse: true
  },
  course_dlc_kevin_shuttle: {
    id: 'course_dlc_kevin_shuttle',
    labelKo: '이동 발판 만두 · 개발 코스',
    recipeIds: ['base.dumpling.beef', 'base.dumpling.carrot', 'base.steam.fish'],
    crateIngredients: ['flour', 'carrot', 'beef', 'fish', 'flour', 'carrot'],
    shuttleCourse: true
  },
  course_story_1_5_pasta: {
    id: STORY15_COURSE_ID,
    labelKo: '스토리 1-5 · 곤돌라 파스타',
    recipeIds: ['base.pasta.tomato'],
    crateIngredients: ['tomato', 'pasta', 'tomato', 'pasta', 'tomato', 'pasta'],
    story15Course: true
  },
  course_story_1_1_sashimi: {
    id: STORY11_COURSE_ID,
    labelKo: '스토리 1-1 · 사시미 주방',
    recipeIds: ['base.sashimi.fish', 'base.sashimi.shrimp'],
    crateIngredients: ['fish', 'shrimp', 'fish', 'shrimp', 'fish', 'shrimp'],
    story11Course: true
  },
  course_story_1_2_sushi: {
    id: STORY12_COURSE_ID,
    labelKo: '스토리 1-2 · 물가의 초밥 주방',
    recipeIds: ['base.sushi.fish'],
    crateIngredients: ['rice', 'fish', 'nori', 'rice', 'fish', 'nori'],
    story12Course: true
  },
  course_story_1_3_sushi_wash: {
    id: STORY13_COURSE_ID,
    labelKo: '스토리 1-3 · 두 구역의 초밥 주방',
    recipeIds: [...STORY13_RECIPE_IDS],
    crateIngredients: ['rice', 'shrimp', 'nori', 'cucumber', 'rice', 'shrimp'],
    story13Course: true
  },
  course_story_1_4_sushi_conveyors: {
    id: STORY14_COURSE_ID,
    labelKo: '스토리 1-4 · 컨베이어 초밥 주방',
    recipeIds: [...STORY14_RECIPE_IDS],
    crateIngredients: ['nori', 'rice', 'fish', 'cucumber', 'nori', 'rice'],
    story14Course: true
  },
  course_story_2_1_river_fry: {
    id: STORY21_COURSE_ID,
    labelKo: '스토리 2-1 · 강 위의 튀김 주방',
    recipeIds: [...STORY21_RECIPE_IDS],
    crateIngredients: ['chicken', 'potato', 'chicken', 'potato', 'chicken', 'potato'],
    story21Course: true
  },
  course_story_2_2_sky_pasta: {
    id: STORY22_COURSE_ID,
    labelKo: '스토리 2-2 · 하늘 위의 파스타 주방',
    recipeIds: [...STORY22_RECIPE_IDS],
    crateIngredients: ['beef', 'pasta', 'shrimp', 'fish', 'beef', 'pasta'],
    story22Course: true
  },
  course_story_2_3_shuttle_pasta: {
    id: STORY23_COURSE_ID,
    labelKo: '스토리 2-3 · 움직이는 전달 바구니',
    recipeIds: [...STORY23_RECIPE_IDS],
    crateIngredients: ['pasta', 'mushroom', 'beef', 'pasta', 'mushroom', 'beef'],
    story23Course: true
  },
  course_story_2_4_mine_burrito: {
    id: STORY24_COURSE_ID,
    labelKo: STORY24_COURSE_TITLE_KO,
    recipeIds: [...STORY24_RECIPE_IDS],
    // Crates carry their own default ingredient; this list is only the generic fallback.
    crateIngredients: [
      STORY24_CRATE_INGREDIENTS[0],
      STORY24_CRATE_INGREDIENTS[1],
      STORY24_CRATE_INGREDIENTS[2],
      STORY24_CRATE_INGREDIENTS[3],
      STORY24_CRATE_INGREDIENTS[0],
      STORY24_CRATE_INGREDIENTS[1]
    ],
    story24Course: true
  },
  course_story_2_5_mine_burrito: {
    id: STORY25_COURSE_ID,
    labelKo: '스토리 2-5 · 광산 교차 주방',
    recipeIds: [...STORY25_RECIPE_IDS],
    // Crates carry their own default ingredient; this list is only the generic fallback.
    crateIngredients: ['tortilla', 'beef', 'chicken', 'rice', 'tortilla', 'beef'],
    story25Course: true
  },
  course_story_2_6_mine_burger: {
    id: STORY26_COURSE_ID,
    labelKo: STORY26_COURSE_TITLE_KO,
    recipeIds: [...STORY26_RECIPE_IDS],
    // Crates carry their own default ingredient; this list is only the generic fallback.
    crateIngredients: ['burger_bun', 'beef', 'cheese', 'burger_bun', 'beef', 'cheese'],
    story26Course: true
  },
  course_story_3_1_castle_pizza: {
    id: STORY31_COURSE_ID,
    labelKo: STORY31_COURSE_TITLE_KO,
    recipeIds: [...STORY31_RECIPE_IDS],
    // Crates carry their own default ingredient; this list is only the generic fallback.
    crateIngredients: ['pizza_dough', 'tomato', 'cheese', 'pizza_dough', 'tomato', 'cheese'],
    story31Course: true
  },
  course_story_3_2_castle_portal_burger: {
    id: STORY32_COURSE_ID,
    labelKo: STORY32_COURSE_TITLE_KO,
    recipeIds: [...STORY32_RECIPE_IDS],
    crateIngredients: ['burger_bun', 'lettuce', 'beef', 'cheese', 'burger_bun', 'beef'],
    story32Course: true
  },
  course_story_3_3_castle_orbit_pizza: {
    id: STORY33_COURSE_ID,
    labelKo: STORY33_COURSE_TITLE_KO,
    recipeIds: [...STORY33_RECIPE_IDS],
    crateIngredients: [...STORY33_CRATE_INGREDIENTS],
    story33Course: true
  },
  course_story_3_4_castle_portal_burger: {
    id: STORY34_COURSE_ID,
    labelKo: STORY34_COURSE_TITLE_KO,
    recipeIds: [...STORY34_RECIPE_IDS],
    crateIngredients: [...STORY34_CRATE_INGREDIENTS],
    story34Course: true
  },
  course_story_3_5_river_raft_fried: {
    id: STORY35_COURSE_ID,
    labelKo: STORY35_COURSE_TITLE_KO,
    recipeIds: [...STORY35_RECIPE_IDS],
    crateIngredients: ['potato', 'chicken', 'potato', 'chicken', 'potato', 'chicken'],
    story35Course: true
  },
  course_story_3_6_mine_kitchen: {
    id: STORY36_COURSE_ID,
    labelKo: STORY36_COURSE_TITLE_KO,
    recipeIds: [...STORY36_RECIPE_IDS],
    crateIngredients: ['tortilla', 'rice', 'beef', 'chicken', 'tortilla', 'rice'],
    story36Course: true
  },
  course_surf_3_4_wave_beach: {
    id: SURF34_COURSE_ID,
    labelKo: SURF34_TITLE_KO,
    recipeIds: [...SURF34_RECIPE_IDS],
    // Crates carry their own default ingredient; this list is only the generic fallback.
    crateIngredients: ['chicken', 'tomato', 'pineapple', 'banana', 'strawberry', 'chicken'],
    surf34Course: true
  },
  course_dlc_hangry_horde_1_1_soup: {
    id: HANGRY_HORDE11_COURSE_ID,
    labelKo: HANGRY_HORDE11_COURSE_TITLE_KO,
    recipeIds: [...HANGRY_HORDE11_RECIPE_IDS],
    // Crates carry their own default ingredient; this list is only the generic fallback.
    crateIngredients: ['potato', 'onion', 'carrot', 'leek', 'potato', 'onion'],
    hangryHorde11Course: true
  },
  course_story_4_2_raft_kitchen: {
    id: STORY42_COURSE_ID,
    labelKo: STORY42_COURSE_TITLE_KO,
    recipeIds: [...STORY42_RECIPE_IDS],
    // Crates carry their own default ingredient; this list is only the generic fallback.
    crateIngredients: ['lettuce', 'tomato', 'chicken', 'potato', 'lettuce', 'tomato'],
    story42Course: true
  },
  course_story_4_1_traffic_sushi: {
    id: STORY41_COURSE_ID,
    labelKo: STORY41_COURSE_TITLE_KO,
    recipeIds: [...STORY41_RECIPE_IDS],
    crateIngredients: [
      STORY41_FIXED_CRATE_INGREDIENTS[0],
      'rice',
      'nori',
      'fish',
      'shrimp',
      STORY41_FIXED_CRATE_INGREDIENTS[0]
    ],
    story41Course: true
  },
  course_story_4_3_conveyor_burger: {
    id: STORY43_COURSE_ID,
    labelKo: STORY43_COURSE_TITLE_KO,
    recipeIds: [...STORY43_RECIPE_IDS],
    // Crates carry their own default ingredient; this list is only the generic fallback.
    crateIngredients: ['burger_bun', 'cheese', 'beef', 'lettuce', 'burger_bun', 'beef'],
    world4Course: 'story43'
  },
  course_story_4_4_temple_fry: {
    id: STORY44_COURSE_ID,
    labelKo: STORY44_COURSE_TITLE_KO,
    recipeIds: [...STORY44_RECIPE_IDS],
    crateIngredients: ['chicken', 'potato', 'chicken', 'potato', 'chicken', 'potato'],
    world4Course: 'story44'
  },
  course_story_4_5_sushi_kitchen: {
    id: STORY45_COURSE_ID,
    labelKo: STORY45_COURSE_TITLE_KO,
    recipeIds: [...STORY45_RECIPE_IDS],
    crateIngredients: ['rice', 'nori', 'cucumber', 'fish', 'shrimp', 'rice'],
    world4Course: 'story45'
  },
  course_story_4_6_mine_burger: {
    id: STORY46_COURSE_ID,
    labelKo: STORY46_COURSE_TITLE_KO,
    recipeIds: [...STORY46_RECIPE_IDS],
    crateIngredients: ['burger_bun', 'beef', 'cheese', 'lettuce', 'tomato', 'beef'],
    world4Course: 'story46'
  },
  [STORY51_COURSE_ID]: {
    id: STORY51_COURSE_ID,
    labelKo: STORY51_COURSE_TITLE_KO,
    recipeIds: [...STORY51_RECIPE_IDS],
    // Crates carry their own default ingredient; this list is only the generic fallback.
    crateIngredients: [...STORY51_CRATE_INGREDIENTS],
    world4Course: 'story51'
  },
  [STORY52_COURSE_ID]: {
    id: STORY52_COURSE_ID,
    labelKo: STORY52_COURSE_TITLE_KO,
    recipeIds: [...STORY52_ORDER_CYCLE_RECIPE_IDS],
    // Crates carry their own default ingredient; this list is only the generic fallback.
    crateIngredients: [...STORY52_CRATE_INGREDIENTS],
    world4Course: 'story52'
  },
  [HANGRY_HORDE12_COURSE_ID]: {
    id: HANGRY_HORDE12_COURSE_ID,
    labelKo: HANGRY_HORDE12_COURSE_TITLE_KO,
    recipeIds: [...HANGRY_HORDE12_RECIPE_IDS],
    // Crates carry their own default ingredient; this list is only the generic fallback.
    crateIngredients: [...HANGRY_HORDE12_CRATE_INGREDIENTS],
    extraRecipes: HANGRY_HORDE12_RECIPE_CANDIDATES,
    world4Course: 'horde12'
  },
  [SURF_KEVIN1_COURSE_ID]: {
    id: SURF_KEVIN1_COURSE_ID,
    labelKo: SURF_KEVIN1_COURSE_TITLE_KO,
    recipeIds: [...SURF_KEVIN1_RECIPE_IDS],
    // Crates carry their own default ingredient; this list is only the generic fallback.
    crateIngredients: [...SURF_KEVIN1_CRATE_INGREDIENTS],
    world4Course: 'surfKevin1'
  },
  [TUTORIAL_COURSE_ID]: {
    id: TUTORIAL_COURSE_ID,
    labelKo: TUTORIAL_COURSE_TITLE_KO,
    recipeIds: [...TUTORIAL_RECIPE_IDS],
    crateIngredients: [...TUTORIAL_CRATE_INGREDIENTS],
    world4Course: 'tutorial'
  },
  [STORY53_COURSE_ID]: {
    id: STORY53_COURSE_ID,
    labelKo: STORY53_COURSE_TITLE_KO,
    recipeIds: [...STORY53_RECIPE_IDS],
    crateIngredients: [...STORY53_CRATE_INGREDIENTS],
    world4Course: 'story53'
  },
  [STORY54_COURSE_ID]: {
    id: STORY54_COURSE_ID,
    labelKo: STORY54_COURSE_TITLE_KO,
    recipeIds: [...STORY54_RECIPE_IDS],
    crateIngredients: [...STORY54_CRATE_INGREDIENTS],
    world4Course: 'story54'
  },
  [STORY55_COURSE_ID]: {
    id: STORY55_COURSE_ID,
    labelKo: STORY55_COURSE_TITLE_KO,
    recipeIds: [...STORY55_RECIPE_IDS],
    crateIngredients: [...STORY55_CRATE_INGREDIENTS],
    world4Course: 'story55'
  },
  [STORY56_COURSE_ID]: {
    id: STORY56_COURSE_ID,
    labelKo: STORY56_COURSE_TITLE_KO,
    recipeIds: [...STORY56_RECIPE_IDS],
    crateIngredients: [...STORY56_CRATE_INGREDIENTS],
    world4Course: 'story56'
  },
  [STORY61_COURSE_ID]: {
    id: STORY61_COURSE_ID,
    labelKo: STORY61_COURSE_TITLE_KO,
    recipeIds: [...STORY61_RECIPE_IDS],
    crateIngredients: [...STORY61_CRATE_INGREDIENTS],
    world4Course: 'story61'
  },
  [STORY62_COURSE_ID]: {
    id: STORY62_COURSE_ID,
    labelKo: STORY62_COURSE_TITLE_KO,
    recipeIds: [...STORY62_RECIPE_IDS],
    crateIngredients: [...STORY62_CRATE_INGREDIENTS],
    world4Course: 'story62'
  },
  [STORY63_COURSE_ID]: {
    id: STORY63_COURSE_ID,
    labelKo: STORY63_COURSE_TITLE_KO,
    recipeIds: [...STORY63_RECIPE_IDS],
    crateIngredients: [...STORY63_CRATE_INGREDIENTS],
    world4Course: 'story63'
  },
  [STORY64_COURSE_ID]: {
    id: STORY64_COURSE_ID,
    labelKo: STORY64_COURSE_TITLE_KO,
    recipeIds: [...STORY64_RECIPE_IDS],
    crateIngredients: [...STORY64_CRATE_INGREDIENTS],
    world4Course: 'story64'
  },
  [STORY65_COURSE_ID]: {
    id: STORY65_COURSE_ID,
    labelKo: STORY65_COURSE_TITLE_KO,
    recipeIds: [...STORY65_RECIPE_IDS],
    crateIngredients: [...STORY65_CRATE_INGREDIENTS],
    world4Course: 'story65'
  },
  [STORY66_COURSE_ID]: {
    id: STORY66_COURSE_ID,
    labelKo: STORY66_COURSE_TITLE_KO,
    recipeIds: [...STORY66_RECIPE_IDS],
    crateIngredients: [...STORY66_CRATE_INGREDIENTS],
    world4Course: 'story66'
  },
  [KEVIN1_COURSE_ID]: {
    id: KEVIN1_COURSE_ID,
    labelKo: KEVIN1_COURSE_TITLE_KO,
    recipeIds: [...KEVIN1_RECIPE_IDS],
    crateIngredients: [...KEVIN1_CRATE_INGREDIENTS],
    world4Course: 'kevin1'
  },
  [KEVIN2_COURSE_ID]: {
    id: KEVIN2_COURSE_ID,
    labelKo: KEVIN2_COURSE_TITLE_KO,
    recipeIds: [...KEVIN2_RECIPE_IDS],
    crateIngredients: [...KEVIN2_CRATE_INGREDIENTS],
    world4Course: 'kevin2'
  },
  [KEVIN3_COURSE_ID]: {
    id: KEVIN3_COURSE_ID,
    labelKo: KEVIN3_COURSE_TITLE_KO,
    recipeIds: [...KEVIN3_RECIPE_IDS],
    crateIngredients: [...KEVIN3_CRATE_INGREDIENTS],
    world4Course: 'kevin3'
  },
  [KEVIN4_COURSE_ID]: {
    id: KEVIN4_COURSE_ID,
    labelKo: KEVIN4_COURSE_TITLE_KO,
    recipeIds: [...KEVIN4_RECIPE_IDS],
    crateIngredients: [...KEVIN4_CRATE_INGREDIENTS],
    world4Course: 'kevin4'
  },
  [KEVIN5_COURSE_ID]: {
    id: KEVIN5_COURSE_ID,
    labelKo: KEVIN5_COURSE_TITLE_KO,
    recipeIds: [...KEVIN5_RECIPE_IDS],
    crateIngredients: [...KEVIN5_CRATE_INGREDIENTS],
    world4Course: 'kevin5'
  },
  [KEVIN6_COURSE_ID]: {
    id: KEVIN6_COURSE_ID,
    labelKo: KEVIN6_COURSE_TITLE_KO,
    recipeIds: [...KEVIN6_RECIPE_IDS],
    crateIngredients: [...KEVIN6_CRATE_INGREDIENTS],
    world4Course: 'kevin6'
  },
  [KEVIN7_COURSE_ID]: {
    id: KEVIN7_COURSE_ID,
    labelKo: KEVIN7_COURSE_TITLE_KO,
    recipeIds: [...KEVIN7_RECIPE_IDS],
    crateIngredients: [...KEVIN7_CRATE_INGREDIENTS],
    world4Course: 'kevin7'
  },
  [KEVIN8_COURSE_ID]: {
    id: KEVIN8_COURSE_ID,
    labelKo: KEVIN8_COURSE_TITLE_KO,
    recipeIds: [...KEVIN8_RECIPE_IDS],
    crateIngredients: [...KEVIN8_CRATE_INGREDIENTS],
    world4Course: 'kevin8'
  }
};

export interface Kitchen34Story11Snapshot {
  readonly active: boolean;
  readonly cleanPlateReturnDev: boolean;
}

export interface Kitchen34Story12Snapshot {
  readonly active: boolean;
  readonly cleanPlateReturnDev: boolean;
  readonly extinguisherPropStatus: 'interactive_tool_dev';
  readonly extinguisher: KitchenExtinguisherSnapshot | null;
}

export interface Kitchen34Story24Snapshot {
  readonly active: boolean;
  readonly courseId: string;
  readonly titleKo: string;
  readonly recipeIds: readonly string[];
  readonly requiresWashOnReturn: boolean;
  readonly plateReturnStationId: string;
  readonly extinguisherStandId: string;
  readonly initialPlateCount: number;
  readonly movementBounds: {
    readonly minX: number;
    readonly maxX: number;
    readonly minZ: number;
    readonly maxZ: number;
  };
  readonly viewBounds: {
    readonly minX: number;
    readonly maxX: number;
    readonly minY: number;
    readonly maxY: number;
    readonly minZ: number;
    readonly maxZ: number;
  };
  readonly extinguisher: KitchenExtinguisherSnapshot | null;
  readonly layoutSource: 'development';
}

export interface Kitchen34Story31Snapshot {
  readonly active: boolean;
  readonly courseId: string;
  readonly recipeIds: readonly string[];
  readonly requiresWashOnReturn: boolean;
  readonly plateReturnStationId: string;
  readonly extinguisherStandId: string;
  /** Floor slabs/ramps used for chef height, reach, walkability and floor items (DEV). */
  readonly floor: Story31FloorSpec;
  /** Sliding three-board counter (X only, DEV hold/travel); chefs in its way are pushed. */
  readonly boardBank: Story31BoardBankSnapshot | null;
  readonly movementBounds: {
    readonly minX: number;
    readonly maxX: number;
    readonly minZ: number;
    readonly maxZ: number;
  };
  readonly viewBounds: {
    readonly minX: number;
    readonly maxX: number;
    readonly minY: number;
    readonly maxY: number;
    readonly minZ: number;
    readonly maxZ: number;
  };
  readonly extinguisher: KitchenExtinguisherSnapshot | null;
  readonly layoutSource: 'development';
}

export interface Kitchen34Story32Snapshot {
  readonly active: boolean;
  readonly courseId: string;
  readonly titleKo: string;
  readonly recipeIds: readonly string[];
  readonly requiresWashOnReturn: boolean;
  readonly plateReturnStationId: string;
  readonly extinguisherStandId: string;
  readonly courseSimulationSeconds: number;
  readonly bridges: Story32BridgeSnapshot;
  readonly bridgeRects: {
    readonly left: typeof STORY32_LEFT_BRIDGE_DEV;
    readonly right: typeof STORY32_RIGHT_BRIDGE_DEV;
  };
  readonly islands: typeof STORY32_ISLANDS_DEV;
  readonly portals: typeof STORY32_PORTALS_DEV;
  /** Per-actor fall/respawn snapshots driven by shared `CHEF_FALL_CONFIG_DEV` (unmeasured DEV timings). */
  readonly fallStates: Readonly<Record<string, ChefFallSnapshot>>;
  readonly hazardRecoveryDelayTicks: number;
  readonly pendingHazardRecovery: readonly PendingHazardVesselRecovery[];
  readonly movementBounds: {
    readonly minX: number;
    readonly maxX: number;
    readonly minZ: number;
    readonly maxZ: number;
  };
  readonly viewBounds: {
    readonly minX: number;
    readonly maxX: number;
    readonly minY: number;
    readonly maxY: number;
    readonly minZ: number;
    readonly maxZ: number;
  };
  readonly extinguisher: KitchenExtinguisherSnapshot | null;
  readonly layoutSource: 'development';
}

export interface Kitchen34Story33Snapshot {
  readonly active: boolean;
  readonly courseId: string;
  readonly titleKo: string;
  readonly recipeIds: readonly string[];
  readonly requiresWashOnReturn: boolean;
  readonly plateReturnStationId: string;
  readonly extinguisherStandId: string;
  readonly unclassifiedRedPropSlotDev: typeof STORY33_EXT_SLOT_DEV;
  readonly courseSimulationSeconds: number;
  readonly innerOrbitRadiusDev: number;
  readonly outerOrbitRadiusDev: number;
  readonly orbit: Story33OrbitSnapshot | null;
  readonly movementBounds: {
    readonly minX: number;
    readonly maxX: number;
    readonly minZ: number;
    readonly maxZ: number;
  };
  readonly viewBounds: {
    readonly minX: number;
    readonly maxX: number;
    readonly minY: number;
    readonly maxY: number;
    readonly minZ: number;
    readonly maxZ: number;
  };
  readonly extinguisher: KitchenExtinguisherSnapshot | null;
  readonly layoutSource: 'development';
}

export interface Kitchen34Story34PortalEventSnapshot {
  readonly outcome: 'committed' | 'rejected';
  readonly actorId: string;
  readonly fromPortalId: Story34PortalId;
  readonly toPortalId: Story34PortalId;
  readonly fromRegion: Story34RegionId;
  readonly toRegion: Story34RegionId;
  readonly pairId: Story34PortalPairId;
  readonly exitPose: Story34PortalExitPose;
  readonly simulationSeconds: number;
}

export interface Kitchen34Story34Snapshot {
  readonly active: boolean;
  readonly courseId: string;
  readonly titleKo: string;
  readonly recipeIds: readonly string[];
  readonly requiresWashOnReturn: boolean;
  readonly plateReturnStationId: string;
  readonly servingStationId: string;
  readonly sinkId: string;
  readonly extinguisherStandId: string;
  readonly extSlotDev: typeof STORY34_EXT_SLOT_DEV;
  readonly courseSimulationSeconds: number;
  readonly centerFloorYDev: number;
  readonly heightStatus: typeof STORY34_COURSE_METADATA.heightStatus;
  readonly actorRegions: Readonly<Record<string, Story34RegionId>>;
  readonly portals: typeof STORY34_PORTALS_DEV;
  readonly latestPortalEvent: Kitchen34Story34PortalEventSnapshot | null;
  readonly portalEventsCount: number;
  readonly recentPortalEvents: readonly Kitchen34Story34PortalEventSnapshot[];
  readonly movementBounds: {
    readonly minX: number;
    readonly maxX: number;
    readonly minZ: number;
    readonly maxZ: number;
  };
  readonly viewBounds: {
    readonly minX: number;
    readonly maxX: number;
    readonly minY: number;
    readonly maxY: number;
    readonly minZ: number;
    readonly maxZ: number;
  };
  readonly extinguisher: KitchenExtinguisherSnapshot | null;
  readonly layoutSource: 'development';
}

export interface Kitchen34Story35Snapshot {
  readonly active: boolean;
  readonly courseId: string;
  readonly titleKo: string;
  readonly recipeIds: readonly string[];
  readonly requiresWashOnReturn: boolean;
  readonly servingStationId: string;
  readonly plateReturnStationId: string;
  readonly sinkId: string;
  readonly trashId: string;
  readonly extinguisherStandId: string;
  readonly initialPlateCount: number;
  readonly initialFryBasketCount: number;
  readonly initialContainerIds: readonly string[];
  readonly courseSimulationSeconds: number;
  readonly motion: Story35RaftMotionSnapshot;
  readonly motionMetadata: typeof STORY35_RAFT_MOTION_DEV_METADATA;
  readonly actorRafts: Readonly<Record<string, Story35RaftId>>;
  readonly fallStates: Readonly<Record<string, ChefFallSnapshot>>;
  readonly hazardRecoveryDelayTicks: number;
  readonly pendingHazardRecovery: readonly PendingHazardVesselRecovery[];
  readonly movementBounds: {
    readonly minX: number;
    readonly maxX: number;
    readonly minZ: number;
    readonly maxZ: number;
  };
  readonly viewBounds: {
    readonly minX: number;
    readonly maxX: number;
    readonly minY: number;
    readonly maxY: number;
    readonly minZ: number;
    readonly maxZ: number;
  };
  readonly extinguisher: KitchenExtinguisherSnapshot | null;
  readonly layoutSource: 'development';
}

export interface Kitchen34Story36Snapshot {
  readonly active: boolean;
  readonly courseId: string;
  readonly titleKo: string;
  readonly recipeIds: readonly string[];
  readonly initialOrderRecipeIds: readonly string[];
  readonly roundDurationSecondsDev: number;
  readonly requiresWashOnReturn: boolean;
  readonly plateReturnPolicyDev: typeof STORY36_PLATE_RETURN_POLICY_DEV;
  readonly servingStationId: string;
  readonly plateReturnStationId: string;
  readonly trashId: string;
  readonly extinguisherStandId: string;
  readonly redPropMarkerId: string;
  readonly redPropWorldPose: {
    readonly groupId: Story36GroupId;
    readonly x: number;
    readonly y: number;
    readonly z: number;
    readonly identityStatus: string;
  };
  readonly redPropPolicyStatus: 'explicit_DEV_extinguisher_policy_source_prop_unconfirmed';
  readonly initialPanCount: number;
  readonly initialPotCount: number;
  readonly initialPlateCount: number;
  readonly initialContainerIds: readonly string[];
  readonly courseSimulationSeconds: number;
  readonly motion: Story36RaftMotionSnapshot;
  readonly motionMetadata: typeof STORY36_RAFT_MOTION_DEV_METADATA;
  readonly actorGroups: Readonly<Record<string, Story36GroupId>>;
  readonly fallStates: Readonly<Record<string, ChefFallSnapshot>>;
  readonly hazardRecoveryDelayTicks: number;
  readonly pendingHazardRecovery: readonly PendingHazardVesselRecovery[];
  readonly movementBounds: {
    readonly minX: number;
    readonly maxX: number;
    readonly minZ: number;
    readonly maxZ: number;
  };
  readonly viewBounds: {
    readonly minX: number;
    readonly maxX: number;
    readonly minY: number;
    readonly maxY: number;
    readonly minZ: number;
    readonly maxZ: number;
  };
  readonly extinguisher: KitchenExtinguisherSnapshot | null;
  readonly layoutSource: 'development';
}

export type Story41BeltItemPose = Story41SupplyItem;

export interface Kitchen34Story41Snapshot {
  readonly active: boolean;
  readonly courseId: string;
  readonly titleKo: string;
  readonly recipeIds: readonly string[];
  readonly roundDurationSeconds: number;
  readonly requiresWashOnReturn: boolean;
  readonly servingStationId: string;
  readonly plateReturnStationId: string;
  readonly sinkId: string;
  readonly cucumberCrateId: string;
  readonly extinguisherStandId: string;
  readonly initialPotCount: number;
  readonly initialPlateCount: number;
  readonly initialContainerIds: readonly string[];
  readonly courseSimulationSeconds: number;
  readonly vehicles: readonly KitchenTrafficVehiclePose[];
  readonly traffic: Story41TrafficSnapshot;
  readonly trafficImpactsCount: number;
  readonly recentTrafficImpacts: readonly Story41TrafficImpact[];
  readonly beltItems: readonly Story41BeltItemPose[];
  readonly beltRegions: typeof STORY41_BELT_REGIONS_DEV;
  readonly beltCycleDev: typeof STORY41_BELT_CYCLE_DEV;
  readonly movementBounds: typeof STORY41_MOVEMENT_BOUNDS_DEV;
  readonly throwBounds: typeof STORY41_THROW_BOUNDS_DEV;
  readonly viewBounds: typeof STORY41_VIEW_BOUNDS_DEV;
  readonly extinguisher: KitchenExtinguisherSnapshot | null;
  readonly collisionOutcomeStatus: 'unobserved_in_source_explicit_DEV_knockback_stun_invulnerable_held_preserved';
  readonly layoutSource: 'development';
}

export interface Kitchen34Story26Snapshot {
  readonly active: boolean;
  readonly courseId: string;
  readonly recipeIds: readonly string[];
  readonly requiresWashOnReturn: boolean;
  readonly plateReturnStationId: string;
  readonly extinguisherStandId: string;
  /** Course clock (simulation seconds since course start) driving the DEV turntable cycle. */
  readonly courseSimulationSeconds: number;
  readonly turntable: Story26TurntableSnapshot;
  readonly movementBounds: {
    readonly minX: number;
    readonly maxX: number;
    readonly minZ: number;
    readonly maxZ: number;
  };
  readonly viewBounds: {
    readonly minX: number;
    readonly maxX: number;
    readonly minY: number;
    readonly maxY: number;
    readonly minZ: number;
    readonly maxZ: number;
  };
  readonly extinguisher: KitchenExtinguisherSnapshot | null;
  readonly layoutSource: 'development';
}

export interface Kitchen34Story25Snapshot {
  readonly active: boolean;
  readonly courseId: string;
  readonly recipeIds: readonly string[];
  readonly requiresWashOnReturn: boolean;
  readonly plateReturnStationId: string;
  readonly extinguisherStandId: string;
  /** Connecting passage pieces currently walkable (empty until the observed gimmick is connected). */
  readonly passageRects: readonly Story25FloorRectXZ[];
  readonly gimmickStatus: 'connected';
  /** Two mirrored 5-cell cart rows sliding along X on the fixed track (DEV hold/transition). */
  readonly railCart: Story25RailCartSnapshot | null;
  readonly movementBounds: {
    readonly minX: number;
    readonly maxX: number;
    readonly minZ: number;
    readonly maxZ: number;
  };
  readonly viewBounds: {
    readonly minX: number;
    readonly maxX: number;
    readonly minY: number;
    readonly maxY: number;
    readonly minZ: number;
    readonly maxZ: number;
  };
  readonly extinguisher: KitchenExtinguisherSnapshot | null;
  readonly layoutSource: 'development';
}

export interface Kitchen34Story13Snapshot {
  readonly active: boolean;
  readonly requiresWashOnReturn: true;
  readonly extinguisherPropStatus: 'interactive_tool_dev';
  readonly extinguisher: KitchenExtinguisherSnapshot | null;
  readonly environmentLoadStatus: 'loading' | 'loaded' | 'failed' | 'disposed' | null;
}

export interface Kitchen34Story14Snapshot {
  readonly active: boolean;
  readonly requiresWashOnReturn: true;
  readonly movementBounds: {
    readonly minX: number;
    readonly maxX: number;
    readonly minZ: number;
    readonly maxZ: number;
  };
  readonly viewBounds: {
    readonly minX: number;
    readonly maxX: number;
    readonly minY: number;
    readonly maxY: number;
    readonly minZ: number;
    readonly maxZ: number;
  };
  readonly floorBeltsPolicy: {
    readonly policyId: 'dev.story14_floor_belts.v1';
    readonly profile: 'development-playable';
    readonly evidenceGrade: 'UNMEASURED';
    readonly carriesFloorIngredients: true;
    readonly belts: readonly Story14FloorBeltDefinition[];
  };
  readonly beltTravel: Readonly<Record<string, number>>;
  readonly extinguisherPropStatus: 'interactive_tool_dev';
  readonly extinguisher: KitchenExtinguisherSnapshot | null;
  readonly environmentLoadStatus: 'loading' | 'loaded' | 'failed' | 'disposed' | null;
}

export interface Kitchen34Story21Snapshot {
  readonly active: boolean;
  readonly cleanPlateReturnDev: true;
  readonly requiresWashOnReturn: false;
  readonly returnDelayTicksDev: number;
  readonly movementBounds: {
    readonly minX: number;
    readonly maxX: number;
    readonly minZ: number;
    readonly maxZ: number;
  };
  readonly viewBounds: {
    readonly minX: number;
    readonly maxX: number;
    readonly minY: number;
    readonly maxY: number;
    readonly minZ: number;
    readonly maxZ: number;
  };
  readonly motionPolicy: {
    readonly policyId: 'dev.story21_river_rafts.v1';
    readonly profile: 'development-playable';
    readonly evidenceGrade: 'UNMEASURED';
    readonly prepXConfig: PeriodicAxisMotionConfig;
    readonly prepZConfig: PeriodicAxisMotionConfig;
  };
  readonly motion: Story21RiverMotionSnapshot;
  readonly extinguisherPropStatus: 'interactive_tool_dev';
  readonly extinguisher: KitchenExtinguisherSnapshot | null;
  readonly glbLoadStatus: ReturnType<Kitchen34InteractiveScene['getStory21GlbLoadStatus']>;
  readonly glbLoadError: string | null;
}

export interface Kitchen34Story22Snapshot {
  readonly active: boolean;
  readonly cleanPlateReturnDev: true;
  readonly cleanReturnObservationNote: 'observed_white_plate_without_sink_pending_measurement';
  readonly requiresWashOnReturn: false;
  readonly returnDelayTicksDev: number;
  readonly movementBounds: {
    readonly minX: number;
    readonly maxX: number;
    readonly minZ: number;
    readonly maxZ: number;
  };
  readonly viewBounds: {
    readonly minX: number;
    readonly maxX: number;
    readonly minY: number;
    readonly maxY: number;
    readonly minZ: number;
    readonly maxZ: number;
  };
  readonly motionPolicy: {
    readonly policyId: 'dev.story22_sky_prep_z.v1';
    readonly profile: 'development-playable';
    readonly evidenceGrade: 'UNMEASURED';
    readonly prepZConfig: PeriodicAxisMotionConfig;
  };
  readonly motion: Story22SkyMotionSnapshot;
  readonly extinguisherPropStatus: 'interactive_tool_dev';
  readonly extinguisher: KitchenExtinguisherSnapshot | null;
}

export interface Kitchen34Story23Snapshot {
  readonly active: boolean;
  readonly requiresWashOnReturn: true;
  readonly washDurationTicksDev: number;
  readonly returnDelayTicksDev: number;
  readonly movementBounds: {
    readonly minX: number;
    readonly maxX: number;
    readonly minZ: number;
    readonly maxZ: number;
  };
  readonly viewBounds: {
    readonly minX: number;
    readonly maxX: number;
    readonly minY: number;
    readonly maxY: number;
    readonly minZ: number;
    readonly maxZ: number;
  };
  readonly motionPolicy: {
    readonly policyId: 'dev.story23_shuttle_x.v1';
    readonly profile: 'development-playable';
    readonly evidenceGrade: 'UNMEASURED';
    readonly shuttleXConfig: PeriodicAxisMotionConfig;
  };
  readonly motion: Story23ServiceShuttleSnapshot;
  readonly extinguisherPropStatus: 'interactive_tool_dev';
  readonly extinguisher: KitchenExtinguisherSnapshot | null;
}

export interface Kitchen34Story15Snapshot {
  readonly active: boolean;
  readonly prepBench: PeriodicAxisMotionSnapshot;
  readonly servingDeck: PeriodicAxisMotionSnapshot;
}

export interface Kitchen34ShuttleSnapshot {
  readonly active: boolean;
  readonly z: number;
  readonly progress: number;
  readonly targetProgress: number;
  readonly moving: boolean;
  readonly dock: ShuttlePlatformSnapshot['dock'];
  readonly speedDev: number;
  readonly beltNorthCount: number;
  readonly beltSouthCount: number;
  readonly beltNorthExitReady: boolean;
  readonly beltSouthExitReady: boolean;
}

export interface Kitchen34RotatingIslandSnapshot {
  readonly active: boolean;
  readonly angleRadians: number;
  readonly phase: IslandRotationSnapshot['phase'];
  readonly halfTurns: number;
  readonly progress: number;
  readonly turnSecondsDev: number;
  readonly returnDelaySecondsDev: number | null;
}

export function isDlcCoursePreset(courseId: Kitchen34CoursePresetId): boolean {
  return KITCHEN34_COURSE_PRESETS[courseId].recipeIds.some((id) => DLC_CANDIDATE_ID_SET.has(id));
}

export interface Kitchen34PlaySnapshot {
  readonly activeCourseId: Kitchen34CoursePresetId;
  readonly activeCourseLabelKo: string;
  readonly profileNotice: string;
  readonly scoreTotal: number;
  readonly combo: Combo;
  readonly orders: readonly Order[];
  readonly heldEntity: KitchenVisualEntityDescriptor | null;
  readonly nearestStation: Kitchen34StationPlacement | null;
  readonly crateIngredients: Readonly<Record<string, string>>;
  readonly carrySocketOffsetY: number;
  readonly carrySocketOffsetZ: number;
  readonly carrySocketDecomposition: T08CarrySocketDecomposition;
  readonly carryAnchorSpec: PropAnchorSpec;
  readonly mountSummary: Kitchen34MountSummary;
  readonly lastActionMessage: string;
  readonly dishConservation: {
    readonly initial: number;
    readonly observed: number;
    readonly conserved: boolean;
  };
  readonly isDlcCourse: boolean;
  readonly dispensers: readonly DispenserRuntimeState[];
  readonly dlcIngredients: DlcIngredientMountSummary;
  readonly dlcAnchors: DlcInteractiveAnchorSummary;
  /** Grill heat source + bellows tool. Observation only; no pass/fail judgement. */
  readonly grillHeat: Kitchen34GrillHeatSnapshot;
  /** cup / grill_rack GLB vs procedural counts currently on screen (observation only). */
  readonly dlcVessels: DlcVesselMountSummary;
  /** Present only in the campfire course. */
  readonly campfire: Kitchen34CampfireSnapshot | null;
  readonly activeChefId: string;
  /** Campfire course ingredient backpack (wearer, ingredient, stock). */
  readonly backpack: BackpackSupplySnapshot | null;
  /** Present only in the rotating island development course. */
  readonly rotatingIsland: Kitchen34RotatingIslandSnapshot | null;
  /** Present only in the moving shuttle development course. */
  readonly shuttle: Kitchen34ShuttleSnapshot | null;
  /** Present only in the Story 1-5 gondola development recreation candidate. */
  readonly story15: Kitchen34Story15Snapshot | null;
  /** Present only in the Story 1-1 sashimi development recreation candidate. */
  readonly story11: Kitchen34Story11Snapshot | null;
  /** Present only in the Story 1-2 sushi development recreation candidate. */
  readonly story12: Kitchen34Story12Snapshot | null;
  /** Present only in the Story 1-3 two-zone sushi wash development recreation candidate. */
  readonly story13: Kitchen34Story13Snapshot | null;
  /** Present only in the Story 1-4 dual-ring conveyor sushi development recreation candidate. */
  readonly story14: Kitchen34Story14Snapshot | null;
  /** Present only in the Story 2-1 river raft frying kitchen development recreation candidate. */
  readonly story21: Kitchen34Story21Snapshot | null;
  /** Present only in the Story 2-2 sky three-gondola pasta development recreation candidate. */
  readonly story22: Kitchen34Story22Snapshot | null;
  /** Present only in the Story 2-3 moving service shuttle pasta development recreation candidate. */
  readonly story23: Kitchen34Story23Snapshot | null;
  readonly story24: Kitchen34Story24Snapshot | null;
  readonly story25: Kitchen34Story25Snapshot | null;
  readonly story26: Kitchen34Story26Snapshot | null;
  readonly story31: Kitchen34Story31Snapshot | null;
  readonly story32: Kitchen34Story32Snapshot | null;
  readonly story33: Kitchen34Story33Snapshot | null;
  readonly story34: Kitchen34Story34Snapshot | null;
  readonly story35: Kitchen34Story35Snapshot | null;
  readonly story36: Kitchen34Story36Snapshot | null;
  readonly story41: Kitchen34Story41Snapshot | null;
  /** Carryable fire extinguisher tool snapshot when enabled on the active course (Story 1-2 / 1-3 / 1-4 / 2-1 / 2-2 / 2-3). */
  readonly extinguisher: KitchenExtinguisherSnapshot | null;
}

export interface Kitchen34GrillHeatSnapshot {
  readonly grillStationId: string;
  readonly bellowsHookStationId: string;
  readonly bellowsHolderActorId: string | null;
  /** Independent of food: may be true on an empty grill (Ch. 14.6). */
  readonly bellowsActive: boolean;
  /** Keyboard C/F currently held (input only; does not imply tool ownership or a valid target). */
  readonly workKeyHeld: boolean;
  /** True while the current held session is blocked from resuming until a new press. */
  readonly heldSessionLatched: boolean;
  readonly grillContainsFood: boolean;
  readonly grillHeatRate: number;
  readonly bellows: BellowsWorkState;
  readonly policy: GrillBellowsPolicy;
  readonly recentEvents: readonly HeatSourceEvent[];
  readonly eventCounts: Readonly<Record<string, number>>;
}

const STATION_MAP = new Map<string, Kitchen34StationPlacement>(
  [...KITCHEN34_ALL_INTERACTIVE_STATIONS, ...KITCHEN34_CAMPFIRE_STATIONS].map((s) => [s.stationId, s])
);
/** Backpack (Ch. 14.7): worn by the second chef; development stock, retail values unmeasured (M-DLC-05). */
const BACKPACK_WEARER_ID = 'chef_2';
const BACKPACK_DEV_CAPACITY = 6;
/** Taker must stand within this distance of the wearer and face them. */
const BACKPACK_REACH = 1.2;
const BACKPACK_MIN_FACING_DOT = 0.5;
/** Campfire base heat rate in work ticks per tick while lit (development-playable, M-DLC-02). */
const CAMPFIRE_BASE_HEAT_RATE = 1;

const FUEL_REJECT_MESSAGES: Readonly<Record<string, string>> = {
  RAW_WOOD_NEEDS_PREP: '통나무는 먼저 손질대에서 C로 손질하세요.',
  FUEL_FULL: '모닥불 연료가 가득 찼습니다.',
  FOOD_IS_NOT_FUEL: '음식은 연료가 아닙니다.',
  NOT_FUEL: '연료로 쓸 수 없는 물건입니다.'
};
const STATION_COOKING_APPLIANCE: Readonly<Partial<Record<StationKind, CookingAppliance>>> = {
  oven: 'oven',
  deep_fryer: 'deep_fryer',
  stand_mixer: 'stand_mixer',
  steamer: 'steamer',
  blender: 'blender',
  grill: 'grill'
};

const GRILL_STATION_ID =
  KITCHEN34_ALL_INTERACTIVE_STATIONS.find((s) => s.simKind === 'grill')?.stationId ?? 'k34_dlc_grill';

function firstIngredientLeaf(node: FoodNode): string | null {
  if (node.kind === 'ingredient') return node.ingredientId;
  if (node.kind === 'process') return firstIngredientLeaf(node.input);
  for (const child of node.children) {
    const leaf = firstIngredientLeaf(child);
    if (leaf) return leaf;
  }
  return null;
}

/** Legacy display tokens for cups and grill racks. A blend is one liquid token. */
function vesselContentTokens(items: readonly FoodNode[]): string[] {
  const out: string[] = [];
  const walk = (node: FoodNode): void => {
    if (node.kind === 'ingredient') out.push(node.ingredientId);
    else if (node.kind === 'process') {
      if (node.operation === 'blend') out.push(`blend:${firstIngredientLeaf(node.input) ?? 'mixture'}`);
      else walk(node.input);
    } else node.children.forEach(walk);
  };
  items.forEach(walk);
  return out;
}

function vesselStateContentTokens(items: readonly FoodNode[], burnt: boolean): string[] {
  const tokens: string[] = [];
  const walk = (node: FoodNode, cooked: boolean): void => {
    switch (node.kind) {
      case 'ingredient': {
        const suffix = burnt ? ':burnt' : cooked ? ':cooked' : node.prep === 'prepared' ? ':chopped' : '';
        tokens.push(`${node.ingredientId}${suffix}`);
        break;
      }
      case 'process':
        if (node.operation === 'blend' && !burnt) {
          tokens.push(`blend:${firstIngredientLeaf(node.input) ?? 'mixture'}`);
        } else {
          walk(node.input, true);
        }
        break;
      case 'group':
        node.children.forEach((child) => walk(child, cooked));
        break;
    }
  };

  items.forEach((item) => walk(item, false));
  return tokens;
}

function ingredientLabel(id: string): string {
  return INGREDIENT_CATALOG_BY_ID.get(id)?.labelKo ?? id;
}

function isDispenserPlacement(placement: Kitchen34StationPlacement): boolean {
  return placement.simKind === 'sauce_dispenser' || placement.simKind === 'drink_dispenser';
}

function resolveOperationForStationAndContainer(
  placement: Kitchen34StationPlacement,
  containerKind: ContainerKind
): Operation | undefined {
  if (containerKind === 'blender_pitcher') return 'blend';
  if (containerKind === 'grill_rack') return 'grill';
  if (placement.equipmentKey === 'pan_hob' || containerKind === 'pan') return 'pan';
  if (containerKind === 'pot') return 'boil';
  if (containerKind === 'fry_basket') return 'deep_fry';
  if (containerKind === 'bamboo_steamer') return 'steam';
  if (containerKind === 'mixing_bowl') {
    return placement.simKind === 'oven' ? 'bake' : 'mix';
  }
  if (placement.simKind === 'oven') return 'bake';
  return undefined;
}

/**
 * W-Stage 3B: Interactive runtime controller binding keyboard/touch player commands (`WASD`, `Space`, `C`)
 * to headless `KitchenSimulation` (34 base recipes), `KitchenVisualBridge`, `KitchenPresentationFx`,
 * and `Kitchen34InteractiveScene`.
 */
export class Kitchen34PlayController {
  /** Two chefs share the kitchen; inputs act for the active one (switched with V by the host). */
  public static readonly CHEF_IDS: readonly [string, string] = ['chef_1', 'chef_2'];
  /**
   * Chefs this kitchen runs. Solo/default: the two `CHEF_IDS` (V switch). Local co-op 3–4 players
   * sets chef_1..chef_n via `configureActorRoster`; no hidden actors exist otherwise.
   */
  private actorRoster: readonly string[] = Kitchen34PlayController.CHEF_IDS;
  private activeActorId: string = Kitchen34PlayController.CHEF_IDS[0];
  /**
   * Local co-op: chef an action is executed for (`*For` APIs). Unlike `setActiveActor` it never
   * interrupts tool work or changes the observed active chef; it is restored after the call.
   */
  private actionActorOverride: string | null = null;
  /** The chef the current action runs for: the co-op acting chef, else the active chef. */
  public get actorId(): string {
    return this.actionActorOverride ?? this.activeActorId;
  }
  public readonly sceneView = new Kitchen34InteractiveScene();

  private simulation!: KitchenSimulation;
  private bridge!: KitchenVisualBridge;
  private presentationFx!: KitchenPresentationFx;
  private activeCourseId: Kitchen34CoursePresetId = 'course_sashimi_sushi_steam';
  private carrySocketOffsetY = 0.28;
  private carrySocketOffsetZ = 0.082;
  private lastActionMessage = '본편 34종 주방 준비 완료 (Space 집기/놓기/배식 · C 썰기/설거지)';
  private tickAccumulatorSec = 0;
  private cmdCounter = 0;
  private orderCounter = 0;
  private readonly crateIngredientMap = new Map<string, string>();
  private readonly fxSystem: IFxSystem | null;
  private readonly looksRecorded: string[] = [];
  private readonly extinguishedContainerIds = new Set<string>();
  private readonly extinguishSprayTimers = new Map<string, number>();
  /** Bellows tool (Ch. 14.6). Tool ownership lives here; the sim hand stays empty while it is held. */
  private readonly bellows: BellowsWorkTracker;
  /** Campfire course: wood carried by the chef (separate from the sim hand) and the fuel ledger. */
  private readonly woodSupplies = new Map<string, KitchenWoodSupply>(
    Kitchen34PlayController.CHEF_IDS.map((id) => [id, new KitchenWoodSupply()])
  );
  /** Wood carried by the acting chef (each chef keeps its own). */
  private get woodSupply(): KitchenWoodSupply {
    let supply = this.woodSupplies.get(this.actorId);
    if (!supply) {
      supply = new KitchenWoodSupply();
      this.woodSupplies.set(this.actorId, supply);
    }
    return supply;
  }
  /** Campfire course: ingredient backpack worn by one chef; other chefs take from it (Ch. 14.7). */
  private backpack: KitchenBackpackSupply | null = null;
  private readonly chefPoses = new Map<string, { x: number; z: number; yaw: number }>();
  private readonly chefSockets = new Map<
    string,
    { carry?: THREE.Object3D; hand?: THREE.Object3D; root?: THREE.Object3D }
  >();
  private campfireFuel: CampfireFuelModel | null = null;
  private campfireCmdCounter = 0;
  private campfireVisualDtSec = 0;
  private readonly activeStationMap = new Map<string, Kitchen34StationPlacement>();
  private readonly activeStationWorkCoords: Record<string, Vec3Tuple> = {};
  private readonly ingredientFlight = new KitchenIngredientFlightManager();
  private readonly worldEntityPositions: Record<string, Vec3Tuple> = {};
  private islandRotation: IslandRotationState | null = null;
  private readonly islandRiders = new IslandRiderTransport();
  private pendingRiderPoses: readonly IslandRiderPose[] = [];
  private shuttleState: ShuttlePlatformState | null = null;
  private shuttleBelts: Readonly<Record<ShuttleBeltId, ConveyorLaneState>> | null = null;
  private readonly shuttleBeltSlotByEntity = new Map<
    string,
    { readonly beltId: ShuttleBeltId; readonly slotStationId: string }
  >();
  private story15Motion: {
    readonly prepBench: PeriodicAxisMotion;
    readonly servingDeck: PeriodicAxisMotion;
  } | null = null;
  private story11CourseActive = false;
  private story12CourseActive = false;
  private story13CourseActive = false;
  /** Story 2-4: fixed mine ledges + bridge (no motion; atmosphere follows sim runtime). */
  private story24CourseActive = false;
  /** Story 2-5: fixed mine kitchens; the passage pieces come from the gimmick once observed. */
  private story25CourseActive = false;
  private story25Passages: readonly Story25FloorRectXZ[] = [];
  private story25Cart: Story25RailCartMotion | null = null;
  /** Story 2-6: turntable driven by the course's own simulation clock (reset per course/retry). */
  private story26CourseActive = false;
  private story26SimSec = 0;
  private story26Yaw = 0;
  private readonly story26Riders = new IslandRiderTransport();
  /**
   * Elevated floor of the active course (Story 3-1); `null` keeps every other course on flat Y0.
   * One height function feeds chef feet (host), station reach, floor items and flight landing.
   */
  private courseFloorSpec: Story31FloorSpec | null = null;
  private story31CourseActive = false;
  private story31Bank: Story31BoardBankMotion | null = null;
  private story32CourseActive = false;
  private story32SimSec = 0;
  private readonly story32PortalTransit = new Story32PortalTransit();
  private readonly story32LastValidIslandPoses = new Map<string, Story32PlanarPose>();
  private readonly story32FallStates = new Map<string, ChefFallState>();
  private readonly story32PrevActorPoses = new Map<string, { readonly x: number; readonly z: number }>();
  private story33CourseActive = false;
  private story33Orbit: Story33IngredientOrbit | null = null;
  private story34CourseActive = false;
  private story34SimSec = 0;
  private readonly story34PortalTransit = new Story34PortalTransit();
  private readonly story34ActorRegions = new Map<string, Story34RegionId>();
  private story34ExtinguisherRegion: Story34RegionId = 'left';
  private story34RecentPortalEvents: Kitchen34Story34PortalEventSnapshot[] = [];
  private story34PortalEventsTotal = 0;
  private readonly story34PendingTransientCancels = new Set<string>();
  private readonly story34FlightLaunchFloorY = new Map<string, number>();
  private story35CourseActive = false;
  private story35Motion: Story35RaftMotion | null = null;
  private story35SimSec = 0;
  private readonly story35ActorRafts = new Map<string, Story35RaftId>();
  private readonly story35FallStates = new Map<string, ChefFallState>();
  private readonly story35PrevActorPoses = new Map<string, { readonly x: number; readonly z: number }>();
  private story35ExtinguisherFloorPose: {
    readonly raftId: Story35RaftId;
    readonly localX: number;
    readonly localZ: number;
    readonly rotationY: number;
  } | null = null;
  private story36CourseActive = false;
  /** Surf 3-4 wave runtime (stations per layout, belts, wash-up, displacement); null on other courses. */
  private surf34: SurfStory34Runtime | null = null;
  /** Hangry Horde 1-1 soup runtime (prepared-only pot input, plating, pot state); null elsewhere. */
  private horde11Soup: HangryHorde11SoupRuntime | null = null;
  /** Story 4-2 raft runtime (motion, riders, raft stations, rim belts); null on other courses. */
  private story42: Story42RaftRuntime | null = null;
  /** Story 4-3..4-6 active course spec (null otherwise) and its runtimes. */
  private world4: World4CourseSpec | null = null;
  private world4SimSec = 0;
  private story43Conveyor: Story43ConveyorRuntime | null = null;
  private story44Banks: Story44SlidingCounters | null = null;
  /** Story 5-1 canal raft (steering, riders, raft stations); null on other courses. */
  private story51Raft: Story51RaftRuntime | null = null;
  /** Story 5-2 balloon fire hazards (pit, aisle barrier, jet gates, spread); null on other courses. */
  private story52Fire: Story52FireRuntime | null = null;
  /** Story 4-2 per-chef water fall/respawn, shared `ChefFallState` with `CHEF_FALL_CONFIG_DEV`. */
  private readonly story42FallStates = new Map<string, ChefFallState>();
  /**
   * Grill stations registered by the active course (base kitchen: the DLC grill; Surf 3-4: its
   * moving barbecue). Ids are stable while layouts/wind move the station; heat rates follow them.
   */
  private courseGrillStationIds: readonly string[] = [];
  private story36Motion: Story36RaftMotion | null = null;
  private story36SimSec = 0;
  private readonly story36ActorGroups = new Map<string, Story36GroupId>();
  private readonly story36FallStates = new Map<string, ChefFallState>();
  private readonly story36PrevActorPoses = new Map<string, { readonly x: number; readonly z: number }>();
  private story36ExtinguisherFloorPose: {
    readonly groupId: Story36GroupId;
    readonly localX: number;
    readonly localZ: number;
    readonly rotationY: number;
  } | null = null;
  private story41CourseActive = false;
  private story41SimSec = 0;
  private story41Traffic: Story41StreetTrafficController | null = null;
  private story41Supply: Story41IngredientSupply | null = null;
  private readonly story41PrevActorPoses = new Map<string, { readonly x: number; readonly z: number }>();
  private story41RecentTrafficImpacts: Story41TrafficImpact[] = [];
  private story41TrafficImpactsTotal = 0;
  private readonly story41PendingLandingByActor = new Map<
    string,
    { readonly x: number; readonly z: number; readonly yaw: number }
  >();
  private story14CourseActive = false;
  private story14FloorConveyor: FloorConveyorMotion | null = null;
  private story21Motion: Story21RiverMotion | null = null;
  private story22Motion: Story22SkyMotion | null = null;
  private story23Motion: Story23ServiceShuttleMotion | null = null;
  private readonly extinguisher = new KitchenExtinguisherState(DEVELOPMENT_EXTINGUISHER_POLICY);
  private orderArrival: KitchenOrderArrivalState | null = null;
  private bellowsHolderActorId: string | null = null;
  /**
   * Continuous work-key state (C/F / pad X held) per chef. Never stands in for tool ownership or
   * target checks. A latched session (ended by target loss, hang-up, cancel, course/mode change)
   * stays blocked until that chef presses again. The accessors below read the acting chef's record.
   */
  private readonly actorWorkHolds = new Map<
    string,
    { held: boolean; sessionId: number; latchedSessionId: number | null; lastInterruptCount: number | null }
  >();
  private workHoldOf(actorId: string) {
    let hold = this.actorWorkHolds.get(actorId);
    if (!hold) {
      hold = { held: false, sessionId: 0, latchedSessionId: null, lastInterruptCount: null };
      this.actorWorkHolds.set(actorId, hold);
    }
    return hold;
  }
  private get bellowsWorkHeld(): boolean {
    return this.workHoldOf(this.actorId).held;
  }
  private set bellowsWorkHeld(value: boolean) {
    this.workHoldOf(this.actorId).held = value;
  }
  private get bellowsHeldSessionId(): number {
    return this.workHoldOf(this.actorId).sessionId;
  }
  private set bellowsHeldSessionId(value: number) {
    this.workHoldOf(this.actorId).sessionId = value;
  }
  private get bellowsLatchedSessionId(): number | null {
    return this.workHoldOf(this.actorId).latchedSessionId;
  }
  private set bellowsLatchedSessionId(value: number | null) {
    this.workHoldOf(this.actorId).latchedSessionId = value;
  }
  private get bellowsLastInterruptCount(): number | null {
    return this.workHoldOf(this.actorId).lastInterruptCount;
  }
  private set bellowsLastInterruptCount(value: number | null) {
    this.workHoldOf(this.actorId).lastInterruptCount = value;
  }
  private runtimeSec = 0;
  private handSocket: THREE.Object3D | undefined;

  constructor(options?: {
    readonly fxSystem?: IFxSystem | null;
    readonly library?: Kitchen34AssetLibrary | null;
    readonly dlcLibrary?: KitchenDlcAssetLibrary | null;
    readonly dlcIngredientLibrary?: KitchenDlcIngredientLibrary | null;
    readonly initialCourseId?: Kitchen34CoursePresetId;
    /** development-playable overrides for M-DLC-01 (base rate, boost, pump hold). */
    readonly grillBellowsPolicy?: Parameters<typeof resolveGrillBellowsPolicy>[0];
    readonly dlcVesselLibrary?: KitchenDlcVesselLibrary | null;
  }) {
    this.fxSystem = options?.fxSystem ?? null;
    this.bellows = new BellowsWorkTracker(resolveGrillBellowsPolicy(options?.grillBellowsPolicy));
    if (options?.library) {
      this.sceneView.attachAssetLibrary(options.library);
    }
    if (options?.dlcLibrary) {
      this.sceneView.attachDlcAssetLibrary(options.dlcLibrary);
    }
    if (options?.dlcIngredientLibrary) {
      this.sceneView.attachDlcIngredientLibrary(options.dlcIngredientLibrary);
    }
    if (options?.dlcVesselLibrary) {
      this.sceneView.attachDlcVesselLibrary(options.dlcVesselLibrary);
    }
    this.selectCoursePreset(options?.initialCourseId ?? 'course_sashimi_sushi_steam');
  }

  /** Shares the DLC31 ingredient GLB library; the caller disposes it after this controller. */
  /** Shares the cup/grill_rack GLB library; the caller disposes it after this controller. */
  public attachDlcVesselLibrary(vesselLibrary: KitchenDlcVesselLibrary | null): Kitchen34MountSummary {
    const summary = this.sceneView.attachDlcVesselLibrary(vesselLibrary);
    this.syncVisualsNow(0, 0, 0, undefined);
    return summary;
  }

  public attachDlcIngredientLibrary(
    ingredientLibrary: KitchenDlcIngredientLibrary | null
  ): Kitchen34MountSummary {
    const summary = this.sceneView.attachDlcIngredientLibrary(ingredientLibrary);
    this.syncVisualsNow(0, 0, 0, undefined);
    return summary;
  }

  public attachAssetLibrary(library: Kitchen34AssetLibrary | null): Kitchen34MountSummary {
    const summary = this.sceneView.attachAssetLibrary(library);
    this.syncVisualsNow(0, 0, 0, undefined);
    return summary;
  }

  public attachDlcAssetLibrary(dlcLibrary: KitchenDlcAssetLibrary | null): Kitchen34MountSummary {
    const summary = this.sceneView.attachDlcAssetLibrary(dlcLibrary);
    this.syncVisualsNow(0, 0, 0, undefined);
    return summary;
  }

  private cueListener: ((cue: KitchenAudioCue) => void) | null = null;
  private audioEventListener: Kitchen34AudioEventListener | null = null;
  private audioEventSeq = 0;
  private readonly activeAudioLoops = new Map<string, string>();

  /**
   * Optional sound-cue hook (same shape as Story16StateEngine): pickup into a hand, board chop
   * completion, successful serve and rejected serve. `null` removes it; without a listener nothing
   * happens. Listener errors never affect play.
   */
  public setCueListener(listener: ((cue: KitchenAudioCue) => void) | null): void {
    this.cueListener = listener;
  }

  /**
   * Structured sound-cue and loop hook (same shape as Story16StateEngine).
   * Reports discrete cues (e.g. cook.warning, fire.ignite) and persistent loops
   * (e.g. cook.fry, fire.loop, tool.extinguisher_loop). Listener errors never break play.
   */
  public setAudioEventListener(listener: Kitchen34AudioEventListener | null): void {
    this.audioEventListener = listener;
  }

  public emitAudioCue(
    cueId: string,
    options?: {
      readonly entityId?: string;
      readonly actorId?: string;
      readonly seed?: number;
      readonly material?: Kitchen34AudioMaterial;
    }
  ): void {
    const listener = this.audioEventListener;
    if (!listener) return;
    this.audioEventSeq += 1;
    const event: Kitchen34AudioEvent = {
      kind: 'cue',
      cueId,
      eventId: `k34_evt_${this.audioEventSeq}`,
      entityId: options?.entityId,
      actorId: options?.actorId,
      seed: options?.seed ?? this.audioEventSeq,
      material: options?.material
    };
    try {
      listener(event);
    } catch {
      // Audio is feedback only; never let listener exceptions break simulation/play.
    }
  }

  public emitAudioLoopStart(loopCueId: string, loopKey: string, entityId?: string): void {
    if (this.activeAudioLoops.has(loopKey)) return;
    this.activeAudioLoops.set(loopKey, loopCueId);
    const listener = this.audioEventListener;
    if (!listener) return;
    this.audioEventSeq += 1;
    const event: Kitchen34AudioEvent = {
      kind: 'loop_start',
      loopCueId,
      loopKey,
      eventId: `k34_evt_${this.audioEventSeq}`,
      entityId
    };
    try {
      listener(event);
    } catch {
      // Audio is feedback only; never let listener exceptions break simulation/play.
    }
  }

  public emitAudioLoopStop(loopKey: string, entityId?: string): void {
    if (!this.activeAudioLoops.has(loopKey)) return;
    this.activeAudioLoops.delete(loopKey);
    const listener = this.audioEventListener;
    if (!listener) return;
    this.audioEventSeq += 1;
    const event: Kitchen34AudioEvent = {
      kind: 'loop_stop',
      loopKey,
      eventId: `k34_evt_${this.audioEventSeq}`,
      entityId
    };
    try {
      listener(event);
    } catch {
      // Audio is feedback only; never let listener exceptions break simulation/play.
    }
  }

  public stopAllAudioLoops(): void {
    for (const [loopKey] of [...this.activeAudioLoops.entries()]) {
      this.emitAudioLoopStop(loopKey);
    }
    this.activeFryingPans.clear();
    this.wasExtinguisherSpraying = false;
  }

  private lastProcessedSimEventIndex = 0;
  private wasExtinguisherSpraying = false;
  private readonly activeFryingPans = new Set<string>();
  private lastBurningCellCount = 0;

  private syncAudioEventsNow(): void {
    if (!this.audioEventListener) return;

    // 1. Process discrete simulation domain events (ProcessStarted, ProcessWarning, FoodRuined)
    const newEvents = this.simulation.getEventsSince(this.lastProcessedSimEventIndex);
    this.lastProcessedSimEventIndex += newEvents.length;
    for (const event of newEvents) {
      if (event.type === 'ProcessStarted') {
        const payload = event.payload as { operation?: string } | undefined;
        if (payload?.operation === 'pan') {
          this.emitAudioCue('cook.sizzle_contact', {
            entityId: event.entityId ?? undefined,
            actorId: event.actorId ?? undefined
          });
        }
      } else if (event.type === 'ProcessWarning') {
        this.emitAudioCue('cook.warning', {
          entityId: event.entityId ?? undefined,
          actorId: event.actorId ?? undefined
        });
      } else if (event.type === 'FoodRuined') {
        this.emitAudioCue('cook.ruined', {
          entityId: event.entityId ?? undefined,
          actorId: event.actorId ?? undefined
        });
      }
    }

    // 2. Active frying pans loop tracking (cook.fry)
    const containers = this.simulation.getRuntimeEntitiesSnapshot().containers;
    const currentFryingPans = new Set<string>();
    for (const c of containers) {
      if (
        c.kind === 'pan' &&
        c.activeBatch &&
        (c.activeBatch.heatState.phase === 'processing' ||
          c.activeBatch.heatState.phase === 'warning')
      ) {
        currentFryingPans.add(c.containerId);
      }
    }
    for (const panId of currentFryingPans) {
      if (!this.activeFryingPans.has(panId)) {
        this.activeFryingPans.add(panId);
        this.emitAudioLoopStart('cook.fry', `pan:${panId}`, panId);
      }
    }
    for (const panId of this.activeFryingPans) {
      if (!currentFryingPans.has(panId)) {
        this.activeFryingPans.delete(panId);
        this.emitAudioLoopStop(`pan:${panId}`, panId);
      }
    }

    // 3. Fire hazard tracking (fire.ignite, fire.loop, fire.extinguished)
    if (this.story52Fire) {
      const fireSnap = this.story52Fire.getSnapshot();
      const burningCount = fireSnap.burningCellIds.length;
      if (burningCount > this.lastBurningCellCount) {
        this.emitAudioCue('fire.ignite', { entityId: 'story52_fire' });
      } else if (burningCount < this.lastBurningCellCount) {
        this.emitAudioCue('fire.extinguished', { entityId: 'story52_fire' });
      }
      this.lastBurningCellCount = burningCount;
      if (burningCount > 0) {
        this.emitAudioLoopStart('fire.loop', 'fire:hazard', 'story52_fire');
      } else {
        this.emitAudioLoopStop('fire:hazard', 'story52_fire');
      }
    } else if (this.activeAudioLoops.has('fire:hazard')) {
      this.lastBurningCellCount = 0;
      this.emitAudioLoopStop('fire:hazard', 'story52_fire');
    }

    // 4. Extinguisher spray start/loop/stop
    const isSpraying = this.extinguisher.isActive() && this.extinguisher.isSpraying();
    if (!this.wasExtinguisherSpraying && isSpraying) {
      this.wasExtinguisherSpraying = true;
      const holder = this.extinguisher.getHolderActorId();
      this.emitAudioCue('tool.extinguisher_start', { actorId: holder ?? undefined });
      this.emitAudioLoopStart('tool.extinguisher_loop', 'tool:extinguisher', holder ?? undefined);
    } else if (this.wasExtinguisherSpraying && !isSpraying) {
      this.wasExtinguisherSpraying = false;
      const holder = this.extinguisher.getHolderActorId();
      this.emitAudioLoopStop('tool:extinguisher', holder ?? undefined);
      this.emitAudioCue('tool.extinguisher_stop', { actorId: holder ?? undefined });
    }
  }

  private emitCue(cue: KitchenAudioCue): void {
    const listener = this.cueListener;
    if (listener) {
      try {
        listener(cue);
      } catch {
        // Sound is feedback only; never let it break the controller.
      }
    }
    const mapped = AUDIO_LEGACY_CUE_EVENT[cue];
    if (mapped) {
      this.emitAudioCue(mapped);
    }
  }

  public getSimulation(): KitchenSimulation {
    return this.simulation;
  }

  public getActiveCourseId(): Kitchen34CoursePresetId {
    return this.activeCourseId;
  }

  public getCarrySocketOffsetY(): number {
    return this.carrySocketOffsetY;
  }

  public getCarrySocketOffsetZ(): number {
    return this.carrySocketOffsetZ;
  }

  public getCarryAnchorSpec(): PropAnchorSpec {
    return computeSocketCounterOffsetAnchor({
      propId: 'plate',
      category: 'vessel',
      socketWorldY: Number((0.8 - this.carrySocketOffsetY).toFixed(6)),
      counterSurfaceY: 0.8,
      socketToCounterOffsetZ: this.carrySocketOffsetZ,
      propHalfHeightY: 0
    });
  }

  public setCarrySocketOffsetY(offsetY: number, offsetZ?: number): PropAnchorSpec {
    const clamped = Math.max(-0.2, Math.min(0.6, offsetY));
    this.carrySocketOffsetY = Number(clamped.toFixed(4));
    if (typeof offsetZ === 'number' && Number.isFinite(offsetZ)) {
      this.carrySocketOffsetZ = Number(Math.max(-0.2, Math.min(0.4, offsetZ)).toFixed(4));
    }
    const decomp = computeT08CarrySocketDecomposition(
      0.8 - this.carrySocketOffsetY,
      0.8,
      this.carrySocketOffsetZ
    );
    this.lastActionMessage = `carry_socket 보정: ΔY=${decomp.verticalDeltaY.toFixed(3)}u, ΔZ=${decomp.forwardOffsetZ.toFixed(3)}u (3D=${decomp.euclideanDistance3D.toFixed(3)}u)`;
    return this.getCarryAnchorSpec();
  }

  public selectCoursePreset(courseId: Kitchen34CoursePresetId): void {
    this.activeCourseId = courseId;
    const preset = KITCHEN34_COURSE_PRESETS[courseId];
    this.presentationFx?.dispose();

    // Timings below are development-playable placeholders, not retail measurements (R40 rows stay open).
    const policy: KitchenSimulationPolicyConfig = {
      profile: 'development-playable',
      activeRecipeIds: preset.recipeIds,
      allowDlcCandidateIds: preset.recipeIds.filter((id) => DLC_CANDIDATE_ID_SET.has(id)),
      prepDurationTicks: 3,
      processDurationsTicks: {
        boil: preset.hangryHorde11Course ? HANGRY_HORDE11_SOUP_POLICY_PATCH_DEV.processDurationsTicks.boil : 4,
        pan: 4,
        deep_fry: 4,
        mix: 3,
        bake: 5,
        steam: 4,
        grill: 4,
        blend: 3
      },
      washDurationTicks: 2,
      returnDelayTicks: 4,
      orderLifetimeTicks: 80,
      hazardRecoveryDelayTicks: KITCHEN_HAZARD_RECOVERY_DELAY_TICKS_DEV,
      ...(preset.hangryHorde11Course
        ? {
            extraRecipes: HANGRY_HORDE11_RECIPE_CANDIDATES,
            containerCapacity: HANGRY_HORDE11_SOUP_POLICY_PATCH_DEV.containerCapacity
          }
        : preset.extraRecipes && preset.extraRecipes.length > 0
          ? { extraRecipes: preset.extraRecipes }
          : {}),
      requiresWashOnReturn:
        preset.story11Course ||
        preset.story12Course ||
        preset.story21Course ||
        preset.story22Course ||
        preset.story32Course ||
        preset.story36Course ||
        preset.surf34Course
          ? false
          : true
    };

    // Course change ends tool work and restores tools to their resting hooks/stands.
    this.bellows.end(this.runtimeSec, 'course_changed');
    this.bellowsHolderActorId = null;
    this.extinguisher.reset('course_changed');
    this.latchBellowsInput();
    this.simulation = new KitchenSimulation(policy);
    for (const chefId of this.actorRoster) this.simulation.addActor(chefId);
    this.crateIngredientMap.clear();
    this.extinguishedContainerIds.clear();
    this.extinguishSprayTimers.clear();
    this.orderArrival?.reset();
    this.orderArrival = null;
    this.orderCounter = 0;

    // Campfire course state is rebuilt per course; carried wood never crosses a course change.
    for (const supply of this.woodSupplies.values()) supply.reset();
    this.campfireFuel = preset.campfireCourse ? new CampfireFuelModel(CAMPFIRE_STATION_ID) : null;
    // chef_2 wears the marshmallow backpack; finite development stock (the module's reset()
    // restores a null stock, so a fresh instance per course is used instead).
    this.backpack = preset.campfireCourse
      ? new KitchenBackpackSupply(BACKPACK_WEARER_ID, 'marshmallow', BACKPACK_DEV_CAPACITY)
      : null;
    this.campfireVisualDtSec = 0;
    this.sceneView.setCampfireCourseActive(preset.campfireCourse === true);

    this.islandRiders.clear();
    this.pendingRiderPoses = [];
    this.islandRotation = preset.rotatingIslandCourse
      ? new IslandRotationState(ISLAND_TURN_SECONDS_DEV, ISLAND_RETURN_DELAY_SECONDS_DEV)
      : null;
    this.sceneView.setRotatingIslandCourseActive(preset.rotatingIslandCourse === true);
    if (this.islandRotation) {
      this.sceneView.setIslandAngle(0, false);
    }

    this.shuttleBelts?.belt_north.clear();
    this.shuttleBelts?.belt_south.clear();
    this.shuttleBeltSlotByEntity.clear();
    this.shuttleBelts = null;
    this.shuttleState = preset.shuttleCourse ? new ShuttlePlatformState(SHUTTLE_PLATFORM_CONFIG_DEV) : null;
    if (preset.shuttleCourse) {
      this.shuttleBelts = {
        belt_north: new ConveyorLaneState(SHUTTLE_BELTS.belt_north.laneConfig),
        belt_south: new ConveyorLaneState(SHUTTLE_BELTS.belt_south.laneConfig)
      };
    }
    this.sceneView.setShuttleCourseActive(preset.shuttleCourse === true);
    if (this.shuttleState) {
      const snap = this.shuttleState.getSnapshot();
      this.sceneView.setShuttlePose(snap.z, snap.moving, snap.targetProgress);
    }

    this.story15Motion = preset.story15Course
      ? {
          prepBench: new PeriodicAxisMotion(STORY15_PREP_BENCH_MOTION_DEV),
          servingDeck: new PeriodicAxisMotion(STORY15_SERVING_DECK_MOTION_DEV)
        }
      : null;
    this.sceneView.setStory15CourseActive(preset.story15Course === true);
    if (this.story15Motion) {
      this.sceneView.setStory15Poses(
        this.story15Motion.prepBench.getSnapshot().value,
        this.story15Motion.servingDeck.getSnapshot().value
      );
    }
    this.story11CourseActive = preset.story11Course === true;
    this.sceneView.setStory11CourseActive(this.story11CourseActive);
    this.story12CourseActive = preset.story12Course === true;
    this.sceneView.setStory12CourseActive(this.story12CourseActive);
    this.story13CourseActive = preset.story13Course === true;
    this.sceneView.setStory13CourseActive(this.story13CourseActive);
    this.story14CourseActive = preset.story14Course === true;
    this.story14FloorConveyor?.reset();
    this.story14FloorConveyor = this.story14CourseActive
      ? new FloorConveyorMotion(STORY14_FLOOR_BELTS_DEV)
      : null;
    if (this.story14CourseActive) {
      this.chefPoses.clear();
    }
    this.sceneView.setStory14CourseActive(this.story14CourseActive);
    if (this.story14CourseActive && this.story14FloorConveyor) {
      this.sceneView.setStory14BeltTravel(this.story14FloorConveyor.getTravelRecord());
    }
    this.story21Motion = preset.story21Course ? new Story21RiverMotion() : null;
    if (this.story21Motion) {
      this.chefPoses.clear();
    }
    this.sceneView.setStory21CourseActive(preset.story21Course === true);
    if (this.story21Motion) {
      const snap = this.story21Motion.getSnapshot();
      this.sceneView.setStory21Poses(snap.prepPose, snap.flowDistance);
    }
    this.story22Motion = preset.story22Course ? new Story22SkyMotion() : null;
    if (this.story22Motion) {
      this.chefPoses.clear();
    }
    this.sceneView.setStory22CourseActive(preset.story22Course === true);
    if (this.story22Motion) {
      const snap = this.story22Motion.getSnapshot();
      this.sceneView.setStory22Poses(snap.deckPoses, snap.skyTravel);
    }
    this.story23Motion = preset.story23Course ? new Story23ServiceShuttleMotion() : null;
    if (this.story23Motion) {
      this.chefPoses.clear();
    }
    this.sceneView.setStory23CourseActive(preset.story23Course === true);
    this.story24CourseActive = preset.story24Course === true;
    this.sceneView.setStory24CourseActive(this.story24CourseActive);
    this.story31CourseActive = preset.story31Course === true;
    this.courseFloorSpec = this.story31CourseActive ? STORY31_FLOOR_SPEC_DEV : null;
    this.story31Bank = this.story31CourseActive
      ? new Story31BoardBankMotion({
          stationIds: STORY31_MOVING_STATION_IDS,
          homeX: STORY31_BOARD_SLIDE_DEV.initialX,
          otherX:
            STORY31_BOARD_SLIDE_DEV.initialX === STORY31_BOARD_SLIDE_DEV.leftX
              ? STORY31_BOARD_SLIDE_DEV.rightX
              : STORY31_BOARD_SLIDE_DEV.leftX,
          holdSeconds: STORY31_BOARD_SLIDE_DEV.holdSeconds,
          travelSeconds: STORY31_BOARD_SLIDE_DEV.travelSeconds
        })
      : null;
    this.sceneView.setStory31CourseActive(this.story31CourseActive);
    if (this.story31CourseActive) {
      this.chefPoses.clear();
      this.sceneView.setStory31BoardOffset(0);
      this.sceneView.setStory31AtmosphereTime(this.runtimeSec);
    }
    this.story32CourseActive = preset.story32Course === true;
    this.story32SimSec = 0;
    this.story32PortalTransit.reset();
    this.story32LastValidIslandPoses.clear();
    this.story32FallStates.clear();
    this.story32PrevActorPoses.clear();
    this.sceneView.setStory32CourseActive(this.story32CourseActive);
    if (this.story32CourseActive) {
      this.chefPoses.clear();
      for (const actorId of this.actorRoster) {
        const spawn = getStory32CourseSpawnPose(actorId);
        this.story32LastValidIslandPoses.set(actorId, { x: spawn.x, z: spawn.z, yaw: spawn.yaw });
        this.story32PrevActorPoses.set(actorId, { x: spawn.x, z: spawn.z });
        this.getStory32FallState(actorId);
      }
      this.sceneView.setStory32BridgeSnapshot(getStory32BridgeSnapshot(0));
      this.sceneView.setStory32AtmosphereTime(this.runtimeSec);
    }
    this.story33CourseActive = preset.story33Course === true;
    this.story33Orbit = this.story33CourseActive ? new Story33IngredientOrbit() : null;
    this.sceneView.setStory33CourseActive(this.story33CourseActive);
    if (this.story33CourseActive && this.story33Orbit) {
      this.chefPoses.clear();
      this.sceneView.setStory33OrbitSnapshot(this.story33Orbit.getSnapshot());
      this.sceneView.setStory33AtmosphereTime(this.runtimeSec);
    }
    this.story34CourseActive = preset.story34Course === true;
    this.story34SimSec = 0;
    this.story34PortalTransit.reset();
    this.story34ActorRegions.clear();
    this.story34ExtinguisherRegion =
      STORY34_STATION_REGION_BY_ID[STORY34_EXTINGUISHER_STAND_ID] ?? 'left';
    this.story34RecentPortalEvents = [];
    this.story34PortalEventsTotal = 0;
    this.story34PendingTransientCancels.clear();
    this.story34FlightLaunchFloorY.clear();
    this.sceneView.setStory34CourseActive(this.story34CourseActive);
    if (this.story34CourseActive) {
      this.chefPoses.clear();
      for (const actorId of this.actorRoster) {
        const spawn = getStory34CourseSpawnPose(actorId);
        const region = sampleStory34FloorRegion(spawn.x, spawn.z) ?? 'left';
        this.story34ActorRegions.set(actorId, region);
      }
      this.sceneView.setStory34AtmosphereTime(this.story34SimSec);
    }
    this.story35CourseActive = preset.story35Course === true;
    this.story35Motion = this.story35CourseActive ? new Story35RaftMotion() : null;
    this.story35SimSec = 0;
    this.story35ActorRafts.clear();
    this.story35FallStates.clear();
    this.story35PrevActorPoses.clear();
    this.story35ExtinguisherFloorPose = null;
    this.sceneView.setStory35CourseActive(this.story35CourseActive);
    if (this.story35CourseActive && this.story35Motion) {
      this.chefPoses.clear();
      const initSnap = this.story35Motion.getSnapshot();
      for (const actorId of this.actorRoster) {
        const spawn = getStory35CourseSpawnPose(actorId, initSnap.offsets);
        this.story35ActorRafts.set(actorId, spawn.raftId);
        this.story35PrevActorPoses.set(actorId, { x: spawn.x, z: spawn.z });
        this.getStory35FallState(actorId);
      }
      this.sceneView.setStory35Poses(initSnap);
      this.sceneView.setStory35AtmosphereTime(this.story35SimSec);
    }
    this.story42 = preset.story42Course ? new Story42RaftRuntime(this.simulation) : null;
    this.story42FallStates.clear();
    this.sceneView.setStory42CourseActive(preset.story42Course === true);
    if (this.story42) {
      this.chefPoses.clear();
      this.sceneView.setStory42Poses(this.story42.getOffsets(), this.story42.elapsedSeconds);
    }
    this.world4 = preset.world4Course ? WORLD4_COURSE_SPECS[preset.world4Course] : null;
    this.world4SimSec = 0;
    this.story43Conveyor = this.world4?.key === 'story43' ? new Story43ConveyorRuntime() : null;
    this.story44Banks = this.world4?.key === 'story44' ? new Story44SlidingCounters() : null;
    this.story51Raft =
      this.world4?.key === 'story51' ? new Story51RaftRuntime({ raftStationsLocal: STORY51_RAFT_STATIONS_LOCAL_DEV }) : null;
    // Retry / course switch re-runs this: a fresh fire schedule from round second 0, no live fires.
    this.story52Fire = this.world4?.key === 'story52' ? new Story52FireRuntime() : null;
    if (this.world4) this.chefPoses.clear();
    this.syncWorld4SceneActive();
    this.horde11Soup = preset.hangryHorde11Course ? new HangryHorde11SoupRuntime(this.simulation, { recipes: HANGRY_HORDE11_RECIPE_CANDIDATES }) : null;
    this.sceneView.setHangryHorde11CourseActive(preset.hangryHorde11Course === true);
    if (this.horde11Soup) this.chefPoses.clear();
    this.surf34 = preset.surf34Course ? new SurfStory34Runtime(this.simulation) : null;
    this.sceneView.setSurf34CourseActive(preset.surf34Course === true);
    if (this.surf34) {
      this.chefPoses.clear();
      this.sceneView.setSurf34TimelineTime(0);
    }
    this.story36CourseActive = preset.story36Course === true;
    this.story36Motion = this.story36CourseActive ? new Story36RaftMotion() : null;
    this.story36SimSec = 0;
    this.story36ActorGroups.clear();
    this.story36FallStates.clear();
    this.story36PrevActorPoses.clear();
    this.story36ExtinguisherFloorPose = null;
    this.sceneView.setStory36CourseActive(this.story36CourseActive);
    if (this.story36CourseActive && this.story36Motion) {
      this.chefPoses.clear();
      const initSnap = this.story36Motion.getSnapshot();
      for (const actorId of this.actorRoster) {
        const spawn = getStory36CourseSpawnPose(actorId, initSnap.offsets);
        this.story36ActorGroups.set(actorId, spawn.groupId);
        this.story36PrevActorPoses.set(actorId, { x: spawn.x, z: spawn.z });
        this.getStory36FallState(actorId);
      }
      this.sceneView.setStory36Poses(initSnap);
      this.sceneView.setStory36AtmosphereTime(this.story36SimSec);
    }
    this.story41CourseActive = preset.story41Course === true;
    this.story41SimSec = 0;
    this.story41Traffic?.reset();
    this.story41Traffic = this.story41CourseActive
      ? new Story41StreetTrafficController(
          {
            lanes: STORY41_TRAFFIC_LANES_DEV,
            policy: STORY41_TRAFFIC_IMPACT_POLICY_DEV,
            actorRadius: STORY41_TRAFFIC_ACTOR_RADIUS_DEV
          },
          (actorId, target) => this.resolveStory41TrafficLanding(actorId, target)
        )
      : null;
    this.story41Supply?.reset();
    this.story41Supply = this.story41CourseActive ? new Story41IngredientSupply() : null;
    this.story41PrevActorPoses.clear();
    this.story41RecentTrafficImpacts = [];
    this.story41TrafficImpactsTotal = 0;
    this.story41PendingLandingByActor.clear();
    this.setSceneStory41CourseActive(this.story41CourseActive);
    if (this.story41CourseActive && this.story41Traffic) {
      this.chefPoses.clear();
      this.story41Traffic.setRoster(this.actorRoster);
      for (const actorId of this.actorRoster) {
        const spawn = this.getStory41CourseSpawnPose(actorId);
        this.story41PrevActorPoses.set(actorId, { x: spawn.x, z: spawn.z });
      }
    }
    this.story26CourseActive = preset.story26Course === true;
    this.story26SimSec = 0;
    this.story26Yaw = getStory26TurntableSnapshot(0).yawRadians;
    this.story26Riders.clear();
    this.sceneView.setStory26CourseActive(this.story26CourseActive);
    if (this.story26CourseActive) {
      this.chefPoses.clear();
      this.sceneView.setStory26TurntableAngle(this.story26Yaw);
      this.sceneView.setStory26AtmosphereTime(this.runtimeSec);
    }
    this.story25CourseActive = preset.story25Course === true;
    // Observed centre crossing (fixed piece until the cart/plank motion is confirmed).
    this.story25Passages = this.story25CourseActive ? [STORY25_CENTER_PLANK_RECT_DEV] : [];
    // Two cart rows on the fixed track; READY = left row home, right row offstage.
    this.story25Cart = this.story25CourseActive ? new Story25RailCartMotion() : null;
    if (this.story25CourseActive) this.sceneView.setStory25CartTrainOffset(0);
    this.sceneView.setStory25CourseActive(this.story25CourseActive);
    if (this.story25CourseActive) {
      this.chefPoses.clear();
      this.sceneView.setStory25AtmosphereTime(this.runtimeSec);
    }
    if (this.story24CourseActive) {
      this.chefPoses.clear();
      this.sceneView.setStory24AtmosphereTime(this.runtimeSec);
    }
    if (this.story23Motion) {
      const snap = this.story23Motion.getSnapshot();
      this.sceneView.setStory23State(snap.x, snap.skyTravel);
    }
    if (this.story12CourseActive) {
      this.extinguisher.activate(
        STORY12_EXTINGUISHER_STAND_ID,
        STORY12_EXTINGUISHER_STAND_XZ_DEV[0],
        STORY12_EXTINGUISHER_STAND_XZ_DEV[1]
      );
    } else if (this.story13CourseActive) {
      this.extinguisher.activate(
        STORY13_EXTINGUISHER_STAND_ID,
        STORY13_EXTINGUISHER_STAND_XZ_DEV[0],
        STORY13_EXTINGUISHER_STAND_XZ_DEV[1]
      );
    } else if (this.story14CourseActive) {
      this.extinguisher.activate(
        STORY14_EXTINGUISHER_STAND_ID,
        STORY14_EXTINGUISHER_STAND_XZ_DEV[0],
        STORY14_EXTINGUISHER_STAND_XZ_DEV[1]
      );
    } else if (this.story21Motion) {
      this.extinguisher.activate(
        STORY21_EXTINGUISHER_STAND_ID,
        STORY21_EXTINGUISHER_STAND_XZ_DEV[0],
        STORY21_EXTINGUISHER_STAND_XZ_DEV[1]
      );
    } else if (this.story22Motion) {
      this.extinguisher.activate(
        STORY22_EXTINGUISHER_STAND_ID,
        STORY22_EXTINGUISHER_STAND_XZ_DEV[0],
        STORY22_EXTINGUISHER_STAND_XZ_DEV[1]
      );
    } else if (this.story23Motion) {
      this.extinguisher.activate(
        STORY23_EXTINGUISHER_STAND_ID,
        STORY23_EXTINGUISHER_STAND_XZ_DEV[0],
        STORY23_EXTINGUISHER_STAND_XZ_DEV[1]
      );
    } else if (this.story24CourseActive) {
      this.extinguisher.activate(
        STORY24_EXTINGUISHER_STAND_ID,
        STORY24_EXTINGUISHER_STAND_XZ_DEV[0],
        STORY24_EXTINGUISHER_STAND_XZ_DEV[1]
      );
    } else if (this.story31CourseActive) {
      this.extinguisher.activate(
        STORY31_EXTINGUISHER_STAND_ID,
        STORY31_EXTINGUISHER_STAND_XZ_DEV[0],
        STORY31_EXTINGUISHER_STAND_XZ_DEV[1]
      );
    } else if (this.story32CourseActive) {
      this.extinguisher.activate(
        STORY32_EXTINGUISHER_STAND_ID,
        STORY32_EXTINGUISHER_STAND_XZ_DEV[0],
        STORY32_EXTINGUISHER_STAND_XZ_DEV[1]
      );
    } else if (this.story33CourseActive) {
      this.extinguisher.activate(
        STORY33_EXTINGUISHER_STAND_ID,
        STORY33_EXTINGUISHER_STAND_WORLD_POSE_DEV.x,
        STORY33_EXTINGUISHER_STAND_WORLD_POSE_DEV.z
      );
    } else if (this.story34CourseActive) {
      this.extinguisher.activate(
        STORY34_EXTINGUISHER_STAND_ID,
        STORY34_EXTINGUISHER_STAND_XZ_DEV[0],
        STORY34_EXTINGUISHER_STAND_XZ_DEV[1]
      );
    } else if (this.story35CourseActive && this.story35Motion) {
      const prepOffset = this.story35Motion.getSnapshot().offsets.prep;
      this.extinguisher.activate(
        STORY35_EXTINGUISHER_STAND_ID_DEV,
        prepOffset.x + STORY35_EXTINGUISHER_STAND_LOCAL_XZ_DEV[0],
        prepOffset.z + STORY35_EXTINGUISHER_STAND_LOCAL_XZ_DEV[1]
      );
    } else if (this.story36CourseActive && this.story36Motion) {
      const standPose = this.getStory36RedPropWorldPose(this.story36Motion.getSnapshot().offsets);
      this.extinguisher.activate(
        STORY36_STATION_IDS.northKitchen.lowerRightPropSupport,
        standPose.x,
        standPose.z
      );
    } else if (this.story41CourseActive) {
      this.extinguisher.activate(
        STORY41_EXTINGUISHER_STAND_ID,
        STORY41_EXTINGUISHER_STAND_DEV.position[0],
        STORY41_EXTINGUISHER_STAND_DEV.position[2]
      );
    } else if (this.world4?.key === 'story43') {
      this.extinguisher.activate(
        STORY43_EXTINGUISHER_STAND_ID,
        STORY43_EXTINGUISHER_STAND_XZ_DEV[0],
        STORY43_EXTINGUISHER_STAND_XZ_DEV[1]
      );
    } else if (this.world4?.key === 'story51') {
      const stand = STORY51_FIXED_STATIONS_DEV.find((st) => st.stationId === STORY51_EXTINGUISHER_STAND_ID);
      if (stand) {
        this.extinguisher.activate(STORY51_EXTINGUISHER_STAND_ID, stand.position[0], stand.position[2]);
      }
    } else if (this.world4?.key === 'story52') {
      const stand = STORY52_STATIONS_DEV.find((st) => st.stationId === STORY52_EXTINGUISHER_STAND_ID);
      if (stand) {
        this.extinguisher.activate(STORY52_EXTINGUISHER_STAND_ID, stand.position[0], stand.position[2]);
      }
    } else if (this.story26CourseActive) {
      this.extinguisher.activate(
        STORY26_EXTINGUISHER_STAND_ID,
        STORY26_EXTINGUISHER_STAND_XZ_DEV[0],
        STORY26_EXTINGUISHER_STAND_XZ_DEV[1]
      );
    } else if (this.story25CourseActive) {
      // Stand pose comes from the course's own stand station (world coordinates).
      const stand = STORY25_STATIONS.find((st) => st.stationId === STORY25_EXTINGUISHER_STAND_ID);
      if (stand) {
        this.extinguisher.activate(STORY25_EXTINGUISHER_STAND_ID, stand.position[0], stand.position[2]);
      }
    }
    this.tickAccumulatorSec = 0;

    this.activeStationMap.clear();
    for (const key of Object.keys(this.activeStationWorkCoords)) {
      delete this.activeStationWorkCoords[key];
    }
    this.ingredientFlight.clear();
    for (const key of Object.keys(this.worldEntityPositions)) {
      delete this.worldEntityPositions[key];
    }

    const activeStations = preset.world4Course && this.world4
      ? this.world4Stations()
      : preset.story42Course && this.story42
      ? this.story42.getRegistrationStations()
      : preset.hangryHorde11Course
      ? HANGRY_HORDE11_STATIONS
      : preset.surf34Course && this.surf34
      ? this.surf34.getRegistrationStations()
      : preset.story41Course
      ? STORY41_STATIONS_DEV
      : preset.story36Course
      ? getStory36RaftStationPoses(this.story36Motion!.getSnapshot())
      : preset.story35Course
      ? getStory35RaftStationPoses(this.story35Motion!.getSnapshot())
      : preset.story34Course
      ? STORY34_STATIONS
      : preset.story33Course
      ? story33StationsWithOrbit(
          STORY33_STATIONS,
          this.story33Orbit?.getSnapshot() ?? getStory33OrbitSnapshot(0)
        )
      : preset.story32Course
      ? STORY32_STATIONS
      : preset.story31Course
      ? story31StationsWithBank(STORY31_ACTIVE_STATIONS, STORY31_BANK_ID_SET, this.story31Bank?.getOffsetX() ?? 0)
      : preset.story26Course
      ? story26StationsAt(this.story26Yaw)
      : preset.story25Course
      ? [...STORY25_STATIONS, ...story25CartCellsAt(this.story25Cart?.getTrainOffsetX() ?? 0)]
      : preset.story24Course
      ? STORY24_STATIONS
      : preset.story23Course
      ? story23CourseInteractiveStationsAt(this.story23Motion!.getShuttleX())
      : preset.story22Course
        ? story22CourseInteractiveStationsAt(this.story22Motion!.getPoses())
      : preset.story21Course
        ? story21CourseInteractiveStationsAt(this.story21Motion!.getPose())
        : preset.story14Course
          ? STORY14_INTERACTIVE_STATIONS
          : preset.story13Course
            ? STORY13_INTERACTIVE_STATIONS
            : preset.story12Course
              ? STORY12_INTERACTIVE_STATIONS
              : preset.story11Course
                ? STORY11_INTERACTIVE_STATIONS
                : preset.story15Course
                  ? story15CourseInteractiveStationsAt(
                      this.story15Motion!.prepBench.getSnapshot().value,
                      this.story15Motion!.servingDeck.getSnapshot().value
                    )
                  : preset.shuttleCourse
                    ? shuttleCourseInteractiveStationsAt(SHUTTLE_PLATFORM_CONFIG_DEV.from.z)
                    : preset.rotatingIslandCourse
                      ? islandCourseStationsAt(0)
                      : preset.campfireCourse
                        ? [...KITCHEN34_ALL_INTERACTIVE_STATIONS, ...KITCHEN34_CAMPFIRE_STATIONS]
                        : KITCHEN34_ALL_INTERACTIVE_STATIONS;

    let crateIdx = 0;
    for (const st of activeStations) {
      this.activeStationMap.set(st.stationId, st);
      this.activeStationWorkCoords[st.stationId] = st.workPoint;
      let crateIng = st.defaultCrateIngredientId;
      if (st.simKind === 'ingredient_crate') {
        crateIng =
          (preset.story11Course ||
            preset.story12Course ||
            preset.story13Course ||
            preset.story14Course ||
            preset.story21Course ||
            preset.story22Course ||
            preset.story23Course ||
            preset.story24Course ||
            preset.story25Course ||
            preset.story26Course ||
            preset.story31Course ||
            preset.story32Course ||
            preset.story33Course ||
            preset.story34Course ||
            preset.story35Course ||
            preset.story36Course ||
            preset.surf34Course ||
            preset.story41Course ||
            preset.hangryHorde11Course ||
            preset.story42Course ||
            preset.world4Course !== undefined) &&
          st.defaultCrateIngredientId
            ? st.defaultCrateIngredientId
            : preset.crateIngredients[crateIdx % preset.crateIngredients.length] ?? crateIng;
        crateIdx += 1;
        if (crateIng) {
          this.crateIngredientMap.set(st.stationId, crateIng);
        }
      }
      this.simulation.addStation(st.stationId, st.simKind, crateIng);
      const initial = preset.containerOverrides?.[st.stationId] ?? st.initialContainer;
      if (initial) {
        this.simulation.spawnContainer(initial.containerId, initial.kind, st.stationId);
      }
    }

    if (preset.shuttleCourse) {
      const initialZ = SHUTTLE_PLATFORM_CONFIG_DEV.from.z;
      for (const beltSpec of [SHUTTLE_BELTS.belt_north, SHUTTLE_BELTS.belt_south]) {
        for (const slotId of beltSpec.slotStationIds) {
          this.simulation.addStation(slotId, 'counter');
          this.activeStationWorkCoords[slotId] = shuttleBeltSlotWorldPos(beltSpec.beltId, 0, initialZ);
        }
      }
    }

    if (preset.story25Course) {
      this.syncStory25CartStations(this.story25Cart?.getTrainOffsetX() ?? 0);
    }

    if (preset.story42Course && this.story42) {
      // Hidden system actor that moves items along the rim belts into the raft trash bins.
      this.story42.registerEngineExtras();
    }

    if (preset.surf34Course && this.surf34) {
      // Belt slots + wave system actor, then only phase-0 stations stay targetable.
      this.surf34.registerEngineExtras();
      const initial = this.surf34.getInitialSync();
      for (const st of initial.upserts) {
        this.activeStationMap.set(st.stationId, st);
        this.activeStationWorkCoords[st.stationId] = st.workPoint;
      }
      for (const id of initial.removals) this.activeStationMap.delete(id);
    }

    this.courseGrillStationIds = activeStations.filter((st) => st.simKind === 'grill').map((st) => st.stationId);
    this.applyGrillHeatRates();
    // Unlit campfire starts at rate 0: roasting waits for fuel (progress preserved, not reset).
    this.campfireFuel?.applyToSimulation(this.simulation, CAMPFIRE_STATION_ID, CAMPFIRE_BASE_HEAT_RATE);

    this.orderArrival = new KitchenOrderArrivalState(
      preset.recipeIds,
      KITCHEN_ORDER_ARRIVAL_CONFIG_DEV
    );
    for (const recipeId of this.orderArrival.seed()) {
      this.orderCounter += 1;
      this.simulation.addOrder(`ord_k34_${this.orderCounter}`, recipeId);
    }

    this.bridge = new KitchenVisualBridge({
      simulation: this.simulation,
      fxSystem: this.fxSystem,
      stationWorldPositions: this.activeStationWorkCoords,
      worldEntityPositions: this.worldEntityPositions
    });
    this.presentationFx = new KitchenPresentationFx({
      anchor: (entityId, stationId) => this.sceneView.getAnchorObject(entityId, stationId),
      setLook: (entityId, look: SurfaceLook) => {
        this.looksRecorded.push(`${entityId}/${look}`);
      },
      warn: (entityId) => {
        this.lastActionMessage = `과열 경고! (${entityId})`;
      }
    });
    this.lastActionMessage = this.world4
      ? `코스 전환: ${preset.labelKo} (개발 배치 · ${this.world4.summaryKo})`
      : preset.story42Course
      ? `코스 전환: ${preset.labelKo} (개발 배치 · 두 뗏목 분리↔접안 · 접안 때만 건너감 · 가장자리 벨트→쓰레기통 · 물에 빠지면 복귀 · 주기/속도 _DEV)`
      : preset.hangryHorde11Course
      ? `코스 전환: ${preset.labelKo} (개발 배치 · 버튼 손질대(C)로 채소 손질 → 냄비 3재료 수프 → 접시 배식 · 반납 접시 싱크 세척 · 치수/주기/점수 _DEV)`
      : preset.surf34Course
      ? `코스 전환: ${preset.labelKo} (개발 배치 · 파도마다 4단계 배치 전환: 분단 → 벨트(폐기구행) → 바람 도마 → 미로 · 배치/주기/벨트 _DEV)`
      : preset.story41Course
      ? `코스 전환: ${preset.labelKo} (개발 배치 · 좌/우 고정 주방 + 2차선 도로 차량 · 좌 쌀·김 / 우 생선·새우 이동 벨트 · 우측 반납→좌측 싱크 세척 + 소화기 · 치수·주기·충돌결과 _DEV)`
      : preset.story36Course
      ? `코스 전환: ${preset.labelKo} (개발 배치 · 광산 왕복 보급선 → 폭포 전환 → 야외 강 뗏목 이동 · 소고기/닭고기 부리토 · 무세척 접시 자동 반환 & 붉은 물체 소화기 _DEV)`
      : preset.story35Course
      ? `코스 전환: ${preset.labelKo} (개발 배치 · 좌 튀김/배식 뗏목 ↔ 우 손질/세척 뗏목 교환 · 튀김 뗏목 북측 경유 · 치킨/감자 튀김 3종 · 더러운 접시 세척 + 소화기 _DEV)`
      : preset.story34Course
      ? `코스 전환: ${preset.labelKo} (개발 배치 · 좌/우 외곽 Y0 + 중앙 Y0.7 분리 구역 · 청록/보라 양방향 포털 2쌍 · 버거 4종 · 더러운 접시 반환/세척 · 치수/높이 _DEV)`
      : preset.story33Course
      ? `코스 전환: ${preset.labelKo} (개발 배치 · 중앙 접시/4방 작업대 고정 + 내/외측 역방향 회전 재료 상자 4개 · 치즈/페페로니 피자 · 더러운 접시 반환/세척 · 치수/주기 _DEV)`
      : preset.story32Course
      ? `코스 전환: ${preset.labelKo} (개발 배치 · 좌/중앙/우 고정 3섬 + 교대 돌다리 · 북측 양방향 포털 · 무세척 보라 패드 접시 반환 · 치수/주기/안전복귀 _DEV)`
      : preset.story31Course
      ? `코스 전환: ${preset.labelKo} (개발 배치 · 아래 주방 Y0 + 중앙 계단 + 위 서비스 Y0.7 · 도우/토마토/치즈 → 오븐 피자 · 보라 패드 반환 세척 + 소화기 · 치수/높이/스폰 _DEV)`
      : preset.story26Course
      ? `코스 전환: ${preset.labelKo} (개발 배치 · 중앙 회전판(화구3·접시4) 보유 22초/회전 8초 +90° DEV · 외곽 고정 상자·도마·싱크·배식/반환 · 세척 반환 + 소화기 · 치수/주기/스폰 _DEV)`
      : preset.story25Course
      ? `코스 전환: ${preset.labelKo} (개발 배치 · 좌우 광산 주방 · 고기/닭고기 부리토 · 싱크 세척 반환 + 소화기 · 연결 통로 기믹은 관찰 확정 후 연결 · 치수/스폰 _DEV)`
      : preset.story24Course
      ? `코스 전환: ${preset.labelKo} (개발 배치 · 좌우 광산 바닥 + 아래 다리 · 냄비 밥/팬 볶기/또르띠야 부리토 · 싱크 세척 반환 + 소화기 · 치수/스폰 _DEV)`
      : preset.story23Course
      ? `코스 전환: ${preset.labelKo} (개발 배치 · 분리 좌우 주방 + X 왕복 전달 바구니 + 싱크 세척 반환 + 소화기 · 치수/속도 _DEV)`
      : preset.story22Course
      ? `코스 전환: ${preset.labelKo} (개발 배치 · 3바구니 + 중앙 Z 왕복 + 무세척 접시 반환 가정 + 소화기 · 치수/운동 _DEV)`
      : preset.story21Course
        ? `코스 전환: ${preset.labelKo} (개발 배치 · X/Z 이동 뗏목 + 투척·튀김기 + 무세척 접시 반환 개발정책 + 소화기 · 치수/경로 _DEV)`
      : preset.story14Course
        ? `코스 전환: ${preset.labelKo} (개발 배치 · 바닥 컨베이어 + 싱크 세척 + 소화기 · 치수/벨트속도 _DEV)`
      : preset.story13Course
        ? `코스 전환: ${preset.labelKo} (개발 배치 · 싱크 세척 반환 + 소화기 도구 · 치수/간격 _DEV)`
      : preset.story12Course
        ? `코스 전환: ${preset.labelKo} (개발 배치 · 중앙 쌀·생선·김 · 무세척 접시 반환 개발정책 · 치수/규칙 원작 미측정)`
        : preset.story11Course
          ? `코스 전환: ${preset.labelKo} (개발 배치 · 무세척 깨끗한 접시 반환 개발정책 · 원작 치수/규칙 미측정)`
      : preset.story15Course
        ? `코스 전환: ${preset.labelKo} (원작 1-5 개발 후보 · 도마/배식 곤돌라 독립 주기 이동 · 원작 수치 미실측)`
      : preset.shuttleCourse
        ? `코스 전환: ${preset.labelKo} (레버 Space 발판 이동 · 속도 ${SHUTTLE_SPEED_DEV}u/s · 양방향 벨트 · 원작 미실측)`
      : preset.rotatingIslandCourse
        ? `코스 전환: ${preset.labelKo} (반 바퀴 ${ISLAND_TURN_SECONDS_DEV}초 · 자동 복귀 ${ISLAND_RETURN_DELAY_SECONDS_DEV ?? '끔'}초 · 원작 미실측)`
        : isDlcCoursePreset(courseId)
          ? `코스 전환: ${preset.labelKo} (${preset.recipeIds.length}종 · DLC 후보 · 시간·용량 미실측 개발값)`
          : `코스 전환: ${preset.labelKo} (${preset.recipeIds.length}종)`;
    this.syncVisualsNow(0, 0, 0, undefined);
  }

  /** Base22 + DLC31 (53 ids). Dispenser outputs are machine modifiers, not crate ingredients. */
  public setCrateIngredient(crateStationId: string, ingredientId: string): void {
    const placement = this.activeStationMap.get(crateStationId) ?? STATION_MAP.get(crateStationId);
    if (!placement || placement.simKind !== 'ingredient_crate') {
      throw new Error(`Invalid crate stationId: ${crateStationId}`);
    }
    if (!INGREDIENT_CATALOG_BY_ID.has(ingredientId)) {
      throw new Error(`Unsupported ingredient: ${ingredientId}`);
    }
    this.simulation.addStation(crateStationId, 'ingredient_crate', ingredientId);
    this.crateIngredientMap.set(crateStationId, ingredientId);
    const label = ingredientLabel(ingredientId);
    this.lastActionMessage = `${placement.labelKo} 재료 변경 -> ${label} (${ingredientId})`;
    this.syncVisualsNow(0, 0, 0, undefined);
  }

  /**
   * Base stations keep the original distance + facing score. A DLC appliance wins only when the chef
   * stands inside its approach pocket and faces it, so corner machines never steal base targets.
   */
  private directionScore(dx: number, dz: number, fwdX: number, fwdZ: number): number {
    const dist = Math.hypot(dx, dz);
    const inv = dist > 1e-4 ? 1 / dist : 0;
    const dot = dist > 1e-4 ? (dx * fwdX + dz * fwdZ) * inv : 1;
    const facingWeight = this.story23Motion ? 0.9 : 0.14;
    return dist + (1 - dot) * facingWeight;
  }

  public findNearestStation(
    chefX: number,
    chefZ: number,
    yawRad = 0,
    maxDist = 1.65
  ): Kitchen34StationPlacement | null {
    if (!this.canActorInteract(this.actorId)) {
      return null;
    }
    const fwdX = Math.sin(yawRad);
    const fwdZ = Math.cos(yawRad);

    if (!this.isCustomLayoutCourseActive()) {
      // Several DLC targets may share one pocket (grill + bellows hook): the best-faced one wins.
      let pocketBest: Kitchen34StationPlacement | null = null;
      let pocketBestDot = DLC_APPROACH_MIN_FACING_DOT;
      for (const s of KITCHEN34_ALL_INTERACTIVE_STATIONS) {
        if (!s.approachXZ) continue;
        if (Math.hypot(chefX - s.approachXZ[0], chefZ - s.approachXZ[1]) > DLC_APPROACH_RADIUS) continue;
        const dx = s.position[0] - chefX;
        const dz = s.position[2] - chefZ;
        const dist = Math.hypot(dx, dz);
        if (dist > maxDist || dist < 1e-4) continue;
        const dot = (dx * fwdX + dz * fwdZ) / dist;
        if (dot >= pocketBestDot) {
          pocketBestDot = dot;
          pocketBest = s;
        }
      }
      if (pocketBest) return pocketBest;
    }

    let best: Kitchen34StationPlacement | null = null;
    let bestScore = Infinity;

    const candidates = this.world4
      ? this.world4Stations()
      : this.story42
      ? this.story42.activeStations()
      : this.horde11Soup
      ? HANGRY_HORDE11_STATIONS
      : this.surf34
      ? this.surf34.activeStations()
      : this.story41CourseActive
      ? STORY41_STATIONS_DEV
      : this.story36CourseActive && this.story36Motion
      ? getStory36RaftStationPoses(this.story36Motion.getSnapshot())
      : this.story35CourseActive && this.story35Motion
      ? getStory35RaftStationPoses(this.story35Motion.getSnapshot())
      : this.story34CourseActive
      ? STORY34_STATIONS
      : this.story33CourseActive
      ? story33StationsWithOrbit(
          STORY33_STATIONS,
          this.story33Orbit?.getSnapshot() ?? getStory33OrbitSnapshot(0)
        )
      : this.story32CourseActive
      ? STORY32_STATIONS
      : this.story31CourseActive
      ? story31StationsWithBank(STORY31_ACTIVE_STATIONS, STORY31_BANK_ID_SET, this.story31Bank?.getOffsetX() ?? 0)
      : this.story26CourseActive
      ? story26StationsAt(this.story26Yaw)
      : this.story25CourseActive
      ? [...STORY25_STATIONS, ...story25OnStageCartCellsAt(this.story25Cart?.getTrainOffsetX() ?? 0)]
      : this.story24CourseActive
      ? STORY24_STATIONS
      : this.story23Motion
      ? story23CourseInteractiveStationsAt(this.story23Motion.getShuttleX())
      : this.story22Motion
        ? story22CourseInteractiveStationsAt(this.story22Motion.getPoses())
      : this.story21Motion
        ? story21CourseInteractiveStationsAt(this.story21Motion.getPose())
        : this.story14CourseActive
        ? STORY14_INTERACTIVE_STATIONS
        : this.story13CourseActive
        ? STORY13_INTERACTIVE_STATIONS
      : this.story12CourseActive
        ? STORY12_INTERACTIVE_STATIONS
        : this.story11CourseActive
          ? STORY11_INTERACTIVE_STATIONS
        : this.story15Motion
          ? story15CourseInteractiveStationsAt(
              this.story15Motion.prepBench.getSnapshot().value,
              this.story15Motion.servingDeck.getSnapshot().value
            )
          : this.shuttleState
            ? // Kevin 1: platform equipment only from the deck or the dock it is docked at.
              shuttleReachableStationsAt(chefX, chefZ, this.shuttleState.getSnapshot())
            : this.islandRotation
              ? islandCourseStationsAt(resolveIslandAngleRadians(this.islandRotation.getSnapshot()))
              : this.campfireFuel
                ? [...KITCHEN34_INTERACTIVE_STATIONS, ...KITCHEN34_CAMPFIRE_STATIONS]
                : KITCHEN34_INTERACTIVE_STATIONS;
    const chefFloorY = this.story36CourseActive
      ? this.getCourseFloorHeightFor(this.actorId, chefX, chefZ)
      : this.story34CourseActive
      ? this.getCourseFloorHeightFor(this.actorId, chefX, chefZ)
      : this.courseFloorSpec
        ? this.getCourseFloorHeight(chefX, chefZ)
        : 0;
    const actorRegion = this.story34CourseActive ? this.getStory34ActorRegion(this.actorId) : null;
    for (const s of candidates) {
      if (actorRegion !== null && STORY34_STATION_REGION_BY_ID[s.stationId] !== actorRegion) continue;
      // 5-2: a station on fire cannot be used until it is put out (DEV rule).
      if (this.story52Fire?.isStationBurning(s.stationId)) continue;
      const doubleSpan = this.world4
        ? this.world4.doubleSpanHalfXZ[s.stationId]
        : this.story41CourseActive
        ? STORY41_DOUBLE_SPAN_STATION_HALF_XZ_DEV[s.stationId]
        : this.story36CourseActive
          ? STORY36_DOUBLE_SPAN_STATION_HALF_XZ_DEV[s.stationId]
          : undefined;
      const extraHalfX = doubleSpan ? Math.max(0, doubleSpan[0] - 0.35) : 0;
      const targetX =
        extraHalfX > 0
          ? Math.max(s.position[0] - extraHalfX, Math.min(chefX, s.position[0] + extraHalfX))
          : s.position[0];
      const dx = targetX - chefX;
      const dz = s.position[2] - chefZ;
      const distance = Math.hypot(dx, dz);
      if (distance > maxDist) continue;
      // Elevated/multi-deck courses: only enforce physical elevation delta, not group IDs.
      if (
        (this.story34CourseActive || this.story36CourseActive) &&
        Math.abs(s.position[1] - chefFloorY) > 0.25
      ) {
        continue;
      }
      if (this.courseFloorSpec && !isStory31StationReachable(chefFloorY, s.position[1])) continue;
      if (this.world4?.key === 'story52' && s.simKind === 'trash_bin') {
        // The southwest plate and bin share an approach. A close, direct aim
        // selects the bin; device-neutral proximity scoring handles other stations.
        if (
          distance > 1e-4 &&
          distance <= STORY52_TRASH_REACH_DEV &&
          dx * fwdX + dz * fwdZ >= distance * STORY52_TRASH_MIN_FACING_DOT_DEV
        ) {
          return s;
        }
        continue;
      }
      const score = this.directionScore(dx, dz, fwdX, fwdZ);
      if (score < bestScore) {
        bestScore = score;
        best = s;
      }
    }
    return best;
  }

  private isButtonTargetWinning(
    chefX: number,
    chefZ: number,
    yawRad: number,
    nearestStation: Kitchen34StationPlacement | null
  ): boolean {
    if (!this.islandRotation) return false;
    const bdx = ISLAND_BUTTON_XZ[0] - chefX;
    const bdz = ISLAND_BUTTON_XZ[1] - chefZ;
    if (Math.hypot(bdx, bdz) > ISLAND_BUTTON_REACH) return false;
    if (!nearestStation) return true;
    const fwdX = Math.sin(yawRad);
    const fwdZ = Math.cos(yawRad);
    return (
      this.directionScore(bdx, bdz, fwdX, fwdZ) <=
      this.directionScore(nearestStation.position[0] - chefX, nearestStation.position[2] - chefZ, fwdX, fwdZ)
    );
  }

  private isShuttleLeverWinning(
    chefX: number,
    chefZ: number,
    yawRad: number,
    nearestStation: Kitchen34StationPlacement | null
  ): 'north' | 'south' | null {
    if (!this.shuttleState) return null;
    const leverId = getNearestShuttleLever(chefX, chefZ);
    if (!leverId) return null;
    const lx = 3.35;
    const lz = leverId === 'north' ? -3.05 : 3.05;
    if (!nearestStation) return leverId;
    const fwdX = Math.sin(yawRad);
    const fwdZ = Math.cos(yawRad);
    const lScore = this.directionScore(lx - chefX, lz - chefZ, fwdX, fwdZ);
    const sScore = this.directionScore(
      nearestStation.position[0] - chefX,
      nearestStation.position[2] - chefZ,
      fwdX,
      fwdZ
    );
    return lScore <= sScore ? leverId : null;
  }

  /**
   * Throws the active chef's held single ingredient (`ready` or `prepared`) parabolically along
   * `yawRad`. Containers, plates, pots, cooked/finished dishes, backpack, bellows, and wood are
   * rejected without mutating simulation ownership.
   */
  public throwHeldIngredientAt(
    chefX: number,
    chefZ: number,
    yawRad: number
  ): { readonly ok: boolean; readonly message: string } {
    if (!this.canActorInteract(this.actorId)) {
      this.lastActionMessage = this.story41CourseActive
        ? '차량 충돌 경직 중에는 던질 수 없습니다.'
        : '낙하·복귀 중에는 던질 수 없습니다.';
      return { ok: false, message: this.lastActionMessage };
    }
    if (!Number.isFinite(chefX) || !Number.isFinite(chefZ) || !Number.isFinite(yawRad)) {
      this.lastActionMessage = '던지기 좌표가 유효하지 않습니다.';
      return { ok: false, message: this.lastActionMessage };
    }
    if (this.woodSupply.getSnapshot().heldItem !== null) {
      this.lastActionMessage = '장작은 던질 수 없습니다 (모닥불 Space 투입 · 공급대 Space 반납).';
      return { ok: false, message: this.lastActionMessage };
    }
    if (this.bellowsHolderActorId === this.actorId) {
      this.lastActionMessage = '풀무는 던질 수 없습니다 (걸이에서 Space로 내려놓기).';
      return { ok: false, message: this.lastActionMessage };
    }
    if (this.extinguisher.getHolderActorId() === this.actorId) {
      this.lastActionMessage = '소화기는 던질 수 없습니다 (빈 작업대나 바닥에 Space로 내려놓기).';
      return { ok: false, message: this.lastActionMessage };
    }

    const runtime = this.simulation.getRuntimeEntitiesSnapshot();
    const heldCont = runtime.containers.find(
      (c) => c.ownerType === 'ACTOR_HAND' && c.ownerId === this.actorId
    );
    if (heldCont) {
      this.lastActionMessage = '접시·냄비·완성 요리는 던질 수 없습니다 (개별 재료만 투척 가능).';
      return { ok: false, message: this.lastActionMessage };
    }

    const heldIng = runtime.ingredients.find(
      (i) => i.ownerType === 'ACTOR_HAND' && i.ownerId === this.actorId
    );
    if (!heldIng) {
      this.lastActionMessage = '손에 던질 재료가 없습니다.';
      return { ok: false, message: this.lastActionMessage };
    }
    if (
      this.ingredientFlight.hasFlight(heldIng.entityId) ||
      this.ingredientFlight.hasFloorItem(heldIng.entityId)
    ) {
      this.lastActionMessage = '이미 던져진 재료입니다.';
      return { ok: false, message: this.lastActionMessage };
    }

    const res = this.simulation.throwHeldIngredient(this.actorId, heldIng.revision);
    if (!res.ok) {
      this.lastActionMessage =
        res.reason === 'PROCESSED_INGREDIENT_CANNOT_THROW'
          ? '조리 중이거나 조리 완료된 음식은 던질 수 없습니다.'
          : `던지기 불가: ${res.reason}`;
      return { ok: false, message: this.lastActionMessage };
    }

    const launchFloorY = this.story34CourseActive
      ? this.getCourseFloorHeightFor(this.actorId, chefX, chefZ)
      : 0;
    this.ingredientFlight.launch({
      entityId: res.entityId,
      ingredientId: res.ingredientId,
      prep: res.prep,
      revision: res.revision,
      throwerActorId: this.actorId,
      originX: chefX,
      originZ: chefZ,
      yawRad
    });
    if (this.story34CourseActive) {
      this.story34FlightLaunchFloorY.set(res.entityId, launchFloorY);
    }
    this.syncWorldEntityPositions();
    this.lastActionMessage = `${ingredientLabel(res.ingredientId)} 던짐!`;
    return { ok: true, message: this.lastActionMessage };
  }

  private tryFloorIngredientPickup(
    chefX: number,
    chefZ: number,
    yawRad: number,
    target: Kitchen34StationPlacement | null,
    buttonWinning: boolean,
    leverWinning: 'north' | 'south' | null,
    runtime: ReturnType<KitchenSimulation['getRuntimeEntitiesSnapshot']>,
    handFull: boolean
  ): { readonly ok: boolean; readonly action: string; readonly message: string } | null {
    const floorHitRaw = this.ingredientFlight.findNearestFloorItem(
      chefX,
      chefZ,
      yawRad,
      FLOOR_PICKUP_REACH_DEV
    );
    const floorHit = (() => {
      if (
        !this.story34CourseActive &&
        !(this.story35CourseActive && this.story35Motion) &&
        !(this.story36CourseActive && this.story36Motion)
      ) {
        return floorHitRaw;
      }
      const fwdX = Math.sin(yawRad);
      const fwdZ = Math.cos(yawRad);
      let best: {
        readonly item: (typeof floorHitRaw extends null ? never : NonNullable<typeof floorHitRaw>['item']);
        readonly distance: number;
        readonly score: number;
      } | null = null;
      const actorRegion = this.story34CourseActive ? this.getStory34ActorRegion(this.actorId) : null;
      const story35Snap = this.story35CourseActive && this.story35Motion ? this.story35Motion.getSnapshot() : null;
      const story36Snap = this.story36CourseActive && this.story36Motion ? this.story36Motion.getSnapshot() : null;
      const chefRaft = story35Snap
        ? this.story35ActorRafts.get(this.actorId) ?? story35RaftAt(chefX, chefZ, story35Snap.offsets)
        : null;
      const chefFloorY36 = story36Snap ? this.getCourseFloorHeightFor(this.actorId, chefX, chefZ) : 0;
      for (const item of this.ingredientFlight.getFloorItems()) {
        const worldY = this.worldEntityPositions[item.entityId]?.[1] ?? item.worldY;
        if (actorRegion !== null) {
          if (sampleStory34FloorRegion(item.worldX, item.worldZ) !== actorRegion) continue;
          if (!isStory34GroundItemSupported(item.worldX, worldY, item.worldZ, actorRegion)) continue;
        } else if (story35Snap) {
          if (!isStory35GroundItemSupported(item.worldX, worldY, item.worldZ, story35Snap.offsets, chefRaft ?? undefined)) {
            continue;
          }
          if (
            !story35Snap.centralJoinOpen &&
            chefRaft !== null &&
            story35RaftAt(item.worldX, item.worldZ, story35Snap.offsets, chefRaft) !== chefRaft
          ) {
            continue;
          }
        } else if (story36Snap) {
          if (!isStory36GroundItemSupported(item.worldX, worldY, item.worldZ, story36Snap.offsets)) {
            continue;
          }
          if (Math.abs(worldY - chefFloorY36) > 0.25) continue;
        }
        const dx = item.worldX - chefX;
        const dz = item.worldZ - chefZ;
        const dist = Math.hypot(dx, dz);
        if (dist > FLOOR_PICKUP_REACH_DEV) continue;
        const dot = dist > 1e-4 ? (dx * fwdX + dz * fwdZ) / dist : 1;
        const score = dist + (1 - dot) * 0.14;
        if (!best || score < best.score) {
          best = { item, distance: dist, score };
        }
      }
      return best;
    })();
    if (!floorHit) return null;

    if (handFull) {
      if (!target && !buttonWinning && !leverWinning) {
        this.lastActionMessage = '바닥 재료를 집으려면 손을 비우세요.';
        return { ok: false, action: 'pickup_floor_rejected', message: this.lastActionMessage };
      }
      return null;
    }

    const fwdX = Math.sin(yawRad);
    const fwdZ = Math.cos(yawRad);
    let competingScore = Infinity;
    if (buttonWinning) {
      competingScore = this.directionScore(ISLAND_BUTTON_XZ[0] - chefX, ISLAND_BUTTON_XZ[1] - chefZ, fwdX, fwdZ);
    } else if (leverWinning) {
      const lz = leverWinning === 'north' ? -3.05 : 3.05;
      competingScore = this.directionScore(3.35 - chefX, lz - chefZ, fwdX, fwdZ);
    } else if (target) {
      const beltEp = SHUTTLE_ALL_BELT_ENDPOINT_IDS.get(target.stationId);
      const beltHasExit =
        beltEp?.endpoint === 'exit' &&
        (this.shuttleBelts?.[beltEp.beltId].peekExit() ?? null) !== null;
      const stationSlotId =
        runtime.stations.find((s) => s.stationId === target.stationId)?.occupiedEntityId ?? null;
      const stationEmptyHandAction =
        beltHasExit ||
        target.simKind === 'wood_supply' ||
        (target.simKind === 'tool_hook' && this.bellowsHolderActorId === null) ||
        target.simKind === 'ingredient_crate' ||
        stationSlotId !== null;
      if (stationEmptyHandAction) {
        competingScore = this.directionScore(
          target.position[0] - chefX,
          target.position[2] - chefZ,
          fwdX,
          fwdZ
        );
      }
    }

    if (competingScore < floorHit.score && floorHit.distance > 0.55) {
      return null;
    }

    const res = this.simulation.pickupWorldIngredient(
      this.actorId,
      floorHit.item.entityId,
      floorHit.item.revision
    );
    if (!res.ok) {
      if (
        res.reason === 'INGREDIENT_NOT_FOUND' ||
        res.reason === 'INGREDIENT_NOT_WORLD' ||
        res.reason === 'INGREDIENT_CONSUMED'
      ) {
        this.ingredientFlight.removeFloorItem(floorHit.item.entityId);
        this.syncWorldEntityPositions();
      }
      return null;
    }

    this.ingredientFlight.removeFloorItem(floorHit.item.entityId);
    this.syncWorldEntityPositions();
    this.lastActionMessage = `바닥에서 ${ingredientLabel(res.ingredientId)} 집음`;
    this.emitCue('pickup');
    return { ok: true, action: 'pickup_floor', message: this.lastActionMessage };
  }

  private hasAnyHandItem(
    runtime: ReturnType<KitchenSimulation['getRuntimeEntitiesSnapshot']>,
    actorId: string
  ): boolean {
    return (
      runtime.ingredients.some((i) => i.ownerType === 'ACTOR_HAND' && i.ownerId === actorId) ||
      runtime.containers.some((c) => c.ownerType === 'ACTOR_HAND' && c.ownerId === actorId) ||
      this.bellowsHolderActorId === actorId ||
      (this.woodSupplies.get(actorId)?.getSnapshot().heldItem ?? null) !== null ||
      this.extinguisher.getHolderActorId() === actorId
    );
  }

  private resolveSafeExtinguisherDropXZ(
    chefX: number,
    chefZ: number,
    yawRad: number
  ): readonly [number, number] {
    const obstacles = this.getCourseObstacles();
    const isSafe = (x: number, z: number): boolean => {
      if (!Number.isFinite(x) || !Number.isFinite(z)) return false;
      if (!this.isCoursePositionWalkableFor(this.actorId, x, z)) return false;
      for (const box of obstacles) {
        if (
          x >= box.minX - 0.24 &&
          x <= box.maxX + 0.24 &&
          z >= box.minZ - 0.24 &&
          z <= box.maxZ + 0.24
        ) {
          return false;
        }
      }
      return true;
    };
    const fwdX = Math.sin(yawRad);
    const fwdZ = Math.cos(yawRad);
    for (const dist of [0.58, 0.36, 0.18, 0]) {
      const cx = chefX + fwdX * dist;
      const cz = chefZ + fwdZ * dist;
      if (isSafe(cx, cz)) return [cx, cz];
    }
    return [chefX, chefZ];
  }

  private findBurningTargetInSprayAim(
    chefX: number,
    chefZ: number,
    yawRad: number
  ): {
    readonly station: Kitchen34StationPlacement;
    readonly containerId: string;
    readonly distance: number;
  } | null {
    if (!Number.isFinite(chefX) || !Number.isFinite(chefZ) || !Number.isFinite(yawRad)) {
      return null;
    }
    const policy = this.extinguisher.getPolicy();
    const fwdX = Math.sin(yawRad);
    const fwdZ = Math.cos(yawRad);
    const runtime = this.simulation.getRuntimeEntitiesSnapshot();
    const burningByStation = new Map<string, string>();
    for (const cont of runtime.containers) {
      if (cont.ownerType !== 'STATION_SLOT' || !cont.ownerId) continue;
      if (cont.ruined && !this.extinguishedContainerIds.has(cont.containerId)) {
        burningByStation.set(cont.ownerId, cont.containerId);
      }
    }
    if (burningByStation.size === 0) return null;

    let best: { station: Kitchen34StationPlacement; containerId: string; distance: number; score: number } | null = null;
    const burningRegion = this.story34CourseActive ? this.getStory34ActorRegion(this.actorId) : null;
    for (const [stationId, containerId] of burningByStation.entries()) {
      if (burningRegion !== null && STORY34_STATION_REGION_BY_ID[stationId] !== burningRegion) continue;
      const st = this.activeStationMap.get(stationId);
      if (!st) continue;
      const dx = st.position[0] - chefX;
      const dz = st.position[2] - chefZ;
      const dist = Math.hypot(dx, dz);
      if (dist > policy.sprayRangeDev || dist < 1e-4) continue;
      const dot = (dx * fwdX + dz * fwdZ) / dist;
      if (dot < policy.minFacingDotDev) continue;
      const score = dist + (1 - dot) * 0.25;
      if (!best || score < best.score) {
        best = { station: st, containerId, distance: dist, score };
      }
    }
    return best ? { station: best.station, containerId: best.containerId, distance: best.distance } : null;
  }

  private tryExtinguisherInteract(
    chefX: number,
    chefZ: number,
    yawRad: number,
    target: Kitchen34StationPlacement | null,
    runtime: ReturnType<KitchenSimulation['getRuntimeEntitiesSnapshot']>,
    handFull: boolean,
    holdingExtinguisher: boolean
  ): { readonly ok: boolean; readonly action: string; readonly message: string } | null {
    if (!this.extinguisher.isActive()) return null;

    const fwdX = Math.sin(yawRad);
    const fwdZ = Math.cos(yawRad);
    const owner = this.extinguisher.getOwner();
    const homeStand = this.extinguisher.getHomeStand();
    const story36StandPose =
      this.story36CourseActive && this.story36Motion
        ? this.getStory36RedPropWorldPose(this.story36Motion.getSnapshot().offsets)
        : null;
    const liveStandPos = this.story35CourseActive
      ? this.activeStationMap.get(homeStand.stationId)?.position
      : story36StandPose
        ? ([story36StandPose.x, story36StandPose.y, story36StandPose.z] as const)
        : undefined;
    const standX = liveStandPos ? liveStandPos[0] : homeStand.x;
    const standZ = liveStandPos ? liveStandPos[2] : homeStand.z;
    const standDx = standX - chefX;
    const standDz = standZ - chefZ;
    const standDist = Math.hypot(standDx, standDz);
    const actorRegion = this.story34CourseActive ? this.getStory34ActorRegion(this.actorId) : null;
    const standWinning =
      (actorRegion === null ||
        STORY34_STATION_REGION_BY_ID[homeStand.stationId] === actorRegion) &&
      standDist <= 1.65 &&
      (!target ||
        this.directionScore(standDx, standDz, fwdX, fwdZ) <=
          this.directionScore(target.position[0] - chefX, target.position[2] - chefZ, fwdX, fwdZ));

    if (holdingExtinguisher) {
      if (standWinning) {
        const standOccupied = runtime.stations.some(
          (s) => s.stationId === homeStand.stationId && s.occupiedEntityId !== null
        );
        if (standOccupied) {
          this.lastActionMessage = '거치대에 물건이 놓여 있어 소화기를 올려놓을 수 없습니다 (빈 작업대/바닥 이용).';
          return { ok: false, action: 'extinguisher_place_rejected', message: this.lastActionMessage };
        }
        this.extinguisher.placeOnStand();
        this.story35ExtinguisherFloorPose = null;
        this.story36ExtinguisherFloorPose = null;
        if (this.story34CourseActive) {
          this.story34ExtinguisherRegion =
            STORY34_STATION_REGION_BY_ID[homeStand.stationId] ?? 'left';
        }
        this.lastActionMessage = '소화기를 받침대에 내려놓았습니다.';
        return { ok: true, action: 'extinguisher_place_stand', message: this.lastActionMessage };
      }
      if (target) {
        if (target.simKind === 'counter' || target.simKind === 'chopping_board') {
          const slotOccupied = runtime.stations.some(
            (s) => s.stationId === target.stationId && s.occupiedEntityId !== null
          );
          if (slotOccupied) {
            this.lastActionMessage = '비어 있는 작업대에만 소화기를 내려놓을 수 있습니다.';
            return { ok: false, action: 'extinguisher_place_rejected', message: this.lastActionMessage };
          }
          this.extinguisher.placeOnStation(target.stationId);
          this.story35ExtinguisherFloorPose = null;
          this.story36ExtinguisherFloorPose = null;
          if (this.story34CourseActive) {
            this.story34ExtinguisherRegion =
              STORY34_STATION_REGION_BY_ID[target.stationId] ?? actorRegion ?? 'left';
          }
          this.lastActionMessage = `${target.labelKo}에 소화기를 내려놓았습니다.`;
          return { ok: true, action: 'extinguisher_place_station', message: this.lastActionMessage };
        }
        const tdx = target.position[0] - chefX;
        const tdz = target.position[2] - chefZ;
        const tDist = Math.hypot(tdx, tdz);
        const dot = tDist > 1e-4 ? (tdx * fwdX + tdz * fwdZ) / tDist : 1;
        if (dot >= 0.35) {
          this.lastActionMessage =
            '소화기는 조리·담기·배식·쓰레기 처리 대상이 아닙니다 (빈 작업대나 바닥에 내려놓으세요).';
          return { ok: false, action: 'extinguisher_place_rejected', message: this.lastActionMessage };
        }
      }
      const [dropX, dropZ] = this.resolveSafeExtinguisherDropXZ(chefX, chefZ, yawRad);
      this.extinguisher.placeOnFloor(dropX, dropZ, yawRad);
      if (this.story35CourseActive && this.story35Motion) {
        const offsets = this.story35Motion.getSnapshot().offsets;
        const raftId =
          story35RaftAt(dropX, dropZ, offsets, this.story35ActorRafts.get(this.actorId)) ??
          this.story35ActorRafts.get(this.actorId) ??
          'prep';
        this.story35ExtinguisherFloorPose = {
          raftId,
          localX: dropX - offsets[raftId].x,
          localZ: dropZ - offsets[raftId].z,
          rotationY: yawRad
        };
      }
      if (this.story36CourseActive && this.story36Motion) {
        const offsets = this.story36Motion.getSnapshot().offsets;
        const groupId =
          story36GroupAt(dropX, dropZ, offsets, this.story36ActorGroups.get(this.actorId)) ??
          this.story36ActorGroups.get(this.actorId) ??
          'northKitchen';
        this.story36ExtinguisherFloorPose = {
          groupId,
          localX: dropX - offsets[groupId].x,
          localZ: dropZ - offsets[groupId].z,
          rotationY: yawRad
        };
      }
      if (this.story34CourseActive && actorRegion) {
        this.story34ExtinguisherRegion = actorRegion;
      }
      this.lastActionMessage = '바닥에 소화기를 내려놓았습니다 (Space로 다시 집기).';
      return { ok: true, action: 'extinguisher_drop_floor', message: this.lastActionMessage };
    }

    if (owner.kind === 'station_slot' && target?.stationId === owner.stationId) {
      if (handFull) {
        this.lastActionMessage = '작업대에 소화기가 있습니다 (손을 비워 집거나 다른 작업대를 이용하세요).';
        return { ok: false, action: 'extinguisher_pick_rejected', message: this.lastActionMessage };
      }
      this.extinguisher.pickUp(this.actorId);
      this.story35ExtinguisherFloorPose = null;
      this.story36ExtinguisherFloorPose = null;
      this.lastActionMessage = '소화기 집음 (불붙은 화구 앞 C로 분사 · Space로 내려놓기)';
      this.emitCue('pickup');
      return { ok: true, action: 'extinguisher_pick_up', message: this.lastActionMessage };
    }

    if (owner.kind === 'stand' && standWinning) {
      if (handFull) {
        this.lastActionMessage = '소화기를 집으려면 손을 비우세요.';
        return { ok: false, action: 'extinguisher_pick_rejected', message: this.lastActionMessage };
      }
      this.extinguisher.pickUp(this.actorId);
      this.story35ExtinguisherFloorPose = null;
      this.story36ExtinguisherFloorPose = null;
      this.lastActionMessage = '소화기 집음 (불붙은 화구 앞 C로 분사 · Space로 내려놓기)';
      this.emitCue('pickup');
      return { ok: true, action: 'extinguisher_pick_up', message: this.lastActionMessage };
    }

    if (owner.kind === 'floor' && (!actorRegion || this.story34ExtinguisherRegion === actorRegion)) {
      const fdx = owner.x - chefX;
      const fdz = owner.z - chefZ;
      const fDist = Math.hypot(fdx, fdz);
      if (fDist <= FLOOR_PICKUP_REACH_DEV) {
        const extScore = this.directionScore(fdx, fdz, fwdX, fwdZ);
        const floorIngHit = this.ingredientFlight.findNearestFloorItem(
          chefX,
          chefZ,
          yawRad,
          FLOOR_PICKUP_REACH_DEV
        );
        if (floorIngHit && floorIngHit.score < extScore && (fDist > 0.55 || floorIngHit.distance <= 0.55)) {
          return null;
        }
        let competingStationScore = Infinity;
        if (target) {
          const slotId =
            runtime.stations.find((s) => s.stationId === target.stationId)?.occupiedEntityId ?? null;
          if (target.simKind === 'ingredient_crate' || slotId !== null) {
            competingStationScore = this.directionScore(
              target.position[0] - chefX,
              target.position[2] - chefZ,
              fwdX,
              fwdZ
            );
          }
        }
        if (competingStationScore < extScore && fDist > 0.55) {
          return null;
        }
        if (handFull) {
          if (!target) {
            this.lastActionMessage = '소화기를 집으려면 손을 비우세요.';
            return { ok: false, action: 'extinguisher_pick_rejected', message: this.lastActionMessage };
          }
          return null;
        }
        this.extinguisher.pickUp(this.actorId);
        this.story35ExtinguisherFloorPose = null;
        this.story36ExtinguisherFloorPose = null;
        this.lastActionMessage = '바닥에서 소화기 집음 (화구 앞 C로 분사 · Space로 내려놓기)';
        this.emitCue('pickup');
        return { ok: true, action: 'extinguisher_pick_up', message: this.lastActionMessage };
      }
    }

    return null;
  }

  public interactAt(
    chefX: number,
    chefZ: number,
    yawRad = 0
  ): { readonly ok: boolean; readonly action: string; readonly message: string } {
    if (!this.canActorInteract(this.actorId)) {
      this.lastActionMessage = this.story41CourseActive
        ? '차량 충돌 경직 중에는 상호작용할 수 없습니다.'
        : '낙하·복귀 중에는 상호작용할 수 없습니다.';
      return { ok: false, action: 'none', message: this.lastActionMessage };
    }
    const fromBackpack = this.tryBackpackTake(chefX, chefZ, yawRad);
    if (fromBackpack) return fromBackpack;
    const target = this.findNearestStation(chefX, chefZ, yawRad);
    const buttonWinning = this.isButtonTargetWinning(chefX, chefZ, yawRad, target) && this.islandRotation !== null;
    const leverWinning = this.shuttleState ? this.isShuttleLeverWinning(chefX, chefZ, yawRad, target) : null;
    const runtime = this.simulation.getRuntimeEntitiesSnapshot();
    const heldIng = runtime.ingredients.find(
      (i) => i.ownerType === 'ACTOR_HAND' && i.ownerId === this.actorId
    );
    const heldCont = runtime.containers.find(
      (c) => c.ownerType === 'ACTOR_HAND' && c.ownerId === this.actorId
    );
    // 0. Bellows / fire extinguisher tool ownership stays separate from food entities.
    const holdingBellows = this.bellowsHolderActorId === this.actorId;
    const holdingExtinguisher = this.extinguisher.getHolderActorId() === this.actorId;
    // 0W. Campfire course wood (Ch. 14.4): carried apart from food; one object in hand at a time.
    const wood = this.woodSupply.getSnapshot().heldItem;
    const handFull = this.hasAnyHandItem(runtime, this.actorId);

    const raftControl = this.tryStory51RaftControl(chefX, chefZ, target, handFull);
    if (raftControl) return raftControl;

    const extAction = this.tryExtinguisherInteract(
      chefX,
      chefZ,
      yawRad,
      target,
      runtime,
      handFull,
      holdingExtinguisher
    );
    if (extAction) return extAction;

    const floorPickup = this.tryFloorIngredientPickup(
      chefX,
      chefZ,
      yawRad,
      target,
      buttonWinning,
      leverWinning,
      runtime,
      handFull
    );
    if (floorPickup) return floorPickup;

    const beltPickup = this.tryStory41BeltSupplyPickup(
      chefX,
      chefZ,
      yawRad,
      target,
      runtime,
      handFull
    );
    if (beltPickup) return beltPickup;

    if (buttonWinning && this.islandRotation) {
      const accepted = this.islandRotation.requestTurn();
      const snap = this.islandRotation.getSnapshot();
      this.sceneView.setIslandAngle(resolveIslandAngleRadians(snap), snap.phase !== 'idle');
      if (!accepted) {
        this.lastActionMessage =
          snap.phase === 'turning'
            ? '회전섬이 회전 중입니다 (중복 입력 거부).'
            : '회전섬 복귀 대기 중입니다 (중복 입력 거부).';
        return { ok: false, action: 'island_turn_rejected', message: this.lastActionMessage };
      }
      this.lastActionMessage = `회전섬 180° 회전 시작 (반 바퀴 ${ISLAND_TURN_SECONDS_DEV}초 · 자동 복귀 ${ISLAND_RETURN_DELAY_SECONDS_DEV ?? '끔'}초 · 개발값)`;
      return { ok: true, action: 'island_turn_started', message: this.lastActionMessage };
    }
    if (this.shuttleState && leverWinning) {
      const before = this.shuttleState.getSnapshot();
      if (before.moving) {
        this.lastActionMessage = `이동 발판이 ${before.targetProgress >= 0.5 ? '남쪽' : '북쪽'}으로 이동 중입니다 (도착 후 조작).`;
        return { ok: false, action: 'shuttle_move_rejected', message: this.lastActionMessage };
      }
      this.shuttleState.toggleDestination();
      const after = this.shuttleState.getSnapshot();
      this.sceneView.setShuttlePose(after.z, true, after.targetProgress);
      this.lastActionMessage = `이동 발판 출발 -> ${after.targetProgress >= 0.5 ? '남쪽 믹서' : '북쪽 찜기'} 측 (속도 ${SHUTTLE_SPEED_DEV}u/s 개발값)`;
      return { ok: true, action: 'shuttle_move_started', message: this.lastActionMessage };
    }
    if (!target) {
      this.lastActionMessage = '주변에 상호작용할 작업대가 없습니다.';
      return { ok: false, action: 'none', message: this.lastActionMessage };
    }
    if (target.simKind === 'wood_supply') {
      if (wood) {
        this.woodSupply.returnToSupply();
        this.lastActionMessage = '장작을 공급대에 반납했습니다.';
        return { ok: true, action: 'wood_return', message: this.lastActionMessage };
      }
      if (heldIng || heldCont || holdingBellows) {
        this.lastActionMessage = '장작을 집으려면 손을 비우세요.';
        return { ok: false, action: 'none', message: this.lastActionMessage };
      }
      this.woodSupply.pickLog();
      this.lastActionMessage = '통나무 집음 → 손질대에서 C로 손질';
      this.emitCue('pickup');
      return { ok: true, action: 'wood_pick', message: this.lastActionMessage };
    }
    if (target.simKind === 'campfire' && wood && this.campfireFuel) {
      this.campfireCmdCounter += 1;
      const out = this.campfireFuel.insertFuel(wood, this.actorId, `cmd_k34_fuel_${this.campfireCmdCounter}`);
      if (out.kind === 'accepted') {
        // Wood is consumed only after the fuel ledger accepted it.
        this.woodSupply.consumeChoppedWood();
        this.campfireFuel.applyToSimulation(this.simulation, CAMPFIRE_STATION_ID, CAMPFIRE_BASE_HEAT_RATE);
        this.lastActionMessage = `장작 투입 · 연료 ${out.state.fuelUnits.toFixed(2)}/${out.state.capacityUnits ?? '∞'} (M-DLC-02 미측정 개발값)`;
        return { ok: true, action: 'fuel_insert', message: this.lastActionMessage };
      }
      this.lastActionMessage = FUEL_REJECT_MESSAGES[out.reason] ?? `연료 거부 (${out.reason})`;
      return { ok: false, action: 'fuel_rejected', message: this.lastActionMessage };
    }
    if (wood) {
      this.lastActionMessage = '장작을 들고 있습니다: 손질대 C · 모닥불 Space 투입 · 공급대 Space 반납';
      return { ok: false, action: 'none', message: this.lastActionMessage };
    }
    if (target.simKind === 'wood_chop_block') {
      this.lastActionMessage = '장작 손질대: 공급대에서 통나무를 집어 오세요 (C로 손질).';
      return { ok: false, action: 'none', message: this.lastActionMessage };
    }
    if (target.simKind === 'tool_hook') {
      if (holdingBellows) {
        this.bellows.end(this.runtimeSec, 'tool_changed');
        this.bellowsHolderActorId = null;
        this.latchBellowsInput();
        this.lastActionMessage = '풀무를 걸이에 걸었습니다.';
        return { ok: true, action: 'bellows_put_down', message: this.lastActionMessage };
      }
      if (heldIng || heldCont) {
        this.lastActionMessage = '풀무를 집으려면 손을 비우세요.';
        return { ok: false, action: 'none', message: this.lastActionMessage };
      }
      if (this.bellowsHolderActorId !== null) {
        this.lastActionMessage = '풀무를 다른 셰프가 사용 중입니다.';
        return { ok: false, action: 'none', message: this.lastActionMessage };
      }
      this.bellowsHolderActorId = this.actorId;
      this.lastActionMessage = '풀무 집음 (그릴을 보고 C로 바람 넣기)';
      this.emitCue('pickup');
      return { ok: true, action: 'bellows_pick_up', message: this.lastActionMessage };
    }
    if (holdingBellows) {
      this.lastActionMessage = '풀무를 들고 있습니다: 그릴에서 C, 걸이에서 Space로 내려놓기';
      return { ok: false, action: 'none', message: this.lastActionMessage };
    }
    if (
      this.extinguisher.isOccupyingStation(target.stationId) ||
      (this.extinguisher.isActive() &&
        this.extinguisher.isOnStand() &&
        target.stationId === this.extinguisher.getHomeStand().stationId)
    ) {
      this.lastActionMessage = '작업대에 소화기가 놓여 있습니다 (빈 손 Space로 집기).';
      return { ok: false, action: 'extinguisher_occupied', message: this.lastActionMessage };
    }

    const stationSlotId =
      runtime.stations.find((s) => s.stationId === target.stationId)?.occupiedEntityId ?? null;
    const stationCont = stationSlotId
      ? runtime.containers.find((c) => c.containerId === stationSlotId) ?? null
      : null;

    try {
      // 0H. Hangry Horde 1-1 soup: prepared vegetables into pots, cooked soup onto empty plates.
      if (this.horde11Soup) {
        const soup = this.horde11Soup;
        let soupResult: { readonly ok: boolean; readonly action: string; readonly message: string } | null = null;
        // Soup rules follow any pot (on a hob or set down elsewhere), not only the two hob ids.
        const targetHasPot = stationCont?.kind === 'pot' || soup.hasPotAt(target.stationId);
        if (targetHasPot && heldIng) {
          soupResult = soup.addHeldToPot(this.actorId, target.stationId);
        } else if (targetHasPot && heldCont?.servingVessel) {
          soupResult = soup.ladleIntoHeldPlate(this.actorId, target.stationId);
        } else if (heldCont?.kind === 'pot' && stationCont?.servingVessel) {
          soupResult = soup.pourHeldPotOntoPlate(this.actorId, target.stationId);
        }
        if (soupResult) {
          this.lastActionMessage = soupResult.message;
          return { ok: soupResult.ok, action: soupResult.action, message: soupResult.message };
        }
      }

      // 0A. Surf 3-4 phase-2 belt intakes: the item rides the belt into the trash.
      const surfBelt = this.surf34?.interactBeltIntake(this.actorId, target.stationId) ?? null;
      if (surfBelt) {
        this.lastActionMessage = surfBelt.message;
        return { ok: surfBelt.ok, action: surfBelt.action, message: surfBelt.message };
      }

      // 0B. Shuttle conveyor belt endpoints: atomic enqueue at entrance, atomic takeExit at exit.
      const beltEp = SHUTTLE_ALL_BELT_ENDPOINT_IDS.get(target.stationId);
      if (beltEp && this.shuttleBelts && this.shuttleState) {
        return this.handleShuttleBeltInteract(
          beltEp.beltId,
          beltEp.endpoint,
          heldIng?.entityId ?? heldCont?.containerId ?? null,
          runtime.stations
        );
      }

      // 1. Crate pickup
      if (target.simKind === 'ingredient_crate' && !heldIng && !heldCont) {
        const spawned = this.simulation.pickupFromCrate(this.actorId, target.stationId);
        const ko = ingredientLabel(spawned.ingredientId);
        this.lastActionMessage = `${ko} 집음`;
        this.emitCue('pickup');
        return { ok: true, action: 'pickup_crate', message: this.lastActionMessage };
      }

      // 2. Trash disposal
      if (target.simKind === 'trash_bin' && (heldIng || heldCont)) {
        this.simulation.trashHeldContents(this.actorId);
        if (heldCont) {
          this.extinguishedContainerIds.delete(heldCont.containerId);
          this.extinguisher.clearSuppression(heldCont.containerId);
        }
        this.sceneView.emitApplianceBurst(target.stationId, 'TrashDisposePuff');
        this.lastActionMessage = '쓰레기통에 비웠습니다.';
        return { ok: true, action: 'trash', message: this.lastActionMessage };
      }

      // 3. Serving pass
      if (target.simKind === 'serving_station' && heldCont?.servingVessel) {
        let tipValue = 8;
        if (this.world4?.key === 'story52') {
          // 5-2 pre-gate (hatch, plate, dish, live ticket); the engine still makes the final call.
          const decision = evaluateStory52Serve({
            stationId: target.stationId,
            held: heldCont,
            orders: this.simulation.getSnapshot().orders
          });
          if (!decision.allowed) {
            this.lastActionMessage = decision.messageKo;
            this.emitCue('reject');
            return { ok: false, action: 'serve_rejected', message: this.lastActionMessage };
          }
          tipValue = decision.tipValue;
        }
        this.cmdCounter += 1;
        const out = this.simulation.serveHeldDish(this.actorId, `cmd_k34_${this.cmdCounter}`, tipValue);
        if (out.kind === 'served') {
          this.sceneView.emitApplianceBurst(target.stationId, 'ServeSuccessSparkle');
          this.lastActionMessage = `배식 성공! (+${out.scoreDelta} TEST 점수)`;
          this.emitCue('serve');
          return { ok: true, action: 'served', message: this.lastActionMessage };
        }
        this.lastActionMessage = `배식 거부 (${out.reason})`;
        this.emitCue('reject');
        return { ok: false, action: 'serve_rejected', message: this.lastActionMessage };
      }

      // 3B. Sauce / drink machines (Ch. 14.9): Space applies the shared selection to the held vessel.
      if (isDispenserPlacement(target)) {
        const machine = this.simulation.getDispenserState(target.stationId);
        if (machine && heldCont?.servingVessel) {
          this.cmdCounter += 1;
          const out = this.simulation.applyDispenserToHeldVessel(
            this.actorId,
            target.stationId,
            `cmd_k34_disp_${this.cmdCounter}`,
            machine.revision
          );
          if (out.kind === 'applied') {
            this.sceneView.emitDispenserBurst(target.stationId, out.modifierId);
            this.lastActionMessage = `${DISPENSER_MODIFIER_LABELS[out.modifierId]} 추가 -> ${out.containerId}`;
            return { ok: true, action: 'dispense', message: this.lastActionMessage };
          }
          this.lastActionMessage = `기계 사용 거부 (${out.reason})`;
          return { ok: false, action: 'dispense_rejected', message: this.lastActionMessage };
        }
        if (heldIng || (heldCont && !stationCont)) {
          this.lastActionMessage = `${target.labelKo}: 접시·컵을 들고 사용하세요 (C로 선택 전환)`;
          return { ok: false, action: 'none', message: this.lastActionMessage };
        }
        if (!heldIng && !heldCont && !stationSlotId && machine) {
          this.lastActionMessage = `${target.labelKo}: 현재 ${DISPENSER_MODIFIER_LABELS[machine.selected]} (C로 선택 전환)`;
          return { ok: false, action: 'none', message: this.lastActionMessage };
        }
        // Otherwise fall through: pick up the docked cup, or pour a held pitcher into it (4A).
      }

      // 4A. Pour held cooked container contents onto stationary serving plate
      if (heldCont && !heldCont.servingVessel && heldCont.completedFood && stationCont?.servingVessel) {
        this.simulation.transferContainerContentsToPlate(
          this.actorId,
          heldCont.containerId,
          stationCont.containerId
        );
        this.lastActionMessage = `${heldCont.kind} -> ${stationCont.containerId} 담기 완료`;
        return { ok: true, action: 'transfer_to_plate', message: this.lastActionMessage };
      }

      // 4B. Scoop stationary cooked container contents onto held serving plate
      if (heldCont?.servingVessel && stationCont && !stationCont.servingVessel && stationCont.completedFood) {
        this.simulation.transferContainerContentsToPlate(
          this.actorId,
          stationCont.containerId,
          heldCont.containerId
        );
        this.lastActionMessage = `${stationCont.kind} -> 손에 든 접시에 담기 완료`;
        return { ok: true, action: 'scoop_to_held_plate', message: this.lastActionMessage };
      }

      // 4C. Pour held finished batch into stationary cooking container (e.g. mixed batter -> pan)
      if (
        heldCont &&
        !heldCont.servingVessel &&
        heldCont.completedFood &&
        stationCont &&
        !stationCont.servingVessel
      ) {
        const op = resolveOperationForStationAndContainer(target, stationCont.kind);
        this.simulation.pourHeldBatchIntoStationContainer(this.actorId, target.stationId, op);
        this.lastActionMessage = `${heldCont.kind} -> ${stationCont.kind} 반죽 붓기 완료 (${op ?? '조리'} 시작)`;
        return { ok: true, action: 'pour_to_container', message: this.lastActionMessage };
      }

      // 5. Insert held ingredient into station container
      if (heldIng && stationCont) {
        const op = resolveOperationForStationAndContainer(target, stationCont.kind);
        if (this.world4?.key === 'story52') {
          // 5-2 pre-gates: plates take burger ingredients only (chopped), pans take chopped beef only.
          const gate = stationCont.servingVessel
            ? evaluateStory52PlateInsert({ ingredientId: heldIng.ingredientId, prep: heldIng.prep, vesselKind: stationCont.kind })
            : stationCont.kind === 'pan'
              ? evaluateStory52PanInsert({ ingredientId: heldIng.ingredientId, prep: heldIng.prep, operation: op ?? null })
              : null;
          if (gate && !gate.allowed) {
            this.lastActionMessage = gate.messageKo;
            return {
              ok: false,
              action: stationCont.servingVessel ? 'plate_rejected' : 'pan_rejected',
              message: this.lastActionMessage
            };
          }
        }
        this.simulation.insertHeldIngredientIntoContainer(this.actorId, target.stationId, op);
        this.lastActionMessage = `${stationCont.kind}에 재료 투입`;
        return { ok: true, action: 'insert_ingredient', message: this.lastActionMessage };
      }

      // 6. Place held entity onto empty station
      if ((heldIng || heldCont) && !stationSlotId) {
        this.simulation.placeHeldOnStation(this.actorId, target.stationId);
        this.lastActionMessage = `${target.labelKo}에 내려놓음`;
        return { ok: true, action: 'place', message: this.lastActionMessage };
      }

      // 7. Pick up occupied entity from station
      if (!heldIng && !heldCont && stationSlotId) {
        this.simulation.pickupEntity(this.actorId, target.stationId);
        this.lastActionMessage = `${target.labelKo}에서 집음`;
        this.emitCue('pickup');
        return { ok: true, action: 'pickup_station', message: this.lastActionMessage };
      }
    } catch (err) {
      this.lastActionMessage = `작업 불가: ${err instanceof Error ? err.message : String(err)}`;
      return { ok: false, action: 'rejected', message: this.lastActionMessage };
    }

    this.lastActionMessage = `${target.labelKo}: 현재 상태에서 수행할 작업 없음`;
    return { ok: false, action: 'none', message: this.lastActionMessage };
  }

  public extinguishAt(
    chefX: number,
    chefZ: number,
    yawRad = 0
  ): {
    readonly ok: boolean;
    readonly stationId: string | null;
    readonly message: string;
  } {
    if (this.extinguisher.isActive()) {
      if (this.extinguisher.getHolderActorId() !== this.actorId) {
        this.lastActionMessage = '소화기를 먼저 집어야 불을 끌 수 있습니다 (받침대 Space).';
        return { ok: false, stationId: null, message: this.lastActionMessage };
      }
      if (!Number.isFinite(chefX) || !Number.isFinite(chefZ) || !Number.isFinite(yawRad)) {
        this.lastActionMessage = '소화기 분사 위치가 유효하지 않습니다.';
        return { ok: false, stationId: null, message: this.lastActionMessage };
      }
      this.extinguisher.spray(this.runtimeSec, this.actorId);
      const aim = this.findBurningTargetInSprayAim(chefX, chefZ, yawRad);
      if (aim) {
        const ratio =
          this.extinguisher.getSuppressionProgress(aim.containerId) /
          this.extinguisher.getPolicy().suppressRequiredSecDev;
        this.lastActionMessage = `소화기 분사 중 (${aim.station.labelKo} 진압 ${Math.round(ratio * 100)}% · _DEV)`;
      } else if (this.story52Fire) {
        const fireAim = this.story52Fire.findBurningTargetInSprayAim(
          chefX,
          chefZ,
          yawRad,
          this.extinguisher.getPolicy()
        );
        if (fireAim) {
          const cell = this.story52Fire.getSnapshot().cells.find((c) => c.cellId === fireAim.cellId);
          this.lastActionMessage = `소화기 분사 중 (열기구 화염 진압 ${Math.round((cell?.suppressionRatio ?? 0) * 100)}% · _DEV)`;
          return { ok: true, stationId: fireAim.stationId, message: this.lastActionMessage };
        }
        this.lastActionMessage = this.story52Fire.isCentralBurnerInSprayAim(chefX, chefZ, yawRad, this.extinguisher.getPolicy())
          ? '중앙 열기구 버너의 상시 불꽃은 끌 수 없습니다'
          : '소화기 분사 중 (불길을 향해 분사하세요 · _DEV)';
      } else {
        this.lastActionMessage = '소화기 분사 중 (불붙은 화구를 향해 분사하세요 · _DEV)';
      }
      return { ok: true, stationId: aim?.station.stationId ?? null, message: this.lastActionMessage };
    }

    const target = this.findNearestStation(chefX, chefZ, yawRad);
    if (!target) {
      return { ok: false, stationId: null, message: '소화할 작업대가 주변에 없습니다.' };
    }
    const runtime = this.simulation.getRuntimeEntitiesSnapshot();
    const slotId = runtime.stations.find((s) => s.stationId === target.stationId)?.occupiedEntityId;
    const cont = slotId ? runtime.containers.find((c) => c.containerId === slotId) : null;
    if (cont?.ruined) {
      this.extinguishedContainerIds.add(cont.containerId);
    }
    this.extinguishSprayTimers.set(target.stationId, 0.76);
    this.syncApplianceFxNow(0);
    this.lastActionMessage = `${target.labelKo} 소화 분사 완료`;
    return { ok: true, stationId: target.stationId, message: this.lastActionMessage };
  }

  public workAt(
    chefX: number,
    chefZ: number,
    yawRad = 0
  ): {
    readonly ok: boolean;
    readonly actionKind: 'chop' | 'wash' | 'extinguish' | 'dispenser_select' | 'bellows_pump' | 'none';
    readonly completed: boolean;
    readonly stationId: string | null;
    readonly message: string;
  } {
    if (!this.canActorInteract(this.actorId)) {
      return {
        ok: false,
        actionKind: 'none',
        completed: false,
        stationId: null,
        message: this.story41CourseActive
          ? '차량 충돌 경직 중에는 작업할 수 없습니다.'
          : '낙하·복귀 중에는 작업할 수 없습니다.'
      };
    }
    if (this.extinguisher.getHolderActorId() === this.actorId) {
      const ext = this.extinguishAt(chefX, chefZ, yawRad);
      return {
        ok: ext.ok,
        actionKind: ext.ok ? 'extinguish' : 'none',
        completed: false,
        stationId: ext.stationId,
        message: ext.message
      };
    }

    const target = this.findNearestStation(chefX, chefZ, yawRad);
    if (!target) {
      return {
        ok: false,
        actionKind: 'none',
        completed: false,
        stationId: null,
        message: '주변에 손질·설거지 작업대가 없습니다.'
      };
    }
    if (this.extinguisher.isOccupyingStation(target.stationId)) {
      this.lastActionMessage = '작업대에 소화기가 놓여 있습니다.';
      return {
        ok: false,
        actionKind: 'none',
        completed: false,
        stationId: target.stationId,
        message: this.lastActionMessage
      };
    }

    // Campfire course wood chopping: C at the chopping block while holding a log.
    const woodHeld = this.woodSupply.getSnapshot().heldItem;
    if (target.simKind === 'wood_chop_block' || woodHeld) {
      if (target.simKind === 'wood_chop_block' && woodHeld === 'wood_log') {
        const done = this.woodSupply.chop();
        this.sceneView.emitWoodChop();
        const snap = this.woodSupply.getSnapshot();
        this.lastActionMessage = done
          ? '장작 손질 완료 → 모닥불에 Space로 투입'
          : `장작 손질 중 ${snap.chopProgress}/${snap.chopRequired}`;
        return { ok: true, actionKind: 'chop', completed: done, stationId: target.stationId, message: this.lastActionMessage };
      }
      this.lastActionMessage =
        target.simKind === 'wood_chop_block'
          ? woodHeld === 'chopped_wood'
            ? '이미 손질한 장작입니다 → 모닥불에 투입'
            : '공급대에서 통나무를 집어 오세요.'
          : '장작은 손질대에서만 손질합니다.';
      return { ok: false, actionKind: 'none', completed: false, stationId: target.stationId, message: this.lastActionMessage };
    }

    // Bellows work input (Ch. 14.6): each C press on the grill starts or sustains work.
    if (this.bellowsHolderActorId === this.actorId) {
      if (target.simKind !== 'grill') {
        this.bellows.end(this.runtimeSec, 'target_lost');
        this.lastActionMessage = '풀무는 그릴을 향해 사용하세요.';
        return {
          ok: false,
          actionKind: 'none',
          completed: false,
          stationId: target.stationId,
          message: this.lastActionMessage
        };
      }
      const phase = this.bellows.pump(this.runtimeSec, this.actorId, target.stationId);
      const rate = this.bellows.applyToSimulation(this.simulation, target.stationId);
      this.lastActionMessage = `풀무 ${phase === 'started' ? '작업 시작' : '작업 유지'} · 그릴 가열 ×${rate.toFixed(2)} (M-DLC-01 미측정 개발값)`;
      return {
        ok: true,
        actionKind: 'bellows_pump',
        completed: false,
        stationId: target.stationId,
        message: this.lastActionMessage
      };
    }

    try {
      const preRuntime = this.simulation.getRuntimeEntitiesSnapshot();
      const preSlotId = preRuntime.stations.find((s) => s.stationId === target.stationId)?.occupiedEntityId;
      const preCont = preSlotId
        ? preRuntime.containers.find((c) => c.containerId === preSlotId)
        : null;
      if (preCont?.ruined && !this.extinguishedContainerIds.has(preCont.containerId)) {
        if (this.extinguisher.isActive()) {
          this.lastActionMessage = '소화기를 먼저 집어야 불을 끌 수 있습니다 (받침대 Space).';
          return {
            ok: false,
            actionKind: 'none',
            completed: false,
            stationId: target.stationId,
            message: this.lastActionMessage
          };
        }
        const ext = this.extinguishAt(chefX, chefZ, yawRad);
        return {
          ok: ext.ok,
          actionKind: 'extinguish',
          completed: true,
          stationId: ext.stationId,
          message: ext.message
        };
      }

      if (target.simKind === 'chopping_board') {
        const done = this.simulation.workOnBoard(this.actorId, target.stationId, 1);
        const snap = this.simulation.getRuntimeEntitiesSnapshot();
        const st = snap.stations.find((s) => s.stationId === target.stationId);
        // 5-2: progress text (`토마토 손질 1/3`) and the real ingredient id for the knife FX.
        const story52BoardIng =
          this.world4?.key === 'story52' && st?.occupiedEntityId
            ? snap.ingredients.find((i) => i.entityId === st.occupiedEntityId) ?? null
            : null;
        const story52Board = story52BoardIng
          ? evaluateStory52BoardWork({
              ingredientId: story52BoardIng.ingredientId,
              prep: story52BoardIng.prep,
              prepProgressTicks: story52BoardIng.prepProgressTicks,
              prepRequiredTicks: story52BoardIng.prepRequiredTicks,
              completedNow: done
            })
          : null;
        const chopEvt = clipContract.clips.chop.events.find((e) => e.kind === 'impact');
        if (chopEvt && st?.occupiedEntityId) {
          const crossed = new ActionEventDispatcher().collectCrossedEvents(
            {
              actorId: this.actorId,
              runId: this.cmdCounter + 1,
              clipName: 'chop',
              loop: true,
              durationSec: clipContract.clips.chop.durationSec,
              events: [{ ...chopEvt, kind: 'impact', fxKind: 'chop_chips' }],
              runElapsedSec: 0
            },
            clipContract.clips.chop.durationSec
          );
          if (crossed[0]) {
            const marker: DispatchedActionEvent = {
              ...crossed[0],
              worldPosition: target.workPoint,
              worldQuaternion: [0, 0, 0, 1]
            };
            this.presentationFx.knifeContact(marker, {
              actorId: this.actorId,
              runId: crossed[0].runId,
              ingredientId: story52BoardIng?.ingredientId ?? st.occupiedEntityId,
              stationId: target.stationId,
              simulationTick: this.simulation.getSnapshot().tickCount
            });
          }
        }
        this.lastActionMessage = story52Board
          ? story52Board.messageKo
          : done
            ? '도마 썰기 완료!'
            : '도마 썰기 진행 중...';
        if (done) this.emitCue('chop');
        return {
          ok: true,
          actionKind: 'chop',
          completed: done,
          stationId: target.stationId,
          message: this.lastActionMessage
        };
      }

      if (isDispenserPlacement(target)) {
        const next = this.simulation.cycleDispenserSelection(this.actorId, target.stationId);
        this.lastActionMessage = `${target.labelKo} 선택: ${DISPENSER_MODIFIER_LABELS[next.selected]} (rev ${next.revision})`;
        return {
          ok: true,
          actionKind: 'dispenser_select',
          completed: true,
          stationId: target.stationId,
          message: this.lastActionMessage
        };
      }

      if (target.simKind === 'sink') {
        const done = this.simulation.washAtSink(this.actorId, target.stationId, 1);
        this.lastActionMessage = done ? '싱크 설거지 완료!' : '설거지 진행 중...';
        return {
          ok: true,
          actionKind: 'wash',
          completed: done,
          stationId: target.stationId,
          message: this.lastActionMessage
        };
      }
    } catch (err) {
      this.lastActionMessage = `작업 불가: ${err instanceof Error ? err.message : String(err)}`;
      return {
        ok: false,
        actionKind: 'none',
        completed: false,
        stationId: target.stationId,
        message: this.lastActionMessage
      };
    }

    return {
      ok: false,
      actionKind: 'none',
      completed: false,
      stationId: target.stationId,
      message: '도마·싱크대·소스/음료 기계 앞에서 C키를 누르세요.'
    };
  }

  private syncApplianceFxNow(dtSec: number): void {
    const extinguishingStations = new Set<string>();
    for (const [stationId, rem] of [...this.extinguishSprayTimers.entries()]) {
      const next = rem - dtSec;
      if (next <= 0) {
        this.extinguishSprayTimers.delete(stationId);
      } else {
        this.extinguishSprayTimers.set(stationId, next);
        extinguishingStations.add(stationId);
      }
    }

    const runtime = this.simulation.getRuntimeEntitiesSnapshot();
    const activeAppliances = new Map<string, CookingAppliance>();
    const burningStations = new Set<string>();
    for (const cont of runtime.containers) {
      if (cont.ownerType !== 'STATION_SLOT' || !cont.ownerId) continue;
      if (cont.ruined && !this.extinguishedContainerIds.has(cont.containerId)) {
        burningStations.add(cont.ownerId);
      }
      if (!cont.ruined && cont.activeBatch) {
        const placement = this.activeStationMap.get(cont.ownerId) ?? STATION_MAP.get(cont.ownerId);
        const appKind = placement ? STATION_COOKING_APPLIANCE[placement.simKind] : undefined;
        if (appKind) {
          activeAppliances.set(cont.ownerId, appKind);
        }
      }
    }
    if (this.story52Fire) {
      // 5-2 station fires reuse the shared burning-station flame/smoke loop.
      for (const id of this.story52Fire.getBurningStationIds()) burningStations.add(id);
      for (const id of this.story52Fire.getExtinguishingStationIds()) extinguishingStations.add(id);
    }
    this.sceneView.syncApplianceLoops(activeAppliances, burningStations, dtSec, extinguishingStations);
  }

  private handleShuttleBeltInteract(
    beltId: ShuttleBeltId,
    endpoint: ShuttleBeltEndpointKind,
    heldEntityId: string | null,
    stations: readonly { readonly stationId: string; readonly occupiedEntityId: string | null }[]
  ): { readonly ok: boolean; readonly action: string; readonly message: string } {
    if (!this.shuttleBelts || !this.shuttleState) {
      return { ok: false, action: 'none', message: '이동 벨트가 활성화된 코스가 아닙니다.' };
    }
    const beltSpec = SHUTTLE_BELTS[beltId];
    const lane = this.shuttleBelts[beltId];
    const shuttleZ = this.shuttleState.getSnapshot().z;

    if (endpoint === 'entrance') {
      if (!heldEntityId) {
        this.lastActionMessage = `${beltSpec.labelKo} 입구: 올려놓을 재료·용기를 들고 Space를 누르세요.`;
        return { ok: false, action: 'none', message: this.lastActionMessage };
      }
      const freeSlotId = beltSpec.slotStationIds.find((slotId) => {
        const st = stations.find((s) => s.stationId === slotId);
        return !st || st.occupiedEntityId === null;
      });
      if (!freeSlotId) {
        this.lastActionMessage = `${beltSpec.labelKo}이 가득 찼습니다 (출구 정체).`;
        return { ok: false, action: 'conveyor_rejected', message: this.lastActionMessage };
      }
      if (!lane.enqueue(heldEntityId)) {
        this.lastActionMessage = `${beltSpec.labelKo} 입구 간격 확보 대기 중입니다.`;
        return { ok: false, action: 'conveyor_rejected', message: this.lastActionMessage };
      }
      try {
        this.simulation.placeHeldOnStation(this.actorId, freeSlotId);
      } catch (err) {
        lane.remove(heldEntityId);
        this.lastActionMessage = `벨트 올리기 불가: ${err instanceof Error ? err.message : String(err)}`;
        return { ok: false, action: 'rejected', message: this.lastActionMessage };
      }
      this.shuttleBeltSlotByEntity.set(heldEntityId, { beltId, slotStationId: freeSlotId });
      this.activeStationWorkCoords[freeSlotId] = shuttleBeltSlotWorldPos(beltId, 0, shuttleZ);
      this.lastActionMessage = `${beltSpec.labelKo} 입구에 올렸습니다.`;
      return { ok: true, action: 'conveyor_enqueue', message: this.lastActionMessage };
    }

    if (heldEntityId) {
      this.lastActionMessage = `${beltSpec.labelKo} 출구: 집으려면 손을 비우세요.`;
      return { ok: false, action: 'none', message: this.lastActionMessage };
    }
    const exitEntityId = lane.peekExit();
    if (!exitEntityId) {
      const pending = lane.getEntries().length;
      this.lastActionMessage =
        pending > 0 ? `${beltSpec.labelKo}: 출구로 이동 중입니다 (${pending}개).` : `${beltSpec.labelKo} 출구가 비어 있습니다.`;
      return { ok: false, action: 'none', message: this.lastActionMessage };
    }
    const slotRec = this.shuttleBeltSlotByEntity.get(exitEntityId);
    if (!slotRec) {
      this.lastActionMessage = `${beltSpec.labelKo} 출구 슬롯을 찾을 수 없습니다.`;
      return { ok: false, action: 'none', message: this.lastActionMessage };
    }
    try {
      const picked = this.simulation.pickupEntity(this.actorId, slotRec.slotStationId);
      lane.takeExit();
      this.shuttleBeltSlotByEntity.delete(picked);
      this.lastActionMessage = `${beltSpec.labelKo} 출구에서 집었습니다.`;
      this.emitCue('pickup');
      return { ok: true, action: 'conveyor_take', message: this.lastActionMessage };
    } catch (err) {
      this.lastActionMessage = `벨트 집기 불가: ${err instanceof Error ? err.message : String(err)}`;
      return { ok: false, action: 'rejected', message: this.lastActionMessage };
    }
  }

  public stepTicks(
    ticks: number,
    chefX = 0,
    chefZ = 0,
    yawRad = 0,
    carrySocket?: THREE.Object3D
  ): readonly DispatchedVisualBridgeAction[] {
    const dtSec = ticks * 0.25;
    if (ticks > 0) {
      this.advanceIslandRotation(dtSec);
      this.advanceShuttleCourse(dtSec);
      this.advanceStory15Course(dtSec);
      this.advanceStory14Course(dtSec, chefX, chefZ, yawRad);
      this.advanceStory21Course(dtSec, chefX, chefZ, yawRad);
      this.advanceStory22Course(dtSec, chefX, chefZ, yawRad);
      this.advanceStory23Course(dtSec);
      this.advanceStory25Course(dtSec);
      this.advanceStory26Course(dtSec);
      this.advanceStory31Course(dtSec);
      this.advanceStory32Course(dtSec, chefX, chefZ, yawRad);
      this.advanceStory33Course(dtSec, chefX, chefZ, yawRad);
      this.advanceStory34Course(dtSec, chefX, chefZ, yawRad);
      this.advanceStory35Course(dtSec, chefX, chefZ, yawRad);
      this.advanceStory36Course(dtSec, chefX, chefZ, yawRad);
      this.advanceSurf34Course(dtSec);
      this.advanceStory41Course(dtSec, chefX, chefZ, yawRad);
      this.advanceStory42Course(dtSec);
      this.advanceWorld4Course(dtSec, chefX, chefZ, yawRad);
      const effectivePose = this.chefPoses.get(this.actorId);
      const nextX = effectivePose ? effectivePose.x : chefX;
      const nextZ = effectivePose ? effectivePose.z : chefZ;
      const nextYaw = effectivePose ? effectivePose.yaw : yawRad;
      this.advanceHeatSources(dtSec, nextX, nextZ, nextYaw);
      this.advanceStory24Atmosphere();
      this.advanceIngredientFlights(dtSec, nextX, nextZ);
      this.simulation.tick(ticks);
      this.advanceOrderArrivals(dtSec);
    } else if (
      this.story14CourseActive ||
      this.story21Motion ||
      this.story22Motion ||
      this.story23Motion ||
      this.story26CourseActive ||
      this.story31CourseActive ||
      this.story32CourseActive ||
      this.story33CourseActive ||
      this.story34CourseActive ||
      this.story35CourseActive ||
      this.story36CourseActive ||
      this.surf34 !== null ||
      this.story41CourseActive ||
      this.story42 !== null ||
      this.world4 !== null
    ) {
      this.pendingRiderPoses = [];
    }
    this.presentationFx.consume(this.simulation);
    this.presentationFx.update(dtSec);
    this.syncExtinguisherVisualNow(carrySocket);
    this.syncApplianceFxNow(dtSec);
    this.syncAudioEventsNow();
    const actions = this.bridge.consumeAndDispatchEvents();
    const activePose = this.chefPoses.get(this.actorId);
    this.syncVisualsNow(
      activePose ? activePose.x : chefX,
      activePose ? activePose.z : chefZ,
      activePose ? activePose.yaw : yawRad,
      carrySocket
    );
    return actions;
  }

  public tick(
    dtSec: number,
    chefX: number,
    chefZ: number,
    yawRad: number,
    carrySocket?: THREE.Object3D
  ): readonly DispatchedVisualBridgeAction[] {
    let effX = chefX;
    let effZ = chefZ;
    let effYaw = yawRad;
    if (Number.isFinite(dtSec) && dtSec > 0) {
      this.advanceIslandRotation(dtSec);
      this.advanceShuttleCourse(dtSec);
      this.advanceStory15Course(dtSec);
      this.advanceStory14Course(dtSec, chefX, chefZ, yawRad);
      this.advanceStory21Course(dtSec, chefX, chefZ, yawRad);
      this.advanceStory22Course(dtSec, chefX, chefZ, yawRad);
      this.advanceStory23Course(dtSec);
      this.advanceStory25Course(dtSec);
      this.advanceStory26Course(dtSec);
      this.advanceStory31Course(dtSec);
      this.advanceStory32Course(dtSec, chefX, chefZ, yawRad);
      this.advanceStory33Course(dtSec, chefX, chefZ, yawRad);
      this.advanceStory34Course(dtSec, chefX, chefZ, yawRad);
      this.advanceStory35Course(dtSec, chefX, chefZ, yawRad);
      this.advanceStory36Course(dtSec, chefX, chefZ, yawRad);
      this.advanceSurf34Course(dtSec);
      this.advanceStory41Course(dtSec, chefX, chefZ, yawRad);
      this.advanceStory42Course(dtSec);
      this.advanceWorld4Course(dtSec, chefX, chefZ, yawRad);
      const activePose = this.chefPoses.get(this.actorId);
      if (
        (this.islandRotation ||
          this.shuttleState ||
          this.story15Motion ||
          this.story14CourseActive ||
          this.story21Motion ||
          this.story22Motion ||
          this.story23Motion ||
          this.story26CourseActive ||
          this.story31CourseActive ||
          this.story32CourseActive ||
          this.story33CourseActive ||
          this.story34CourseActive ||
          this.story35CourseActive ||
          this.story36CourseActive ||
          this.surf34 !== null ||
          this.story41CourseActive ||
          this.story42 !== null ||
          this.world4 !== null) &&
        activePose
      ) {
        effX = activePose.x;
        effZ = activePose.z;
        effYaw = activePose.yaw;
      }
      this.advanceHeatSources(dtSec, effX, effZ, effYaw);
      this.advanceStory24Atmosphere();
      this.advanceIngredientFlights(dtSec, effX, effZ);
      this.tickAccumulatorSec += dtSec;
      const wholeTicks = Math.floor(this.tickAccumulatorSec / 0.25);
      if (wholeTicks > 0) {
        this.tickAccumulatorSec -= wholeTicks * 0.25;
        this.simulation.tick(wholeTicks);
      }
      this.advanceOrderArrivals(dtSec);
      this.presentationFx.consume(this.simulation);
      this.presentationFx.update(dtSec);
      this.syncExtinguisherVisualNow(carrySocket);
      this.syncApplianceFxNow(dtSec);
      this.syncAudioEventsNow();
    } else if (
      this.story14CourseActive ||
      this.story21Motion ||
      this.story22Motion ||
      this.story23Motion ||
      this.story26CourseActive ||
      this.story31CourseActive ||
      this.story32CourseActive ||
      this.story33CourseActive ||
      this.story34CourseActive ||
      this.story35CourseActive ||
      this.story36CourseActive ||
      this.surf34 !== null ||
      this.story41CourseActive ||
      this.story42 !== null ||
      this.world4 !== null
    ) {
      this.pendingRiderPoses = [];
    }
    const actions = this.bridge.consumeAndDispatchEvents();
    this.syncVisualsNow(effX, effZ, effYaw, carrySocket);
    return actions;
  }

  private advanceStory22Course(
    dtSec: number,
    activeX?: number,
    activeZ?: number,
    activeYaw?: number
  ): void {
    if (!this.story22Motion || !Number.isFinite(dtSec) || dtSec <= 0) {
      return;
    }
    const prevPoses = this.story22Motion.getPoses();
    const prevPrepPlatform: IslandPlanarPose = { x: prevPoses.prep.x, z: prevPoses.prep.z, yaw: 0 };

    this.islandRiders.clear();
    for (const [actorId, pose] of this.chefPoses.entries()) {
      if (isOnStory22PrepDeck(pose.x, pose.z, prevPoses)) {
        this.islandRiders.setRider(actorId, pose, prevPrepPlatform);
      }
    }
    if (
      !this.chefPoses.has(this.actorId) &&
      activeX !== undefined &&
      activeZ !== undefined &&
      activeYaw !== undefined &&
      isOnStory22PrepDeck(activeX, activeZ, prevPoses)
    ) {
      this.islandRiders.setRider(
        this.actorId,
        { x: activeX, z: activeZ, yaw: activeYaw },
        prevPrepPlatform
      );
    }

    const nextSnap = this.story22Motion.update(dtSec);
    const nextPoses = nextSnap.deckPoses;
    this.sceneView.setStory22Poses(nextPoses, nextSnap.skyTravel);
    for (const st of story22PrepStationsAt(nextPoses.prep)) {
      this.activeStationMap.set(st.stationId, st);
      this.activeStationWorkCoords[st.stationId] = st.workPoint;
    }

    const nextPosesList: IslandRiderPose[] = [];
    if (
      Math.abs(nextPoses.prep.x - prevPoses.prep.x) > 1e-7 ||
      Math.abs(nextPoses.prep.z - prevPoses.prep.z) > 1e-7
    ) {
      const transformed = this.islandRiders.getWorldPoses({
        x: nextPoses.prep.x,
        z: nextPoses.prep.z,
        yaw: 0
      });
      for (const pose of transformed) {
        this.chefPoses.set(pose.actorId, { x: pose.x, z: pose.z, yaw: pose.yaw });
        nextPosesList.push(pose);
      }
    }

    for (const [actorId, pose] of this.chefPoses.entries()) {
      const pushed = resolveStory22SeamPush(pose, nextPoses);
      if (pushed) {
        this.chefPoses.set(actorId, pushed);
        nextPosesList.push({ actorId, ...pushed });
      }
    }

    this.pendingRiderPoses = nextPosesList;
  }

  /** Story 2-4 mine lamps: driven only by the simulation runtime clock (no RAF/timer). */
  /**
   * Surf 3-4: one runtime step per frame. Applies the layout swap (targetable stations + work
   * points), belt slot positions, chef displacement (rider-pose path the host already applies) and
   * floor-item displacement; the scene follows the same gameplay clock.
   */
  private advanceSurf34Course(dtSec: number): void {
    const runtime = this.surf34;
    if (!runtime || !Number.isFinite(dtSec) || dtSec <= 0) return;
    const chefs = [...this.chefPoses.entries()].map(([actorId, pose]) => ({ actorId, x: pose.x, z: pose.z }));
    const floorItems = this.ingredientFlight
      .getFloorItems()
      .filter((item) => item.platformId === null && !this.ingredientFlight.hasFlight(item.entityId))
      .map((item) => ({ entityId: item.entityId, x: item.worldX, z: item.worldZ }));
    const step = runtime.step(dtSec, chefs, floorItems);
    for (const st of step.stationUpserts) {
      this.activeStationMap.set(st.stationId, st);
      this.activeStationWorkCoords[st.stationId] = st.workPoint;
    }
    for (const id of step.stationRemovals) this.activeStationMap.delete(id);
    for (const [slotId, workPoint] of Object.entries(step.slotWorkPoints)) {
      this.activeStationWorkCoords[slotId] = workPoint;
    }
    if (step.floorItemMoves.length > 0) {
      const byId = new Map(this.ingredientFlight.getFloorItems().map((item) => [item.entityId, item]));
      for (const move of step.floorItemMoves) {
        const item = byId.get(move.entityId);
        if (!item || item.platformId !== null) continue;
        item.worldX = move.x;
        item.worldZ = move.z;
        item.localX = move.x;
        item.localZ = move.z;
      }
    }
    this.pendingRiderPoses = step.chefOverrides.map((override) => {
      const yaw = this.chefPoses.get(override.actorId)?.yaw ?? 0;
      this.chefPoses.set(override.actorId, { x: override.x, z: override.z, yaw });
      return { actorId: override.actorId, x: override.x, z: override.z, yaw };
    });
    this.sceneView.setSurf34TimelineTime(runtime.elapsedSeconds);
    if (step.phaseChanged) {
      this.lastActionMessage = `파도가 해변을 휩쓸었습니다 → ${step.snapshot.phase + 1}단계 배치 (${step.snapshot.phaseId})`;
    }
  }

  private getStory42FallState(actorId: string): ChefFallState {
    let state = this.story42FallStates.get(actorId);
    if (!state) {
      const recorded = this.chefPoses.get(actorId);
      const spawn = this.story42?.spawnPose(actorId) ?? { x: 0, z: 0, yaw: 0 };
      state = new ChefFallState(CHEF_FALL_CONFIG_DEV, {
        x: recorded?.x ?? spawn.x,
        y: 0,
        z: recorded?.z ?? spawn.z,
        yaw: recorded?.yaw ?? spawn.yaw
      });
      this.story42FallStates.set(actorId, state);
    }
    return state;
  }

  /**
   * Story 4-2 per tick: raft motion + rider carry (grounded chefs only), raft station re-placement,
   * rim belts into the trash, then water falls (chef over open water) with the shared fall state:
   * held item lost through the engine (vessels queued for recovery), work/tools released, respawn
   * at the chef's raft spawn when ready. The scene follows raft poses and the atmosphere clock.
   */
  private advanceStory42Course(dtSec: number): void {
    const runtime = this.story42;
    if (!runtime || !Number.isFinite(dtSec) || dtSec <= 0) return;
    const grounded = this.actorRoster.filter((id) => this.getStory42FallState(id).getSnapshot().phase === 'grounded');
    const chefs = grounded
      .map((actorId) => ({ actorId, pose: this.chefPoses.get(actorId) }))
      .filter((c): c is { actorId: string; pose: { x: number; z: number; yaw: number } } => !!c.pose)
      .map(({ actorId, pose }) => ({ actorId, x: pose.x, z: pose.z, yaw: pose.yaw }));
    const step = runtime.step(dtSec, chefs);
    for (const st of step.stationUpserts) {
      this.activeStationMap.set(st.stationId, st);
      this.activeStationWorkCoords[st.stationId] = st.workPoint;
    }
    const moved: IslandRiderPose[] = [...step.riderPoses];
    for (const pose of step.riderPoses) {
      this.chefPoses.set(pose.actorId, { x: pose.x, z: pose.z, yaw: pose.yaw });
    }

    // Water: a grounded chef whose centre is no longer on a deck falls in.
    for (const actorId of grounded) {
      const pose = this.chefPoses.get(actorId);
      if (!pose || runtime.raftAt(pose.x, pose.z) !== null) continue;
      this.getStory42FallState(actorId).beginFall({ x: pose.x, y: 0, z: pose.z, yaw: pose.yaw }, { x: 0, z: 0 }, 'water');
    }
    for (const actorId of this.actorRoster) {
      const fallState = this.getStory42FallState(actorId);
      const snap = fallState.advance(dtSec);
      for (let event = fallState.consumeFallStartEvent(); event; event = fallState.consumeFallStartEvent()) {
        const hold = this.workHoldOf(actorId);
        hold.latchedSessionId = hold.sessionId;
        hold.held = false;
        if (this.bellowsHolderActorId === actorId) this.bellows.end(this.runtimeSec, 'input_cancelled');
        const rt = this.simulation.getRuntimeEntitiesSnapshot();
        const heldIng = rt.ingredients.find((i) => i.ownerType === 'ACTOR_HAND' && i.ownerId === actorId);
        const heldCont = rt.containers.find((c) => c.ownerType === 'ACTOR_HAND' && c.ownerId === actorId);
        const expected = heldIng
          ? { entityId: heldIng.entityId, revision: heldIng.revision }
          : heldCont
            ? { entityId: heldCont.containerId, revision: heldCont.revision }
            : undefined;
        const outcome = this.simulation.loseActorHeldEntity(actorId, 'water', expected);
        this.lastActionMessage =
          outcome.ok && outcome.kind === 'ingredient_lost'
            ? `${actorId} 늪에 빠져 들고 있던 재료를 잃었습니다.`
            : outcome.ok && outcome.kind === 'vessel_recovery_queued'
              ? `${actorId} 늪에 빠졌습니다 (용기는 원위치 복구 대기).`
              : `${actorId}이(가) 늪에 빠졌습니다!`;
      }
      if (snap.phase === 'awaiting_respawn' && snap.respawnReady) {
        const spawn = runtime.spawnPose(actorId);
        if (fallState.acceptRespawn({ x: spawn.x, y: 0, z: spawn.z, yaw: spawn.yaw })) {
          this.chefPoses.set(actorId, { x: spawn.x, z: spawn.z, yaw: spawn.yaw });
          moved.push({ actorId, x: spawn.x, z: spawn.z, yaw: spawn.yaw });
          this.lastActionMessage = `${actorId} 뗏목으로 복귀 중...`;
        }
      }
    }
    this.pendingRiderPoses = moved;
    // Scene contract (main Kitchen34InteractiveScene): raft group poses + swamp atmosphere clock.
    // Belt items need no extra hook: they sit on STATION_SLOT anchors that ride the raft roots.
    if (step.moved) this.sceneView.setStory42Poses(runtime.getOffsets(), runtime.elapsedSeconds);
    else this.sceneView.setStory42AtmosphereTime(runtime.elapsedSeconds);
  }

  private advanceStory24Atmosphere(): void {
    if (this.story25CourseActive) this.sceneView.setStory25AtmosphereTime(this.runtimeSec);
    if (this.story26CourseActive) this.sceneView.setStory26AtmosphereTime(this.runtimeSec);
    if (this.story31CourseActive) this.sceneView.setStory31AtmosphereTime(this.runtimeSec);
    if (this.story32CourseActive) this.sceneView.setStory32AtmosphereTime(this.runtimeSec);
    if (this.story33CourseActive) this.sceneView.setStory33AtmosphereTime(this.runtimeSec);
    if (this.story34CourseActive) this.sceneView.setStory34AtmosphereTime(this.story34SimSec);
    if (this.story35CourseActive) this.sceneView.setStory35AtmosphereTime(this.story35SimSec);
    if (this.story36CourseActive) this.sceneView.setStory36AtmosphereTime(this.story36SimSec);
    if (!this.story24CourseActive) return;
    this.sceneView.setStory24AtmosphereTime(this.runtimeSec);
  }

  private getStory34ActorRegion(actorId: string): Story34RegionId {
    const known = this.story34ActorRegions.get(actorId);
    if (known) return known;
    const pose = this.chefPoses.get(actorId);
    if (pose) {
      const sampled = sampleStory34FloorRegion(pose.x, pose.z);
      if (sampled) {
        this.story34ActorRegions.set(actorId, sampled);
        return sampled;
      }
    }
    const spawn = getStory34CourseSpawnPose(actorId);
    const fallback = sampleStory34FloorRegion(spawn.x, spawn.z) ?? 'left';
    this.story34ActorRegions.set(actorId, fallback);
    return fallback;
  }

  private recordStory34PortalEvent(
    outcome: 'committed' | 'rejected',
    transfer: Story34PortalTransfer
  ): void {
    const entry: Kitchen34Story34PortalEventSnapshot = {
      outcome,
      actorId: transfer.actorId,
      fromPortalId: transfer.fromPortalId,
      toPortalId: transfer.toPortalId,
      fromRegion: transfer.fromRegion,
      toRegion: transfer.toRegion,
      pairId: transfer.pairId,
      exitPose: transfer.exitPose,
      simulationSeconds: this.story34SimSec
    };
    this.story34RecentPortalEvents = [...this.story34RecentPortalEvents, entry].slice(-12);
    this.story34PortalEventsTotal += 1;
  }

  private canStory34ExitTo(
    actorId: string,
    toRegion: Story34RegionId,
    exitPose: Story34PortalExitPose,
    posesByActor: ReadonlyMap<string, IslandPlanarPose>,
    reservedExits: ReadonlyArray<{ readonly region: Story34RegionId; readonly x: number; readonly z: number }>
  ): boolean {
    if (!isStory34PositionWalkable(exitPose.x, exitPose.z, toRegion, STORY34_CHEF_COLLIDER_RADIUS_DEV)) {
      return false;
    }
    const r = STORY34_CHEF_COLLIDER_RADIUS_DEV;
    for (const box of STORY34_STATIC_OBSTACLES_DEV) {
      const cx = Math.max(box.minX, Math.min(box.maxX, exitPose.x));
      const cz = Math.max(box.minZ, Math.min(box.maxZ, exitPose.z));
      if (Math.hypot(exitPose.x - cx, exitPose.z - cz) < r - 1e-4) {
        return false;
      }
    }
    for (const [otherId, otherPose] of posesByActor.entries()) {
      if (otherId === actorId) continue;
      if (this.getStory34ActorRegion(otherId) !== toRegion) continue;
      if (Math.hypot(otherPose.x - exitPose.x, otherPose.z - exitPose.z) < 0.65) {
        return false;
      }
    }
    for (const reserved of reservedExits) {
      if (reserved.region !== toRegion) continue;
      if (Math.hypot(reserved.x - exitPose.x, reserved.z - exitPose.z) < 0.65) {
        return false;
      }
    }
    return true;
  }

  private cancelActorTransientWorkOnPortalTransit(actorId: string): void {
    const hold = this.workHoldOf(actorId);
    hold.held = false;
    hold.latchedSessionId = hold.sessionId;
    if (actorId === this.activeActorId) {
      this.latchBellowsInput();
    }
    if (this.bellowsHolderActorId === actorId) {
      this.bellows.end(this.runtimeSec, 'input_cancelled');
    }
    if (this.extinguisher.getHolderActorId() === actorId && this.extinguisher.isSpraying()) {
      this.extinguisher.endSpray('input_cancelled');
    }
    this.story34PendingTransientCancels.add(actorId);
  }

  /** Host drains this after `tick`/`applyPlatformRiderPoses` to cancel dashes/work clips on teleported chefs. */
  public consumeStory34TransientCancelActorIds(): readonly string[] {
    if (this.story34PendingTransientCancels.size === 0) return [];
    const ids = [...this.story34PendingTransientCancels];
    this.story34PendingTransientCancels.clear();
    return ids;
  }

  /**
   * Story 3-4: advances course simulation clock and checks bidirectional portal transfers across
   * the three disconnected kitchen regions (`left`, `center` at y=0.7, `right`), preserving held
   * items while rejecting blocked destinations and cancelling transient work/dash on commit.
   */
  private advanceStory34Course(
    dtSec: number,
    activeX?: number,
    activeZ?: number,
    activeYaw?: number
  ): void {
    if (!this.story34CourseActive || !Number.isFinite(dtSec) || dtSec <= 0) {
      return;
    }

    this.story34SimSec += dtSec;
    this.sceneView.setStory34AtmosphereTime(this.story34SimSec);

    const posesByActor = new Map<string, IslandPlanarPose>();
    const portalInputs: Story34PortalActorPose[] = [];
    for (const actorId of this.actorRoster) {
      const recorded = this.chefPoses.get(actorId);
      let pose: IslandPlanarPose;
      if (recorded && Number.isFinite(recorded.x) && Number.isFinite(recorded.z)) {
        pose = { x: recorded.x, z: recorded.z, yaw: recorded.yaw };
      } else if (
        actorId === this.actorId &&
        activeX !== undefined &&
        activeZ !== undefined &&
        Number.isFinite(activeX) &&
        Number.isFinite(activeZ)
      ) {
        pose = { x: activeX, z: activeZ, yaw: activeYaw ?? 0 };
      } else {
        const spawn = getStory34CourseSpawnPose(actorId);
        pose = { x: spawn.x, z: spawn.z, yaw: spawn.yaw };
      }
      posesByActor.set(actorId, pose);
      const region = this.getStory34ActorRegion(actorId);
      const feetY = story34FloorHeightAt(pose.x, pose.z, region) ?? (region === 'center' ? STORY34_CENTER_FLOOR_Y_DEV : 0);
      portalInputs.push({ actorId, x: pose.x, y: feetY, z: pose.z });
    }

    const proposals = this.story34PortalTransit.update(dtSec, portalInputs);
    const movedPoses = new Map<string, IslandRiderPose>();
    const reservedExits: { readonly region: Story34RegionId; readonly x: number; readonly z: number }[] = [];

    for (const proposal of proposals) {
      if (!this.canStory34ExitTo(proposal.actorId, proposal.toRegion, proposal.exitPose, posesByActor, reservedExits)) {
        this.story34PortalTransit.reject(proposal);
        this.recordStory34PortalEvent('rejected', proposal);
        this.lastActionMessage = '반대편 포털 출구가 막혀 이동할 수 없습니다.';
        continue;
      }
      if (!this.story34PortalTransit.commit(proposal)) continue;

      this.story34ActorRegions.set(proposal.actorId, proposal.toRegion);
      const landed: IslandPlanarPose = {
        x: proposal.exitPose.x,
        z: proposal.exitPose.z,
        yaw: proposal.exitPose.yaw
      };
      posesByActor.set(proposal.actorId, landed);
      this.chefPoses.set(proposal.actorId, landed);
      reservedExits.push({ region: proposal.toRegion, x: landed.x, z: landed.z });
      movedPoses.set(proposal.actorId, { actorId: proposal.actorId, ...landed });
      this.cancelActorTransientWorkOnPortalTransit(proposal.actorId);
      if (this.extinguisher.getHolderActorId() === proposal.actorId) {
        this.story34ExtinguisherRegion = proposal.toRegion;
      }
      this.sceneView.flashStory34Portal(proposal.fromPortalId, this.story34SimSec);
      this.sceneView.flashStory34Portal(proposal.toPortalId, this.story34SimSec);
      this.recordStory34PortalEvent('committed', proposal);
      this.lastActionMessage = `${proposal.actorId} 포털 이동 (${proposal.fromRegion} -> ${proposal.toRegion} · 소지 물품 유지)`;
    }

    this.pendingRiderPoses = [...movedPoses.values()];
  }

  private getStory35FallState(actorId: string): ChefFallState {
    let state = this.story35FallStates.get(actorId);
    if (!state) {
      const offsets = this.story35Motion?.getSnapshot().offsets ?? STORY35_RAFT_INITIAL_OFFSETS_DEV;
      const spawn = getStory35CourseSpawnPose(actorId, offsets);
      const recorded = this.chefPoses.get(actorId);
      state = new ChefFallState(CHEF_FALL_CONFIG_DEV, {
        x: recorded?.x ?? spawn.x,
        y: spawn.y,
        z: recorded?.z ?? spawn.z,
        yaw: recorded?.yaw ?? spawn.yaw
      });
      this.story35FallStates.set(actorId, state);
    }
    return state;
  }

  private beginStory35WaterFall(
    actorId: string,
    pose: { readonly x: number; readonly z: number; readonly yaw: number },
    floorY: number,
    dtSec: number
  ): void {
    const fallState = this.getStory35FallState(actorId);
    if (fallState.getSnapshot().phase !== 'grounded') return;
    const prev = this.story35PrevActorPoses.get(actorId);
    let vx = prev && dtSec > 0 ? (pose.x - prev.x) / dtSec : 0;
    let vz = prev && dtSec > 0 ? (pose.z - prev.z) / dtSec : 0;
    const speed = Math.hypot(vx, vz);
    if (!Number.isFinite(speed) || speed < 1e-4) {
      vx = 0;
      vz = 0;
    } else if (speed > 8) {
      const scale = 8 / speed;
      vx *= scale;
      vz *= scale;
    }
    fallState.beginFall({ x: pose.x, y: floorY, z: pose.z, yaw: pose.yaw }, { x: vx, z: vz }, 'water');
  }

  /**
   * Story 3-5 moving rafts: advances one shared simulation clock in <=0.04s substeps, updates
   * grounded actor raft attachments, carries only previously supported grounded chefs, handles
   * water falls/once-per-fall item loss + unoccupied safe respawn, and syncs live stations/extinguisher.
   */
  private advanceStory35Course(
    dtSec: number,
    activeX?: number,
    activeZ?: number,
    activeYaw?: number
  ): void {
    if (!this.story35CourseActive || !this.story35Motion || !Number.isFinite(dtSec) || dtSec <= 0) {
      return;
    }

    const totalDt = Math.min(dtSec, 10);
    this.story35SimSec += totalDt;
    const substeps = Math.max(1, Math.min(512, Math.ceil(totalDt / STORY35_MOTION_MAX_SUBSTEP_SEC)));
    const subDt = totalDt / substeps;

    const initialGroundedPoses = new Map<string, { readonly x: number; readonly z: number; readonly yaw: number }>();
    const groundedPoses = new Map<string, { x: number; z: number; yaw: number }>();
    const previouslyNotGrounded = new Set<string>();

    for (const actorId of this.actorRoster) {
      const snap = this.getStory35FallState(actorId).getSnapshot();
      if (snap.phase !== 'grounded') {
        previouslyNotGrounded.add(actorId);
        continue;
      }
      const recorded = this.chefPoses.get(actorId);
      let pose: { x: number; z: number; yaw: number };
      if (recorded && Number.isFinite(recorded.x) && Number.isFinite(recorded.z)) {
        pose = { x: recorded.x, z: recorded.z, yaw: recorded.yaw };
      } else if (
        actorId === this.actorId &&
        activeX !== undefined &&
        activeZ !== undefined &&
        Number.isFinite(activeX) &&
        Number.isFinite(activeZ)
      ) {
        pose = { x: activeX, z: activeZ, yaw: activeYaw ?? 0 };
      } else {
        pose = { x: snap.pose.x, z: snap.pose.z, yaw: snap.pose.yaw };
      }
      initialGroundedPoses.set(actorId, { ...pose });
      groundedPoses.set(actorId, pose);
    }

    for (let stepIdx = 0; stepIdx < substeps; stepIdx += 1) {
      const prevOffsets = this.story35Motion.getSnapshot().offsets;
      const preSupportedRaft = new Map<string, Story35RaftId>();

      for (const [actorId, pose] of [...groundedPoses.entries()]) {
        const preferred = this.story35ActorRafts.get(actorId);
        const feetRaft = story35RaftAt(pose.x, pose.z, prevOffsets, preferred);
        const walkablePrev =
          feetRaft !== null &&
          isStory35PositionWalkable(
            pose.x,
            pose.z,
            prevOffsets,
            STORY35_WALK_FOOTPRINT_RADIUS_DEV,
            feetRaft
          );
        if (feetRaft !== null) {
          this.story35ActorRafts.set(actorId, feetRaft);
        }
        if (!walkablePrev) {
          groundedPoses.delete(actorId);
          this.beginStory35WaterFall(
            actorId,
            pose,
            story35FloorHeightAt(pose.x, pose.z, prevOffsets, preferred) ?? 0,
            subDt
          );
        } else if (feetRaft !== null) {
          preSupportedRaft.set(actorId, feetRaft);
        }
      }

      const nextSnap = this.story35Motion.update(subDt);
      const nextOffsets = nextSnap.offsets;

      for (const [actorId, raftId] of preSupportedRaft.entries()) {
        const pose = groundedPoses.get(actorId);
        if (!pose) continue;
        const proposal = carryStory35RiderPose(
          { raftId, kind: 'chef', x: pose.x, y: prevOffsets[raftId].y, z: pose.z },
          prevOffsets,
          nextOffsets
        );
        if (proposal) {
          pose.x = proposal.pose.x;
          pose.z = proposal.pose.z;
          this.story35PrevActorPoses.set(actorId, { x: pose.x, z: pose.z });
        }
        const nextPreferred = this.story35ActorRafts.get(actorId) ?? raftId;
        const nextFeetRaft = story35RaftAt(pose.x, pose.z, nextOffsets, nextPreferred);
        const walkableNext =
          nextFeetRaft !== null &&
          isStory35PositionWalkable(
            pose.x,
            pose.z,
            nextOffsets,
            STORY35_WALK_FOOTPRINT_RADIUS_DEV,
            nextFeetRaft
          );
        if (nextFeetRaft !== null) {
          this.story35ActorRafts.set(actorId, nextFeetRaft);
        }
        if (!walkableNext) {
          groundedPoses.delete(actorId);
          this.beginStory35WaterFall(
            actorId,
            pose,
            story35FloorHeightAt(pose.x, pose.z, nextOffsets, nextPreferred) ?? 0,
            subDt
          );
        }
      }

      const postAdvanceSnaps = new Map<string, ChefFallSnapshot>();
      for (const actorId of this.actorRoster) {
        const fallState = this.getStory35FallState(actorId);
        const fallSnap = fallState.advance(subDt);
        postAdvanceSnaps.set(actorId, fallSnap);

        while (true) {
          const fallEvent = fallState.consumeFallStartEvent();
          if (!fallEvent) break;

          const hold = this.workHoldOf(actorId);
          hold.latchedSessionId = hold.sessionId;
          hold.held = false;
          if (this.bellowsHolderActorId === actorId) {
            this.bellows.end(this.runtimeSec, 'input_cancelled');
          }
          if (this.extinguisher.getHolderActorId() === actorId) {
            this.extinguisher.endSpray('input_cancelled');
            this.extinguisher.placeOnStand();
            this.story35ExtinguisherFloorPose = null;
          }

          const runtime = this.simulation.getRuntimeEntitiesSnapshot();
          const heldIng = runtime.ingredients.find(
            (i) => i.ownerType === 'ACTOR_HAND' && i.ownerId === actorId
          );
          const heldCont = runtime.containers.find(
            (c) => c.ownerType === 'ACTOR_HAND' && c.ownerId === actorId
          );
          const expected = heldIng
            ? { entityId: heldIng.entityId, revision: heldIng.revision }
            : heldCont
              ? { entityId: heldCont.containerId, revision: heldCont.revision }
              : undefined;
          const outcome = this.simulation.loseActorHeldEntity(actorId, 'water', expected);
          if (outcome.ok && outcome.kind === 'ingredient_lost') {
            this.lastActionMessage = `${actorId} 입수로 소지 재료가 강물에 빠져 소실되었습니다.`;
          } else if (outcome.ok && outcome.kind === 'vessel_recovery_queued') {
            this.lastActionMessage = `${actorId} 입수로 용기가 강물에 빠졌습니다 (원위치 복구 대기).`;
          } else {
            this.lastActionMessage = `${actorId}이(가) 강물에 빠졌습니다!`;
          }
        }
      }

      const occupiedPoses: { readonly x: number; readonly z: number }[] = [];
      for (const actorId of this.actorRoster) {
        const snap = postAdvanceSnaps.get(actorId);
        if (!snap || !snap.visible || snap.phase === 'falling' || snap.phase === 'awaiting_respawn') {
          continue;
        }
        const p = snap.phase === 'grounded' ? groundedPoses.get(actorId) ?? snap.pose : snap.pose;
        occupiedPoses.push({ x: p.x, z: p.z });
      }

      const stationColliders = getStory35RaftStationColliders(nextSnap);
      for (const actorId of this.actorRoster) {
        const fallState = this.getStory35FallState(actorId);
        const snap = postAdvanceSnaps.get(actorId) ?? fallState.getSnapshot();
        if (snap.phase !== 'awaiting_respawn' || !snap.respawnReady) continue;

        const preferredRaft =
          this.story35ActorRafts.get(actorId) ?? getStory35CourseSpawnPose(actorId, nextOffsets).raftId;
        const respawnPose = findStory35SafeSpawnPose(nextOffsets, {
          preferredRaft,
          occupiedChefPositions: occupiedPoses,
          stationBoxes: stationColliders
        });
        if (!respawnPose) continue;

        const spawnYaw = getStory35CourseSpawnPose(actorId, nextOffsets).yaw;
        if (
          fallState.acceptRespawn({
            x: respawnPose.x,
            y: respawnPose.y,
            z: respawnPose.z,
            yaw: spawnYaw
          })
        ) {
          occupiedPoses.push({ x: respawnPose.x, z: respawnPose.z });
          this.story35ActorRafts.set(actorId, respawnPose.raftId);
          this.story35PrevActorPoses.set(actorId, { x: respawnPose.x, z: respawnPose.z });
          groundedPoses.set(actorId, { x: respawnPose.x, z: respawnPose.z, yaw: spawnYaw });
          this.lastActionMessage = `${actorId} 안전한 뗏목 위치로 복귀 중...`;
        }
      }
    }

    const finalSnap = this.story35Motion.getSnapshot();
    this.sceneView.setStory35Poses(finalSnap);
    this.sceneView.setStory35AtmosphereTime(this.story35SimSec);
    for (const st of getStory35RaftStationPoses(finalSnap)) {
      this.activeStationMap.set(st.stationId, st);
      this.activeStationWorkCoords[st.stationId] = st.workPoint;
    }

    if (this.extinguisher.getOwner().kind === 'floor' && this.story35ExtinguisherFloorPose) {
      const floorPose = this.story35ExtinguisherFloorPose;
      const offset = finalSnap.offsets[floorPose.raftId];
      const wx = Number((offset.x + floorPose.localX).toFixed(4));
      const wz = Number((offset.z + floorPose.localZ).toFixed(4));
      const curOwner = this.extinguisher.getOwner();
      if (
        curOwner.kind === 'floor' &&
        (Math.abs(curOwner.x - wx) > 1e-6 || Math.abs(curOwner.z - wz) > 1e-6)
      ) {
        this.extinguisher.pickUp('__story35_raft_carry__');
        this.extinguisher.placeOnFloor(wx, wz, floorPose.rotationY);
      }
    }

    const nextPendingPoses: IslandRiderPose[] = [];
    for (const actorId of this.actorRoster) {
      const fallSnap = this.getStory35FallState(actorId).getSnapshot();
      const groundedPose = groundedPoses.get(actorId);
      if (fallSnap.phase !== 'grounded') {
        const fallPlanar = { x: fallSnap.pose.x, z: fallSnap.pose.z, yaw: fallSnap.pose.yaw };
        this.chefPoses.set(actorId, fallPlanar);
        this.story35PrevActorPoses.set(actorId, { x: fallPlanar.x, z: fallPlanar.z });
        nextPendingPoses.push({ actorId, ...fallPlanar });
      } else if (groundedPose) {
        const init = initialGroundedPoses.get(actorId);
        const moved =
          previouslyNotGrounded.has(actorId) ||
          !init ||
          Math.hypot(groundedPose.x - init.x, groundedPose.z - init.z) > 1e-6;
        const synced = { x: groundedPose.x, z: groundedPose.z, yaw: groundedPose.yaw };
        this.chefPoses.set(actorId, synced);
        this.story35PrevActorPoses.set(actorId, { x: synced.x, z: synced.z });
        if (moved) {
          nextPendingPoses.push({ actorId, ...synced });
        }
      }
    }
    this.pendingRiderPoses = nextPendingPoses;
  }

  private getStory36RedPropWorldPose(
    offsets: Readonly<Record<Story36GroupId, { readonly x: number; readonly y: number; readonly z: number }>>
  ): {
    readonly groupId: Story36GroupId;
    readonly x: number;
    readonly y: number;
    readonly z: number;
    readonly identityStatus: string;
  } {
    const marker = STORY36_RED_PROP_MARKER_LOCAL_DEV;
    const offset = offsets[marker.groupId];
    return {
      groupId: marker.groupId,
      x: Number((offset.x + marker.x).toFixed(4)),
      y: Number((offset.y + marker.y).toFixed(4)),
      z: Number((offset.z + marker.z).toFixed(4)),
      identityStatus: marker.identityStatus
    };
  }

  private getStory36FallState(actorId: string): ChefFallState {
    let state = this.story36FallStates.get(actorId);
    if (!state) {
      const offsets = this.story36Motion?.getSnapshot().offsets ?? STORY36_INITIAL_WORLD_OFFSETS_DEV;
      const spawn = getStory36CourseSpawnPose(actorId, offsets);
      const recorded = this.chefPoses.get(actorId);
      state = new ChefFallState(CHEF_FALL_CONFIG_DEV, {
        x: recorded?.x ?? spawn.x,
        y: spawn.y,
        z: recorded?.z ?? spawn.z,
        yaw: recorded?.yaw ?? spawn.yaw
      });
      this.story36FallStates.set(actorId, state);
    }
    return state;
  }

  private beginStory36WaterFall(
    actorId: string,
    pose: { readonly x: number; readonly z: number; readonly yaw: number },
    floorY: number,
    dtSec: number
  ): void {
    const fallState = this.getStory36FallState(actorId);
    if (fallState.getSnapshot().phase !== 'grounded') return;
    const prev = this.story36PrevActorPoses.get(actorId);
    let vx = prev && dtSec > 0 ? (pose.x - prev.x) / dtSec : 0;
    let vz = prev && dtSec > 0 ? (pose.z - prev.z) / dtSec : 0;
    const speed = Math.hypot(vx, vz);
    if (!Number.isFinite(speed) || speed < 1e-4) {
      vx = 0;
      vz = 0;
    } else if (speed > 8) {
      const scale = 8 / speed;
      vx *= scale;
      vz *= scale;
    }
    fallState.beginFall({ x: pose.x, y: floorY, z: pose.z, yaw: pose.yaw }, { x: vx, z: vz }, 'water');
  }

  /**
   * Story 3-6 moving rafts: advances one shared simulation clock in <=0.04s substeps, updates
   * grounded actor group attachments (crossing only across physically touching edges), carries
   * previously supported grounded chefs, handles water falls/item loss + unoccupied safe respawn,
   * and syncs live stations, waterfall environment state, and moving red-prop extinguisher stand.
   */
  private advanceStory36Course(
    dtSec: number,
    activeX?: number,
    activeZ?: number,
    activeYaw?: number
  ): void {
    if (!this.story36CourseActive || !this.story36Motion || !Number.isFinite(dtSec) || dtSec <= 0) {
      return;
    }

    const totalDt = Math.min(dtSec, 10);
    this.story36SimSec += totalDt;
    const substeps = Math.max(1, Math.min(512, Math.ceil(totalDt / STORY36_MOTION_MAX_SUBSTEP_SEC)));
    const subDt = totalDt / substeps;

    const initialGroundedPoses = new Map<string, { readonly x: number; readonly z: number; readonly yaw: number }>();
    const groundedPoses = new Map<string, { x: number; z: number; yaw: number }>();
    const previouslyNotGrounded = new Set<string>();

    for (const actorId of this.actorRoster) {
      const snap = this.getStory36FallState(actorId).getSnapshot();
      if (snap.phase !== 'grounded') {
        previouslyNotGrounded.add(actorId);
        continue;
      }
      const recorded = this.chefPoses.get(actorId);
      let pose: { x: number; z: number; yaw: number };
      if (recorded && Number.isFinite(recorded.x) && Number.isFinite(recorded.z)) {
        pose = { x: recorded.x, z: recorded.z, yaw: recorded.yaw };
      } else if (
        actorId === this.actorId &&
        activeX !== undefined &&
        activeZ !== undefined &&
        Number.isFinite(activeX) &&
        Number.isFinite(activeZ)
      ) {
        pose = { x: activeX, z: activeZ, yaw: activeYaw ?? 0 };
      } else {
        pose = { x: snap.pose.x, z: snap.pose.z, yaw: snap.pose.yaw };
      }
      initialGroundedPoses.set(actorId, { ...pose });
      groundedPoses.set(actorId, pose);
    }

    for (let stepIdx = 0; stepIdx < substeps; stepIdx += 1) {
      const prevOffsets = this.story36Motion.getSnapshot().offsets;
      const preSupportedGroup = new Map<string, Story36GroupId>();

      for (const [actorId, pose] of [...groundedPoses.entries()]) {
        const preferred = this.story36ActorGroups.get(actorId);
        const feetGroup = story36GroupAt(pose.x, pose.z, prevOffsets, preferred);
        const walkablePrev =
          feetGroup !== null &&
          isStory36PositionWalkable(
            pose.x,
            pose.z,
            prevOffsets,
            STORY36_WALK_FOOTPRINT_RADIUS_DEV,
            feetGroup
          );
        if (feetGroup !== null) {
          this.story36ActorGroups.set(actorId, feetGroup);
        }
        if (!walkablePrev) {
          groundedPoses.delete(actorId);
          this.beginStory36WaterFall(
            actorId,
            pose,
            story36FloorHeightAt(pose.x, pose.z, prevOffsets, preferred) ?? 0,
            subDt
          );
        } else if (feetGroup !== null) {
          preSupportedGroup.set(actorId, feetGroup);
        }
      }

      const nextSnap = this.story36Motion.update(subDt);
      const nextOffsets = nextSnap.offsets;

      for (const [actorId, groupId] of preSupportedGroup.entries()) {
        const pose = groundedPoses.get(actorId);
        if (!pose) continue;
        const proposal = carryStory36RiderPose(
          { groupId, kind: 'chef', x: pose.x, y: prevOffsets[groupId].y, z: pose.z },
          prevOffsets,
          nextOffsets
        );
        if (proposal) {
          pose.x = proposal.pose.x;
          pose.z = proposal.pose.z;
          this.story36PrevActorPoses.set(actorId, { x: pose.x, z: pose.z });
        }
        const nextPreferred = this.story36ActorGroups.get(actorId) ?? groupId;
        const nextFeetGroup = story36GroupAt(pose.x, pose.z, nextOffsets, nextPreferred);
        const walkableNext =
          nextFeetGroup !== null &&
          isStory36PositionWalkable(
            pose.x,
            pose.z,
            nextOffsets,
            STORY36_WALK_FOOTPRINT_RADIUS_DEV,
            nextFeetGroup
          );
        if (nextFeetGroup !== null) {
          this.story36ActorGroups.set(actorId, nextFeetGroup);
        }
        if (!walkableNext) {
          groundedPoses.delete(actorId);
          this.beginStory36WaterFall(
            actorId,
            pose,
            story36FloorHeightAt(pose.x, pose.z, nextOffsets, nextPreferred) ?? 0,
            subDt
          );
        }
      }

      const postAdvanceSnaps = new Map<string, ChefFallSnapshot>();
      for (const actorId of this.actorRoster) {
        const fallState = this.getStory36FallState(actorId);
        const fallSnap = fallState.advance(subDt);
        postAdvanceSnaps.set(actorId, fallSnap);

        while (true) {
          const fallEvent = fallState.consumeFallStartEvent();
          if (!fallEvent) break;

          const hold = this.workHoldOf(actorId);
          hold.latchedSessionId = hold.sessionId;
          hold.held = false;
          if (this.bellowsHolderActorId === actorId) {
            this.bellows.end(this.runtimeSec, 'input_cancelled');
          }
          if (this.extinguisher.getHolderActorId() === actorId) {
            this.extinguisher.endSpray('input_cancelled');
            this.extinguisher.placeOnStand();
            this.story36ExtinguisherFloorPose = null;
          }

          const runtime = this.simulation.getRuntimeEntitiesSnapshot();
          const heldIng = runtime.ingredients.find(
            (i) => i.ownerType === 'ACTOR_HAND' && i.ownerId === actorId
          );
          const heldCont = runtime.containers.find(
            (c) => c.ownerType === 'ACTOR_HAND' && c.ownerId === actorId
          );
          const expected = heldIng
            ? { entityId: heldIng.entityId, revision: heldIng.revision }
            : heldCont
              ? { entityId: heldCont.containerId, revision: heldCont.revision }
              : undefined;
          const outcome = this.simulation.loseActorHeldEntity(actorId, 'water', expected);
          if (outcome.ok && outcome.kind === 'ingredient_lost') {
            this.lastActionMessage = `${actorId} 입수로 소지 재료가 강물에 빠져 소실되었습니다.`;
          } else if (outcome.ok && outcome.kind === 'vessel_recovery_queued') {
            this.lastActionMessage = `${actorId} 입수로 용기가 강물에 빠졌습니다 (원위치 복구 대기).`;
          } else {
            this.lastActionMessage = `${actorId}이(가) 강물에 빠졌습니다!`;
          }
        }
      }

      const occupiedPoses: { readonly x: number; readonly y: number; readonly z: number }[] = [];
      for (const actorId of this.actorRoster) {
        const snap = postAdvanceSnaps.get(actorId);
        if (!snap || !snap.visible || snap.phase === 'falling' || snap.phase === 'awaiting_respawn') {
          continue;
        }
        const gp = groundedPoses.get(actorId);
        if (snap.phase === 'grounded' && gp) {
          const group = this.story36ActorGroups.get(actorId);
          const gy = group ? nextOffsets[group].y : snap.pose.y;
          occupiedPoses.push({ x: gp.x, y: gy, z: gp.z });
        } else {
          occupiedPoses.push({ x: snap.pose.x, y: snap.pose.y, z: snap.pose.z });
        }
      }

      const stationColliders = getStory36RaftStationColliders(nextSnap);
      for (const actorId of this.actorRoster) {
        const fallState = this.getStory36FallState(actorId);
        const snap = postAdvanceSnaps.get(actorId) ?? fallState.getSnapshot();
        if (snap.phase !== 'awaiting_respawn' || !snap.respawnReady) continue;

        const preferredGroup =
          this.story36ActorGroups.get(actorId) ??
          getStory36CourseSpawnPose(actorId, nextOffsets).groupId;
        const respawnPose = findStory36SafeSpawnPose(nextOffsets, {
          preferredGroup,
          occupiedActorPositions: occupiedPoses,
          stationBoxes: stationColliders
        });
        if (!respawnPose) continue;

        const spawnYaw = getStory36CourseSpawnPose(actorId, nextOffsets).yaw;
        if (
          fallState.acceptRespawn({
            x: respawnPose.x,
            y: respawnPose.y,
            z: respawnPose.z,
            yaw: spawnYaw
          })
        ) {
          occupiedPoses.push({ x: respawnPose.x, y: respawnPose.y, z: respawnPose.z });
          this.story36ActorGroups.set(actorId, respawnPose.groupId);
          this.story36PrevActorPoses.set(actorId, { x: respawnPose.x, z: respawnPose.z });
          groundedPoses.set(actorId, { x: respawnPose.x, z: respawnPose.z, yaw: spawnYaw });
          this.lastActionMessage = `${actorId} 안전한 뗏목 위치로 복귀 중...`;
        }
      }
    }

    const finalSnap = this.story36Motion.getSnapshot();
    this.sceneView.setStory36Poses(finalSnap);
    this.sceneView.setStory36AtmosphereTime(this.story36SimSec);
    for (const st of getStory36RaftStationPoses(finalSnap)) {
      this.activeStationMap.set(st.stationId, st);
      this.activeStationWorkCoords[st.stationId] = st.workPoint;
    }

    if (this.extinguisher.getOwner().kind === 'floor' && this.story36ExtinguisherFloorPose) {
      const floorPose = this.story36ExtinguisherFloorPose;
      const offset = finalSnap.offsets[floorPose.groupId];
      const wx = Number((offset.x + floorPose.localX).toFixed(4));
      const wz = Number((offset.z + floorPose.localZ).toFixed(4));
      const curOwner = this.extinguisher.getOwner();
      if (!story36GroupAt(wx, wz, finalSnap.offsets)) {
        this.extinguisher.pickUp('__story36_water_loss__');
        this.extinguisher.placeOnStand();
        this.story36ExtinguisherFloorPose = null;
      } else if (
        curOwner.kind === 'floor' &&
        (Math.abs(curOwner.x - wx) > 1e-6 || Math.abs(curOwner.z - wz) > 1e-6)
      ) {
        this.extinguisher.pickUp('__story36_raft_carry__');
        this.extinguisher.placeOnFloor(wx, wz, floorPose.rotationY);
      }
    }

    const nextPendingPoses: IslandRiderPose[] = [];
    for (const actorId of this.actorRoster) {
      const fallSnap = this.getStory36FallState(actorId).getSnapshot();
      const groundedPose = groundedPoses.get(actorId);
      if (fallSnap.phase !== 'grounded') {
        const fallPlanar = { x: fallSnap.pose.x, z: fallSnap.pose.z, yaw: fallSnap.pose.yaw };
        this.chefPoses.set(actorId, fallPlanar);
        this.story36PrevActorPoses.set(actorId, { x: fallPlanar.x, z: fallPlanar.z });
        nextPendingPoses.push({ actorId, ...fallPlanar });
      } else if (groundedPose) {
        const init = initialGroundedPoses.get(actorId);
        const moved =
          previouslyNotGrounded.has(actorId) ||
          !init ||
          Math.hypot(groundedPose.x - init.x, groundedPose.z - init.z) > 1e-6;
        const synced = { x: groundedPose.x, z: groundedPose.z, yaw: groundedPose.yaw };
        this.chefPoses.set(actorId, synced);
        this.story36PrevActorPoses.set(actorId, { x: synced.x, z: synced.z });
        if (moved) {
          nextPendingPoses.push({ actorId, ...synced });
        }
      }
    }
    this.pendingRiderPoses = nextPendingPoses;
  }

  private setSceneStory41CourseActive(active: boolean): void {
    const scenePort = this.sceneView as Kitchen34InteractiveScene & Story41ScenePort;
    scenePort.setStory41CourseActive?.(active);
  }

  private syncSceneStory41State(): void {
    if (!this.story41CourseActive || !this.story41Traffic) return;
    const scenePort = this.sceneView as Kitchen34InteractiveScene & Story41ScenePort;
    const vehicles = [...this.story41Traffic.getSnapshot().vehicles];
    const items = this.getStory41LiveBeltItems().map((item) => ({
      id: item.id,
      ingredientId: item.ingredientId,
      x: item.x,
      y: item.y,
      z: item.z
    }));
    scenePort.setStory41State?.(vehicles, items, this.story41SimSec);
  }

  private getStory41CourseSpawnPose(actorId: string): IslandPlanarPose {
    const match = /(\d+)$/.exec(actorId);
    const slotIndex = match ? Math.max(0, Number.parseInt(match[1], 10) - 1) : 0;
    const pose = STORY41_SPAWN_POSES_DEV[slotIndex % STORY41_SPAWN_POSES_DEV.length];
    return { x: pose.x, z: pose.z, yaw: pose.yaw };
  }

  private isStory41PointOnFloor(x: number, z: number): boolean {
    if (!Number.isFinite(x) || !Number.isFinite(z)) return false;
    if (
      x < STORY41_MOVEMENT_BOUNDS_DEV.minX - 1e-9 ||
      x > STORY41_MOVEMENT_BOUNDS_DEV.maxX + 1e-9 ||
      z < STORY41_MOVEMENT_BOUNDS_DEV.minZ - 1e-9 ||
      z > STORY41_MOVEMENT_BOUNDS_DEV.maxZ + 1e-9
    ) {
      return false;
    }
    const rects = [
      STORY41_FLOOR_RECTS_DEV.leftKitchen,
      STORY41_FLOOR_RECTS_DEV.rightKitchen,
      STORY41_FLOOR_RECTS_DEV.roadway,
      STORY41_FLOOR_RECTS_DEV.southAccess
    ];
    return rects.some(
      (rect) =>
        x >= rect.minX - 1e-9 &&
        x <= rect.maxX + 1e-9 &&
        z >= rect.minZ - 1e-9 &&
        z <= rect.maxZ + 1e-9
    );
  }

  private isStory41PositionWalkable(
    x: number,
    z: number,
    radius = STORY41_WALK_FOOTPRINT_RADIUS_DEV
  ): boolean {
    if (!Number.isFinite(x) || !Number.isFinite(z) || !Number.isFinite(radius) || radius < 0) {
      return false;
    }
    if (radius === 0) {
      return this.isStory41PointOnFloor(x, z);
    }
    const bounds = STORY41_MOVEMENT_BOUNDS_DEV;
    const eps = 1e-9;
    if (
      x < bounds.minX + radius - eps ||
      x > bounds.maxX - radius + eps ||
      z < bounds.minZ + radius - eps ||
      z > bounds.maxZ - radius + eps
    ) {
      return false;
    }
    const left = STORY41_FLOOR_RECTS_DEV.leftKitchen;
    const right = STORY41_FLOOR_RECTS_DEV.rightKitchen;
    const road = STORY41_FLOOR_RECTS_DEV.roadway;
    const south = STORY41_FLOOR_RECTS_DEV.southAccess;
    const offFloorCorners = [
      { minX: bounds.minX, maxX: road.minX, minZ: bounds.minZ, maxZ: left.minZ },
      { minX: road.maxX, maxX: bounds.maxX, minZ: bounds.minZ, maxZ: right.minZ },
      { minX: bounds.minX, maxX: road.minX, minZ: south.maxZ, maxZ: bounds.maxZ },
      { minX: road.maxX, maxX: bounds.maxX, minZ: south.maxZ, maxZ: bounds.maxZ }
    ];
    const minDistSq = Math.max(0, radius - eps) ** 2;
    for (const corner of offFloorCorners) {
      const cx = Math.max(corner.minX, Math.min(x, corner.maxX));
      const cz = Math.max(corner.minZ, Math.min(z, corner.maxZ));
      const dx = x - cx;
      const dz = z - cz;
      if (dx * dx + dz * dz < minDistSq) {
        return false;
      }
    }
    return true;
  }

  private resolveStory41TrafficLanding(actorId: string, target: KitchenTrafficPoint): KitchenTrafficPoint {
    const r = STORY41_TRAFFIC_ACTOR_RADIUS_DEV;
    const isClear = (x: number, z: number): boolean => {
      if (!this.isStory41PositionWalkable(x, z, r)) return false;
      for (const box of STORY41_COLLISION_BOXES_DEV) {
        if (x > box.minX - r && x < box.maxX + r && z > box.minZ - r && z < box.maxZ + r) {
          return false;
        }
      }
      return true;
    };
    if (isClear(target.x, target.z)) return target;
    const bounds = STORY41_MOVEMENT_BOUNDS_DEV;
    const road = STORY41_FLOOR_RECTS_DEV.roadway;
    const clampedZ = Math.max(bounds.minZ + r, Math.min(bounds.maxZ - r, target.z));
    const clampedX =
      clampedZ < STORY41_FLOOR_RECTS_DEV.leftKitchen.minZ ||
      clampedZ > STORY41_FLOOR_RECTS_DEV.southAccess.maxZ
        ? Math.max(road.minX + r, Math.min(road.maxX - r, target.x))
        : Math.max(bounds.minX + r, Math.min(bounds.maxX - r, target.x));
    if (isClear(clampedX, clampedZ)) return { x: clampedX, z: clampedZ };
    for (const dist of [0.25, 0.5, 0.75, 1.0, 1.4]) {
      for (let k = 0; k < 8; k += 1) {
        const angle = (k * Math.PI) / 4;
        const cx = clampedX + Math.cos(angle) * dist;
        const cz = clampedZ + Math.sin(angle) * dist;
        if (isClear(cx, cz)) return { x: cx, z: cz };
      }
    }
    const spawn = this.getStory41CourseSpawnPose(actorId);
    return { x: spawn.x, z: spawn.z };
  }

  private getStory41LiveBeltItems(): readonly Story41BeltItemPose[] {
    if (!this.story41CourseActive || !this.story41Supply) return [];
    return this.story41Supply.getSnapshot();
  }

  private tryStory41BeltSupplyPickup(
    chefX: number,
    chefZ: number,
    yawRad: number,
    target: Kitchen34StationPlacement | null,
    runtime: ReturnType<KitchenSimulation['getRuntimeEntitiesSnapshot']>,
    handFull: boolean
  ): { readonly ok: boolean; readonly action: string; readonly message: string } | null {
    if (!this.story41CourseActive || !this.story41Supply) return null;
    const liveItems = this.getStory41LiveBeltItems();
    if (liveItems.length === 0) return null;
    const fwdX = Math.sin(yawRad);
    const fwdZ = Math.cos(yawRad);
    let best: { readonly item: Story41BeltItemPose; readonly score: number } | null = null;
    for (const item of liveItems) {
      const dx = item.x - chefX;
      const dz = item.z - chefZ;
      if (Math.hypot(dx, dz) > STORY41_BELT_PICKUP_REACH_DEV) continue;
      const score = this.directionScore(dx, dz, fwdX, fwdZ);
      if (!best || score < best.score) {
        best = { item, score };
      }
    }
    if (!best) return null;

    if (handFull) {
      if (target) return null;
    } else if (target) {
      const stationSlotId =
        runtime.stations.find((s) => s.stationId === target.stationId)?.occupiedEntityId ?? null;
      const stationEmptyHandAction = target.simKind === 'ingredient_crate' || stationSlotId !== null;
      if (stationEmptyHandAction) {
        const competingScore = this.directionScore(
          target.position[0] - chefX,
          target.position[2] - chefZ,
          fwdX,
          fwdZ
        );
        if (competingScore < best.score) return null;
      }
    }

    const candidate = best.item;
    let rejectErrorMessage: unknown = null;
    const accepted = this.story41Supply.tryPickup(candidate.id, (token) => {
      try {
        this.simulation.pickupFromMobileSupply(this.actorId, token.ingredientId, token.id);
        return true;
      } catch (err) {
        rejectErrorMessage = err instanceof Error ? err.message : String(err);
        return false;
      }
    });
    if (!accepted) {
      this.lastActionMessage = handFull
        ? '벨트 재료를 집으려면 손을 비우세요.'
        : `벨트 집기 불가: ${typeof rejectErrorMessage === 'string' ? rejectErrorMessage : 'UNAVAILABLE'}`;
      return { ok: false, action: 'mobile_supply_rejected', message: this.lastActionMessage };
    }
    this.syncSceneStory41State();
    this.lastActionMessage = `벨트에서 ${ingredientLabel(candidate.ingredientId)} 집음`;
    this.emitCue('pickup');
    return { ok: true, action: 'pickup_mobile_supply', message: this.lastActionMessage };
  }

  private advanceStory41Course(
    dtSec: number,
    activeX?: number,
    activeZ?: number,
    activeYaw?: number
  ): void {
    if (!this.story41CourseActive || !this.story41Traffic || !Number.isFinite(dtSec) || dtSec <= 0) {
      return;
    }

    this.story41SimSec += dtSec;
    this.story41Supply?.update(dtSec);

    const wasControllable = new Map<string, boolean>();
    const inputs: Story41TrafficActorInput[] = [];
    const inputYawByActor = new Map<string, number>();

    for (const actorId of this.actorRoster) {
      wasControllable.set(actorId, this.story41Traffic.isActorControllable(actorId));
      const recorded = this.chefPoses.get(actorId);
      const prevRecorded = this.story41PrevActorPoses.get(actorId);
      const spawn = this.getStory41CourseSpawnPose(actorId);
      let current: KitchenTrafficPoint;
      let yaw: number;

      if (
        actorId === this.actorId &&
        activeX !== undefined &&
        activeZ !== undefined &&
        Number.isFinite(activeX) &&
        Number.isFinite(activeZ)
      ) {
        current = { x: activeX, z: activeZ };
        yaw = activeYaw ?? recorded?.yaw ?? spawn.yaw;
      } else if (recorded && Number.isFinite(recorded.x) && Number.isFinite(recorded.z)) {
        current = { x: recorded.x, z: recorded.z };
        yaw = recorded.yaw;
      } else {
        current = prevRecorded ?? { x: spawn.x, z: spawn.z };
        yaw = spawn.yaw;
      }

      const previous =
        actorId === this.actorId &&
        recorded &&
        Number.isFinite(recorded.x) &&
        Number.isFinite(recorded.z) &&
        (Math.abs(recorded.x - current.x) > 1e-6 || Math.abs(recorded.z - current.z) > 1e-6)
          ? { x: recorded.x, z: recorded.z }
          : prevRecorded ?? current;

      inputYawByActor.set(actorId, yaw);
      inputs.push({
        actorId,
        previous,
        current,
        yaw,
        floorY: 0,
        impactEligible: true
      });
    }

    const stepResult = this.story41Traffic.step(dtSec, inputs);
    for (const impact of stepResult.impacts) {
      this.story41TrafficImpactsTotal += 1;
      this.story41RecentTrafficImpacts = [...this.story41RecentTrafficImpacts, impact].slice(-12);
      const hold = this.workHoldOf(impact.actorId);
      hold.held = false;
      hold.latchedSessionId = hold.sessionId;
      if (impact.actorId === this.activeActorId) {
        this.latchBellowsInput();
      }
      if (this.bellowsHolderActorId === impact.actorId) {
        this.bellows.end(this.runtimeSec, 'input_cancelled');
      }
      if (this.extinguisher.getHolderActorId() === impact.actorId && this.extinguisher.isSpraying()) {
        this.extinguisher.endSpray('input_cancelled');
      }
      this.story34PendingTransientCancels.add(impact.actorId);
      this.story41PendingLandingByActor.set(impact.actorId, {
        x: impact.to.x,
        z: impact.to.z,
        yaw: inputYawByActor.get(impact.actorId) ?? 0
      });
      this.lastActionMessage = `${impact.actorId} 차량 충돌! 소지 물품은 유지되며 잠시 조작이 불가합니다 (_DEV)`;
    }

    const overrideMap = new Map(stepResult.overrides.map((override) => [override.actorId, override]));
    const nextPendingPoses: IslandRiderPose[] = [];

    for (const input of inputs) {
      const override = overrideMap.get(input.actorId);
      if (override) {
        const actorSnap = this.story41Traffic.actorSnapshot(input.actorId);
        const spinYaw = override.yaw + (actorSnap?.pose?.spin ?? 0);
        const pose = { x: override.x, z: override.z, yaw: spinYaw };
        this.chefPoses.set(input.actorId, pose);
        this.story41PrevActorPoses.set(input.actorId, { x: pose.x, z: pose.z });
        nextPendingPoses.push({ actorId: input.actorId, ...pose });
        if (override.phase === 'stunned') {
          this.story41PendingLandingByActor.delete(input.actorId);
        }
        continue;
      }

      const pendingLanding = this.story41PendingLandingByActor.get(input.actorId);
      if (pendingLanding) {
        this.story41PendingLandingByActor.delete(input.actorId);
        const pose = { x: pendingLanding.x, z: pendingLanding.z, yaw: pendingLanding.yaw };
        this.chefPoses.set(input.actorId, pose);
        this.story41PrevActorPoses.set(input.actorId, { x: pose.x, z: pose.z });
        nextPendingPoses.push({ actorId: input.actorId, ...pose });
        continue;
      }

      const finalPose = { x: input.current.x, z: input.current.z, yaw: input.yaw };
      this.chefPoses.set(input.actorId, finalPose);
      this.story41PrevActorPoses.set(input.actorId, { x: finalPose.x, z: finalPose.z });
      if (wasControllable.get(input.actorId) === false) {
        nextPendingPoses.push({ actorId: input.actorId, ...finalPose });
      }
    }

    this.pendingRiderPoses = nextPendingPoses;
    this.syncSceneStory41State();
  }

  private getStory32BridgeWalkability(): Story32BridgeWalkability {
    return story32WalkabilityFromBridgeSnapshot(getStory32BridgeSnapshot(this.story32SimSec));
  }

  /**
   * Story 3-2 bridges, portals, per-actor fall lifecycle & floor loss (single `dtSec`, paused at `dt <= 0`):
   * - Advances alternating 4-stone bridge clock and pushes `Story32BridgeSnapshot` to scene visual.
   * - Begins per-actor `ChefFallState` on bridge support loss, drops/loses held items once via
   *   `KitchenSimulation.loseActorHeldEntity`, hides during `awaiting_respawn`, and respawns cleanly onto
   *   a nullable unoccupied fixed-island pose via `findStory32SafeRespawnPose`.
   * - Resolves portals strictly for grounded actors (excluding hidden/falling actors from blocking exits).
   * - Loses grounded floor ingredients left on closing bridges via `loseWorldIngredient`.
   */
  private advanceStory32Course(
    dtSec: number,
    activeX?: number,
    activeZ?: number,
    activeYaw?: number
  ): void {
    if (!this.story32CourseActive || !Number.isFinite(dtSec) || dtSec <= 0) return;

    this.story32SimSec += dtSec;
    const bridgeSnap = getStory32BridgeSnapshot(this.story32SimSec);
    this.sceneView.setStory32BridgeSnapshot(bridgeSnap);
    this.sceneView.setStory32AtmosphereTime(this.runtimeSec);
    const walkability = story32WalkabilityFromBridgeSnapshot(bridgeSnap);
    const islandOnly: Story32BridgeWalkability = { leftWalkable: false, rightWalkable: false };

    const groundedInputs = new Map<string, Story32PlanarPose>();
    for (const actorId of this.actorRoster) {
      const fallState = this.getStory32FallState(actorId);
      const preSnap = fallState.getSnapshot();
      if (preSnap.phase !== 'grounded') continue;

      const recorded = this.chefPoses.get(actorId);
      let pose: Story32PlanarPose;
      if (recorded && Number.isFinite(recorded.x) && Number.isFinite(recorded.z)) {
        pose = { x: recorded.x, z: recorded.z, yaw: recorded.yaw };
      } else if (
        actorId === this.actorId &&
        activeX !== undefined &&
        activeZ !== undefined &&
        Number.isFinite(activeX) &&
        Number.isFinite(activeZ)
      ) {
        pose = { x: activeX, z: activeZ, yaw: activeYaw ?? 0 };
      } else {
        pose = { x: preSnap.pose.x, z: preSnap.pose.z, yaw: preSnap.pose.yaw };
      }
      groundedInputs.set(actorId, pose);

      if (isStory32PositionWalkable(pose.x, pose.z, islandOnly)) {
        this.story32LastValidIslandPoses.set(actorId, pose);
      }
      if (!isStory32PositionWalkable(pose.x, pose.z, walkability)) {
        const prev = this.story32PrevActorPoses.get(actorId);
        let vx = prev ? (pose.x - prev.x) / dtSec : 0;
        let vz = prev ? (pose.z - prev.z) / dtSec : 0;
        const speed = Math.hypot(vx, vz);
        if (!Number.isFinite(speed) || speed < 1e-4) {
          vx = 0;
          vz = 0;
        } else if (speed > 8) {
          const scale = 8 / speed;
          vx *= scale;
          vz *= scale;
        }
        fallState.beginFall({ x: pose.x, y: 0, z: pose.z, yaw: pose.yaw }, { x: vx, z: vz }, 'void');
      }
    }

    const postAdvanceSnaps = new Map<string, ChefFallSnapshot>();
    for (const actorId of this.actorRoster) {
      const fallState = this.getStory32FallState(actorId);
      const snap = fallState.advance(dtSec);
      postAdvanceSnaps.set(actorId, snap);

      while (true) {
        const fallEvent = fallState.consumeFallStartEvent();
        if (!fallEvent) break;

        const hold = this.workHoldOf(actorId);
        hold.latchedSessionId = hold.sessionId;
        hold.held = false;
        if (this.bellowsHolderActorId === actorId) {
          this.bellows.end(this.runtimeSec, 'input_cancelled');
        }
        if (this.extinguisher.getHolderActorId() === actorId) {
          this.extinguisher.endSpray('input_cancelled');
          this.extinguisher.placeOnStand();
        }

        const runtime = this.simulation.getRuntimeEntitiesSnapshot();
        const heldIng = runtime.ingredients.find(
          (i) => i.ownerType === 'ACTOR_HAND' && i.ownerId === actorId
        );
        const heldCont = runtime.containers.find(
          (c) => c.ownerType === 'ACTOR_HAND' && c.ownerId === actorId
        );
        const expected = heldIng
          ? { entityId: heldIng.entityId, revision: heldIng.revision }
          : heldCont
            ? { entityId: heldCont.containerId, revision: heldCont.revision }
            : undefined;
        const outcome = this.simulation.loseActorHeldEntity(
          actorId,
          fallEvent.hazardKind === 'water' ? 'water' : 'abyss',
          expected
        );
        if (outcome.ok && outcome.kind === 'ingredient_lost') {
          this.lastActionMessage = `${actorId} 낙하로 소지 재료가 심연에 빠져 소실되었습니다.`;
        } else if (outcome.ok && outcome.kind === 'vessel_recovery_queued') {
          this.lastActionMessage = `${actorId} 낙하로 용기가 심연에 빠졌습니다 (원위치 복구 대기).`;
        } else {
          this.lastActionMessage = `${actorId}이(가) 심연으로 추락했습니다!`;
        }
      }
    }

    const occupiedPoses: { readonly x: number; readonly z: number }[] = [];
    for (const actorId of this.actorRoster) {
      const snap = postAdvanceSnaps.get(actorId);
      if (!snap || !snap.visible || snap.phase === 'falling' || snap.phase === 'awaiting_respawn') {
        continue;
      }
      const p = snap.phase === 'grounded' ? groundedInputs.get(actorId) ?? snap.pose : snap.pose;
      occupiedPoses.push({ x: p.x, z: p.z });
    }

    const movedPoses = new Map<string, IslandRiderPose>();
    for (const actorId of this.actorRoster) {
      const fallState = this.getStory32FallState(actorId);
      let snap = postAdvanceSnaps.get(actorId) ?? fallState.getSnapshot();
      if (snap.phase === 'awaiting_respawn' && snap.respawnReady) {
        const respawnPose = findStory32SafeRespawnPose(
          { x: snap.pose.x, z: snap.pose.z, yaw: snap.pose.yaw },
          this.story32LastValidIslandPoses.get(actorId) ?? null,
          STORY32_COLLISION_BOXES,
          occupiedPoses
        );
        if (respawnPose && fallState.acceptRespawn({ x: respawnPose.x, y: 0, z: respawnPose.z, yaw: respawnPose.yaw })) {
          occupiedPoses.push({ x: respawnPose.x, z: respawnPose.z });
          snap = fallState.getSnapshot();
          postAdvanceSnaps.set(actorId, snap);
          this.story32LastValidIslandPoses.set(actorId, respawnPose);
          this.story32PrevActorPoses.set(actorId, { x: respawnPose.x, z: respawnPose.z });
          this.lastActionMessage = `${actorId} 안전 섬 위치로 복귀 중...`;
        }
      }

      if (snap.phase !== 'grounded') {
        const synced: Story32PlanarPose = { x: snap.pose.x, z: snap.pose.z, yaw: snap.pose.yaw };
        this.chefPoses.set(actorId, synced);
        movedPoses.set(actorId, { actorId, ...synced });
        this.story32PrevActorPoses.set(actorId, { x: snap.pose.x, z: snap.pose.z });
      }
    }

    const groundedActivePoses = new Map<string, Story32PlanarPose>();
    const portalInputs: Story32PortalActorPose[] = [];
    for (const actorId of this.actorRoster) {
      const snap = postAdvanceSnaps.get(actorId);
      if (!snap || snap.phase !== 'grounded') continue;
      const pose = groundedInputs.get(actorId) ?? {
        x: snap.pose.x,
        z: snap.pose.z,
        yaw: snap.pose.yaw
      };
      groundedActivePoses.set(actorId, pose);
      if (!groundedInputs.has(actorId)) {
        // Recovering -> grounded transition frame: sync final respawn XZ cleanly.
        this.chefPoses.set(actorId, pose);
        movedPoses.set(actorId, { actorId, ...pose });
      }
      portalInputs.push({ actorId, x: pose.x, z: pose.z });
    }

    const transfers = this.story32PortalTransit.update(dtSec, portalInputs);
    for (const transfer of transfers) {
      let occupied = false;
      for (const otherId of this.actorRoster) {
        if (otherId === transfer.actorId) continue;
        const otherSnap = postAdvanceSnaps.get(otherId);
        if (!otherSnap || !otherSnap.visible || otherSnap.phase === 'falling' || otherSnap.phase === 'awaiting_respawn') {
          continue;
        }
        const otherPose =
          otherSnap.phase === 'grounded'
            ? groundedActivePoses.get(otherId) ?? otherSnap.pose
            : otherSnap.pose;
        if (Math.hypot(otherPose.x - transfer.exitPose.x, otherPose.z - transfer.exitPose.z) < 0.65) {
          occupied = true;
          break;
        }
      }
      if (occupied) {
        this.story32PortalTransit.reject(transfer);
        this.lastActionMessage = '반대편 포털 출구가 다른 셰프에게 막혀 이동할 수 없습니다.';
        continue;
      }
      if (!this.story32PortalTransit.commit(transfer)) continue;
      const landed: Story32PlanarPose = {
        x: transfer.exitPose.x,
        z: transfer.exitPose.z,
        yaw: transfer.exitPose.yaw
      };
      groundedActivePoses.set(transfer.actorId, landed);
      this.chefPoses.set(transfer.actorId, landed);
      this.story32LastValidIslandPoses.set(transfer.actorId, landed);
      this.story32PrevActorPoses.set(transfer.actorId, { x: landed.x, z: landed.z });
      movedPoses.set(transfer.actorId, { actorId: transfer.actorId, ...landed });
      this.sceneView.flashStory32Portal(transfer.from, this.runtimeSec);
      this.sceneView.flashStory32Portal(transfer.to, this.runtimeSec);
      this.lastActionMessage = `${transfer.actorId} 포털 이동 (${transfer.from} -> ${transfer.to} · 소지 물품 유지)`;
    }

    for (const [actorId, pose] of groundedActivePoses.entries()) {
      this.story32PrevActorPoses.set(actorId, { x: pose.x, z: pose.z });
    }

    this.pendingRiderPoses = [...movedPoses.values()];

    let lostFloorItem = false;
    const runtimeAfterActors = this.simulation.getRuntimeEntitiesSnapshot();
    for (const item of this.ingredientFlight.getFloorItems()) {
      if (isStory32PointOnFloor(item.worldX, item.worldZ, walkability)) continue;
      const ing = runtimeAfterActors.ingredients.find((i) => i.entityId === item.entityId);
      if (ing && ing.ownerType === 'WORLD') {
        const lossRes = this.simulation.loseWorldIngredient(item.entityId, 'abyss', ing.revision);
        if (lossRes.ok) {
          this.lastActionMessage = `${ingredientLabel(item.ingredientId)}이(가) 다리가 닫히며 심연으로 소실되었습니다.`;
        }
      } else {
        const cont = runtimeAfterActors.containers.find((c) => c.containerId === item.entityId);
        if (cont && cont.reusable) {
          this.simulation.reportVesselDropped(cont.containerId);
        }
      }
      this.ingredientFlight.removeFloorItem(item.entityId);
      lostFloorItem = true;
    }
    if (lostFloorItem) {
      this.syncWorldEntityPositions();
    }
  }

  /**
   * Story 3-3: advances the inner CW and outer CCW orbiting crate rings around (0, 0) using
   * bounded substeps and pushes colliding chefs clear without trapping them against fixed cells.
   */
  private advanceStory33Course(
    dtSec: number,
    activeX?: number,
    activeZ?: number,
    activeYaw?: number
  ): void {
    if (!this.story33CourseActive || !this.story33Orbit || !Number.isFinite(dtSec) || dtSec <= 0) {
      return;
    }

    const posesByActor: Record<string, { readonly x: number; readonly z: number; readonly yaw: number }> =
      {};
    for (const actorId of this.actorRoster) {
      const recorded = this.chefPoses.get(actorId);
      if (recorded && Number.isFinite(recorded.x) && Number.isFinite(recorded.z)) {
        posesByActor[actorId] = { x: recorded.x, z: recorded.z, yaw: recorded.yaw };
      } else if (
        actorId === this.actorId &&
        activeX !== undefined &&
        activeZ !== undefined &&
        Number.isFinite(activeX) &&
        Number.isFinite(activeZ)
      ) {
        posesByActor[actorId] = { x: activeX, z: activeZ, yaw: activeYaw ?? 0 };
      }
    }
    for (const [actorId, recorded] of this.chefPoses.entries()) {
      if (!(actorId in posesByActor) && Number.isFinite(recorded.x) && Number.isFinite(recorded.z)) {
        posesByActor[actorId] = { x: recorded.x, z: recorded.z, yaw: recorded.yaw };
      }
    }

    const { snapshot, resolvedPoses } = resolveStory33CratePushStep(
      this.story33Orbit,
      dtSec,
      posesByActor
    );
    this.sceneView.setStory33OrbitSnapshot(snapshot);
    this.sceneView.setStory33AtmosphereTime(this.runtimeSec);

    const movedStations = story33StationsWithOrbit(STORY33_STATIONS, snapshot);
    for (const st of movedStations) {
      if (!STORY33_MOVING_ID_SET.has(st.stationId)) continue;
      this.activeStationMap.set(st.stationId, st);
      this.activeStationWorkCoords[st.stationId] = st.workPoint;
    }

    const pushed: IslandRiderPose[] = [];
    for (const [actorId, prevPose] of Object.entries(posesByActor)) {
      const next = resolvedPoses[actorId];
      if (!next) continue;
      if (Math.hypot(next.x - prevPose.x, next.z - prevPose.z) <= 1e-5) continue;
      this.chefPoses.set(actorId, { x: next.x, z: next.z, yaw: prevPose.yaw });
      pushed.push({ actorId, x: next.x, z: next.z, yaw: prevPose.yaw });
    }
    this.pendingRiderPoses = pushed;
  }

  /**
   * Story 3-1 board bank: the three board stations (sim work points, targets, scene group) follow
   * the slide; chefs touching the moving counter are pushed out along the motion (never carried).
   */
  private advanceStory31Course(dtSec: number): void {
    if (!this.story31Bank || !Number.isFinite(dtSec) || dtSec <= 0) return;
    const prevOffset = this.story31Bank.getOffsetX();
    const nextOffset = this.story31Bank.update(dtSec).offsetX;
    const deltaX = nextOffset - prevOffset;
    if (Math.abs(deltaX) <= 1e-9) {
      this.pendingRiderPoses = [];
      return;
    }
    this.sceneView.setStory31BoardOffset(nextOffset);
    const moved = story31StationsWithBank(STORY31_ACTIVE_STATIONS, STORY31_BANK_ID_SET, nextOffset).filter((st) =>
      STORY31_BANK_ID_SET.has(st.stationId)
    );
    for (const st of moved) {
      this.activeStationMap.set(st.stationId, st);
      this.activeStationWorkCoords[st.stationId] = st.workPoint;
    }
    const bankBoxes = story31CollidersWithBank(STORY31_ACTIVE_COLLISION_BOXES, STORY31_BANK_ID_SET, nextOffset).filter(
      (b) => STORY31_BANK_ID_SET.has(b.id)
    );
    const pushed: IslandRiderPose[] = [];
    for (const [actorId, pose] of this.chefPoses.entries()) {
      const x = story31PushFromBank(pose.x, pose.z, 0.32, bankBoxes, deltaX);
      if (x === null) continue;
      this.chefPoses.set(actorId, { x, z: pose.z, yaw: pose.yaw });
      pushed.push({ actorId, x, z: pose.z, yaw: pose.yaw });
    }
    this.pendingRiderPoses = pushed;
  }

  /**
   * Story 2-6 turntable: chefs standing on the disc (every registered chef) and the bar stations
   * follow the yaw change; chefs off the disc are never carried. WORLD floor items ride through
   * the flight floor platform `story26_turntable`.
   */
  private advanceStory26Course(dtSec: number): void {
    if (!this.story26CourseActive || !Number.isFinite(dtSec) || dtSec <= 0) return;
    const prevYaw = this.story26Yaw;
    this.story26Riders.clear();
    for (const [actorId, pose] of this.chefPoses.entries()) {
      if (isOnStory26Turntable(pose.x, pose.z)) {
        this.story26Riders.setRider(actorId, pose, story26TurntablePlatformPose(prevYaw));
      }
    }
    this.story26SimSec += dtSec;
    const nextYaw = getStory26TurntableSnapshot(this.story26SimSec).yawRadians;
    if (Math.abs(nextYaw - prevYaw) <= 1e-7) {
      this.pendingRiderPoses = [];
      return;
    }
    this.story26Yaw = nextYaw;
    this.sceneView.setStory26TurntableAngle(nextYaw);
    for (const st of story26RotatingStationsAt(nextYaw)) {
      this.activeStationMap.set(st.stationId, st);
      this.activeStationWorkCoords[st.stationId] = st.workPoint;
    }
    const moved = this.story26Riders.getWorldPoses(story26TurntablePlatformPose(nextYaw));
    this.pendingRiderPoses = moved;
    for (const pose of moved) {
      this.chefPoses.set(pose.actorId, { x: pose.x, z: pose.z, yaw: pose.yaw });
    }
  }

  /** Story 2-5 cart rows: cell stations (sim work points + scene groups) follow the train offset. */
  private advanceStory25Course(dtSec: number): void {
    if (!this.story25Cart || !Number.isFinite(dtSec) || dtSec <= 0) return;
    const snap = this.story25Cart.update(dtSec);
    this.sceneView.setStory25CartTrainOffset(snap.trainOffsetX);
    this.syncStory25CartStations(snap.trainOffsetX);
  }

  /**
   * Work points follow every cell (contents stay anchored to their cell, also offstage); only
   * on-stage cells are targetable (`activeStationMap`), so offstage rows cannot be used.
   */
  private syncStory25CartStations(trainOffsetX: number): void {
    const onStage = new Set(story25OnStageCartCellsAt(trainOffsetX).map((st) => st.stationId));
    for (const st of story25CartCellsAt(trainOffsetX)) {
      this.activeStationWorkCoords[st.stationId] = st.workPoint;
      if (onStage.has(st.stationId)) this.activeStationMap.set(st.stationId, st);
      else this.activeStationMap.delete(st.stationId);
    }
  }

  private advanceStory23Course(dtSec: number): void {
    if (!this.story23Motion || !Number.isFinite(dtSec) || dtSec <= 0) {
      return;
    }
    const nextSnap = this.story23Motion.update(dtSec);
    this.sceneView.setStory23State(nextSnap.x, nextSnap.skyTravel);
    for (const st of story23ShuttleStationsAt(nextSnap.x)) {
      this.activeStationMap.set(st.stationId, st);
      this.activeStationWorkCoords[st.stationId] = st.workPoint;
    }
    this.pendingRiderPoses = [];
  }

  private advanceStory21Course(
    dtSec: number,
    activeX?: number,
    activeZ?: number,
    activeYaw?: number
  ): void {
    if (!this.story21Motion || !Number.isFinite(dtSec) || dtSec <= 0) {
      return;
    }
    const prevPose = this.story21Motion.getPose();
    const prevPlatform: IslandPlanarPose = { x: prevPose.x, z: prevPose.z, yaw: 0 };

    this.islandRiders.clear();
    for (const [actorId, pose] of this.chefPoses.entries()) {
      if (isOnStory21PrepRaft(pose.x, pose.z, prevPose)) {
        this.islandRiders.setRider(actorId, pose, prevPlatform);
      }
    }
    if (
      !this.chefPoses.has(this.actorId) &&
      activeX !== undefined &&
      activeZ !== undefined &&
      activeYaw !== undefined &&
      isOnStory21PrepRaft(activeX, activeZ, prevPose)
    ) {
      this.islandRiders.setRider(
        this.actorId,
        { x: activeX, z: activeZ, yaw: activeYaw },
        prevPlatform
      );
    }

    const nextSnap = this.story21Motion.update(dtSec);
    const nextPose = nextSnap.prepPose;
    this.sceneView.setStory21Poses(nextPose, nextSnap.flowDistance);
    for (const st of story21PrepStationsAt(nextPose)) {
      this.activeStationMap.set(st.stationId, st);
      this.activeStationWorkCoords[st.stationId] = st.workPoint;
    }

    if (
      Math.abs(nextPose.x - prevPose.x) > 1e-7 ||
      Math.abs(nextPose.z - prevPose.z) > 1e-7
    ) {
      const transformed = this.islandRiders.getWorldPoses({ x: nextPose.x, z: nextPose.z, yaw: 0 });
      this.pendingRiderPoses = transformed;
      for (const pose of transformed) {
        this.chefPoses.set(pose.actorId, { x: pose.x, z: pose.z, yaw: pose.yaw });
      }
    } else {
      this.pendingRiderPoses = [];
    }
  }

  private advanceStory14Course(
    dtSec: number,
    activeX?: number,
    activeZ?: number,
    activeYaw?: number
  ): void {
    if (
      !this.story14CourseActive ||
      !this.story14FloorConveyor ||
      !Number.isFinite(dtSec) ||
      dtSec <= 0
    ) {
      return;
    }
    const travel = this.story14FloorConveyor.advanceTravel(dtSec);
    this.sceneView.setStory14BeltTravel(travel);

    const inputPoses: FloorConveyorChefPose[] = [];
    for (const chefId of this.actorRoster) {
      const recorded = this.chefPoses.get(chefId);
      if (recorded && Number.isFinite(recorded.x) && Number.isFinite(recorded.z)) {
        inputPoses.push({ actorId: chefId, x: recorded.x, z: recorded.z, yaw: recorded.yaw });
      } else if (
        chefId === this.actorId &&
        activeX !== undefined &&
        activeZ !== undefined &&
        activeYaw !== undefined &&
        Number.isFinite(activeX) &&
        Number.isFinite(activeZ) &&
        Number.isFinite(activeYaw)
      ) {
        inputPoses.push({ actorId: chefId, x: activeX, z: activeZ, yaw: activeYaw });
      }
    }
    if (inputPoses.length === 0) {
      this.pendingRiderPoses = [];
      return;
    }

    const result = this.story14FloorConveyor.stepChefs(
      inputPoses,
      dtSec,
      STORY14_COLLIDERS,
      STORY14_MOVEMENT_BOUNDS_DEV
    );
    if (result.movedPoses.length > 0) {
      for (const pose of result.movedPoses) {
        this.chefPoses.set(pose.actorId, { x: pose.x, z: pose.z, yaw: pose.yaw });
      }
      this.pendingRiderPoses = result.movedPoses;
    } else {
      this.pendingRiderPoses = [];
    }
  }

  private advanceStory14FloorItems(
    dtSec: number,
    runtime: ReturnType<KitchenSimulation['getRuntimeEntitiesSnapshot']>
  ): void {
    if (!this.story14CourseActive || !this.story14FloorConveyor || dtSec <= 0) {
      return;
    }
    const floorItems = this.ingredientFlight.getFloorItems();
    if (floorItems.length === 0) {
      return;
    }

    const worldIngredientIds = new Set<string>();
    for (const ing of runtime.ingredients) {
      if (ing.ownerType === 'WORLD') {
        worldIngredientIds.add(ing.entityId);
      }
    }

    const beltCandidates = floorItems.filter(
      (item) =>
        item.platformId === null &&
        !this.ingredientFlight.hasFlight(item.entityId) &&
        worldIngredientIds.has(item.entityId)
    );
    if (beltCandidates.length === 0) {
      return;
    }

    const moved = this.story14FloorConveyor.stepFloorItems(
      beltCandidates.map((item) => ({ entityId: item.entityId, x: item.worldX, z: item.worldZ })),
      dtSec,
      STORY14_COLLIDERS,
      STORY14_MOVEMENT_BOUNDS_DEV
    );
    if (moved.length === 0) {
      return;
    }

    const byId = new Map(beltCandidates.map((item) => [item.entityId, item]));
    for (const next of moved) {
      const entry = byId.get(next.entityId);
      if (!entry) continue;
      entry.worldX = next.x;
      entry.worldZ = next.z;
      entry.localX = next.x;
      entry.localZ = next.z;
    }
  }

  private advanceOrderArrivals(dtSec: number): void {
    if (!this.orderArrival || !Number.isFinite(dtSec) || dtSec <= 0) {
      return;
    }
    const pendingCount = this.simulation.getSnapshot().orders.length;
    for (const recipeId of this.orderArrival.advance(dtSec, pendingCount)) {
      this.orderCounter += 1;
      this.simulation.addOrder(`ord_k34_${this.orderCounter}`, recipeId);
    }
  }

  private syncWorldEntityPositions(): void {
    const next = this.ingredientFlight.getWorldPositions();
    for (const key of Object.keys(this.worldEntityPositions)) {
      if (!(key in next)) {
        delete this.worldEntityPositions[key];
        this.story34FlightLaunchFloorY.delete(key);
      }
    }
    for (const [id, pos] of Object.entries(next)) {
      if (this.story34CourseActive) {
        const floorOffset = this.ingredientFlight.hasFloorItem(id)
          ? 0
          : this.story34FlightLaunchFloorY.get(id) ?? this.getCourseFloorHeight(pos[0], pos[2]);
        this.worldEntityPositions[id] = [pos[0], pos[1] + floorOffset, pos[2]];
        continue;
      }
      // Flight/floor heights are relative to the local floor; elevated courses add that floor.
      this.worldEntityPositions[id] = this.courseFloorSpec
        ? [pos[0], pos[1] + this.getCourseFloorHeight(pos[0], pos[2]), pos[2]]
        : pos;
    }
  }

  private resolveFlightPlatformPose(platformId: string): FlightPlatformPose | null {
    const story42Platform = this.story42?.platformPose(platformId) ?? null;
    if (story42Platform) return story42Platform;
    const story51Platform = this.story51Raft?.platformPose(platformId) ?? null;
    if (story51Platform) return story51Platform;
    if (this.story36Motion) {
      for (const groupId of ['northKitchen', 'southKitchen', 'supplyPlatform'] as const) {
        if (platformId === STORY36_FLIGHT_PLATFORM_IDS[groupId]) {
          const p = this.story36Motion.getSnapshot().offsets[groupId];
          return { platformId, x: p.x, z: p.z, yaw: 0 };
        }
      }
    }
    if (platformId === STORY35_FLIGHT_PLATFORM_IDS.fryer && this.story35Motion) {
      const p = this.story35Motion.getSnapshot().offsets.fryer;
      return { platformId, x: p.x, z: p.z, yaw: 0 };
    }
    if (platformId === STORY35_FLIGHT_PLATFORM_IDS.prep && this.story35Motion) {
      const p = this.story35Motion.getSnapshot().offsets.prep;
      return { platformId, x: p.x, z: p.z, yaw: 0 };
    }
    if (platformId === 'rotating_island' && this.islandRotation) {
      const p = islandPlatformPose(resolveIslandAngleRadians(this.islandRotation.getSnapshot()));
      return { platformId, x: p.x, z: p.z, yaw: p.yaw };
    }
    if (platformId === 'shuttle_deck' && this.shuttleState) {
      const p = shuttlePlatformPose(this.shuttleState.getSnapshot());
      return { platformId, x: p.x, z: p.z, yaw: p.yaw };
    }
    if (platformId === 'story15_serving' && this.story15Motion) {
      const p = story15ServingPlatformPose(this.story15Motion.servingDeck.getSnapshot().value);
      return { platformId, x: p.x, z: p.z, yaw: p.yaw };
    }
    if (platformId === 'story21_prep' && this.story21Motion) {
      const p = this.story21Motion.getPose();
      return { platformId, x: p.x, z: p.z, yaw: 0 };
    }
    if (platformId === 'story26_turntable' && this.story26CourseActive) {
      const p = story26TurntablePlatformPose(this.story26Yaw);
      return { platformId, x: p.x, z: p.z, yaw: p.yaw };
    }
    if (platformId === 'story22_prep' && this.story22Motion) {
      const p = this.story22Motion.getPoses().prep;
      return { platformId, x: p.x, z: p.z, yaw: 0 };
    }
    return null;
  }

  private sampleFlightFloor(x: number, z: number): FloorSurfaceSample {
    if (this.story51Raft) {
      // Deck → rides the raft platform; bank → fixed floor; canal → water.
      return this.story51Raft.sampleFloor(x, z);
    }
    if (this.world4) {
      return this.world4.isPointOnFloor(x, z)
        ? { walkable: true, platform: null }
        : { walkable: false, hazardKind: this.world4.offFloorHazard };
    }
    if (this.story42) {
      return this.story42.sampleFloor(x, z);
    }
    if (this.horde11Soup) {
      return { walkable: true, platform: null };
    }
    if (this.surf34) {
      // Sand inside the fence; beyond it is the sea.
      return this.surf34.isWalkable(x, z) ? { walkable: true, platform: null } : { walkable: false, hazardKind: 'water' };
    }
    if (this.story41CourseActive) {
      return this.isStory41PointOnFloor(x, z)
        ? { walkable: true, platform: null }
        : { walkable: false, hazardKind: 'abyss' };
    }
    if (this.story36Motion) {
      const offsets = this.story36Motion.getSnapshot().offsets;
      const groupId = story36GroupAt(x, z, offsets);
      if (!groupId || !isStory36GroundItemSupported(x, offsets[groupId].y, z, offsets, groupId)) {
        return { walkable: false, hazardKind: 'water' };
      }
      const offset = offsets[groupId];
      return {
        walkable: true,
        platform: {
          platformId: STORY36_FLIGHT_PLATFORM_IDS[groupId],
          x: offset.x,
          z: offset.z,
          yaw: 0
        }
      };
    }
    if (this.story35Motion) {
      const offsets = this.story35Motion.getSnapshot().offsets;
      const raftId = story35RaftAt(x, z, offsets);
      if (!raftId) {
        return { walkable: false, hazardKind: 'water' };
      }
      const offset = offsets[raftId];
      return {
        walkable: true,
        platform: {
          platformId: STORY35_FLIGHT_PLATFORM_IDS[raftId],
          x: offset.x,
          z: offset.z,
          yaw: 0
        }
      };
    }
    if (this.story34CourseActive) {
      return isStory34PointOnFloor(x, z)
        ? { walkable: true, platform: null }
        : { walkable: false, hazardKind: 'water' };
    }
    if (this.story33CourseActive) {
      return isStory33PointOnFloor(x, z)
        ? { walkable: true, platform: null }
        : { walkable: false, hazardKind: 'abyss' };
    }
    if (this.story32CourseActive) {
      return isStory32PointOnFloor(x, z, this.getStory32BridgeWalkability())
        ? { walkable: true, platform: null }
        : { walkable: false, hazardKind: 'abyss' };
    }
    if (this.story31CourseActive) {
      // Castle rooms: items rest on whichever floor is below (heights come from the floor spec).
      return { walkable: true, platform: null };
    }
    if (this.story26CourseActive) {
      if (!isStory26PointOnFloor(x, z)) return { walkable: false, hazardKind: 'abyss' };
      if (isOnStory26Turntable(x, z)) {
        const p = story26TurntablePlatformPose(this.story26Yaw);
        return { walkable: true, platform: { platformId: 'story26_turntable', x: p.x, z: p.z, yaw: p.yaw } };
      }
      return { walkable: true, platform: null };
    }
    if (this.story25CourseActive) {
      return isStory25PointOnFloor(x, z, this.story25Passages)
        ? { walkable: true, platform: null }
        : { walkable: false, hazardKind: 'abyss' };
    }
    if (this.story24CourseActive) {
      // WORLD items land only on the ledge/bridge union; the central chasm is a void.
      return isStory24PointOnFloorUnion(x, z)
        ? { walkable: true, platform: null }
        : { walkable: false, hazardKind: 'abyss' };
    }
    if (this.story23Motion) {
      const zone = sampleStory23FloorZone(x, z);
      if (zone) {
        return { walkable: true, platform: null };
      }
      return { walkable: false, hazardKind: 'abyss' };
    }
    if (this.story22Motion) {
      const poses = this.story22Motion.getPoses();
      const zone = sampleStory22FloorPlankZone(x, z, poses);
      if (zone === 'prep') {
        return {
          walkable: true,
          platform: { platformId: 'story22_prep', x: poses.prep.x, z: poses.prep.z, yaw: 0 }
        };
      }
      if (zone === 'serve' || zone === 'cook') {
        return { walkable: true, platform: null };
      }
      return { walkable: false, hazardKind: 'abyss' };
    }
    if (this.story21Motion) {
      const prepPose = this.story21Motion.getPose();
      if (isOnStory21PrepFloorPlanks(x, z, prepPose)) {
        return {
          walkable: true,
          platform: { platformId: 'story21_prep', x: prepPose.x, z: prepPose.z, yaw: 0 }
        };
      }
      if (isOnStory21CookFloorPlanks(x, z)) {
        return { walkable: true, platform: null };
      }
      return { walkable: false, hazardKind: 'water' };
    }
    if (this.story15Motion) {
      const servingZ = this.story15Motion.servingDeck.getSnapshot().value;
      if (!isStory15CourseWalkable(x, z, servingZ)) {
        return { walkable: false, hazardKind: 'water' };
      }
      if (isOnStory15ServingDeck(x, z, servingZ)) {
        const p = story15ServingPlatformPose(servingZ);
        return {
          walkable: true,
          platform: { platformId: 'story15_serving', x: p.x, z: p.z, yaw: p.yaw }
        };
      }
      return { walkable: true, platform: null };
    }
    if (this.shuttleState) {
      const snap = this.shuttleState.getSnapshot();
      if (!isShuttleCourseWalkable(x, z, snap)) {
        return { walkable: false, hazardKind: 'water' };
      }
      if (isOnShuttleDeck(x, z, snap.z)) {
        const p = shuttlePlatformPose(snap);
        return {
          walkable: true,
          platform: { platformId: 'shuttle_deck', x: p.x, z: p.z, yaw: p.yaw }
        };
      }
      return { walkable: true, platform: null };
    }
    if (this.islandRotation) {
      if (!isIslandCourseWalkable(x, z)) {
        return { walkable: false, hazardKind: 'water' };
      }
      if (isOnIsland(x, z, 0.25)) {
        const p = islandPlatformPose(resolveIslandAngleRadians(this.islandRotation.getSnapshot()));
        return {
          walkable: true,
          platform: { platformId: 'rotating_island', x: p.x, z: p.z, yaw: p.yaw }
        };
      }
      return { walkable: true, platform: null };
    }
    return { walkable: true, platform: null };
  }

  private buildFlightBoxObstacles(): FlightBoxObstacle[] {
    const boxes: FlightBoxObstacle[] = [];
    for (const st of this.activeStationMap.values()) {
      const doubleSpan = this.world4
        ? this.world4.doubleSpanHalfXZ[st.stationId]
        : this.story41CourseActive
        ? STORY41_DOUBLE_SPAN_STATION_HALF_XZ_DEV[st.stationId]
        : this.story36CourseActive
          ? STORY36_DOUBLE_SPAN_STATION_HALF_XZ_DEV[st.stationId]
          : undefined;
      const halfX = doubleSpan
        ? doubleSpan[0]
        : st.stationId === 's21_serving' ||
            st.stationId === 's23_sink' ||
            st.stationId === STORY34_SERVING_STATION_ID ||
            st.stationId === STORY35_STATION_IDS.fryer.serving ||
            st.stationId === STORY35_STATION_IDS.prep.sink
          ? 0.65
          : THROW_STATION_HIT_HALF_XZ_DEV;
      const halfZ = doubleSpan
        ? doubleSpan[1]
        : st.stationId === 's22_serving' ||
            st.stationId === 's23_serving' ||
            st.stationId === 's32_serving' ||
            st.stationId === STORY34_SINK_ID
          ? 0.65
          : THROW_STATION_HIT_HALF_XZ_DEV;
      boxes.push({
        id: st.stationId,
        stationId: st.stationId,
        minX: st.position[0] - halfX,
        maxX: st.position[0] + halfX,
        minZ: st.position[2] - halfZ,
        maxZ: st.position[2] + halfZ,
        topY:
          this.courseFloorSpec || this.story34CourseActive
            ? st.workPoint[1] - st.position[1]
            : st.workPoint[1],
        allowTopLanding: !SHUTTLE_ALL_BELT_ENDPOINT_IDS.has(st.stationId)
      });
    }
    for (const extra of this.getCourseObstacles()) {
      if (this.activeStationMap.has(extra.id)) continue;
      boxes.push({
        id: extra.id,
        stationId: null,
        minX: extra.minX,
        maxX: extra.maxX,
        minZ: extra.minZ,
        maxZ: extra.maxZ,
        topY: 0.85,
        allowTopLanding: false
      });
    }
    return boxes;
  }

  private buildFlightChefTargets(
    runtime: ReturnType<KitchenSimulation['getRuntimeEntitiesSnapshot']>,
    activeX: number,
    activeZ: number
  ): FlightChefTarget[] {
    const targets: FlightChefTarget[] = [];
    for (const chefId of this.actorRoster) {
      if (!this.canActorInteract(chefId)) continue;
      const pose =
        chefId === this.actorId && Number.isFinite(activeX) && Number.isFinite(activeZ)
          ? { x: activeX, z: activeZ }
          : this.chefPoses.get(chefId);
      if (!pose || !Number.isFinite(pose.x) || !Number.isFinite(pose.z)) continue;
      const handFull = this.hasAnyHandItem(runtime, chefId);
      targets.push({ actorId: chefId, x: pose.x, z: pose.z, handFull });
    }
    return targets;
  }

  private advanceIngredientFlights(dtSec: number, activeX: number, activeZ: number): void {
    if (
      this.ingredientFlight.getActiveFlightCount() === 0 &&
      this.ingredientFlight.getFloorItems().length === 0
    ) {
      return;
    }
    const obstacles = this.buildFlightBoxObstacles();
    this.ingredientFlight.updateFloorPlatforms(
      (platformId) => this.resolveFlightPlatformPose(platformId),
      obstacles
    );

    const runtime = this.simulation.getRuntimeEntitiesSnapshot();
    if (Number.isFinite(dtSec) && dtSec > 0) {
      this.advanceStory14FloorItems(dtSec, runtime);
    }

    if (!Number.isFinite(dtSec) || dtSec <= 0 || this.ingredientFlight.getActiveFlightCount() === 0) {
      this.syncWorldEntityPositions();
      return;
    }

    const chefs = this.buildFlightChefTargets(runtime, activeX, activeZ);
    const roomClampXZ = this.world4
      ? this.world4.throwBounds
      : this.story42
      ? STORY42_THROW_BOUNDS_DEV
      : this.horde11Soup
      ? HANGRY_HORDE11_THROW_BOUNDS_DEV
      : this.surf34
      ? this.surf34.movementBounds()
      : this.story15Motion ||
      this.shuttleState ||
      this.islandRotation ||
      this.story21Motion ||
      this.story22Motion ||
      this.story23Motion ||
      this.story24CourseActive ||
      this.story25CourseActive ||
      this.story26CourseActive ||
      this.story32CourseActive ||
      this.story33CourseActive ||
      this.story34CourseActive ||
      this.story35CourseActive ||
      this.story36CourseActive
        ? null
        : this.story41CourseActive
          ? STORY41_THROW_BOUNDS_DEV
        : this.story31CourseActive
          ? STORY31_MOVEMENT_BOUNDS_DEV
        : this.story14CourseActive
          ? STORY14_THROW_ROOM_CLAMP_XZ_DEV
          : this.story13CourseActive
            ? STORY13_THROW_ROOM_CLAMP_XZ_DEV
            : this.story12CourseActive
              ? STORY12_THROW_ROOM_CLAMP_XZ_DEV
              : this.story11CourseActive
                ? STORY11_THROW_ROOM_CLAMP_XZ_DEV
                : { minX: -3.76, maxX: 3.76, minZ: -3.36, maxZ: 3.36 };

    const events = this.ingredientFlight.advance(dtSec, {
      chefs,
      obstacles,
      sampleFloor: (x, z) => this.sampleFlightFloor(x, z),
      roomClampXZ,
      tryCatchChef: (actorId, entityId, revision) => {
        const res = this.simulation.catchWorldIngredient(actorId, entityId, revision);
        return { ok: res.ok };
      },
      tryLandStation: (entityId, stationId, revision) => {
        const placement = this.activeStationMap.get(stationId);
        if (!placement) {
          return { ok: false, reason: 'STATION_NOT_FOUND' };
        }
        if (
          this.extinguisher.isOccupyingStation(stationId) ||
          (this.extinguisher.isActive() &&
            this.extinguisher.isOnStand() &&
            stationId === this.extinguisher.getHomeStand().stationId)
        ) {
          return { ok: false, reason: 'EXTINGUISHER_ON_STATION' };
        }
        const snap = this.simulation.getRuntimeEntitiesSnapshot();
        const slotId =
          snap.stations.find((s) => s.stationId === stationId)?.occupiedEntityId ?? null;
        const cont = slotId
          ? snap.containers.find((c) => c.containerId === slotId) ?? null
          : null;
        const targetOp = cont
          ? resolveOperationForStationAndContainer(placement, cont.kind)
          : undefined;
        // Hangry Horde 1-1: a thrown vegetable obeys the same pot rules as a hand deposit; a
        // rejected landing returns through the shared failed-landing path (item kept as WORLD).
        if (this.horde11Soup && cont?.kind === 'pot') {
          const flying = snap.ingredients.find((i) => i.entityId === entityId) ?? null;
          const check = flying
            ? this.horde11Soup.checkPotInput(stationId, flying.ingredientId, flying.prep)
            : ({ ok: false, reason: 'UNKNOWN_ENTITY' } as const);
          if (!check.ok) {
            return { ok: false, reason: check.reason };
          }
        }
        const res = this.simulation.landWorldIngredientOnStation(
          entityId,
          stationId,
          targetOp,
          revision
        );
        if (!res.ok) {
          return { ok: false, reason: res.reason };
        }
        return {
          ok: true,
          insertedIntoContainer: res.mode === 'inserted_into_container'
        };
      }
    });

    for (const ev of events) {
      if (this.story34CourseActive) {
        this.story34FlightLaunchFloorY.delete(ev.entityId);
      }
      if (ev.kind === 'caught') {
        this.lastActionMessage = `${ev.actorId}가 날아온 ${ingredientLabel(ev.ingredientId)}을(를) 받았습니다!`;
      } else if (ev.kind === 'landed_station') {
        this.lastActionMessage = ev.insertedIntoContainer
          ? `${ingredientLabel(ev.ingredientId)}이(가) 용기에 착지해 투입됐습니다.`
          : `${ingredientLabel(ev.ingredientId)}이(가) 작업대에 착지했습니다.`;
      } else if (ev.kind === 'landed_floor') {
        if (this.story34CourseActive) {
          const landedItem = this.ingredientFlight.getFloorItems().find((i) => i.entityId === ev.entityId);
          if (landedItem) {
            const floorY = story34FloorHeightAt(ev.x, ev.z) ?? 0;
            landedItem.worldY = floorY + 0.06;
          }
        }
        this.lastActionMessage = `${ingredientLabel(ev.ingredientId)}이(가) 바닥에 떨어졌습니다 (빈 손 Space로 회수).`;
      } else if (ev.kind === 'lost') {
        this.simulation.loseWorldIngredient(ev.entityId, ev.hazardKind);
        this.lastActionMessage =
          ev.hazardKind === 'water'
            ? `${ingredientLabel(ev.ingredientId)}이(가) 물에 빠져 소실되었습니다.`
            : `${ingredientLabel(ev.ingredientId)}이(가) 심연으로 떨어져 소실되었습니다.`;
      }
    }

    this.syncWorldEntityPositions();
  }

  private syncShuttleDynamicCoords(shuttleZ: number): void {
    for (const st of shuttleMovingStationsAt(shuttleZ)) {
      this.activeStationMap.set(st.stationId, st);
      this.activeStationWorkCoords[st.stationId] = st.workPoint;
    }
    if (!this.shuttleBelts) return;
    for (const beltId of ['belt_north', 'belt_south'] as const) {
      for (const entry of this.shuttleBelts[beltId].getEntries()) {
        const slotRec = this.shuttleBeltSlotByEntity.get(entry.entityId);
        if (slotRec) {
          this.activeStationWorkCoords[slotRec.slotStationId] = shuttleBeltSlotWorldPos(
            beltId,
            entry.progress,
            shuttleZ
          );
        }
      }
    }
  }

  private advanceShuttleCourse(dtSec: number): void {
    if (!this.shuttleState || !this.shuttleBelts || dtSec <= 0) {
      return;
    }
    const prevSnap = this.shuttleState.getSnapshot();
    const prevPlatform = shuttlePlatformPose(prevSnap);

    this.islandRiders.clear();
    for (const [actorId, pose] of this.chefPoses.entries()) {
      if (isOnShuttleDeck(pose.x, pose.z, prevSnap.z)) {
        this.islandRiders.setRider(actorId, pose, prevPlatform);
      }
    }

    this.shuttleState.update(dtSec);
    this.shuttleBelts.belt_north.update(dtSec);
    this.shuttleBelts.belt_south.update(dtSec);

    const nextSnap = this.shuttleState.getSnapshot();
    this.sceneView.setShuttlePose(nextSnap.z, nextSnap.moving, nextSnap.targetProgress);
    this.syncShuttleDynamicCoords(nextSnap.z);

    if (Math.abs(nextSnap.z - prevSnap.z) > 1e-7 || Math.abs(nextSnap.x - prevSnap.x) > 1e-7) {
      const transformed = this.islandRiders.getWorldPoses(shuttlePlatformPose(nextSnap));
      this.pendingRiderPoses = transformed;
      for (const pose of transformed) {
        this.chefPoses.set(pose.actorId, { x: pose.x, z: pose.z, yaw: pose.yaw });
      }
    } else {
      this.pendingRiderPoses = [];
    }
  }

  private syncStory15DynamicCoords(prepBenchZ: number, servingDeckZ: number): void {
    for (const st of story15MovingStationsAt(prepBenchZ, servingDeckZ)) {
      this.activeStationMap.set(st.stationId, st);
      this.activeStationWorkCoords[st.stationId] = st.workPoint;
    }
  }

  private advanceStory15Course(dtSec: number): void {
    if (!this.story15Motion || dtSec <= 0) {
      return;
    }
    const prevPrep = this.story15Motion.prepBench.getSnapshot().value;
    const prevServing = this.story15Motion.servingDeck.getSnapshot().value;
    const prevPlatform = story15ServingPlatformPose(prevServing);

    // Carry only chefs (active and inactive) standing on the small serving gondola.
    this.islandRiders.clear();
    for (const [actorId, pose] of this.chefPoses.entries()) {
      if (isOnStory15ServingDeck(pose.x, pose.z, prevServing)) {
        this.islandRiders.setRider(actorId, pose, prevPlatform);
      }
    }

    const nextPrep = this.story15Motion.prepBench.update(dtSec).value;
    const nextServing = this.story15Motion.servingDeck.update(dtSec).value;
    this.sceneView.setStory15Poses(nextPrep, nextServing);
    this.syncStory15DynamicCoords(nextPrep, nextServing);

    const nextPoses: IslandRiderPose[] = [];
    if (Math.abs(nextServing - prevServing) > 1e-7) {
      const transformed = this.islandRiders.getWorldPoses(story15ServingPlatformPose(nextServing));
      for (const pose of transformed) {
        this.chefPoses.set(pose.actorId, { x: pose.x, z: pose.z, yaw: pose.yaw });
        nextPoses.push(pose);
      }
    }

    // Solid moving prep bench nudges overlapped chefs cleanly onto adjacent mainDeck floor only.
    for (const [actorId, pose] of this.chefPoses.entries()) {
      if (isOnStory15ServingDeck(pose.x, pose.z, nextServing)) {
        continue;
      }
      const pushed = resolveStory15PrepBenchPush(pose, nextPrep, prevPrep);
      if (pushed) {
        this.chefPoses.set(actorId, pushed);
        nextPoses.push({ actorId, ...pushed });
      }
    }

    this.pendingRiderPoses = nextPoses;
  }

  private syncIslandStationState(angleRadians: number, buttonPressed: boolean): void {
    this.sceneView.setIslandAngle(angleRadians, buttonPressed);
    for (const st of islandStationPlacementsAt(angleRadians)) {
      this.activeStationMap.set(st.stationId, st);
      this.activeStationWorkCoords[st.stationId] = st.workPoint;
    }
  }

  private advanceIslandRotation(dtSec: number): void {
    if (!this.islandRotation || dtSec <= 0) {
      return;
    }
    const prevSnap = this.islandRotation.getSnapshot();
    const prevAngle = resolveIslandAngleRadians(prevSnap);
    const prevPlatform = islandPlatformPose(prevAngle);

    this.islandRiders.clear();
    for (const [actorId, pose] of this.chefPoses.entries()) {
      if (isOnIsland(pose.x, pose.z, 0.25)) {
        this.islandRiders.setRider(actorId, pose, prevPlatform);
      }
    }

    this.islandRotation.update(dtSec);
    const nextSnap = this.islandRotation.getSnapshot();
    const nextAngle = resolveIslandAngleRadians(nextSnap);
    this.syncIslandStationState(nextAngle, nextSnap.phase !== 'idle');

    if (Math.abs(nextAngle - prevAngle) > 1e-7) {
      const transformed = this.islandRiders.getWorldPoses(islandPlatformPose(nextAngle));
      this.pendingRiderPoses = transformed;
      for (const pose of transformed) {
        this.chefPoses.set(pose.actorId, { x: pose.x, z: pose.z, yaw: pose.yaw });
      }
    } else {
      this.pendingRiderPoses = [];
    }
  }

  /**
   * Runs before each sim step: ends bellows work when its hold window lapses or the grill is no
   * longer the selected target, then writes the grill heat rate for this frame.
   */
  /**
   * Writes every course grill's heat rate from the shared bellows tracker. An on-stage grill is
   * boosted only while bellows work targets that exact id; an offstage grill (layout phase without
   * it) cannot be boosted: any work on it ends and it stays at the base rate.
   */
  private applyGrillHeatRates(): void {
    for (const grillId of this.courseGrillStationIds) {
      if (this.activeStationMap.has(grillId)) {
        this.bellows.applyToSimulation(this.simulation, grillId);
        continue;
      }
      const work = this.bellows.getState();
      if (work.active && work.targetStationId === grillId) {
        this.bellows.end(this.runtimeSec, 'target_lost');
      }
      this.simulation.setStationHeatRate(grillId, this.bellows.getPolicy().baseHeatRate);
    }
  }

  /** Grill shown in DLC snapshots: the course's own grill, else the base kitchen constant. */
  private primaryGrillStationId(): string {
    return this.courseGrillStationIds[0] ?? GRILL_STATION_ID;
  }

  private advanceHeatSources(dtSec: number, chefX: number, chefZ: number, yawRad: number): void {
    this.runtimeSec += dtSec;
    // Tool ownership and target validity stay authoritative; the held key only extends the window.
    // The holder's own pose and hold are used, so the other chef's actions never cancel it (co-op).
    const bellowsHolder = this.bellowsHolderActorId;
    const bellowsPose = bellowsHolder ? this.poseOfChef(bellowsHolder, chefX, chefZ, yawRad) : null;
    const target = bellowsPose ? this.findNearestStation(bellowsPose.x, bellowsPose.z, bellowsPose.yaw) : null;
    const work = this.bellows.getState();
    const targetValid = bellowsHolder !== null && target !== null && target.stationId === work.targetStationId;
    const bellowsHold = bellowsHolder ? this.workHoldOf(bellowsHolder) : null;
    if (
      targetValid &&
      target !== null &&
      bellowsHolder !== null &&
      bellowsHold !== null &&
      target.simKind === 'grill' &&
      bellowsHold.held &&
      bellowsHold.sessionId !== bellowsHold.latchedSessionId
    ) {
      // Continuous held pump: no new event, no new message, no new resource per frame.
      this.bellows.refreshHold(this.runtimeSec, bellowsHolder, target.stationId);
    }
    const wasActive = work.active;
    this.bellows.update(this.runtimeSec, targetValid);
    if (wasActive && !this.bellows.getState().active && bellowsHold?.held) {
      // Ended while the key is still down (e.g. target lost): do not resume on this same press.
      bellowsHold.latchedSessionId = bellowsHold.sessionId;
    }
    this.applyGrillHeatRates();
    // Campfire: burn fuel with this frame's dt, then lit → base rate, empty/unlit → 0 (progress kept).
    if (this.campfireFuel) {
      this.campfireFuel.advance(dtSec);
      this.campfireFuel.applyToSimulation(this.simulation, CAMPFIRE_STATION_ID, CAMPFIRE_BASE_HEAT_RATE);
      this.campfireVisualDtSec += dtSec;
    }
    // Carryable fire extinguisher spray hold & cumulative suppression progress (Story 1-2 DEV).
    if (this.extinguisher.isActive()) {
      const holderId = this.extinguisher.getHolderActorId();
      const holderHold = holderId ? this.workHoldOf(holderId) : null;
      if (holderId && holderHold && holderHold.held && holderHold.sessionId !== holderHold.latchedSessionId) {
        this.extinguisher.refreshHold(this.runtimeSec, holderId);
      }
      this.extinguisher.update(this.runtimeSec);
      const holderPose = holderId ? this.poseOfChef(holderId, chefX, chefZ, yawRad) : null;
      if (holderPose && this.extinguisher.isSpraying() && Number.isFinite(dtSec) && dtSec > 0) {
        // Aim from the holder (which may be the non-active chef in co-op).
        const aim = this.findBurningTargetInSprayAim(holderPose.x, holderPose.z, holderPose.yaw);
        if (aim) {
          const step = this.extinguisher.applySprayStep(aim.containerId, dtSec);
          if (step.suppressed) {
            this.extinguishedContainerIds.add(aim.containerId);
            this.lastActionMessage = `${aim.station.labelKo} 화재 진압 완료 (탄 음식은 쓰레기통 폐기)`;
          }
        } else if (this.story52Fire) {
          // 5-2 floor/station fires: same cone and suppression ledger as the shared extinguisher.
          const res = this.story52Fire.applyExtinguisherSpray(
            holderPose.x,
            holderPose.z,
            holderPose.yaw,
            dtSec,
            this.extinguisher
          );
          if (res.messageKo) this.lastActionMessage = res.messageKo;
          if (res.suppressed) {
            // Spread and ignition were presented earlier this tick. Remove the
            // suppressed effect now without advancing the animation twice.
            const port = this.sceneView as Kitchen34InteractiveScene & World4ScenePort;
            port.setStory52FireSnapshot?.(this.story52Fire.getSnapshot());
          }
        }
      }
    }
  }

  /** Extra movement colliders for the active course (Story 1-1..2-3, island, shuttle, or campfire). */
  public getCourseObstacles(): readonly StaticBoxXZ[] {
    if (this.world4) {
      return this.world4Colliders();
    }
    if (this.story42) {
      return this.story42.colliders();
    }
    if (this.horde11Soup) {
      return HANGRY_HORDE11_COLLIDERS_DEV;
    }
    if (this.surf34) {
      return this.surf34.colliders();
    }
    if (this.story41CourseActive) {
      return STORY41_COLLISION_BOXES_DEV;
    }
    if (this.story36CourseActive && this.story36Motion) {
      return getStory36RaftStationColliders(this.story36Motion.getSnapshot());
    }
    if (this.story35CourseActive && this.story35Motion) {
      return getStory35RaftStationColliders(this.story35Motion.getSnapshot());
    }
    if (this.story34CourseActive) {
      return STORY34_STATIC_OBSTACLES_DEV;
    }
    if (this.story33CourseActive) {
      return story33AllObstacles(this.story33Orbit?.getSnapshot() ?? getStory33OrbitSnapshot(0));
    }
    if (this.story32CourseActive) {
      return STORY32_COLLISION_BOXES;
    }
    if (this.story31CourseActive) {
      return story31CollidersWithBank(
        STORY31_ACTIVE_COLLISION_BOXES,
        STORY31_BANK_ID_SET,
        this.story31Bank?.getOffsetX() ?? 0
      );
    }
    if (this.story26CourseActive) {
      // The rotating bar blocks through pivot-local walkability, not inflated world AABBs.
      return STORY26_FIXED_COLLISION_BOXES;
    }
    if (this.story25CourseActive) {
      return [
        ...STORY25_COLLISION_BOXES,
        ...story25CartCollidersAt(this.story25Cart?.getTrainOffsetX() ?? 0)
      ];
    }
    if (this.story24CourseActive) {
      return STORY24_COLLISION_BOXES;
    }
    if (this.story23Motion) {
      return story23CourseColliders(this.story23Motion.getShuttleX());
    }
    if (this.story22Motion) {
      return story22CourseColliders(this.story22Motion.getPoses());
    }
    if (this.story21Motion) {
      return story21CourseColliders(this.story21Motion.getPose());
    }
    if (this.story14CourseActive) {
      return STORY14_COLLIDERS;
    }
    if (this.story13CourseActive) {
      return STORY13_COLLIDERS;
    }
    if (this.story12CourseActive) {
      return STORY12_COLLIDERS;
    }
    if (this.story11CourseActive) {
      return STORY11_COLLIDERS;
    }
    if (this.story15Motion) {
      return story15CourseColliders(
        this.story15Motion.prepBench.getSnapshot().value,
        this.story15Motion.servingDeck.getSnapshot().value
      );
    }
    if (this.islandRotation) {
      const angle = resolveIslandAngleRadians(this.islandRotation.getSnapshot());
      return islandCourseColliders(angle);
    }
    if (this.shuttleState) {
      return shuttleCourseColliders(this.shuttleState.getSnapshot().z);
    }
    return this.campfireFuel ? KITCHEN34_CAMPFIRE_COLLIDERS : [];
  }

  public isRotatingIslandCourseActive(): boolean {
    return this.islandRotation !== null;
  }

  /**
   * True when the active course uses course-owned colliders, walkability, and spawn poses instead
   * of the default perimeter kitchen (covers static Story 1-1..1-4 and moving-platform courses).
   */
  /** Surf 3-4 wave timeline for HUD/host code; null on other courses. */
  public getSurf34Snapshot(): ReturnType<SurfStory34Runtime['getSnapshot']> | null {
    return this.surf34?.getSnapshot() ?? null;
  }

  public isSurf34CourseActive(): boolean {
    return this.surf34 !== null;
  }

  /** Story 4-3..4-6 course key when one is active (app spawn gate, HUD). */
  public getWorld4CourseKey(): World4CourseKey | null {
    return this.world4?.key ?? null;
  }

  public getWorld4Snapshot(): Kitchen34World4Snapshot | null {
    const spec = this.world4;
    if (!spec) return null;
    return {
      active: true,
      key: spec.key,
      courseId: spec.courseId,
      titleKo: spec.titleKo,
      beltTravel: this.story43Conveyor?.getTravelRecord() ?? {},
      bankOffsetsZ: this.story44Banks?.getBankOffsetsZ() ?? null,
      story51Raft: this.story51Raft?.getSnapshot() ?? null,
      simSeconds: this.world4SimSec
    };
  }

  /** Live interactive stations (Story 4-4 bank counters follow the sliding runtime). */
  private world4Stations(): readonly Kitchen34StationPlacement[] {
    if (this.story44Banks) return this.story44Banks.getStations();
    if (this.story51Raft) return [...STORY51_FIXED_STATIONS_DEV, ...this.story51Raft.activeStations()];
    return this.world4?.stations ?? [];
  }

  private world4Colliders(): readonly StaticBoxXZ[] {
    if (this.story44Banks) return this.story44Banks.getCollisionBoxes();
    // 5-1: fixed stations + walls, plus the raft spine counter row at its live offset.
    if (this.story51Raft) return [...STORY51_COLLISION_BOXES_DEV, ...this.story51Raft.colliders()];
    // 5-2: course colliders + central burner pit + currently burning floor fire cells.
    if (this.story52Fire) {
      return [...STORY52_COLLISION_BOXES_DEV, ...this.story52Fire.colliders(this.story52FloorFireBlocks())];
    }
    return this.world4?.colliders ?? [];
  }

  /** Chef footprint centre on the course floor (bridges/crossings included); colliders block separately. */
  private isWorld4PositionWalkable(x: number, z: number): boolean {
    if (this.world4 === null) return false;
    if (this.story51Raft) {
      // Live raft offset: banks + decks, whole footprint on floor (crossing only while docked).
      const b = this.world4.movementBounds;
      return x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ && this.story51Raft.isMovementAllowed(x, z);
    }
    // 5-2: deck floor minus stations/pit, minus burning floor fire cells (chef centre; colliders apart).
    if (this.story52Fire) {
      return this.story52FloorFireBlocks()
        ? this.story52Fire.isPointWalkable(x, z)
        : this.world4.isPointOnFloor(x, z);
    }
    return this.world4.isPointOnFloor(x, z);
  }

  /**
   * Floor fire blocks/pushes chefs only while the scene reports it visible (adapter mounted and not
   * failed). If the presenter fails, fire keeps burning, can be sprayed and still marks stations,
   * but never becomes an invisible wall.
   */
  private story52FloorFireBlocks(): boolean {
    if (!this.story52Fire) return false;
    const port = this.sceneView as Kitchen34InteractiveScene & World4ScenePort;
    try {
      return port.isStory52FireVisible?.() === true;
    } catch {
      return false;
    }
  }

  /** Story 5-2 fire hazard snapshot (cells, waves, central burner) for HUD/host code; null elsewhere. */
  public getStory52FireSnapshot(): Story52FireSnapshot | null {
    return this.story52Fire?.getSnapshot() ?? null;
  }

  /** Story 5-1 raft snapshot (offset, dock state, steering chef) for HUD/host code; null elsewhere. */
  public getStory51RaftSnapshot(): Story51RaftSnapshot | null {
    return this.story51Raft?.getSnapshot() ?? null;
  }

  /**
   * Story 5-1 joystick (DEV control scheme: the grab/release input was not observed). Interact with
   * empty hands at the joystick tile to take the raft; the steering chef's next interact anywhere lets
   * go. While steering, that chef's move input drives the raft along X instead of walking
   * (`resolveCourseMovementForActor`). Holding something, the joystick tile behaves as a counter.
   */
  private tryStory51RaftControl(
    chefX: number,
    chefZ: number,
    target: Kitchen34StationPlacement | null,
    handFull: boolean
  ): { readonly ok: boolean; readonly action: string; readonly message: string } | null {
    const raft = this.story51Raft;
    if (!raft) return null;
    if (raft.isSteering(this.actorId)) {
      raft.release(this.actorId);
      this.syncStory51RaftScene();
      this.lastActionMessage = '뗏목 조종을 놓았습니다.';
      return { ok: true, action: 'story51_raft_release', message: this.lastActionMessage };
    }
    if (handFull || target?.stationId !== raft.joystickStationId) return null;
    const pose = this.chefPoses.get(this.actorId) ?? { x: chefX, z: chefZ, yaw: 0 };
    const engaged = raft.toggleControl(this.actorId, { x: pose.x, z: pose.z, yaw: pose.yaw });
    this.syncStory51RaftScene();
    if (!engaged) {
      const busy = raft.getSnapshot().engagedActorId;
      this.lastActionMessage = busy
        ? '다른 셰프가 뗏목을 조종 중입니다.'
        : '조이스틱 옆 뗏목 갑판에서 조종할 수 있습니다.';
      return { ok: false, action: 'story51_raft_rejected', message: this.lastActionMessage };
    }
    this.lastActionMessage = '뗏목 조종 시작 (이동 입력 좌/우로 운하 횡단 · 다시 상호작용하면 놓기 · 조작 방식 _DEV)';
    return { ok: true, action: 'story51_raft_engage', message: this.lastActionMessage };
  }

  private syncStory51RaftScene(): void {
    if (!this.story51Raft) return;
    const port = this.sceneView as Kitchen34InteractiveScene & World4ScenePort;
    port.setStory51RaftSnapshot?.(this.story51Raft.getSnapshot());
  }

  private syncWorld4SceneActive(): void {
    const port = this.sceneView as Kitchen34InteractiveScene & World4ScenePort;
    const key = this.world4?.key ?? null;
    port.setStory43CourseActive?.(key === 'story43');
    port.setStory44CourseActive?.(key === 'story44');
    port.setStory45CourseActive?.(key === 'story45');
    port.setStory46CourseActive?.(key === 'story46');
    port.setStory51CourseActive?.(key === 'story51');
    port.setStory52CourseActive?.(key === 'story52');
    port.setHangryHorde12CourseActive?.(key === 'horde12');
    port.setSurfKevin1CourseActive?.(key === 'surfKevin1');
    port.setTableCourseActive?.(isTableCourseVisualKey(key) ? key : null);
    if (key === 'horde12') port.setHangryHorde12AtmosphereTime?.(0);
    if (key === 'surfKevin1') port.setSurfKevin1AtmosphereTime?.(0);
    if (isTableCourseVisualKey(key)) port.setTableCourseAtmosphereTime?.(key, 0);
    if (this.story52Fire) port.setStory52FireSnapshot?.(this.story52Fire.getSnapshot());
    if (this.story51Raft) port.setStory51RaftSnapshot?.(this.story51Raft.getSnapshot());
    if (this.story43Conveyor) port.setStory43BeltTravel?.(this.story43Conveyor.getTravelRecord());
    if (this.story44Banks) port.setStory44BankOffsets?.(this.story44Banks.getBankOffsetsZ());
    if (key === 'story46') port.setStory46AtmosphereTime?.(0);
  }

  /**
   * Story 4-3..4-6 per tick. 4-3: the conveyor runtime carries chefs and loose WORLD ingredients on
   * the belt ring (collision/bounds inside the runtime). 4-4: the sliding-counter runtime moves the
   * two outer-wall banks; their stations/work points/colliders follow and chefs in the way are pushed
   * clear. 4-5/4-6 are fixed kitchens (4-6 crossing spans stay fixed: no motion observed).
   */
  private advanceWorld4Course(dtSec: number, activeX: number, activeZ: number, activeYaw: number): void {
    const spec = this.world4;
    if (!spec || !Number.isFinite(dtSec) || dtSec <= 0) return;
    this.world4SimSec += dtSec;
    const port = this.sceneView as Kitchen34InteractiveScene & World4ScenePort;
    const chefs: { actorId: string; x: number; z: number; yaw: number }[] = [];
    for (const actorId of this.actorRoster) {
      const pose = this.chefPoses.get(actorId);
      if (pose && Number.isFinite(pose.x) && Number.isFinite(pose.z)) {
        chefs.push({ actorId, x: pose.x, z: pose.z, yaw: pose.yaw });
      } else if (actorId === this.actorId && Number.isFinite(activeX) && Number.isFinite(activeZ)) {
        chefs.push({ actorId, x: activeX, z: activeZ, yaw: Number.isFinite(activeYaw) ? activeYaw : 0 });
      }
    }
    const moved: IslandRiderPose[] = [];

    if (this.story43Conveyor) {
      const runtime = this.simulation.getRuntimeEntitiesSnapshot();
      const worldIngredientIds = new Set(
        runtime.ingredients.filter((ing) => ing.ownerType === 'WORLD').map((ing) => ing.entityId)
      );
      const floorItems = this.ingredientFlight
        .getFloorItems()
        .filter(
          (item) =>
            item.platformId === null &&
            !this.ingredientFlight.hasFlight(item.entityId) &&
            worldIngredientIds.has(item.entityId)
        );
      const step = this.story43Conveyor.step(
        dtSec,
        chefs,
        floorItems.map((item) => ({ entityId: item.entityId, x: item.worldX, z: item.worldZ }))
      );
      for (const pose of step.movedChefs) {
        this.chefPoses.set(pose.actorId, { x: pose.x, z: pose.z, yaw: pose.yaw });
        moved.push(pose);
      }
      if (step.movedFloorItems.length > 0) {
        const byId = new Map(floorItems.map((item) => [item.entityId, item]));
        for (const next of step.movedFloorItems) {
          const entry = byId.get(next.entityId);
          if (!entry) continue;
          entry.worldX = next.x;
          entry.worldZ = next.z;
          entry.localX = next.x;
          entry.localZ = next.z;
        }
      }
      port.setStory43BeltTravel?.(step.travel);
    }

    if (this.story44Banks) {
      const snap = this.story44Banks.update(dtSec);
      if (snap.bankStepDeltaZ.leftBank !== 0 || snap.bankStepDeltaZ.rightBank !== 0) {
        for (const st of snap.movingStations) {
          this.activeStationMap.set(st.stationId, st);
          this.activeStationWorkCoords[st.stationId] = st.workPoint;
        }
        for (const chef of chefs) {
          const push = this.story44Banks.resolveChefPush(chef.x, chef.z);
          if (!push) continue;
          this.chefPoses.set(chef.actorId, { x: push.x, z: push.z, yaw: chef.yaw });
          moved.push({ actorId: chef.actorId, x: push.x, z: push.z, yaw: chef.yaw });
        }
      }
      port.setStory44BankOffsets?.(snap.bankOffsetsZ);
    }

    if (this.story51Raft) {
      const raft = this.story51Raft;
      const pilotId = raft.getSnapshot().engagedActorId;
      const step = raft.step(dtSec, chefs);
      // Steering input is per frame: the host's next movement resolve sets it again.
      if (pilotId) raft.setSteerInput(pilotId, 0);
      if (step.moved) {
        for (const st of step.stationUpserts) {
          this.activeStationMap.set(st.stationId, st);
          this.activeStationWorkCoords[st.stationId] = st.workPoint;
        }
        for (const pose of step.riderPoses) {
          this.chefPoses.set(pose.actorId, { x: pose.x, z: pose.z, yaw: pose.yaw });
          moved.push(pose);
        }
      }
      if (step.releasedActorId) this.lastActionMessage = '조이스틱에서 멀어져 뗏목 조종이 풀렸습니다.';
      port.setStory51RaftSnapshot?.(step.snapshot);
    }

    if (this.story52Fire) {
      // Schedule, burn-out and spread advance with sim time only (no step while paused: dt <= 0
      // returns above). Spraying is applied in the extinguisher frame update, not here.
      const step = this.story52Fire.step(dtSec, chefs, { extinguisher: this.extinguisher });
      // Invisible fire must not shove chefs: pushes apply only while the scene draws floor fire.
      if (this.story52FloorFireBlocks()) {
        for (const push of step.pushedChefs) {
          this.chefPoses.set(push.actorId, { x: push.x, z: push.z, yaw: push.yaw });
          moved.push({ actorId: push.actorId, x: push.x, z: push.z, yaw: push.yaw });
        }
      }
      if (step.newlyIgnitedCellIds.length > 0) {
        this.lastActionMessage = `열기구 화염 발생 (${step.newlyIgnitedCellIds.length}칸 · 소화기로 진압 · 주기 _DEV)`;
      }
      port.setStory52FireSnapshot?.(step.snapshot, dtSec);
    }

    if (spec.key === 'story46') port.setStory46AtmosphereTime?.(this.world4SimSec);
    if (spec.key === 'horde12') port.setHangryHorde12AtmosphereTime?.(this.world4SimSec);
    if (spec.key === 'surfKevin1') port.setSurfKevin1AtmosphereTime?.(this.world4SimSec);
    if (isTableCourseVisualKey(spec.key)) port.setTableCourseAtmosphereTime?.(spec.key, this.world4SimSec);
    this.pendingRiderPoses = moved;
  }

  public isStory42CourseActive(): boolean {
    return this.story42 !== null;
  }

  /** Story 4-2 raft motion snapshot (offsets, phase, docked) for HUD/host code; null elsewhere. */
  public getStory42MotionSnapshot(): ReturnType<Story42RaftRuntime['getMotionSnapshot']> | null {
    return this.story42?.getMotionSnapshot() ?? null;
  }

  public isHangryHorde11CourseActive(): boolean {
    return this.horde11Soup !== null;
  }

  /** Soup pot state for HUD/progress (stable hob ids `horde11_soup_hob_1|2`); null elsewhere. */
  public getHangryHorde11PotState(stationId: string): ReturnType<HangryHorde11SoupRuntime['getPotState']> {
    return this.horde11Soup?.getPotState(stationId) ?? null;
  }

  public isCustomLayoutCourseActive(): boolean {
    return (
      this.story42 !== null ||
      this.world4 !== null ||
      this.horde11Soup !== null ||
      this.surf34 !== null ||
      this.story11CourseActive ||
      this.story12CourseActive ||
      this.story13CourseActive ||
      this.story14CourseActive ||
      this.story24CourseActive ||
      this.story25CourseActive ||
      this.story26CourseActive ||
      this.story31CourseActive ||
      this.story32CourseActive ||
      this.story33CourseActive ||
      this.story34CourseActive ||
      this.story35CourseActive ||
      this.story36CourseActive ||
      this.story41CourseActive ||
      this.story21Motion !== null ||
      this.story22Motion !== null ||
      this.story23Motion !== null ||
      this.islandRotation !== null ||
      this.shuttleState !== null ||
      this.story15Motion !== null
    );
  }

  public isMovingPlatformCourseActive(): boolean {
    return (
      this.islandRotation !== null ||
      this.shuttleState !== null ||
      this.story15Motion !== null ||
      this.story21Motion !== null ||
      this.story22Motion !== null ||
      this.story23Motion !== null ||
      this.story26CourseActive ||
      this.story35CourseActive ||
      this.story36CourseActive
    );
  }

  /** Whether the host must rebuild its movement obstacles after each simulation tick. */
  public shouldRefreshCourseObstaclesEachFrame(): boolean {
    return this.isMovingPlatformCourseActive() || this.story51Raft !== null || this.story52Fire !== null;
  }

  /** True when the active course has more than one floor height (hosts lift chefs to it). */
  public hasCourseElevation(): boolean {
    return this.courseFloorSpec !== null || this.story34CourseActive;
  }

  /** Floor height under (x, z) for the active course; 0 for flat courses and off-floor points. */
  public getCourseFloorHeight(x: number, z: number): number {
    if (this.story36CourseActive && this.story36Motion) {
      return story36FloorHeightAt(x, z, this.story36Motion.getSnapshot().offsets) ?? 0;
    }
    if (this.story35CourseActive && this.story35Motion) {
      return story35FloorHeightAt(x, z, this.story35Motion.getSnapshot().offsets) ?? 0;
    }
    if (this.story34CourseActive) {
      return story34FloorHeightAt(x, z) ?? 0;
    }
    if (!this.courseFloorSpec) return 0;
    return story31FloorHeightAt(this.courseFloorSpec, x, z) ?? 0;
  }

  /** Per-actor floor height so Story 3-4 never crosses between region floor levels without a portal. */
  public getCourseFloorHeightFor(actorId: string, x: number, z: number): number {
    if (this.story36CourseActive && this.story36Motion) {
      return (
        story36FloorHeightAt(
          x,
          z,
          this.story36Motion.getSnapshot().offsets,
          this.story36ActorGroups.get(actorId)
        ) ?? 0
      );
    }
    if (this.story35CourseActive && this.story35Motion) {
      return (
        story35FloorHeightAt(
          x,
          z,
          this.story35Motion.getSnapshot().offsets,
          this.story35ActorRafts.get(actorId)
        ) ?? 0
      );
    }
    if (this.story34CourseActive) {
      const region = this.getStory34ActorRegion(actorId);
      return story34FloorHeightAt(x, z, region) ?? (region === 'center' ? STORY34_CENTER_FLOOR_Y_DEV : 0);
    }
    return this.getCourseFloorHeight(x, z);
  }

  public isCoursePositionWalkable(x: number, z: number): boolean {
    if (this.world4) {
      return this.isWorld4PositionWalkable(x, z);
    }
    if (this.story42) {
      return this.story42.isMovementAllowed(x, z);
    }
    if (this.horde11Soup) {
      return isHangryHorde11PositionWalkable(x, z);
    }
    if (this.surf34) {
      return this.surf34.isWalkable(x, z);
    }
    if (this.story41CourseActive) {
      return this.isStory41PositionWalkable(x, z);
    }
    if (this.story36CourseActive && this.story36Motion) {
      return this.isCoursePositionWalkableFor(this.actorId, x, z);
    }
    if (this.story35CourseActive && this.story35Motion) {
      return this.isCoursePositionWalkableFor(this.actorId, x, z);
    }
    if (this.story34CourseActive) {
      return this.isCoursePositionWalkableFor(this.actorId, x, z);
    }
    if (this.story33CourseActive) {
      return isStory33PositionWalkable(x, z);
    }
    if (this.story32CourseActive) {
      return isStory32PositionWalkable(x, z, this.getStory32BridgeWalkability());
    }
    if (this.story31CourseActive && this.courseFloorSpec) {
      // Footprint on one continuous-height surface: levels connect only through the stairs.
      return isStory31PositionWalkable(this.courseFloorSpec, x, z);
    }
    if (this.story26CourseActive) {
      return isStory26PositionWalkable(x, z, this.story26Yaw);
    }
    if (this.story25CourseActive) {
      return isStory25PositionWalkable(x, z, this.story25Passages);
    }
    if (this.story24CourseActive) {
      // Footprint inside the ledge/bridge union (no per-rect shrink, so the bridge joints stay open).
      return isStory24PositionWalkable(x, z);
    }
    if (this.story23Motion) {
      return isStory23CourseWalkable(x, z);
    }
    if (this.story22Motion) {
      return isStory22CourseWalkable(x, z, this.story22Motion.getPoses());
    }
    if (this.story21Motion) {
      return isStory21CourseWalkable(x, z, this.story21Motion.getPose());
    }
    if (this.story14CourseActive) {
      return isStory14CourseWalkable(x, z);
    }
    if (this.story13CourseActive) {
      return isStory13CourseWalkable(x, z);
    }
    if (this.story12CourseActive) {
      return isStory12CourseWalkable(x, z);
    }
    if (this.story11CourseActive) {
      return isStory11CourseWalkable(x, z);
    }
    if (this.story15Motion) {
      return isStory15CourseWalkable(x, z, this.story15Motion.servingDeck.getSnapshot().value);
    }
    if (this.islandRotation) {
      return isIslandCourseWalkable(x, z);
    }
    if (this.shuttleState) {
      return isShuttleCourseWalkable(x, z, this.shuttleState.getSnapshot());
    }
    return true;
  }

  /** Per-actor course walkability so Story 3-4 regions and Story 3-5/3-6 raft attachments stay consistent. */
  public isCoursePositionWalkableFor(actorId: string, x: number, z: number): boolean {
    if (this.world4) {
      return this.isWorld4PositionWalkable(x, z);
    }
    if (this.story42) {
      return this.story42.isMovementAllowed(x, z);
    }
    if (this.horde11Soup) {
      return isHangryHorde11PositionWalkable(x, z);
    }
    if (this.surf34) {
      return this.surf34.isWalkable(x, z);
    }
    if (this.story36CourseActive && this.story36Motion) {
      return isStory36PositionWalkable(
        x,
        z,
        this.story36Motion.getSnapshot().offsets,
        STORY36_WALK_FOOTPRINT_RADIUS_DEV,
        this.story36ActorGroups.get(actorId)
      );
    }
    if (this.story35CourseActive && this.story35Motion) {
      return isStory35PositionWalkable(
        x,
        z,
        this.story35Motion.getSnapshot().offsets,
        STORY35_WALK_FOOTPRINT_RADIUS_DEV,
        this.story35ActorRafts.get(actorId)
      );
    }
    if (this.story34CourseActive) {
      return isStory34PositionWalkable(x, z, this.getStory34ActorRegion(actorId));
    }
    return this.isCoursePositionWalkable(x, z);
  }

  /** Clamps planar motion in Story 3-4 regions and Story 3-5/3-6 live raft floors; pass-through otherwise. */
  public resolveCourseMovementForActor(
    actorId: string,
    currentX: number,
    currentZ: number,
    desiredX: number,
    desiredZ: number
  ): readonly [number, number] {
    if (this.story51Raft?.isSteering(actorId)) {
      // Story 5-1: the steering chef stays at the joystick; the move direction's world-X part steers.
      const dx = desiredX - currentX;
      const dz = desiredZ - currentZ;
      const len = Math.hypot(dx, dz);
      this.story51Raft.setSteerInput(actorId, len > 1e-5 ? dx / len : 0);
      return [currentX, currentZ];
    }
    if (this.story36CourseActive && this.story36Motion) {
      const snap = this.story36Motion.getSnapshot();
      const resolved = resolveStory36Movement(
        { x: currentX, z: currentZ },
        { x: desiredX, z: desiredZ },
        snap.offsets,
        {
          radius: STORY36_WALK_FOOTPRINT_RADIUS_DEV,
          preferredGroup: this.story36ActorGroups.get(actorId),
          stationBoxes: getStory36RaftStationColliders(snap)
        }
      );
      return [resolved.x, resolved.z];
    }
    if (this.story35CourseActive && this.story35Motion) {
      const snap = this.story35Motion.getSnapshot();
      const resolved = resolveStory35Movement(
        { x: currentX, z: currentZ },
        { x: desiredX, z: desiredZ },
        snap.offsets,
        {
          radius: STORY35_WALK_FOOTPRINT_RADIUS_DEV,
          preferredRaft: this.story35ActorRafts.get(actorId),
          stationBoxes: []
        }
      );
      return [resolved.x, resolved.z];
    }
    if (!this.story34CourseActive) {
      return [desiredX, desiredZ];
    }
    const region = this.getStory34ActorRegion(actorId);
    const resolved = resolveStory34MovementInRegion(
      { x: currentX, z: currentZ },
      { x: desiredX, z: desiredZ },
      region
    );
    return [resolved.x, resolved.z];
  }

  /** True when two actors can physically collide (false across separated Story 3-4 regions). */
  public areActorsInSameCourseRegion(actorIdA: string, actorIdB: string): boolean {
    if (!this.story34CourseActive) return true;
    return this.getStory34ActorRegion(actorIdA) === this.getStory34ActorRegion(actorIdB);
  }

  public consumePlatformRiderPoses(): readonly IslandRiderPose[] {
    const poses = this.pendingRiderPoses;
    this.pendingRiderPoses = [];
    return poses;
  }

  public consumeIslandRiderPoses(): readonly IslandRiderPose[] {
    return this.consumePlatformRiderPoses();
  }

  public getCourseSpawnPose(actorId: string): IslandPlanarPose | null {
    if (this.world4) {
      return this.world4.spawnPose(actorId);
    }
    if (this.story42) {
      return this.story42.spawnPose(actorId);
    }
    if (this.horde11Soup) {
      const pose = getHangryHorde11SpawnPose(actorId);
      return { x: pose.x, z: pose.z, yaw: pose.yaw };
    }
    if (this.surf34) {
      return getSurf34SpawnPose(actorId);
    }
    if (this.story41CourseActive) {
      return this.getStory41CourseSpawnPose(actorId);
    }
    if (this.story36CourseActive && this.story36Motion) {
      const pose = getStory36CourseSpawnPose(actorId, this.story36Motion.getSnapshot().offsets);
      return { x: pose.x, z: pose.z, yaw: pose.yaw };
    }
    if (this.story35CourseActive && this.story35Motion) {
      const pose = getStory35CourseSpawnPose(actorId, this.story35Motion.getSnapshot().offsets);
      return { x: pose.x, z: pose.z, yaw: pose.yaw };
    }
    if (this.story34CourseActive) {
      const pose = getStory34CourseSpawnPose(actorId);
      return { x: pose.x, z: pose.z, yaw: pose.yaw };
    }
    if (this.story33CourseActive) {
      return resolveStory25SpawnPose(actorId, (index) => {
        const pose = getStory33SpawnForIndex(index);
        return { x: pose.x, z: pose.z, yaw: pose.yaw };
      });
    }
    if (this.story32CourseActive) {
      const pose = getStory32CourseSpawnPose(actorId);
      return { x: pose.x, z: pose.z, yaw: pose.yaw };
    }
    if (this.story31CourseActive) {
      const pose = getStory31CourseSpawnPose(actorId);
      return { x: pose.x, z: pose.z, yaw: pose.yaw };
    }
    if (this.story26CourseActive) {
      return resolveStory25SpawnPose(actorId, getStory26SpawnForIndex);
    }
    if (this.story25CourseActive) {
      // chef_1 upper-left / chef_2 lower-right (READY); chef_3/chef_4 per-kitchen _DEV spots.
      return resolveStory25SpawnPose(actorId, getStory25SpawnForIndex);
    }
    if (this.story24CourseActive) {
      // chef_1/chef_2 on the left ledge (observed READY), chef_3/chef_4 on the right (_DEV).
      return getStory24CourseSpawnPose(actorId);
    }
    if (this.story23Motion) {
      return getStory23CourseSpawnPose(actorId);
    }
    if (this.story22Motion) {
      return getStory22CourseSpawnPose(actorId, this.story22Motion.getPoses());
    }
    if (this.story21Motion) {
      return getStory21CourseSpawnPose(actorId, this.story21Motion.getPose());
    }
    if (this.story14CourseActive) {
      return getStory14CourseSpawnPose(actorId);
    }
    if (this.story13CourseActive) {
      return getStory13CourseSpawnPose(actorId);
    }
    if (this.story12CourseActive) {
      return getStory12CourseSpawnPose(actorId);
    }
    if (this.story11CourseActive) {
      return getStory11CourseSpawnPose(actorId);
    }
    if (this.story15Motion) {
      return getStory15CourseSpawnPose(actorId, this.story15Motion.servingDeck.getSnapshot().value);
    }
    if (this.shuttleState) {
      return getShuttleCourseSpawnPose(actorId);
    }
    if (this.islandRotation) {
      return actorId === 'chef_2' ? { x: -0.5, z: 2.15, yaw: 0 } : { x: 0, z: -0.5, yaw: 0 };
    }
    return null;
  }

  public getCourseMovementBounds(): {
    readonly minX: number;
    readonly maxX: number;
    readonly minZ: number;
    readonly maxZ: number;
  } | null {
    if (this.world4) {
      return { ...this.world4.movementBounds };
    }
    if (this.story42) {
      return { ...STORY42_MOVEMENT_BOUNDS_DEV };
    }
    if (this.horde11Soup) {
      return { ...HANGRY_HORDE11_MOVEMENT_BOUNDS_DEV };
    }
    if (this.surf34) {
      return this.surf34.movementBounds();
    }
    if (this.story41CourseActive) {
      return { ...STORY41_MOVEMENT_BOUNDS_DEV };
    }
    if (this.story36CourseActive) {
      return { ...STORY36_MOVEMENT_BOUNDS_DEV };
    }
    if (this.story35CourseActive) {
      return { ...STORY35_MOVEMENT_BOUNDS_DEV };
    }
    if (this.story34CourseActive) {
      return { ...STORY34_MOVEMENT_BOUNDS_DEV };
    }
    if (this.story33CourseActive) {
      return { ...STORY33_MOVEMENT_BOUNDS_DEV };
    }
    if (this.story32CourseActive) {
      return { ...STORY32_MOVEMENT_BOUNDS_DEV };
    }
    if (this.story31CourseActive) {
      return { ...STORY31_MOVEMENT_BOUNDS_DEV };
    }
    if (this.story26CourseActive) {
      return { ...STORY26_MOVEMENT_BOUNDS_DEV };
    }
    if (this.story25CourseActive) {
      return { ...STORY25_MOVEMENT_BOUNDS_DEV };
    }
    if (this.story24CourseActive) {
      return { ...STORY24_MOVEMENT_BOUNDS_DEV };
    }
    if (this.story23Motion) {
      return { ...STORY23_MOVEMENT_BOUNDS_DEV };
    }
    if (this.story22Motion) {
      return { ...STORY22_MOVEMENT_BOUNDS_DEV };
    }
    if (this.story21Motion) {
      return { ...STORY21_MOVEMENT_BOUNDS_DEV };
    }
    if (this.story14CourseActive) {
      return { ...STORY14_MOVEMENT_BOUNDS_DEV };
    }
    return null;
  }

  public getCourseViewBounds(): {
    readonly minX: number;
    readonly maxX: number;
    readonly minY: number;
    readonly maxY: number;
    readonly minZ: number;
    readonly maxZ: number;
  } | null {
    if (this.world4) {
      return { ...this.world4.viewBounds };
    }
    if (this.story42) {
      return { ...STORY42_VIEW_BOUNDS_DEV };
    }
    if (this.horde11Soup) {
      return { ...HANGRY_HORDE11_VIEW_BOUNDS_DEV };
    }
    if (this.surf34) {
      return { ...SURF34_VIEW_BOUNDS_DEV };
    }
    if (this.story41CourseActive) {
      return { ...STORY41_VIEW_BOUNDS_DEV };
    }
    if (this.story36CourseActive) {
      return { ...STORY36_VIEW_BOUNDS_DEV };
    }
    if (this.story35CourseActive) {
      return { ...STORY35_VIEW_BOUNDS_DEV };
    }
    if (this.story34CourseActive) {
      return { ...STORY34_VIEW_BOUNDS_DEV };
    }
    if (this.story33CourseActive) {
      return { ...STORY33_VIEW_BOUNDS_DEV };
    }
    if (this.story32CourseActive) {
      return { ...STORY32_VIEW_BOUNDS_DEV };
    }
    if (this.story31CourseActive) {
      return { ...STORY31_VIEW_BOUNDS_DEV };
    }
    if (this.story26CourseActive) {
      return { ...STORY26_VIEW_BOUNDS_DEV };
    }
    if (this.story25CourseActive) {
      return { ...STORY25_VIEW_BOUNDS_DEV };
    }
    if (this.story24CourseActive) {
      return { ...STORY24_VIEW_BOUNDS_DEV };
    }
    if (this.story23Motion) {
      return { ...STORY23_VIEW_BOUNDS_DEV };
    }
    if (this.story22Motion) {
      return { ...STORY22_VIEW_BOUNDS_DEV };
    }
    if (this.story21Motion) {
      return { ...STORY21_VIEW_BOUNDS_DEV };
    }
    if (this.story14CourseActive) {
      return { ...STORY14_VIEW_BOUNDS_DEV };
    }
    if (this.story11CourseActive || this.story12CourseActive || this.story13CourseActive || this.story15Motion) {
      return { minX: -4.35, maxX: 4.35, minY: -0.25, maxY: 1.85, minZ: -3.85, maxZ: 3.8 };
    }
    return null;
  }

  public getStory11Snapshot(): Kitchen34Story11Snapshot | null {
    if (!this.story11CourseActive) {
      return null;
    }
    return {
      active: true,
      cleanPlateReturnDev: true
    };
  }

  public getStory12Snapshot(): Kitchen34Story12Snapshot | null {
    if (!this.story12CourseActive) {
      return null;
    }
    return {
      active: true,
      cleanPlateReturnDev: true,
      extinguisherPropStatus: 'interactive_tool_dev',
      extinguisher: this.extinguisher.getSnapshot()
    };
  }

  public getStory31Snapshot(): Kitchen34Story31Snapshot | null {
    if (!this.story31CourseActive) {
      return null;
    }
    return {
      active: true,
      courseId: STORY31_COURSE_ID,
      recipeIds: [...STORY31_RECIPE_IDS],
      requiresWashOnReturn: STORY31_COURSE_METADATA.requiresWashOnReturn,
      plateReturnStationId: STORY31_PLATE_RETURN_ID,
      extinguisherStandId: STORY31_EXTINGUISHER_STAND_ID,
      floor: STORY31_FLOOR_SPEC_DEV,
      boardBank: this.story31Bank?.getSnapshot() ?? null,
      movementBounds: { ...STORY31_MOVEMENT_BOUNDS_DEV },
      viewBounds: { ...STORY31_VIEW_BOUNDS_DEV },
      extinguisher: this.extinguisher.getSnapshot(),
      layoutSource: 'development'
    };
  }

  public getStory32Snapshot(): Kitchen34Story32Snapshot | null {
    if (!this.story32CourseActive) {
      return null;
    }
    const fallStates: Record<string, ChefFallSnapshot> = {};
    for (const actorId of this.actorRoster) {
      fallStates[actorId] = this.getStory32FallState(actorId).getSnapshot();
    }
    return {
      active: true,
      courseId: STORY32_COURSE_ID,
      titleKo: STORY32_COURSE_TITLE_KO,
      recipeIds: [...STORY32_RECIPE_IDS],
      requiresWashOnReturn: STORY32_COURSE_METADATA.requiresWashOnReturn,
      plateReturnStationId: STORY32_PLATE_RETURN_ID,
      extinguisherStandId: STORY32_EXTINGUISHER_STAND_ID,
      courseSimulationSeconds: this.story32SimSec,
      bridges: getStory32BridgeSnapshot(this.story32SimSec),
      bridgeRects: {
        left: STORY32_LEFT_BRIDGE_DEV,
        right: STORY32_RIGHT_BRIDGE_DEV
      },
      islands: STORY32_ISLANDS_DEV,
      portals: STORY32_PORTALS_DEV,
      fallStates,
      hazardRecoveryDelayTicks: KITCHEN_HAZARD_RECOVERY_DELAY_TICKS_DEV,
      pendingHazardRecovery: this.simulation.getPendingHazardRecoverySnapshot(),
      movementBounds: { ...STORY32_MOVEMENT_BOUNDS_DEV },
      viewBounds: { ...STORY32_VIEW_BOUNDS_DEV },
      extinguisher: this.extinguisher.getSnapshot(),
      layoutSource: 'development'
    };
  }

  public getStory33Snapshot(): Kitchen34Story33Snapshot | null {
    if (!this.story33CourseActive) {
      return null;
    }
    return {
      active: true,
      courseId: STORY33_COURSE_ID,
      titleKo: STORY33_COURSE_TITLE_KO,
      recipeIds: [...STORY33_RECIPE_IDS],
      requiresWashOnReturn: STORY33_COURSE_METADATA.requiresWashOnReturn,
      plateReturnStationId: STORY33_PLATE_RETURN_ID,
      extinguisherStandId: STORY33_EXTINGUISHER_STAND_ID,
      unclassifiedRedPropSlotDev: STORY33_EXT_SLOT_DEV,
      courseSimulationSeconds: this.story33Orbit?.getSimulationSeconds() ?? 0,
      innerOrbitRadiusDev: STORY33_INNER_CRATE_ORBIT_RADIUS_DEV,
      outerOrbitRadiusDev: STORY33_OUTER_CRATE_ORBIT_RADIUS_DEV,
      orbit: this.story33Orbit?.getSnapshot() ?? null,
      movementBounds: { ...STORY33_MOVEMENT_BOUNDS_DEV },
      viewBounds: { ...STORY33_VIEW_BOUNDS_DEV },
      extinguisher: this.extinguisher.getSnapshot(),
      layoutSource: 'development'
    };
  }

  public getStory34Snapshot(): Kitchen34Story34Snapshot | null {
    if (!this.story34CourseActive) {
      return null;
    }
    const actorRegions: Record<string, Story34RegionId> = {};
    for (const actorId of this.actorRoster) {
      actorRegions[actorId] = this.getStory34ActorRegion(actorId);
    }
    const latestPortalEvent =
      this.story34RecentPortalEvents.length > 0
        ? this.story34RecentPortalEvents[this.story34RecentPortalEvents.length - 1]
        : null;
    return {
      active: true,
      courseId: STORY34_COURSE_ID,
      titleKo: STORY34_COURSE_TITLE_KO,
      recipeIds: [...STORY34_RECIPE_IDS],
      requiresWashOnReturn: STORY34_COURSE_METADATA.requiresWashOnReturn,
      plateReturnStationId: STORY34_PLATE_RETURN_ID,
      servingStationId: STORY34_SERVING_STATION_ID,
      sinkId: STORY34_SINK_ID,
      extinguisherStandId: STORY34_EXTINGUISHER_STAND_ID,
      extSlotDev: STORY34_EXT_SLOT_DEV,
      courseSimulationSeconds: this.story34SimSec,
      centerFloorYDev: STORY34_CENTER_FLOOR_Y_DEV,
      heightStatus: STORY34_COURSE_METADATA.heightStatus,
      actorRegions,
      portals: STORY34_PORTALS_DEV,
      latestPortalEvent,
      portalEventsCount: this.story34PortalEventsTotal,
      recentPortalEvents: [...this.story34RecentPortalEvents],
      movementBounds: { ...STORY34_MOVEMENT_BOUNDS_DEV },
      viewBounds: { ...STORY34_VIEW_BOUNDS_DEV },
      extinguisher: this.extinguisher.getSnapshot(),
      layoutSource: 'development'
    };
  }

  public getStory35Snapshot(): Kitchen34Story35Snapshot | null {
    if (!this.story35CourseActive || !this.story35Motion) {
      return null;
    }
    const actorRafts: Record<string, Story35RaftId> = {};
    const fallStates: Record<string, ChefFallSnapshot> = {};
    for (const actorId of this.actorRoster) {
      const fallSnap = this.getStory35FallState(actorId).getSnapshot();
      fallStates[actorId] = fallSnap;
      const offsets = this.story35Motion.getSnapshot().offsets;
      actorRafts[actorId] =
        this.story35ActorRafts.get(actorId) ??
        getStory35CourseSpawnPose(actorId, offsets).raftId;
    }
    return {
      active: true,
      courseId: STORY35_COURSE_ID,
      titleKo: STORY35_COURSE_TITLE_KO,
      recipeIds: [...STORY35_RECIPE_IDS],
      requiresWashOnReturn: STORY35_REQUIRES_WASH_ON_RETURN_DEV,
      servingStationId: STORY35_STATION_IDS.fryer.serving,
      plateReturnStationId: STORY35_STATION_IDS.fryer.plateReturn,
      sinkId: STORY35_STATION_IDS.prep.sink,
      trashId: STORY35_STATION_IDS.prep.trash,
      extinguisherStandId: STORY35_EXTINGUISHER_STAND_ID_DEV,
      initialPlateCount: STORY35_INITIAL_PLATE_COUNT,
      initialFryBasketCount: STORY35_INITIAL_FRY_BASKET_COUNT,
      initialContainerIds: [...STORY35_INITIAL_CONTAINER_IDS],
      courseSimulationSeconds: this.story35SimSec,
      motion: this.story35Motion.getSnapshot(),
      motionMetadata: STORY35_RAFT_MOTION_DEV_METADATA,
      actorRafts,
      fallStates,
      hazardRecoveryDelayTicks: KITCHEN_HAZARD_RECOVERY_DELAY_TICKS_DEV,
      pendingHazardRecovery: this.simulation.getPendingHazardRecoverySnapshot(),
      movementBounds: { ...STORY35_MOVEMENT_BOUNDS_DEV },
      viewBounds: { ...STORY35_VIEW_BOUNDS_DEV },
      extinguisher: this.extinguisher.getSnapshot(),
      layoutSource: 'development'
    };
  }

  public getStory36Snapshot(): Kitchen34Story36Snapshot | null {
    if (!this.story36CourseActive || !this.story36Motion) {
      return null;
    }
    const motion = this.story36Motion.getSnapshot();
    const actorGroups: Record<string, Story36GroupId> = {};
    const fallStates: Record<string, ChefFallSnapshot> = {};
    for (const actorId of this.actorRoster) {
      fallStates[actorId] = this.getStory36FallState(actorId).getSnapshot();
      actorGroups[actorId] =
        this.story36ActorGroups.get(actorId) ??
        getStory36CourseSpawnPose(actorId, motion.offsets).groupId;
    }
    return {
      active: true,
      courseId: STORY36_COURSE_ID,
      titleKo: STORY36_COURSE_TITLE_KO,
      recipeIds: [...STORY36_RECIPE_IDS],
      initialOrderRecipeIds: [...STORY36_INITIAL_ORDER_RECIPE_IDS],
      roundDurationSecondsDev: STORY36_ROUND_DURATION_POLICY_SECONDS_DEV,
      requiresWashOnReturn: STORY36_PLATE_RETURN_POLICY_DEV.washingImplemented,
      plateReturnPolicyDev: STORY36_PLATE_RETURN_POLICY_DEV,
      servingStationId: STORY36_STATION_IDS.northKitchen.servingHatch,
      plateReturnStationId: STORY36_STATION_IDS.southKitchen.plateReturn,
      trashId: STORY36_STATION_IDS.southKitchen.trash,
      extinguisherStandId: STORY36_STATION_IDS.northKitchen.lowerRightPropSupport,
      redPropMarkerId: STORY36_RED_PROP_MARKER_ID,
      redPropWorldPose: this.getStory36RedPropWorldPose(motion.offsets),
      redPropPolicyStatus: 'explicit_DEV_extinguisher_policy_source_prop_unconfirmed',
      initialPanCount: STORY36_INITIAL_PAN_COUNT,
      initialPotCount: STORY36_INITIAL_POT_COUNT,
      initialPlateCount: STORY36_INITIAL_PLATE_COUNT,
      initialContainerIds: [...STORY36_INITIAL_CONTAINER_IDS],
      courseSimulationSeconds: this.story36SimSec,
      motion,
      motionMetadata: STORY36_RAFT_MOTION_DEV_METADATA,
      actorGroups,
      fallStates,
      hazardRecoveryDelayTicks: KITCHEN_HAZARD_RECOVERY_DELAY_TICKS_DEV,
      pendingHazardRecovery: this.simulation.getPendingHazardRecoverySnapshot(),
      movementBounds: { ...STORY36_MOVEMENT_BOUNDS_DEV },
      viewBounds: { ...STORY36_VIEW_BOUNDS_DEV },
      extinguisher: this.extinguisher.getSnapshot(),
      layoutSource: 'development'
    };
  }

  public getStory41Snapshot(): Kitchen34Story41Snapshot | null {
    if (!this.story41CourseActive || !this.story41Traffic) {
      return null;
    }
    const traffic = this.story41Traffic.getSnapshot();
    return {
      active: true,
      courseId: STORY41_COURSE_ID,
      titleKo: STORY41_COURSE_TITLE_KO,
      recipeIds: [...STORY41_RECIPE_IDS],
      roundDurationSeconds: STORY41_ROUND_DURATION_SECONDS_OBSERVED,
      requiresWashOnReturn: STORY41_COURSE_METADATA.washing.requiredObserved,
      servingStationId: STORY41_STATION_IDS.rightKitchen.servingHatch,
      plateReturnStationId: STORY41_STATION_IDS.rightKitchen.dirtyPlateReturn,
      sinkId: STORY41_STATION_IDS.leftKitchen.sink,
      cucumberCrateId: STORY41_STATION_IDS.leftKitchen.cucumberCrate,
      extinguisherStandId: STORY41_EXTINGUISHER_STAND_ID,
      initialPotCount: STORY41_INITIAL_POT_COUNT,
      initialPlateCount: STORY41_INITIAL_PLATE_COUNT,
      initialContainerIds: [...STORY41_INITIAL_CONTAINER_IDS],
      courseSimulationSeconds: this.story41SimSec,
      vehicles: traffic.vehicles,
      traffic,
      trafficImpactsCount: this.story41TrafficImpactsTotal,
      recentTrafficImpacts: [...this.story41RecentTrafficImpacts],
      beltItems: this.getStory41LiveBeltItems(),
      beltRegions: STORY41_BELT_REGIONS_DEV,
      beltCycleDev: STORY41_BELT_CYCLE_DEV,
      movementBounds: STORY41_MOVEMENT_BOUNDS_DEV,
      throwBounds: STORY41_THROW_BOUNDS_DEV,
      viewBounds: STORY41_VIEW_BOUNDS_DEV,
      extinguisher: this.extinguisher.getSnapshot(),
      collisionOutcomeStatus:
        'unobserved_in_source_explicit_DEV_knockback_stun_invulnerable_held_preserved',
      layoutSource: 'development'
    };
  }

  public getStory26Snapshot(): Kitchen34Story26Snapshot | null {
    if (!this.story26CourseActive) {
      return null;
    }
    return {
      active: true,
      courseId: STORY26_COURSE_ID,
      recipeIds: [...STORY26_RECIPE_IDS],
      requiresWashOnReturn: STORY26_COURSE_METADATA.requiresWashOnReturn,
      plateReturnStationId: STORY26_PLATE_RETURN_ID,
      extinguisherStandId: STORY26_EXTINGUISHER_STAND_ID,
      courseSimulationSeconds: this.story26SimSec,
      turntable: getStory26TurntableSnapshot(this.story26SimSec),
      movementBounds: { ...STORY26_MOVEMENT_BOUNDS_DEV },
      viewBounds: { ...STORY26_VIEW_BOUNDS_DEV },
      extinguisher: this.extinguisher.getSnapshot(),
      layoutSource: 'development'
    };
  }

  public getStory25Snapshot(): Kitchen34Story25Snapshot | null {
    if (!this.story25CourseActive) {
      return null;
    }
    return {
      active: true,
      courseId: STORY25_COURSE_ID,
      recipeIds: [...STORY25_RECIPE_IDS],
      requiresWashOnReturn: STORY25_COURSE_METADATA.requiresWashOnReturn,
      plateReturnStationId: STORY25_PLATE_RETURN_ID,
      extinguisherStandId: STORY25_EXTINGUISHER_STAND_ID,
      passageRects: [...this.story25Passages],
      gimmickStatus: 'connected',
      railCart: this.story25Cart?.getSnapshot() ?? null,
      movementBounds: { ...STORY25_MOVEMENT_BOUNDS_DEV },
      viewBounds: { ...STORY25_VIEW_BOUNDS_DEV },
      extinguisher: this.extinguisher.getSnapshot(),
      layoutSource: 'development'
    };
  }

  public getStory24Snapshot(): Kitchen34Story24Snapshot | null {
    if (!this.story24CourseActive) {
      return null;
    }
    return {
      active: true,
      courseId: STORY24_COURSE_ID,
      titleKo: STORY24_COURSE_TITLE_KO,
      recipeIds: [...STORY24_RECIPE_IDS],
      requiresWashOnReturn: STORY24_COURSE_METADATA.requiresWashOnReturn,
      plateReturnStationId: STORY24_PLATE_RETURN_ID,
      extinguisherStandId: STORY24_EXTINGUISHER_STAND_ID,
      initialPlateCount: STORY24_COURSE_METADATA.initialPlateCount,
      movementBounds: { ...STORY24_MOVEMENT_BOUNDS_DEV },
      viewBounds: { ...STORY24_VIEW_BOUNDS_DEV },
      extinguisher: this.extinguisher.getSnapshot(),
      layoutSource: 'development'
    };
  }

  public getStory13Snapshot(): Kitchen34Story13Snapshot | null {
    if (!this.story13CourseActive) {
      return null;
    }
    return {
      active: true,
      requiresWashOnReturn: true,
      extinguisherPropStatus: 'interactive_tool_dev',
      extinguisher: this.extinguisher.getSnapshot(),
      environmentLoadStatus: this.sceneView.getStory13EnvironmentLoadStatus()
    };
  }

  public getStory14Snapshot(): Kitchen34Story14Snapshot | null {
    if (!this.story14CourseActive || !this.story14FloorConveyor) {
      return null;
    }
    return {
      active: true,
      requiresWashOnReturn: true,
      movementBounds: { ...STORY14_MOVEMENT_BOUNDS_DEV },
      viewBounds: { ...STORY14_VIEW_BOUNDS_DEV },
      floorBeltsPolicy: {
        policyId: 'dev.story14_floor_belts.v1',
        profile: 'development-playable',
        evidenceGrade: 'UNMEASURED',
        carriesFloorIngredients: true,
        belts: this.story14FloorConveyor.getBelts()
      },
      beltTravel: this.story14FloorConveyor.getTravelRecord(),
      extinguisherPropStatus: 'interactive_tool_dev',
      extinguisher: this.extinguisher.getSnapshot(),
      environmentLoadStatus: this.sceneView.getStory14EnvironmentLoadStatus()
    };
  }

  public getStory21Snapshot(): Kitchen34Story21Snapshot | null {
    if (!this.story21Motion) {
      return null;
    }
    return {
      active: true,
      cleanPlateReturnDev: true,
      requiresWashOnReturn: false,
      returnDelayTicksDev: 4,
      movementBounds: { ...STORY21_MOVEMENT_BOUNDS_DEV },
      viewBounds: { ...STORY21_VIEW_BOUNDS_DEV },
      motionPolicy: {
        policyId: 'dev.story21_river_rafts.v1',
        profile: 'development-playable',
        evidenceGrade: 'UNMEASURED',
        prepXConfig: STORY21_PREP_X_MOTION_DEV,
        prepZConfig: STORY21_PREP_Z_MOTION_DEV
      },
      motion: this.story21Motion.getSnapshot(),
      extinguisherPropStatus: 'interactive_tool_dev',
      extinguisher: this.extinguisher.getSnapshot(),
      glbLoadStatus: this.sceneView.getStory21GlbLoadStatus(),
      glbLoadError: this.sceneView.getStory21GlbLoadError()
    };
  }

  public getStory22Snapshot(): Kitchen34Story22Snapshot | null {
    if (!this.story22Motion) {
      return null;
    }
    return {
      active: true,
      cleanPlateReturnDev: true,
      cleanReturnObservationNote: 'observed_white_plate_without_sink_pending_measurement',
      requiresWashOnReturn: false,
      returnDelayTicksDev: 4,
      movementBounds: { ...STORY22_MOVEMENT_BOUNDS_DEV },
      viewBounds: { ...STORY22_VIEW_BOUNDS_DEV },
      motionPolicy: {
        policyId: 'dev.story22_sky_prep_z.v1',
        profile: 'development-playable',
        evidenceGrade: 'UNMEASURED',
        prepZConfig: STORY22_PREP_Z_MOTION_DEV
      },
      motion: this.story22Motion.getSnapshot(),
      extinguisherPropStatus: 'interactive_tool_dev',
      extinguisher: this.extinguisher.getSnapshot()
    };
  }

  public getStory23Snapshot(): Kitchen34Story23Snapshot | null {
    if (!this.story23Motion) {
      return null;
    }
    return {
      active: true,
      requiresWashOnReturn: true,
      washDurationTicksDev: 2,
      returnDelayTicksDev: 4,
      movementBounds: { ...STORY23_MOVEMENT_BOUNDS_DEV },
      viewBounds: { ...STORY23_VIEW_BOUNDS_DEV },
      motionPolicy: {
        policyId: 'dev.story23_shuttle_x.v1',
        profile: 'development-playable',
        evidenceGrade: 'UNMEASURED',
        shuttleXConfig: STORY23_SERVICE_X_MOTION_DEV
      },
      motion: this.story23Motion.getSnapshot(),
      extinguisherPropStatus: 'interactive_tool_dev',
      extinguisher: this.extinguisher.getSnapshot()
    };
  }

  public getStory15Snapshot(): Kitchen34Story15Snapshot | null {
    if (!this.story15Motion) {
      return null;
    }
    return {
      active: true,
      prepBench: this.story15Motion.prepBench.getSnapshot(),
      servingDeck: this.story15Motion.servingDeck.getSnapshot()
    };
  }

  public getShuttleSnapshot(): Kitchen34ShuttleSnapshot | null {
    if (!this.shuttleState || !this.shuttleBelts) {
      return null;
    }
    const snap = this.shuttleState.getSnapshot();
    return {
      active: true,
      z: snap.z,
      progress: snap.progress,
      targetProgress: snap.targetProgress,
      moving: snap.moving,
      dock: snap.dock,
      speedDev: SHUTTLE_SPEED_DEV,
      beltNorthCount: this.shuttleBelts.belt_north.getEntries().length,
      beltSouthCount: this.shuttleBelts.belt_south.getEntries().length,
      beltNorthExitReady: this.shuttleBelts.belt_north.peekExit() !== null,
      beltSouthExitReady: this.shuttleBelts.belt_south.peekExit() !== null
    };
  }

  public getRotatingIslandSnapshot(): Kitchen34RotatingIslandSnapshot | null {
    if (!this.islandRotation) {
      return null;
    }
    const snap = this.islandRotation.getSnapshot();
    return {
      active: true,
      angleRadians: resolveIslandAngleRadians(snap),
      phase: snap.phase,
      halfTurns: snap.halfTurns,
      progress: snap.progress,
      turnSecondsDev: ISLAND_TURN_SECONDS_DEV,
      returnDelaySecondsDev: ISLAND_RETURN_DELAY_SECONDS_DEV
    };
  }

  public getCampfireSnapshot(): Kitchen34CampfireSnapshot | null {
    if (!this.campfireFuel) return null;
    return {
      stationId: CAMPFIRE_STATION_ID,
      fuel: this.campfireFuel.getState(),
      heatRate: this.simulation.getStationHeatRate(CAMPFIRE_STATION_ID),
      wood: this.woodSupply.getSnapshot(),
      recentEvents: this.campfireFuel.getEvents().recent
    };
  }

  /**
   * Per-frame keyboard work-key state from the host (bellows only). `held=false` never ends work by
   * itself, so direct single-press calls (touch, workAt) keep their own hold window. An interrupt
   * (cancel / blur / hidden) ends the active work at once and latches the current session.
   */
  public setWorkHoldInput(input: {
    readonly held: boolean;
    readonly sessionId: number;
    readonly interruptCount: number;
  }): void {
    const wasHeld = this.bellowsWorkHeld;
    // Only the tool held by this chef reacts to this chef's input (co-op: the other chef's work is kept).
    const ownsBellows = this.bellowsHolderActorId === this.actorId;
    const ownsExtinguisher = this.extinguisher.getHolderActorId() === this.actorId;
    if (!this.canActorInteract(this.actorId)) {
      if (ownsBellows) this.bellows.end(this.runtimeSec, 'input_cancelled');
      if (ownsExtinguisher) this.extinguisher.endSpray('input_cancelled');
      this.bellowsLastInterruptCount = input.interruptCount;
      this.bellowsWorkHeld = false;
      this.bellowsHeldSessionId = input.sessionId;
      return;
    }
    if (this.bellowsLastInterruptCount !== null && input.interruptCount !== this.bellowsLastInterruptCount) {
      if (ownsBellows) this.bellows.end(this.runtimeSec, 'input_cancelled');
      if (ownsExtinguisher) this.extinguisher.endSpray('input_cancelled');
      this.bellowsLatchedSessionId = input.sessionId;
    } else if (wasHeld && !input.held && ownsExtinguisher) {
      this.extinguisher.endSpray('work_released');
    }
    this.bellowsLastInterruptCount = input.interruptCount;
    this.bellowsWorkHeld = input.held;
    this.bellowsHeldSessionId = input.sessionId;
  }

  public setBellowsWorkInput(input: {
    readonly held: boolean;
    readonly sessionId: number;
    readonly interruptCount: number;
  }): void {
    this.setWorkHoldInput(input);
  }

  /** Interrupts active bellows / extinguisher spray cleanly on pause, chef switch, or menu return. */
  public interruptToolWork(reason: ExtinguisherEndReason = 'input_cancelled'): void {
    this.bellows.end(this.runtimeSec, reason === 'chef_switched' ? 'tool_changed' : 'input_cancelled');
    this.extinguisher.endSpray(reason);
    this.latchBellowsInput();
  }

  /** Compatibility wrapper for hosts without session data; keeps the current session id. */
  public setBellowsWorkHeld(held: boolean): void {
    this.bellowsWorkHeld = held;
  }

  /** Leaves bellows and extinguisher work cleanly when the kitchen mode is left; pressed state does not carry over. */
  public suspendBellowsWork(): void {
    this.bellows.end(this.runtimeSec, 'mode_changed');
    this.extinguisher.endSpray('mode_changed');
    this.latchBellowsInput();
    // Leaving the kitchen drops carried wood back to the supply; the campfire ledger is kept
    // (no ticks run while the mode is off, so it neither burns nor resets).
    for (const supply of this.woodSupplies.values()) supply.reset();
  }

  /**
   * Space while facing the backpack wearer up close: another chef takes one ingredient from the
   * backpack into an empty hand (wearer cannot take from its own; full hands are refused).
   */
  private tryBackpackTake(
    chefX: number,
    chefZ: number,
    yawRad: number
  ): { readonly ok: boolean; readonly action: string; readonly message: string } | null {
    if (!this.backpack) return null;
    const pack = this.backpack.getSnapshot();
    if (pack.ownerActorId === this.actorId) return null;
    const wearer = this.chefPoses.get(pack.ownerActorId);
    if (!wearer) return null;
    const dx = wearer.x - chefX;
    const dz = wearer.z - chefZ;
    const dist = Math.hypot(dx, dz);
    if (dist > BACKPACK_REACH || dist < 1e-4) return null;
    if ((dx * Math.sin(yawRad) + dz * Math.cos(yawRad)) / dist < BACKPACK_MIN_FACING_DOT) return null;
    const runtime = this.simulation.getRuntimeEntitiesSnapshot();
    if (this.hasAnyHandItem(runtime, this.actorId)) {
      this.lastActionMessage = '배낭에서 꺼내려면 손을 비우세요.';
      return { ok: false, action: 'backpack_rejected', message: this.lastActionMessage };
    }
    const ingredientId = this.backpack.takeFor(this.actorId);
    if (!ingredientId) {
      this.lastActionMessage = '배낭이 비었습니다.';
      return { ok: false, action: 'backpack_rejected', message: this.lastActionMessage };
    }
    try {
      this.simulation.pickupFromMobileSupply(this.actorId, ingredientId, `backpack:${pack.ownerActorId}`);
    } catch (err) {
      this.lastActionMessage = `작업 불가: ${err instanceof Error ? err.message : String(err)}`;
      return { ok: false, action: 'backpack_rejected', message: this.lastActionMessage };
    }
    const left = this.backpack.getSnapshot().stock;
    this.lastActionMessage = `${pack.ownerActorId} 배낭에서 ${ingredientLabel(ingredientId)} 꺼냄 (남은 ${left ?? '∞'})`;
    this.emitCue('pickup');
    return { ok: true, action: 'backpack_take', message: this.lastActionMessage };
  }

  /** Switches which chef receives input. Each chef keeps its own hand, wood and pose. */
  public setActiveActor(actorId: string): boolean {
    if (!this.actorRoster.includes(actorId)) return false;
    if (actorId === this.activeActorId) return true;
    this.interruptToolWork('chef_switched');
    this.activeActorId = actorId;
    this.lastActionMessage = `활성 셰프: ${actorId}`;
    return true;
  }

  public getActiveActorId(): string {
    return this.activeActorId;
  }

  private getStory32FallState(actorId: string): ChefFallState {
    let state = this.story32FallStates.get(actorId);
    if (!state) {
      const spawn = getStory32CourseSpawnPose(actorId);
      const recorded = this.chefPoses.get(actorId);
      state = new ChefFallState(CHEF_FALL_CONFIG_DEV, {
        x: recorded?.x ?? spawn.x,
        y: 0,
        z: recorded?.z ?? spawn.z,
        yaw: recorded?.yaw ?? spawn.yaw
      });
      this.story32FallStates.set(actorId, state);
    }
    return state;
  }

  public canActorMove(actorId = this.activeActorId): boolean {
    if (this.story41CourseActive && this.story41Traffic) {
      return this.story41Traffic.isActorControllable(actorId);
    }
    if (this.story36CourseActive) {
      return this.getStory36FallState(actorId).getSnapshot().canMove;
    }
    if (this.story35CourseActive) {
      return this.getStory35FallState(actorId).getSnapshot().canMove;
    }
    if (!this.story32CourseActive) return true;
    return this.getStory32FallState(actorId).getSnapshot().canMove;
  }

  public canActorInteract(actorId = this.activeActorId): boolean {
    if (this.story41CourseActive && this.story41Traffic) {
      return this.story41Traffic.isActorControllable(actorId);
    }
    if (this.story36CourseActive) {
      return this.getStory36FallState(actorId).getSnapshot().canInteract;
    }
    if (this.story35CourseActive) {
      return this.getStory35FallState(actorId).getSnapshot().canInteract;
    }
    if (!this.story32CourseActive) return true;
    return this.getStory32FallState(actorId).getSnapshot().canInteract;
  }

  public getChefFallState(actorId = this.activeActorId): ChefFallSnapshot | null {
    if (this.story42) {
      return this.getStory42FallState(actorId).getSnapshot();
    }
    if (this.story36CourseActive) {
      return this.getStory36FallState(actorId).getSnapshot();
    }
    if (this.story35CourseActive) {
      return this.getStory35FallState(actorId).getSnapshot();
    }
    if (!this.story32CourseActive) return null;
    return this.getStory32FallState(actorId).getSnapshot();
  }

  /** Host-reported pose of each chef (used for backpack proximity and visuals). */
  public setChefPose(actorId: string, x: number, z: number, yaw: number): void {
    this.chefPoses.set(actorId, { x, z, yaw });
  }

  /** Per-chef sockets/root so an inactive chef keeps showing what it holds or wears. */
  public registerChefSockets(
    actorId: string,
    sockets: { readonly carry?: THREE.Object3D; readonly hand?: THREE.Object3D; readonly root?: THREE.Object3D }
  ): void {
    this.chefSockets.set(actorId, { ...sockets });
  }

  /** Pause / course / mode change / dispose: every chef's current hold session is latched. */
  private latchBellowsInput(): void {
    for (const id of this.actorRoster) {
      const hold = this.workHoldOf(id);
      hold.latchedSessionId = hold.sessionId;
      hold.held = false;
    }
  }

  /** Active chef: the tick's pose arguments; other chefs: their host-reported pose. */
  private poseOfChef(
    actorId: string,
    activeX: number,
    activeZ: number,
    activeYaw: number
  ): { readonly x: number; readonly z: number; readonly yaw: number } | null {
    if (actorId === this.activeActorId) return { x: activeX, z: activeZ, yaw: activeYaw };
    return this.chefPoses.get(actorId) ?? null;
  }

  /** Runs `fn` acting as `actorId` (no active-chef switch, no tool interruption). */
  private withActor<T>(actorId: string, fn: () => T): T {
    const saved = this.actionActorOverride;
    this.actionActorOverride = actorId;
    try {
      return fn();
    } finally {
      this.actionActorOverride = saved;
    }
  }

  private isKnownChef(actorId: string): boolean {
    return this.actorRoster.includes(actorId);
  }

  /** Chefs this kitchen currently runs (hands, holds, wood, conveyor/flight/rider poses). */
  public getActorRoster(): readonly string[] {
    return this.actorRoster;
  }

  /**
   * Local co-op: sets the kitchen's chefs (chef_1..chef_n). New chefs get an empty hand, hold
   * record and wood supply; chefs already present keep their state. Dropped chefs' work is ended
   * and they stop being targets, but items in their hands are left to the simulation (the host only
   * adds chefs within a session). Solo never calls this and keeps the two-chef switch.
   */
  public configureActorRoster(actorIds: readonly string[]): void {
    const next = [...new Set(actorIds.filter((id) => typeof id === 'string' && id.length > 0))];
    if (next.length === 0) return;
    for (const id of this.actorRoster) {
      if (next.includes(id)) continue;
      if (this.bellowsHolderActorId === id) {
        this.bellows.end(this.runtimeSec, 'tool_changed');
        this.bellowsHolderActorId = null;
      }
      this.chefPoses.delete(id);
      this.story32PortalTransit.removeActor(id);
      this.story32LastValidIslandPoses.delete(id);
      this.story32FallStates.delete(id);
      this.story32PrevActorPoses.delete(id);
      this.story34PortalTransit.removeActor(id);
      this.story34ActorRegions.delete(id);
      this.story34PendingTransientCancels.delete(id);
      this.story35ActorRafts.delete(id);
      this.story35FallStates.delete(id);
      this.story35PrevActorPoses.delete(id);
      this.story36ActorGroups.delete(id);
      this.story36FallStates.delete(id);
      this.story36PrevActorPoses.delete(id);
      this.story41Traffic?.removeActor(id);
      this.story41PrevActorPoses.delete(id);
      this.story41PendingLandingByActor.delete(id);
    }
    this.actorRoster = next;
    if (this.story41CourseActive) {
      this.story41Traffic?.setRoster(next);
    }
    for (const id of next) {
      this.simulation?.addActor(id);
      this.workHoldOf(id);
      if (!this.woodSupplies.has(id)) this.woodSupplies.set(id, new KitchenWoodSupply());
      if (this.story32CourseActive) {
        const spawn = getStory32CourseSpawnPose(id);
        if (!this.story32LastValidIslandPoses.has(id)) {
          this.story32LastValidIslandPoses.set(id, { x: spawn.x, z: spawn.z, yaw: spawn.yaw });
        }
        this.getStory32FallState(id);
      }
      if (this.story34CourseActive && !this.story34ActorRegions.has(id)) {
        const spawn = getStory34CourseSpawnPose(id);
        this.story34ActorRegions.set(id, sampleStory34FloorRegion(spawn.x, spawn.z) ?? 'left');
      }
      if (this.story35CourseActive && this.story35Motion) {
        const offsets = this.story35Motion.getSnapshot().offsets;
        const spawn = getStory35CourseSpawnPose(id, offsets);
        if (!this.story35ActorRafts.has(id)) {
          this.story35ActorRafts.set(id, spawn.raftId);
        }
        if (!this.story35PrevActorPoses.has(id)) {
          this.story35PrevActorPoses.set(id, { x: spawn.x, z: spawn.z });
        }
        this.getStory35FallState(id);
      }
      if (this.story36CourseActive && this.story36Motion) {
        const offsets = this.story36Motion.getSnapshot().offsets;
        const spawn = getStory36CourseSpawnPose(id, offsets);
        if (!this.story36ActorGroups.has(id)) {
          this.story36ActorGroups.set(id, spawn.groupId);
        }
        if (!this.story36PrevActorPoses.has(id)) {
          this.story36PrevActorPoses.set(id, { x: spawn.x, z: spawn.z });
        }
        this.getStory36FallState(id);
      }
      if (this.story41CourseActive && !this.story41PrevActorPoses.has(id)) {
        const spawn = this.getStory41CourseSpawnPose(id);
        this.story41PrevActorPoses.set(id, { x: spawn.x, z: spawn.z });
      }
    }
    if (!next.includes(this.activeActorId)) this.activeActorId = next[0];
  }

  /** Local co-op: Space for one chef (own hand, target, tools). */
  public interactAtFor(
    actorId: string,
    chefX: number,
    chefZ: number,
    yawRad = 0
  ): ReturnType<Kitchen34PlayController['interactAt']> {
    if (!this.isKnownChef(actorId)) return { ok: false, action: 'none', message: `알 수 없는 셰프: ${actorId}` };
    return this.withActor(actorId, () => this.interactAt(chefX, chefZ, yawRad));
  }

  /** Local co-op: C / pad X press for one chef (chop, wash, bellows pump, extinguisher, dispensers). */
  public workAtFor(
    actorId: string,
    chefX: number,
    chefZ: number,
    yawRad = 0
  ): ReturnType<Kitchen34PlayController['workAt']> {
    if (!this.isKnownChef(actorId)) {
      return { ok: false, actionKind: 'none', completed: false, stationId: null, message: `알 수 없는 셰프: ${actorId}` };
    }
    return this.withActor(actorId, () => this.workAt(chefX, chefZ, yawRad));
  }

  /** Local co-op: throw for one chef. */
  public throwFor(
    actorId: string,
    chefX: number,
    chefZ: number,
    yawRad: number
  ): ReturnType<Kitchen34PlayController['throwHeldIngredientAt']> {
    if (!this.isKnownChef(actorId)) return { ok: false, message: `알 수 없는 셰프: ${actorId}` };
    return this.withActor(actorId, () => this.throwHeldIngredientAt(chefX, chefZ, yawRad));
  }

  /** Local co-op: one chef's continuous work-key state (never merged with the other chef's). */
  public setWorkHoldInputFor(
    actorId: string,
    input: { readonly held: boolean; readonly sessionId: number; readonly interruptCount: number }
  ): void {
    if (!this.isKnownChef(actorId)) return;
    this.withActor(actorId, () => this.setWorkHoldInput(input));
  }

  /** Chef `hand_r_socket` used to show the held bellows via the GLB grip anchor. */
  public setHandSocket(handSocket: THREE.Object3D | undefined): void {
    this.handSocket = handSocket;
    const prev = this.chefSockets.get(this.activeActorId) ?? {};
    this.chefSockets.set(this.activeActorId, { ...prev, hand: handSocket });
  }

  public getGrillHeatSnapshot(): Kitchen34GrillHeatSnapshot {
    const runtime = this.simulation.getRuntimeEntitiesSnapshot();
    const grillStationId = this.primaryGrillStationId();
    const grillSlot = runtime.stations.find((s) => s.stationId === grillStationId)?.occupiedEntityId;
    const grillContainer = grillSlot ? runtime.containers.find((c) => c.containerId === grillSlot) : undefined;
    const bellowsState = this.bellows.getState();
    const events = this.bellows.getEvents();
    return {
      grillStationId,
      bellowsHookStationId: BELLOWS_HOOK_STATION_ID,
      bellowsHolderActorId: this.bellowsHolderActorId,
      bellowsActive: bellowsState.active,
      workKeyHeld: this.bellowsWorkHeld,
      heldSessionLatched: this.bellowsHeldSessionId === this.bellowsLatchedSessionId,
      grillContainsFood: (grillContainer?.rawItems.length ?? 0) > 0,
      grillHeatRate: this.simulation.getStationHeatRate(grillStationId),
      bellows: bellowsState,
      policy: this.bellows.getPolicy(),
      recentEvents: events.recent,
      eventCounts: events.counts
    };
  }

  private syncExtinguisherVisualNow(carrySocket?: THREE.Object3D): void {
    const extHolder = this.extinguisher.getHolderActorId();
    const extCarrySocket = extHolder
      ? (extHolder === this.actorId ? carrySocket : undefined) ?? this.chefSockets.get(extHolder)?.carry
      : undefined;
    const extHandSocket = extHolder
      ? this.chefSockets.get(extHolder)?.hand ??
        (extHolder === this.actorId ? this.handSocket : undefined)
      : undefined;
    const extSnap = this.extinguisher.getSnapshot();
    const droppedXZ: readonly [number, number] | null =
      extSnap !== null && extSnap.owner.kind === 'floor'
        ? [extSnap.owner.x, extSnap.owner.z]
        : null;
    const dropFloorY =
      this.story34CourseActive && droppedXZ
        ? story34FloorHeightAt(droppedXZ[0], droppedXZ[1], this.story34ExtinguisherRegion) ?? 0
        : this.story34CourseActive && extSnap !== null && extSnap.owner.kind === 'stand'
          ? STORY34_STATIONS.find((s) => s.stationId === STORY34_EXTINGUISHER_STAND_ID)?.position[1] ?? 0
          : this.hasCourseElevation() && droppedXZ
            ? this.getCourseFloorHeight(droppedXZ[0], droppedXZ[1])
            : 0;
    this.sceneView.syncExtinguisherVisual(extSnap, extCarrySocket, extHandSocket, dropFloorY);
  }

  public syncVisualsNow(
    chefX: number,
    chefZ: number,
    yawRad: number,
    carrySocket?: THREE.Object3D
  ): void {
    this.syncExtinguisherVisualNow(carrySocket);
    this.syncApplianceFxNow(0);
    // (tool held by this chef, hand socket, actual work active) — Gemini scene/FX contract.
    // The bellows stays on its holder's hand even while that chef is inactive.
    const holder = this.bellowsHolderActorId;
    this.sceneView.syncBellowsVisual(
      holder !== null,
      holder ? this.chefSockets.get(holder)?.hand ?? (holder === this.actorId ? this.handSocket : undefined) : undefined,
      this.bellows.getState().active
    );
    const carrySockets = new Map<string, THREE.Object3D>();
    for (const chefId of this.actorRoster) {
      const socket = chefId === this.actorId ? carrySocket ?? this.chefSockets.get(chefId)?.carry : this.chefSockets.get(chefId)?.carry;
      if (socket) carrySockets.set(chefId, socket);
      this.sceneView.syncWoodCarryVisual(
        this.woodSupplies.get(chefId)?.getSnapshot().heldItem ?? null,
        socket,
        chefId
      );
    }
    const pack = this.backpack?.getSnapshot();
    this.sceneView.syncBackpackVisual(
      pack ? this.chefSockets.get(pack.ownerActorId)?.root ?? null : null,
      pack && pack.capacity ? (pack.stock ?? 0) / pack.capacity : 0
    );
    if (this.campfireFuel) {
      const fuel = this.campfireFuel.getState();
      this.sceneView.syncCampfireVisual(
        {
          fuelUnits: fuel.fuelUnits,
          capacityUnits: fuel.capacityUnits ?? Math.max(1, fuel.fuelUnits),
          heatEnabled: fuel.heatEnabled
        },
        this.campfireVisualDtSec
      );
      this.campfireVisualDtSec = 0;
    }
    const visSnap = this.bridge.buildEntityVisualSnapshot();
    const heldEntity =
      visSnap.entities.find((e) => e.ownerType === 'ACTOR_HAND' && e.ownerId === this.actorId) ??
      null;
    const nearest = this.findNearestStation(chefX, chefZ, yawRad);
    const crateColors: Record<string, string> = {};
    for (const [stId, ingId] of this.crateIngredientMap.entries()) {
      crateColors[stId] = INGREDIENT_5STATE_PALETTE[ingId]?.whole.colorHex ?? '#94a3b8';
    }
    this.sceneView.syncFromPlayState(
      visSnap,
      heldEntity,
      nearest?.stationId ?? null,
      carrySocket,
      this.carrySocketOffsetY,
      crateColors,
      this.carrySocketOffsetZ,
      carrySockets
    );
    this.sceneView.syncVesselContents(this.buildVesselContentsTokens());
    this.sceneView.syncSmoreVisuals(this.buildSmoreVariants());
    if (this.story41CourseActive) {
      if (this.story41SimSec === 0) {
        for (const [actorId, pose] of this.chefPoses.entries()) {
          if (Number.isFinite(pose.x) && Number.isFinite(pose.z)) {
            this.story41PrevActorPoses.set(actorId, { x: pose.x, z: pose.z });
          }
        }
      }
      this.syncSceneStory41State();
    }
  }

  /**
   * Plates showing a finished s'more: cracker + campfire-roasted marshmallow present. The variant
   * comes from the toppings on the plate, independent of which order it would match.
   */
  private buildSmoreVariants(): Map<string, SmoreVariant> {
    const out = new Map<string, SmoreVariant>();
    for (const c of this.simulation.getRuntimeEntitiesSnapshot().containers) {
      if (c.kind !== 'plate' || c.ownerType === 'CONSUMED' || c.rawItems.length === 0) continue;
      let cracker = false;
      let roasted = false;
      let chocolate = false;
      let banana = false;
      const walk = (node: FoodNode, underGrill: boolean): void => {
        if (node.kind === 'ingredient') {
          if (node.ingredientId === 'graham_cracker') cracker = true;
          if (node.ingredientId === 'marshmallow' && underGrill) roasted = true;
          if (node.ingredientId === 'chocolate') chocolate = true;
          if (node.ingredientId === 'banana') banana = true;
        } else if (node.kind === 'process') {
          walk(node.input, underGrill || node.operation === 'grill');
        } else {
          node.children.forEach((child) => walk(child, underGrill));
        }
      };
      c.rawItems.forEach((node) => walk(node, false));
      if (!cracker || !roasted) continue;
      out.set(
        c.containerId,
        chocolate && banana ? 'chocolate_banana' : chocolate ? 'chocolate' : banana ? 'banana' : 'plain'
      );
    }
    return out;
  }

  /**
   * Container contents as display tokens. Cups and grill racks keep the leaf-id tokens of their
   * GLB contents frame; every other container (plates included, which main's 2026-11-21 fix had
   * been missing: plated food existed in the simulation but was never handed to the scene)
   * gets state-suffixed tokens for the scene's dish contents layout.
   */
  private buildVesselContentsTokens(): Map<string, readonly string[]> {
    const out = new Map<string, readonly string[]>();
    for (const container of this.simulation.getRuntimeEntitiesSnapshot().containers) {
      if (container.kind === 'cup' || container.kind === 'grill_rack') {
        out.set(container.containerId, vesselContentTokens(container.rawItems));
        continue;
      }

      // The process node only exists in completedFood until the batch is transferred.
      // Burning clears completedFood and leaves the original ingredients in rawItems.
      const { completedFood, rawItems, ruined } = container;
      const items = completedFood && !ruined ? [completedFood] : rawItems;
      out.set(container.containerId, vesselStateContentTokens(items, ruined));
    }
    return out;
  }

  public getSnapshot(chefX = 0, chefZ = 0, yawRad = 0): Kitchen34PlaySnapshot {
    const simSnap = this.simulation.getSnapshot();
    const visSnap = this.bridge.buildEntityVisualSnapshot();
    const heldEntity =
      visSnap.entities.find((e) => e.ownerType === 'ACTOR_HAND' && e.ownerId === this.actorId) ??
      null;
    const preset = KITCHEN34_COURSE_PRESETS[this.activeCourseId];
    return {
      activeCourseId: this.activeCourseId,
      activeCourseLabelKo: preset.labelKo,
      profileNotice: simSnap.profileNotice,
      scoreTotal: simSnap.scoreTotal,
      combo: simSnap.combo,
      orders: simSnap.orders,
      heldEntity,
      nearestStation: this.findNearestStation(chefX, chefZ, yawRad),
      crateIngredients: Object.fromEntries(this.crateIngredientMap.entries()),
      carrySocketOffsetY: this.carrySocketOffsetY,
      carrySocketOffsetZ: this.carrySocketOffsetZ,
      carrySocketDecomposition: computeT08CarrySocketDecomposition(
        Number((0.8 - this.carrySocketOffsetY).toFixed(6)),
        0.8,
        this.carrySocketOffsetZ
      ),
      carryAnchorSpec: this.getCarryAnchorSpec(),
      mountSummary: this.sceneView.getMountSummary(),
      lastActionMessage: this.lastActionMessage,
      dishConservation: simSnap.dishConservation,
      isDlcCourse: isDlcCoursePreset(this.activeCourseId),
      dispensers: this.simulation.getDispenserStates(),
      dlcIngredients: this.sceneView.getDlcIngredientMountSummary(),
      dlcAnchors: this.sceneView.getDlcInteractiveAnchorSummary(),
      grillHeat: this.getGrillHeatSnapshot(),
      dlcVessels: this.sceneView.getDlcVesselMountSummary(),
      campfire: this.getCampfireSnapshot(),
      activeChefId: this.activeActorId,
      backpack: this.backpack?.getSnapshot() ?? null,
      rotatingIsland: this.getRotatingIslandSnapshot(),
      shuttle: this.getShuttleSnapshot(),
      story15: this.getStory15Snapshot(),
      story11: this.getStory11Snapshot(),
      story12: this.getStory12Snapshot(),
      story13: this.getStory13Snapshot(),
      story14: this.getStory14Snapshot(),
      story21: this.getStory21Snapshot(),
      story22: this.getStory22Snapshot(),
      story23: this.getStory23Snapshot(),
      story24: this.getStory24Snapshot(),
      story25: this.getStory25Snapshot(),
      story26: this.getStory26Snapshot(),
      story31: this.getStory31Snapshot(),
      story32: this.getStory32Snapshot(),
      story33: this.getStory33Snapshot(),
      story34: this.getStory34Snapshot(),
      story35: this.getStory35Snapshot(),
      story36: this.getStory36Snapshot(),
      story41: this.getStory41Snapshot(),
      extinguisher: this.extinguisher.getSnapshot()
    };
  }

  public dispose(): void {
    this.bellows.end(this.runtimeSec, 'disposed');
    this.extinguisher.reset('disposed');
    for (const supply of this.woodSupplies.values()) supply.reset();
    this.campfireFuel = null;
    this.backpack = null;
    this.islandRotation = null;
    this.islandRiders.clear();
    this.shuttleBelts?.belt_north.clear();
    this.shuttleBelts?.belt_south.clear();
    this.shuttleBeltSlotByEntity.clear();
    this.shuttleBelts = null;
    this.shuttleState = null;
    this.story15Motion = null;
    this.story11CourseActive = false;
    this.story12CourseActive = false;
    this.story13CourseActive = false;
    this.story24CourseActive = false;
    this.story31CourseActive = false;
    this.courseFloorSpec = null;
    this.story31Bank = null;
    this.story32CourseActive = false;
    this.story32SimSec = 0;
    this.story32PortalTransit.reset();
    this.story32LastValidIslandPoses.clear();
    this.story32FallStates.clear();
    this.story32PrevActorPoses.clear();
    this.story33CourseActive = false;
    this.story33Orbit = null;
    this.story34CourseActive = false;
    this.story34SimSec = 0;
    this.story34PortalTransit.reset();
    this.story34ActorRegions.clear();
    this.story34ExtinguisherRegion = 'left';
    this.story34RecentPortalEvents = [];
    this.story34PortalEventsTotal = 0;
    this.story34PendingTransientCancels.clear();
    this.story34FlightLaunchFloorY.clear();
    this.story35CourseActive = false;
    this.story35Motion?.reset();
    this.story35Motion = null;
    this.story35SimSec = 0;
    this.story35ActorRafts.clear();
    this.story35FallStates.clear();
    this.story35PrevActorPoses.clear();
    this.story35ExtinguisherFloorPose = null;
    this.surf34 = null;
    this.horde11Soup = null;
    this.story42 = null;
    this.story42FallStates.clear();
    this.world4 = null;
    this.world4SimSec = 0;
    this.story43Conveyor = null;
    this.story44Banks = null;
    this.story51Raft = null;
    this.story52Fire = null;
    this.courseGrillStationIds = [];
    this.story36CourseActive = false;
    this.story36Motion?.reset();
    this.story36Motion = null;
    this.story36SimSec = 0;
    this.story36ActorGroups.clear();
    this.story36FallStates.clear();
    this.story36PrevActorPoses.clear();
    this.story36ExtinguisherFloorPose = null;
    this.story41CourseActive = false;
    this.story41SimSec = 0;
    this.story41Traffic?.reset();
    this.story41Traffic = null;
    this.story41Supply?.reset();
    this.story41Supply = null;
    this.story41PrevActorPoses.clear();
    this.story41RecentTrafficImpacts = [];
    this.story41TrafficImpactsTotal = 0;
    this.story41PendingLandingByActor.clear();
    this.setSceneStory41CourseActive(false);
    this.story26CourseActive = false;
    this.story26SimSec = 0;
    this.story26Yaw = 0;
    this.story26Riders.clear();
    this.story25CourseActive = false;
    this.story25Passages = [];
    this.story25Cart = null;
    this.story14FloorConveyor?.reset();
    this.story14FloorConveyor = null;
    this.story14CourseActive = false;
    this.story21Motion?.reset();
    this.story21Motion = null;
    this.story22Motion?.reset();
    this.story22Motion = null;
    this.story23Motion?.reset();
    this.story23Motion = null;
    this.orderArrival?.reset();
    this.orderArrival = null;
    this.pendingRiderPoses = [];
    this.activeStationMap.clear();
    this.ingredientFlight.clear();
    for (const key of Object.keys(this.worldEntityPositions)) {
      delete this.worldEntityPositions[key];
    }
    this.bellowsHolderActorId = null;
    this.latchBellowsInput();
    this.presentationFx?.dispose();
    this.sceneView.dispose();
  }
}
