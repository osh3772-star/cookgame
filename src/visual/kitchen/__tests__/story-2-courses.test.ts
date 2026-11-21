// Story 2-1 ~ 2-6 kitchen34 course regression (campaign links `?mode=kitchen34&course=...`).
// Same structure as `story-1-courses.test.ts`: for each course select it, check its interactive
// stations (count, unique IDs, finite workPoint inside the course bounds from the level constants),
// run a campaign round to ENDED with the app's fixed 0.25 s step (round.advance → controller.tick),
// then switch to the next course; finally switch from the last course back to the first.
//
// Bounds: each level's `STORY2x_VIEW_BOUNDS_DEV` (the course room / framing box, x and z). The
// `MOVEMENT_BOUNDS` are the chefs' walkable floor; wall counters and deck edges sit beyond it by
// design, so the room box is the "inside the course" check for station work points.
//
// Station lists are the ones Kitchen34PlayController uses for findNearestStation / interactAt on
// each course; moving ones are materialised from the course snapshot's current motion values.
//
// Node environment (no `document`): the controller is created without asset libraries.
import { describe, expect, it } from 'vitest';
import { createKitchenCampaignRound } from '../../campaign/KitchenCampaignRound';
import { story21CourseInteractiveStationsAt } from '../../levels/Story21KitchenCourse';
import { STORY21_VIEW_BOUNDS_DEV } from '../../levels/Story21KitchenLayout';
import { story22CourseInteractiveStationsAt } from '../../levels/Story22KitchenCourse';
import { STORY22_VIEW_BOUNDS_DEV } from '../../levels/Story22KitchenLayout';
import { story23CourseInteractiveStationsAt } from '../../levels/Story23KitchenCourse';
import { STORY23_VIEW_BOUNDS_DEV } from '../../levels/Story23KitchenLayout';
import { STORY24_STATIONS } from '../../levels/Story24KitchenCourse';
import { STORY24_VIEW_BOUNDS_DEV } from '../../levels/Story24KitchenLayout';
import { STORY25_STATIONS } from '../../levels/Story25KitchenCourse';
import { STORY25_VIEW_BOUNDS_DEV } from '../../levels/Story25KitchenLayout';
import { story25OnStageCartCellsAt } from '../../levels/Story25RailCart';
import { story26StationsAt } from '../../levels/Story26FloorGeometry';
import { STORY26_VIEW_BOUNDS_DEV } from '../../levels/Story26KitchenLayout';
import type { Kitchen34StationPlacement } from '../Kitchen34InteractiveScene';
import {
  Kitchen34PlayController,
  type Kitchen34CoursePresetId,
  type Kitchen34PlaySnapshot
} from '../Kitchen34PlayController';

/** Same fixed simulation step as the app / existing tests (stepTicks uses 0.25 s per tick). */
const FIXED_DT_SEC = 0.25;
/** Safety cap: longest Story 2 round is 240 s → 960 steps. */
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
    courseId: 'course_story_2_1_river_fry',
    snapshotKey: 'story21',
    bounds: xz(STORY21_VIEW_BOUNDS_DEV),
    // Fixed cook raft + moving prep raft at its current pose.
    stations: (snap) => story21CourseInteractiveStationsAt(required(snap.story21, '2-1').motion.prepPose)
  },
  {
    courseId: 'course_story_2_2_sky_pasta',
    snapshotKey: 'story22',
    bounds: xz(STORY22_VIEW_BOUNDS_DEV),
    stations: (snap) => story22CourseInteractiveStationsAt(required(snap.story22, '2-2').motion.deckPoses)
  },
  {
    courseId: 'course_story_2_3_shuttle_pasta',
    snapshotKey: 'story23',
    bounds: xz(STORY23_VIEW_BOUNDS_DEV),
    stations: (snap) => story23CourseInteractiveStationsAt(required(snap.story23, '2-3').motion.shuttleX.value)
  },
  {
    courseId: 'course_story_2_4_mine_burrito',
    snapshotKey: 'story24',
    bounds: xz(STORY24_VIEW_BOUNDS_DEV),
    stations: () => STORY24_STATIONS
  },
  {
    courseId: 'course_story_2_5_mine_burrito',
    snapshotKey: 'story25',
    bounds: xz(STORY25_VIEW_BOUNDS_DEV),
    // Fixed stations + the rail cart cells currently on stage.
    stations: (snap) => [
      ...STORY25_STATIONS,
      ...story25OnStageCartCellsAt(required(snap.story25, '2-5').railCart?.trainOffsetX ?? 0)
    ]
  },
  {
    courseId: 'course_story_2_6_mine_burger',
    snapshotKey: 'story26',
    bounds: xz(STORY26_VIEW_BOUNDS_DEV),
    stations: (snap) => story26StationsAt(required(snap.story26, '2-6').turntable.yawRadians)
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

describe('Story 2-1 ~ 2-6 kitchen34 courses', () => {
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
          // Story 2-6 starts its clock on the first serve (`startTimerOnFirstServe`), and this test
          // never serves, so the round stays PLAYING with a frozen clock. Assert exactly that
          // instead of pretending it ended.
          expect(ended.phase, `[${label}] 첫 서빙 전 시계 정지 → PLAYING 유지`).toBe('PLAYING');
          expect(steps, `[${label}] 상한까지 진행`).toBe(MAX_STEPS);
        } else {
          expect(ended.phase, `[${label}] ${steps}스텝 후 ENDED`).toBe('ENDED');
          expect(ended.remainingSeconds, `[${label}] 남은 시간 0`).toBe(0);
          expect(steps, `[${label}] 라운드 길이만큼 진행`).toBe(Math.ceil(ended.durationSeconds / FIXED_DT_SEC));
        }

        // Moving stations (rafts, decks, shuttle, cart, turntable) stay inside after the round's motion.
        expectStationsValid(`${label}:after`, course.stations(controller.getSnapshot()), course.bounds);
      }

      // Back from the last course (2-6) to the first (2-1): no exception, no leftover 2-6 runtime.
      const first = COURSES[0];
      expect(() => controller.selectCoursePreset(first.courseId), '[복귀] 2-1 재선택 예외 없음').not.toThrow();
      const back = controller.getSnapshot();
      expect(back.activeCourseId, '[복귀] 활성 코스').toBe(first.courseId);
      expect(storyActive(back, first.snapshotKey), '[복귀] 2-1 활성').toBe(true);
      expect(storyActive(back, 'story26'), '[복귀] 2-6 비활성').toBe(false);
    } finally {
      controller.dispose();
    }
  });
});
