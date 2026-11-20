// @vitest-environment node

import { describe, expect, it } from 'vitest';
import { buildBaseCatalog } from '../../kitchen/kitchen-core';
import {
  STORY53_COURSE_ID,
  STORY53_STATIONS_DEV,
  STORY53_RECIPE_IDS,
  isStory53CourseWalkable,
  getStory53CourseSpawnPose,
} from '../Story53KitchenCourse';
import {
  STORY54_COURSE_ID,
  STORY54_STATIONS_DEV,
  STORY54_RECIPE_IDS,
  isStory54CourseWalkable,
  getStory54CourseSpawnPose,
} from '../Story54KitchenCourse';
import {
  STORY55_COURSE_ID,
  STORY55_STATIONS_DEV,
  STORY55_RECIPE_IDS,
  isStory55CourseWalkable,
  getStory55CourseSpawnPose,
} from '../Story55KitchenCourse';
import {
  STORY56_COURSE_ID,
  STORY56_STATIONS_DEV,
  STORY56_RECIPE_IDS,
  isStory56CourseWalkable,
  getStory56CourseSpawnPose,
} from '../Story56KitchenCourse';
import {
  STORY61_COURSE_ID,
  STORY61_STATIONS_DEV,
  STORY61_RECIPE_IDS,
  isStory61CourseWalkable,
  getStory61CourseSpawnPose,
} from '../Story61KitchenCourse';
import {
  STORY62_COURSE_ID,
  STORY62_STATIONS_DEV,
  STORY62_RECIPE_IDS,
  isStory62CourseWalkable,
  getStory62CourseSpawnPose,
} from '../Story62KitchenCourse';
import {
  STORY63_COURSE_ID,
  STORY63_STATIONS_DEV,
  STORY63_RECIPE_IDS,
  isStory63CourseWalkable,
  getStory63CourseSpawnPose,
} from '../Story63KitchenCourse';
import {
  STORY64_COURSE_ID,
  STORY64_STATIONS_DEV,
  STORY64_RECIPE_IDS,
  isStory64CourseWalkable,
  getStory64CourseSpawnPose,
} from '../Story64KitchenCourse';
import {
  STORY65_COURSE_ID,
  STORY65_STATIONS_DEV,
  STORY65_RECIPE_IDS,
  isStory65CourseWalkable,
  getStory65CourseSpawnPose,
} from '../Story65KitchenCourse';
import {
  STORY66_COURSE_ID,
  STORY66_STATIONS_DEV,
  STORY66_RECIPE_IDS,
  isStory66CourseWalkable,
  getStory66CourseSpawnPose,
} from '../Story66KitchenCourse';
import {
  KEVIN5_COURSE_ID,
  KEVIN5_STATION_PLACEMENTS,
  KEVIN5_RECIPE_IDS,
  isKevin5CourseWalkable,
  getKevin5SpawnPose,
} from '../Kevin5KitchenCourse';
import {
  TUTORIAL_COURSE_ID,
  TUTORIAL_STATIONS_DEV,
  TUTORIAL_RECIPE_IDS,
  isTutorialCourseWalkable,
  getTutorialCourseSpawnPose,
} from '../TutorialKitchenCourse';

const ALL_COURSES = [
  {
    name: 'Story53',
    courseId: STORY53_COURSE_ID,
    stations: STORY53_STATIONS_DEV,
    recipeIds: STORY53_RECIPE_IDS,
    isWalkable: isStory53CourseWalkable,
    getSpawnPose: getStory53CourseSpawnPose,
  },
  {
    name: 'Story54',
    courseId: STORY54_COURSE_ID,
    stations: STORY54_STATIONS_DEV,
    recipeIds: STORY54_RECIPE_IDS,
    isWalkable: isStory54CourseWalkable,
    getSpawnPose: getStory54CourseSpawnPose,
  },
  {
    name: 'Story55',
    courseId: STORY55_COURSE_ID,
    stations: STORY55_STATIONS_DEV,
    recipeIds: STORY55_RECIPE_IDS,
    isWalkable: isStory55CourseWalkable,
    getSpawnPose: getStory55CourseSpawnPose,
  },
  {
    name: 'Story56',
    courseId: STORY56_COURSE_ID,
    stations: STORY56_STATIONS_DEV,
    recipeIds: STORY56_RECIPE_IDS,
    isWalkable: isStory56CourseWalkable,
    getSpawnPose: getStory56CourseSpawnPose,
  },
  {
    name: 'Story61',
    courseId: STORY61_COURSE_ID,
    stations: STORY61_STATIONS_DEV,
    recipeIds: STORY61_RECIPE_IDS,
    isWalkable: isStory61CourseWalkable,
    getSpawnPose: getStory61CourseSpawnPose,
  },
  {
    name: 'Story62',
    courseId: STORY62_COURSE_ID,
    stations: STORY62_STATIONS_DEV,
    recipeIds: STORY62_RECIPE_IDS,
    isWalkable: isStory62CourseWalkable,
    getSpawnPose: getStory62CourseSpawnPose,
  },
  {
    name: 'Story63',
    courseId: STORY63_COURSE_ID,
    stations: STORY63_STATIONS_DEV,
    recipeIds: STORY63_RECIPE_IDS,
    isWalkable: isStory63CourseWalkable,
    getSpawnPose: getStory63CourseSpawnPose,
  },
  {
    name: 'Story64',
    courseId: STORY64_COURSE_ID,
    stations: STORY64_STATIONS_DEV,
    recipeIds: STORY64_RECIPE_IDS,
    isWalkable: isStory64CourseWalkable,
    getSpawnPose: getStory64CourseSpawnPose,
  },
  {
    name: 'Story65',
    courseId: STORY65_COURSE_ID,
    stations: STORY65_STATIONS_DEV,
    recipeIds: STORY65_RECIPE_IDS,
    isWalkable: isStory65CourseWalkable,
    getSpawnPose: getStory65CourseSpawnPose,
  },
  {
    name: 'Story66',
    courseId: STORY66_COURSE_ID,
    stations: STORY66_STATIONS_DEV,
    recipeIds: STORY66_RECIPE_IDS,
    isWalkable: isStory66CourseWalkable,
    getSpawnPose: getStory66CourseSpawnPose,
  },
  {
    name: 'Kevin5',
    courseId: KEVIN5_COURSE_ID,
    stations: KEVIN5_STATION_PLACEMENTS,
    recipeIds: KEVIN5_RECIPE_IDS,
    isWalkable: isKevin5CourseWalkable,
    getSpawnPose: getKevin5SpawnPose,
  },
  {
    name: 'Tutorial',
    courseId: TUTORIAL_COURSE_ID,
    stations: TUTORIAL_STATIONS_DEV,
    recipeIds: TUTORIAL_RECIPE_IDS,
    isWalkable: isTutorialCourseWalkable,
    getSpawnPose: getTutorialCourseSpawnPose,
  },
] as const;

const COURSE_IDS = ALL_COURSES.map((c) => c.courseId);

describe('Wave 9-J: World 5-6, Tutorial & Kevin tutorial levels integrity', () => {
  it('All 12 courses: courseId unique, non-empty, recipes in catalog, station types present, spawn poses walkable', () => {
    const catalog = buildBaseCatalog();
    const catalogIds = new Set(catalog.map((r) => r.id));

    for (const course of ALL_COURSES) {
      // Course ID unique and non-empty
      expect(COURSE_IDS.indexOf(course.courseId)).toBeGreaterThanOrEqual(0);
      const firstIndex = COURSE_IDS.indexOf(course.courseId);
      const lastIndex = COURSE_IDS.lastIndexOf(course.courseId);
      expect(firstIndex).toBe(lastIndex);
      expect(course.courseId.length).toBeGreaterThan(0);

      // Every recipe ID exists in the catalog
      for (const recipeId of course.recipeIds) {
        expect(catalogIds.has(recipeId)).toBe(true);
      }

      // Station types present
      const stationKinds = course.stations.map((s) => s.simKind);
      expect(stationKinds.some((k) => k === 'serving_station')).toBe(true);
      expect(stationKinds.some((k) => k === 'return_station')).toBe(true);
      expect(stationKinds.some((k) => k === 'sink')).toBe(true);
      expect(stationKinds.some((k) => k === 'chopping_board')).toBe(true);
      expect(stationKinds.some((k) => k === 'ingredient_crate')).toBe(true);

      // No duplicate station IDs
      const stationIds = course.stations.map((s) => s.stationId);
      const uniqueStationIds = new Set(stationIds);
      expect(stationIds.length).toBe(uniqueStationIds.size);

      // Chef spawn poses walkable
      const spawnPoses = [0, 1, 2, 3].map((i) => course.getSpawnPose(`chef_${i + 1}`));
      for (const pose of spawnPoses) {
        expect(course.isWalkable(pose.x, pose.z)).toBe(true);
      }
    }
  });
});
