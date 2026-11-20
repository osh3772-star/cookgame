// Story 4-1 ~ 4-6 kitchen34 course regression (campaign links `?mode=kitchen34&course=...`).
// Same structure as `story-3-courses.test.ts`: for each course select it, check its interactive
// stations (count, unique IDs, finite workPoint inside the course bounds from the level constants),
// run a campaign round with the app's fixed 0.25 s step (round.advance -> controller.tick), then
// switch to the next course; finally switch from the last course back to the first.
//
// Bounds: each level's `STORY4x_VIEW_BOUNDS_DEV` (course room / framing box, x and z), as in the
// Story 2 / 3 tests (movement bounds are the walkable floor; wall counters sit beyond it by design).
//
// "Only this course is active": 4-1 has its own snapshot (`story41`); 4-2 runs the raft runtime
// (`isStory42CourseActive()`), and 4-3 ~ 4-6 run the world4 course table (`getWorld4CourseKey()`),
// so each course is checked against all three signals plus every other Story 1-3 snapshot.
//
// Station lists are the ones Kitchen34PlayController uses for findNearestStation / interactAt:
// 4-1 STORY41_STATIONS_DEV, 4-2 the raft runtime stations at the live raft offsets, 4-3 / 4-5 / 4-6
// the world4 spec stations, 4-4 the spec stations shifted by the live sliding bank offsets.
//
// No Story 4 round uses `startTimerOnFirstServe` (only 2-6 and 3-1 do in KitchenCampaignRound.ts);
// the frozen-clock branch is kept from the shared structure and is not expected to run here.
//
// Node environment (no `document`): the controller is created without asset libraries.
import { describe, expect, it } from 'vitest';
import { createKitchenCampaignRound } from '../../campaign/KitchenCampaignRound';
import { STORY41_STATIONS_DEV } from '../../levels/Story41KitchenCourse';
import { STORY41_VIEW_BOUNDS_DEV } from '../../levels/Story41KitchenLayout';
import { story42CourseStationsAt } from '../../levels/Story42KitchenCourse';
import { STORY42_VIEW_BOUNDS_DEV } from '../../levels/Story42KitchenLayout';
import { STORY43_STATIONS } from '../../levels/Story43KitchenCourse';
import { STORY43_VIEW_BOUNDS_DEV } from '../../levels/Story43KitchenLayout';
import { STORY44_STATIONS_DEV } from '../../levels/Story44KitchenCourse';
import { STORY44_SLIDING_BANK_INITIAL_OFFSETS_DEV, STORY44_VIEW_BOUNDS_DEV } from '../../levels/Story44KitchenLayout';
import { story44StationsWithSlidingBanks } from '../../levels/Story44SlidingCounters';
import { STORY45_STATIONS_DEV } from '../../levels/Story45KitchenCourse';
import { STORY45_VIEW_BOUNDS_DEV } from '../../levels/Story45KitchenLayout';
import { STORY46_STATIONS_DEV } from '../../levels/Story46KitchenCourse';
import { STORY46_VIEW_BOUNDS_DEV } from '../../levels/Story46KitchenLayout';
import type { Kitchen34StationPlacement } from '../Kitchen34InteractiveScene';
import {
  Kitchen34PlayController,
  type Kitchen34CoursePresetId,
  type Kitchen34PlaySnapshot,
  type World4CourseKey
} from '../Kitchen34PlayController';

/** Same fixed simulation step as the app / existing tests (stepTicks uses 0.25 s per tick). */
const FIXED_DT_SEC = 0.25;
/** Safety cap (the frozen-clock branch runs to it); every Story 4 round ends well before it. */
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
  /** Which runtime signal marks this course active. */
  readonly runtime: 'story41' | 'story42' | World4CourseKey;
  readonly bounds: RoomBoundsXZ;
  readonly stations: (controller: Kitchen34PlayController) => readonly Kitchen34StationPlacement[];
}

function required<T>(value: T | null | undefined, label: string): T {
  expect(value, `${label} 스냅샷 존재`).not.toBeNull();
  expect(value, `${label} 스냅샷 존재`).not.toBeUndefined();
  return value as T;
}

const COURSES: readonly CourseCase[] = [
  {
    courseId: 'course_story_4_1_traffic_sushi',
    runtime: 'story41',
    bounds: xz(STORY41_VIEW_BOUNDS_DEV),
    stations: () => STORY41_STATIONS_DEV
  },
  {
    courseId: 'course_story_4_2_raft_kitchen',
    runtime: 'story42',
    bounds: xz(STORY42_VIEW_BOUNDS_DEV),
    // Raft runtime activeStations() == story42CourseStationsAt(live offsets).
    stations: (controller) => story42CourseStationsAt(required(controller.getStory42MotionSnapshot(), '4-2').offsets)
  },
  {
    courseId: 'course_story_4_3_conveyor_burger',
    runtime: 'story43',
    bounds: xz(STORY43_VIEW_BOUNDS_DEV),
    stations: () => STORY43_STATIONS
  },
  {
    courseId: 'course_story_4_4_temple_fry',
    runtime: 'story44',
    bounds: xz(STORY44_VIEW_BOUNDS_DEV),
    // Sliding bank counters at the live bank offsets (initial offsets if the runtime reports none).
    stations: (controller) =>
      story44StationsWithSlidingBanks(
        STORY44_STATIONS_DEV,
        required(controller.getWorld4Snapshot(), '4-4').bankOffsetsZ ?? STORY44_SLIDING_BANK_INITIAL_OFFSETS_DEV
      )
  },
  {
    courseId: 'course_story_4_5_sushi_kitchen',
    runtime: 'story45',
    bounds: xz(STORY45_VIEW_BOUNDS_DEV),
    stations: () => STORY45_STATIONS_DEV
  },
  {
    courseId: 'course_story_4_6_mine_burger',
    runtime: 'story46',
    bounds: xz(STORY46_VIEW_BOUNDS_DEV),
    stations: () => STORY46_STATIONS_DEV
  }
];

function storyActive(snap: Kitchen34PlaySnapshot, key: StoryKey): boolean {
  return snap[key]?.active === true;
}

/** Every runtime signal: exactly the course's own is on, every other Story 1-4 runtime is off. */
function expectOnlyCourseActive(
  controller: Kitchen34PlayController,
  snap: Kitchen34PlaySnapshot,
  course: CourseCase,
  label: string
): void {
  for (const key of ALL_STORY_KEYS) {
    expect(storyActive(snap, key), `[${label}] 스냅샷 ${key}`).toBe(course.runtime === key);
  }
  expect(controller.isStory42CourseActive(), `[${label}] 4-2 뗏목 런타임`).toBe(course.runtime === 'story42');
  const expectedWorld4 = course.runtime === 'story41' || course.runtime === 'story42' ? null : course.runtime;
  expect(controller.getWorld4CourseKey(), `[${label}] world4 코스 키`).toBe(expectedWorld4);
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

describe('Story 4-1 ~ 4-6 kitchen34 courses', () => {
  it('selects each course, validates its stations, plays a round and switches cleanly', () => {
    const controller = new Kitchen34PlayController();
    try {
      for (const course of COURSES) {
        const label = course.courseId;

        // Course selection (also the switch away from the previous, already finished course).
        expect(() => controller.selectCoursePreset(course.courseId), `[${label}] 코스 선택 예외 없음`).not.toThrow();
        const snap = controller.getSnapshot();
        expect(snap.activeCourseId, `[${label}] 활성 코스`).toBe(course.courseId);
        // No leak from other courses: only this course's runtime is active.
        expectOnlyCourseActive(controller, snap, course, label);

        // Stations: count, unique IDs, finite workPoint inside the course bounds.
        expectStationsValid(label, course.stations(controller), course.bounds);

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
          // A course whose clock starts on the first serve (`startTimerOnFirstServe`; none in Story 4):
          // this test never serves, so the round stays PLAYING with a frozen clock.
          expect(ended.phase, `[${label}] 첫 서빙 전 시계 정지 → PLAYING 유지`).toBe('PLAYING');
          expect(steps, `[${label}] 상한까지 진행`).toBe(MAX_STEPS);
        } else {
          expect(ended.phase, `[${label}] ${steps}스텝 후 ENDED`).toBe('ENDED');
          expect(ended.remainingSeconds, `[${label}] 남은 시간 0`).toBe(0);
          expect(steps, `[${label}] 라운드 길이만큼 진행`).toBe(Math.ceil(ended.durationSeconds / FIXED_DT_SEC));
        }

        // Moving stations (4-2 rafts, 4-4 sliding banks) stay inside after the round's motion.
        expectStationsValid(`${label}:after`, course.stations(controller), course.bounds);
      }

      // Back from the last course (4-6) to the first (4-1): no exception, no leftover 4-6 runtime.
      const first = COURSES[0];
      expect(() => controller.selectCoursePreset(first.courseId), '[복귀] 4-1 재선택 예외 없음').not.toThrow();
      const back = controller.getSnapshot();
      expect(back.activeCourseId, '[복귀] 활성 코스').toBe(first.courseId);
      expectOnlyCourseActive(controller, back, first, '복귀');
    } finally {
      controller.dispose();
    }
  });
});
