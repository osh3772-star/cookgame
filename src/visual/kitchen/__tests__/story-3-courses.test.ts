// Story 3-1 ~ 3-6 kitchen34 course regression (campaign links `?mode=kitchen34&course=...`).
// Same structure as `story-2-courses.test.ts`: for each course select it, check its interactive
// stations (count, unique IDs, finite workPoint inside the course bounds from the level constants),
// run a campaign round with the app's fixed 0.25 s step (round.advance -> controller.tick), then
// switch to the next course; finally switch from the last course back to the first.
//
// Bounds: each level's `STORY3x_VIEW_BOUNDS_DEV` (course room / framing box, x and z), as in the
// Story 2 test (movement bounds are the walkable floor; wall counters sit beyond it by design).
//
// Station lists are the ones Kitchen34PlayController uses for findNearestStation / interactAt on
// each course; moving ones (3-1 board bank, 3-3 orbit, 3-5 / 3-6 rafts) are materialised from the
// course snapshot's current motion values, falling back exactly like the controller does.
//
// 3-1 starts its clock on the first serve (`startTimerOnFirstServe: true`); this test never serves,
// so that round stays PLAYING with a frozen clock (handled like 2-6 in the Story 2 test).
//
// Node environment (no `document`): the controller is created without asset libraries.
import { describe, expect, it } from 'vitest';
import { createKitchenCampaignRound } from '../../campaign/KitchenCampaignRound';
import { story31StationsWithBank } from '../../levels/Story31BoardBank';
import { STORY31_ACTIVE_STATIONS } from '../../levels/Story31FloorGeometry';
import { STORY31_MOVING_STATION_IDS } from '../../levels/Story31KitchenCourse';
import { STORY31_VIEW_BOUNDS_DEV } from '../../levels/Story31KitchenLayout';
import { STORY32_STATIONS } from '../../levels/Story32KitchenCourse';
import { STORY32_VIEW_BOUNDS_DEV } from '../../levels/Story32KitchenLayout';
import { getStory33OrbitSnapshot, story33StationsWithOrbit } from '../../levels/Story33IngredientOrbit';
import { STORY33_STATIONS } from '../../levels/Story33KitchenCourse';
import { STORY33_VIEW_BOUNDS_DEV } from '../../levels/Story33KitchenLayout';
import { STORY34_STATIONS } from '../../levels/Story34KitchenCourse';
import { STORY34_VIEW_BOUNDS_DEV } from '../../levels/Story34KitchenLayout';
import { STORY35_VIEW_BOUNDS_DEV } from '../../levels/Story35KitchenLayout';
import { getStory35RaftStationPoses } from '../../levels/Story35RaftMotion';
import { STORY36_VIEW_BOUNDS_DEV } from '../../levels/Story36KitchenLayout';
import { getStory36RaftStationPoses } from '../../levels/Story36RaftMotion';
import type { Kitchen34StationPlacement } from '../Kitchen34InteractiveScene';
import {
  Kitchen34PlayController,
  type Kitchen34CoursePresetId,
  type Kitchen34PlaySnapshot
} from '../Kitchen34PlayController';

/** Same set the controller builds from STORY31_MOVING_STATION_IDS (board bank members). */
const STORY31_BANK_IDS: ReadonlySet<string> = new Set(STORY31_MOVING_STATION_IDS);

/** Same fixed simulation step as the app / existing tests (stepTicks uses 0.25 s per tick). */
const FIXED_DT_SEC = 0.25;
/** Safety cap: longest Story 3 round is 250 s → 1000 steps. */
const MAX_STEPS = 2000;

interface RoomBoundsXZ {
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
}

function xz(b: RoomBoundsXZ): RoomBoundsXZ {
  return { minX: b.minX, maxX: b.maxX, minZ: b.minZ, maxZ: b.maxZ };
}

type StoryKey =
  | 'story11' | 'story12' | 'story13' | 'story14' | 'story15'
  | 'story21' | 'story22' | 'story23' | 'story24' | 'story25' | 'story26'
  | 'story31' | 'story32' | 'story33' | 'story34' | 'story35' | 'story36'
  | 'story41';

const ALL_STORY_KEYS: readonly StoryKey[] = [
  'story11', 'story12', 'story13', 'story14', 'story15',
  'story21', 'story22', 'story23', 'story24', 'story25', 'story26',
  'story31', 'story32', 'story33', 'story34', 'story35', 'story36',
  'story41'
];

interface CourseCase {
  readonly courseId: Kitchen34CoursePresetId;
  readonly snapshotKey: StoryKey;
  readonly bounds: RoomBoundsXZ;
  readonly stations: (snap: Kitchen34PlaySnapshot) => readonly Kitchen34StationPlacement[];
}

function required<T>(value: T | null | undefined, label: string): T {
  expect(value, `${label} 스냅샷 존재`).not.toBeNull();
  expect(value, `${label} 스냅샷 존재`).not.toBeUndefined();
  return value as T;
}

const COURSES: readonly CourseCase[] = [
  {
    courseId: 'course_story_3_1_castle_pizza',
    snapshotKey: 'story31',
    bounds: xz(STORY31_VIEW_BOUNDS_DEV),
    // Fixed stations + the sliding board bank at its current offset (controller: bank?.getOffsetX() ?? 0).
    stations: (snap) =>
      story31StationsWithBank(
        STORY31_ACTIVE_STATIONS,
        STORY31_BANK_IDS,
        required(snap.story31, '3-1').boardBank?.offsetX ?? 0
      )
  },
  {
    courseId: 'course_story_3_2_castle_portal_burger',
    snapshotKey: 'story32',
    bounds: xz(STORY32_VIEW_BOUNDS_DEV),
    stations: () => STORY32_STATIONS
  },
  {
    courseId: 'course_story_3_3_castle_orbit_pizza',
    snapshotKey: 'story33',
    bounds: xz(STORY33_VIEW_BOUNDS_DEV),
    // Orbit ingredient stations at the current orbit (controller falls back to the t=0 orbit).
    stations: (snap) =>
      story33StationsWithOrbit(STORY33_STATIONS, required(snap.story33, '3-3').orbit ?? getStory33OrbitSnapshot(0))
  },
  {
    courseId: 'course_story_3_4_castle_portal_burger',
    snapshotKey: 'story34',
    bounds: xz(STORY34_VIEW_BOUNDS_DEV),
    stations: () => STORY34_STATIONS
  },
  {
    courseId: 'course_story_3_5_river_raft_fried',
    snapshotKey: 'story35',
    bounds: xz(STORY35_VIEW_BOUNDS_DEV),
    stations: (snap) => getStory35RaftStationPoses(required(snap.story35, '3-5').motion)
  },
  {
    courseId: 'course_story_3_6_mine_kitchen',
    snapshotKey: 'story36',
    bounds: xz(STORY36_VIEW_BOUNDS_DEV),
    stations: (snap) => getStory36RaftStationPoses(required(snap.story36, '3-6').motion)
  }
];

function storyActive(snap: Kitchen34PlaySnapshot, key: StoryKey): boolean {
  return snap[key]?.active === true;
}

function expectStationsValid(label: string, stations: readonly Kitchen34StationPlacement[], bounds: RoomBoundsXZ): void {
  expect(stations.length, `[${label}] 작업대 1개 이상`).toBeGreaterThan(0);
  const ids = stations.map((s) => s.stationId);
  const dupes = ids.filter((id, i) => ids.indexOf(id) !== i);
  expect(dupes, `[${label}] 스테이션 ID 중복 없음`).toEqual([]);
  for (const s of stations) {
    const [x, y, z] = s.workPoint;
    expect([x, y, z].every(Number.isFinite), `[${label}] ${s.stationId} workPoint 유한값`).toBe(true);
    expect(
      x >= bounds.minX && x <= bounds.maxX && z >= bounds.minZ && z <= bounds.maxZ,
      `[${label}] ${s.stationId} workPoint (${x}, ${z}) 코스 안 [${bounds.minX}..${bounds.maxX}] × [${bounds.minZ}..${bounds.maxZ}]`
    ).toBe(true);
  }
}

describe('Story 3-1 ~ 3-6 kitchen34 courses', () => {
  it('selects each course, validates its stations, plays a round to ENDED and switches cleanly', () => {
    const controller = new Kitchen34PlayController();
    try {
      for (const course of COURSES) {
        const label = course.courseId;

        // Course selection (also the switch away from the previous, already ENDED course).
        expect(() => controller.selectCoursePreset(course.courseId), `[${label}] 코스 선택 예외 없음`).not.toThrow();
        const snap = controller.getSnapshot();
        expect(snap.activeCourseId, `[${label}] 활성 코스`).toBe(course.courseId);
        expect(storyActive(snap, course.snapshotKey), `[${label}] 코스 런타임 활성`).toBe(true);
        // No leak from other courses: only this course's Story runtime is active.
        for (const key of ALL_STORY_KEYS) {
          if (key === course.snapshotKey) continue;
          expect(storyActive(snap, key), `[${label}] 다른 코스 ${key} 비활성`).toBe(false);
        }

        // Stations: count, unique IDs, finite workPoint inside the course bounds.
        expectStationsValid(label, course.stations(snap), course.bounds);

        // Round: start, run the clock out with the app's step order (round first, then simulation).
        const round = createKitchenCampaignRound(course.courseId);
        expect(round, `[${label}] 캠페인 라운드 구성`).not.toBeNull();
        expect(round!.start(), `[${label}] 라운드 시작`).toBe(true);
        expect(round!.getSnapshot().phase, `[${label}] 진행 중`).toBe('PLAYING');
        const spawn = controller.getCourseSpawnPose(Kitchen34PlayController.CHEF_IDS[0]);
        const chefX = spawn?.x ?? 0;
        const chefZ = spawn?.z ?? 0;
        let steps = 0;
        while (round!.getSnapshot().phase !== 'ENDED' && steps < MAX_STEPS) {
          const simDt = round!.advance(FIXED_DT_SEC);
          expect(() => controller.tick(simDt, chefX, chefZ, 0), `[${label}] ${steps}번째 tick 예외 없음`).not.toThrow();
          round!.captureSimulation(controller.getSimulation());
          steps += 1;
        }
        const ended = round!.getSnapshot();
        if (ended.remainingSeconds === ended.durationSeconds) {
          // Story 3-1 starts its clock on the first serve (`startTimerOnFirstServe`), and this test
          // never serves, so the round stays PLAYING with a frozen clock. Assert exactly that
          // instead of pretending it ended.
          expect(ended.phase, `[${label}] 첫 서빙 전 시계 정지 → PLAYING 유지`).toBe('PLAYING');
          expect(steps, `[${label}] 상한까지 진행`).toBe(MAX_STEPS);
        } else {
          expect(ended.phase, `[${label}] ${steps}스텝 후 ENDED`).toBe('ENDED');
          expect(ended.remainingSeconds, `[${label}] 남은 시간 0`).toBe(0);
          expect(steps, `[${label}] 라운드 길이만큼 진행`).toBe(Math.ceil(ended.durationSeconds / FIXED_DT_SEC));
        }

        // Moving stations (board bank, orbit, rafts) stay inside after the round's motion.
        expectStationsValid(`${label}:after`, course.stations(controller.getSnapshot()), course.bounds);
      }

      // Back from the last course (3-6) to the first (3-1): no exception, no leftover 3-6 runtime.
      const first = COURSES[0];
      expect(() => controller.selectCoursePreset(first.courseId), '[복귀] 3-1 재선택 예외 없음').not.toThrow();
      const back = controller.getSnapshot();
      expect(back.activeCourseId, '[복귀] 활성 코스').toBe(first.courseId);
      expect(storyActive(back, first.snapshotKey), '[복귀] 3-1 활성').toBe(true);
      expect(storyActive(back, 'story36'), '[복귀] 3-6 비활성').toBe(false);
    } finally {
      controller.dispose();
    }
  });
});
