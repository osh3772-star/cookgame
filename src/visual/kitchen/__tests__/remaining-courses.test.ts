// Remaining kitchen34 course regression: every Kitchen34CoursePresetId NOT covered by
// `story-1/2/3/4-courses.test.ts` (base free-play courses, DLC courses, Surf 3-4, Hangry Horde 1-1,
// Story 5-1 / 5-2). Same checks as those files where they apply: selection without exceptions,
// activeCourseId, station list (>= 1, unique stationId, finite workPoint), campaign round, and a
// switch from the last course back to the first.
//
// Station lists are the sources Kitchen34PlayController.findNearestStation uses for each course:
// - base / DLC non-custom-layout courses: KITCHEN34_INTERACTIVE_STATIONS (main candidates) plus
//   the DLC approach-pocket stations, i.e. KITCHEN34_ALL_INTERACTIVE_STATIONS (+ campfire stations);
// - rotating island: islandCourseStationsAt(snapshot.rotatingIsland.angleRadians);
// - Kevin shuttle: the full course list shuttleCourseInteractiveStationsAt(snapshot.shuttle.z)
//   (the controller then narrows it to what the chef can reach from where they stand);
// - Surf 3-4: surf34StationsForPhase(phase, phaseSeconds) — the phase-1 belt intakes come from the
//   runtime's private belt state and cannot be rebuilt from public data (not checked here);
// - Hangry Horde 1-1: HANGRY_HORDE11_STATIONS;
// - Story 5-1: STORY51_FIXED_STATIONS_DEV + raft-local stations shifted by the live raft offsetX;
// - Story 5-2: STORY52_STATIONS_DEV.
// Course bounds are not asserted here (the brief only asks for finite work points on these courses).
//
// Rounds: createKitchenCampaignRound returns a round only for Surf 3-4, Hangry Horde 1-1, 5-1 and
// 5-2 (KitchenCampaignRound.ts); for every other course here it returns null ("라운드 없음"), which
// is asserted. Rounds are started and advanced 10 s with the app's fixed 0.25 s step to keep each
// test short (none of these four starts its clock on the first serve).
//
// Node environment (no `document`): the controller is created without asset libraries.
import { describe, expect, it } from 'vitest';
import { createKitchenCampaignRound } from '../../campaign/KitchenCampaignRound';
import { HANGRY_HORDE11_STATIONS } from '../../levels/HangryHorde11KitchenCourse';
import { islandCourseStationsAt } from '../../levels/RotatingIslandCourse';
import { shuttleCourseInteractiveStationsAt } from '../../levels/ShuttleKitchenCourse';
import { STORY51_FIXED_STATIONS_DEV, STORY51_RAFT_STATIONS_LOCAL_DEV } from '../../levels/Story51KitchenCourse';
import { STORY51_COURSE_ID } from '../../levels/Story51KitchenLayout';
import { STORY52_STATIONS_DEV } from '../../levels/Story52KitchenCourse';
import { STORY52_COURSE_ID } from '../../levels/Story52KitchenLayout';
import { surf34StationsForPhase } from '../../levels/SurfStory34WaveKitchen';
import {
  KITCHEN34_ALL_INTERACTIVE_STATIONS,
  KITCHEN34_CAMPFIRE_STATIONS,
  type Kitchen34StationPlacement
} from '../Kitchen34InteractiveScene';
import {
  Kitchen34PlayController,
  type Kitchen34CoursePresetId,
  type Kitchen34PlaySnapshot
} from '../Kitchen34PlayController';

const FIXED_DT_SEC = 0.25;
/** Each round is advanced this long (keeps every test well under 2 s). */
const ROUND_PROBE_SECONDS = 10;

interface CourseCase {
  readonly courseId: Kitchen34CoursePresetId;
  /** Whether KitchenCampaignRound.ts defines a round for this course. */
  readonly hasRound: boolean;
  readonly stations: (controller: Kitchen34PlayController, snap: Kitchen34PlaySnapshot) => readonly Kitchen34StationPlacement[];
}

function required<T>(value: T | null | undefined, label: string): T {
  expect(value, `${label} 스냅샷 존재`).not.toBeNull();
  expect(value, `${label} 스냅샷 존재`).not.toBeUndefined();
  return value as T;
}

const baseStations = (): readonly Kitchen34StationPlacement[] => KITCHEN34_ALL_INTERACTIVE_STATIONS;

/** Base free-play + DLC courses (no campaign round). */
const FREE_AND_DLC_COURSES: readonly CourseCase[] = [
  { courseId: 'course_sashimi_sushi_steam', hasRound: false, stations: baseStations },
  { courseId: 'course_salad_burger_fried', hasRound: false, stations: baseStations },
  { courseId: 'course_pasta_burrito_pizza', hasRound: false, stations: baseStations },
  { courseId: 'course_dumpling_pancake_cake', hasRound: false, stations: baseStations },
  { courseId: 'course_all_34_freeplay', hasRound: false, stations: baseStations },
  { courseId: 'course_dlc_blender_smoothie', hasRound: false, stations: baseStations },
  { courseId: 'course_dlc_grill_skewer', hasRound: false, stations: baseStations },
  { courseId: 'course_dlc_carnival_hotdog_drink', hasRound: false, stations: baseStations },
  { courseId: 'course_dlc_summer_float', hasRound: false, stations: baseStations },
  {
    courseId: 'course_dlc_campfire_smores',
    hasRound: false,
    stations: () => [...KITCHEN34_ALL_INTERACTIVE_STATIONS, ...KITCHEN34_CAMPFIRE_STATIONS]
  },
  {
    courseId: 'course_dlc_rotating_pancakes',
    hasRound: false,
    stations: (_c, snap) => islandCourseStationsAt(required(snap.rotatingIsland, '회전 섬').angleRadians)
  },
  {
    courseId: 'course_dlc_kevin_shuttle',
    hasRound: false,
    stations: (_c, snap) => shuttleCourseInteractiveStationsAt(required(snap.shuttle, '셔틀').z)
  }
];

/** Courses with a campaign round: Surf 3-4, Hangry Horde 1-1, Story 5-1, Story 5-2. */
const ROUND_COURSES: readonly CourseCase[] = [
  {
    courseId: 'course_surf_3_4_wave_beach',
    hasRound: true,
    stations: (controller) => {
      const wave = required(controller.getSurf34Snapshot(), '서프 3-4');
      return surf34StationsForPhase(wave.phase, wave.phaseSeconds);
    }
  },
  { courseId: 'course_dlc_hangry_horde_1_1_soup', hasRound: true, stations: () => HANGRY_HORDE11_STATIONS },
  {
    courseId: STORY51_COURSE_ID,
    hasRound: true,
    // Raft runtime activeStations(): raft-local stations shifted along x by the live offset.
    stations: (controller) => {
      const dx = required(required(controller.getWorld4Snapshot(), '5-1').story51Raft, '5-1 뗏목').offsetX;
      return [
        ...STORY51_FIXED_STATIONS_DEV,
        ...STORY51_RAFT_STATIONS_LOCAL_DEV.map((s) => ({
          ...s,
          workPoint: [s.workPoint[0] + dx, s.workPoint[1], s.workPoint[2]] as Kitchen34StationPlacement['workPoint']
        }))
      ];
    }
  },
  { courseId: STORY52_COURSE_ID, hasRound: true, stations: () => STORY52_STATIONS_DEV }
];

function expectStationsValid(label: string, stations: readonly Pick<Kitchen34StationPlacement, 'stationId' | 'workPoint'>[]): void {
  expect(stations.length, `[${label}] 작업대 1개 이상`).toBeGreaterThan(0);
  const ids = stations.map((s) => s.stationId);
  const dupes = ids.filter((id, i) => ids.indexOf(id) !== i);
  expect(dupes, `[${label}] 스테이션 ID 중복 없음`).toEqual([]);
  for (const s of stations) {
    expect(s.workPoint.every(Number.isFinite), `[${label}] ${s.stationId} workPoint 유한값`).toBe(true);
  }
}

function runCourses(courses: readonly CourseCase[]): void {
  const controller = new Kitchen34PlayController();
  try {
    for (const course of courses) {
      const label = course.courseId;
      expect(() => controller.selectCoursePreset(course.courseId), `[${label}] 코스 선택 예외 없음`).not.toThrow();
      const snap = controller.getSnapshot();
      expect(snap.activeCourseId, `[${label}] 활성 코스`).toBe(course.courseId);

      expectStationsValid(label, course.stations(controller, snap));

      const round = createKitchenCampaignRound(course.courseId);
      if (!course.hasRound) {
        expect(round, `[${label}] 라운드 없음`).toBeNull();
        continue;
      }
      expect(round, `[${label}] 캠페인 라운드 구성`).not.toBeNull();
      expect(round!.start(), `[${label}] 라운드 시작`).toBe(true);
      const spawn = controller.getCourseSpawnPose(Kitchen34PlayController.CHEF_IDS[0]);
      const chefX = spawn?.x ?? 0;
      const chefZ = spawn?.z ?? 0;
      const steps = Math.round(ROUND_PROBE_SECONDS / FIXED_DT_SEC);
      for (let i = 0; i < steps; i++) {
        const simDt = round!.advance(FIXED_DT_SEC);
        expect(() => controller.tick(simDt, chefX, chefZ, 0), `[${label}] ${i}번째 tick 예외 없음`).not.toThrow();
        round!.captureSimulation(controller.getSimulation());
      }
      const probe = round!.getSnapshot();
      expect(probe.phase, `[${label}] ${ROUND_PROBE_SECONDS}초 후 진행 중`).toBe('PLAYING');
      expect(probe.remainingSeconds, `[${label}] 남은 시간 ${ROUND_PROBE_SECONDS}초 감소`).toBeCloseTo(
        probe.durationSeconds - ROUND_PROBE_SECONDS,
        6
      );
      // Moving stations (5-1 raft, surf phases) are still valid after the motion.
      expectStationsValid(`${label}:after`, course.stations(controller, controller.getSnapshot()));
    }

    // Back from the last course to the first: no exception.
    const first = courses[0];
    expect(() => controller.selectCoursePreset(first.courseId), `[복귀] ${first.courseId} 재선택 예외 없음`).not.toThrow();
    expect(controller.getSnapshot().activeCourseId, '[복귀] 활성 코스').toBe(first.courseId);
  } finally {
    controller.dispose();
  }
}

describe('Remaining kitchen34 courses — free play + DLC (no campaign round)', () => {
  it('selects each course, validates its stations, has no round, and switches back cleanly', () => {
    runCourses(FREE_AND_DLC_COURSES);
  });
});

describe('Remaining kitchen34 courses — Surf 3-4, Hangry Horde 1-1, Story 5-1 / 5-2 (campaign round)', () => {
  it('selects each course, validates its stations, starts and advances its round, and switches back cleanly', () => {
    runCourses(ROUND_COURSES);
  });
});
