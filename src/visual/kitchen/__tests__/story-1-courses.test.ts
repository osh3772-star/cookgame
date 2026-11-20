// Story 1-1 ~ 1-5 kitchen34 course regression (campaign links `?mode=kitchen34&course=...`).
// For each course: select it, check its interactive stations (count, unique IDs, workPoint inside the
// course room bounds from the level constants), run a campaign round to ENDED with the same fixed
// 0.25 s step the app uses (round.advance → controller.tick), then switch to the next course.
//
// Story 1-6 is NOT a kitchen34 course: the campaign launches it as the Story16 engine
// (`fixtures/web/story-1-6/` without `mode=kitchen34`) and Kitchen34CoursePresetId has no 1-6 id,
// so it is covered by `src/visual/story16/__tests__/` instead.
//
// Node environment (no `document`): the controller is created without asset libraries.
import { describe, expect, it } from 'vitest';
import { createKitchenCampaignRound } from '../../campaign/KitchenCampaignRound';
import { STORY11_INTERACTIVE_STATIONS, STORY11_ROOM_BOUNDS_DEV } from '../../levels/Story11KitchenCourse';
import { STORY12_INTERACTIVE_STATIONS, STORY12_ROOM_BOUNDS_DEV } from '../../levels/Story12KitchenCourse';
import { STORY13_INTERACTIVE_STATIONS, STORY13_ROOM_BOUNDS_DEV } from '../../levels/Story13KitchenCourse';
import { STORY14_INTERACTIVE_STATIONS } from '../../levels/Story14KitchenCourse';
import { STORY14_ROOM_BOUNDS_DEV } from '../../levels/Story14KitchenLayout';
import {
  STORY15_MAIN_DECK_BOUNDS,
  STORY15_SERVING_DECK_BOUNDS,
  story15CourseInteractiveStationsAt
} from '../../levels/Story15KitchenCourse';
import type { Kitchen34StationPlacement } from '../Kitchen34InteractiveScene';
import {
  Kitchen34PlayController,
  type Kitchen34CoursePresetId,
  type Kitchen34PlaySnapshot
} from '../Kitchen34PlayController';

/** Same fixed simulation step as the app / existing tests (stepTicks uses 0.25 s per tick). */
const FIXED_DT_SEC = 0.25;
/** Safety cap: longest Story 1 round is 210 s → 840 steps. */
const MAX_STEPS = 2000;

interface RoomBoundsXZ {
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
}

function fromHalf(b: { readonly halfX: number; readonly halfZ: number }): RoomBoundsXZ {
  return { minX: -b.halfX, maxX: b.halfX, minZ: -b.halfZ, maxZ: b.halfZ };
}

type StoryKey = 'story11' | 'story12' | 'story13' | 'story14' | 'story15';

interface CourseCase {
  readonly courseId: Kitchen34CoursePresetId;
  readonly snapshotKey: StoryKey;
  readonly bounds: RoomBoundsXZ;
  /** The station list the controller uses for this course (findNearestStation / interact candidates). */
  readonly stations: (snap: Kitchen34PlaySnapshot) => readonly Kitchen34StationPlacement[];
}

const COURSES: readonly CourseCase[] = [
  {
    courseId: 'course_story_1_1_sashimi',
    snapshotKey: 'story11',
    bounds: fromHalf(STORY11_ROOM_BOUNDS_DEV),
    stations: () => STORY11_INTERACTIVE_STATIONS
  },
  {
    courseId: 'course_story_1_2_sushi',
    snapshotKey: 'story12',
    bounds: fromHalf(STORY12_ROOM_BOUNDS_DEV),
    stations: () => STORY12_INTERACTIVE_STATIONS
  },
  {
    courseId: 'course_story_1_3_sushi_wash',
    snapshotKey: 'story13',
    bounds: fromHalf(STORY13_ROOM_BOUNDS_DEV),
    stations: () => STORY13_INTERACTIVE_STATIONS
  },
  {
    courseId: 'course_story_1_4_sushi_conveyors',
    snapshotKey: 'story14',
    bounds: fromHalf(STORY14_ROOM_BOUNDS_DEV),
    stations: () => STORY14_INTERACTIVE_STATIONS
  },
  {
    courseId: 'course_story_1_5_pasta',
    snapshotKey: 'story15',
    // Main deck + moving serving deck side by side (x), both within the main deck's z span.
    bounds: {
      minX: STORY15_MAIN_DECK_BOUNDS.minX,
      maxX: STORY15_SERVING_DECK_BOUNDS.maxX,
      minZ: STORY15_MAIN_DECK_BOUNDS.minZ,
      maxZ: STORY15_MAIN_DECK_BOUNDS.maxZ
    },
    // Moving prep bench / serving deck stations at the current motion values (as the controller does).
    stations: (snap) => {
      const s15 = snap.story15;
      expect(s15, '1-5 스냅샷 존재').not.toBeNull();
      return story15CourseInteractiveStationsAt(s15!.prepBench.value, s15!.servingDeck.value);
    }
  }
];

const ALL_STORY_KEYS: readonly StoryKey[] = ['story11', 'story12', 'story13', 'story14', 'story15'];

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
      `[${label}] ${s.stationId} workPoint (${x}, ${z}) 방 안 [${bounds.minX}..${bounds.maxX}] × [${bounds.minZ}..${bounds.maxZ}]`
    ).toBe(true);
  }
}

describe('Story 1-1 ~ 1-5 kitchen34 courses', () => {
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
        // No leak from the previous course: only this course's Story runtime is active.
        for (const key of ALL_STORY_KEYS) {
          if (key === course.snapshotKey) continue;
          expect(storyActive(snap, key), `[${label}] 이전 코스 ${key} 비활성`).toBe(false);
        }

        // Stations: count, unique IDs, workPoint inside the room.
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
        expect(ended.phase, `[${label}] ${steps}스텝 후 ENDED`).toBe('ENDED');
        expect(ended.remainingSeconds, `[${label}] 남은 시간 0`).toBe(0);
        expect(steps, `[${label}] 라운드 길이만큼 진행`).toBe(Math.ceil(ended.durationSeconds / FIXED_DT_SEC));

        // Moving stations (1-5) must stay inside the room after the round's motion, too.
        expectStationsValid(`${label}:after`, course.stations(controller.getSnapshot()), course.bounds);
      }

      // Back from the last course (1-5) to the first: no leftover runtime from 1-5.
      expect(() => controller.selectCoursePreset('course_story_1_1_sashimi'), '[복귀] 1-1 재선택 예외 없음').not.toThrow();
      const back = controller.getSnapshot();
      expect(back.activeCourseId, '[복귀] 활성 코스').toBe('course_story_1_1_sashimi');
      expect(storyActive(back, 'story11'), '[복귀] 1-1 활성').toBe(true);
      expect(storyActive(back, 'story15'), '[복귀] 1-5 비활성').toBe(false);
    } finally {
      controller.dispose();
    }
  });
});
