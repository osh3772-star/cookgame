import {
  STORY51_COURSE_ID,
  STORY51_COURSE_READINESS,
  STORY51_COURSE_TITLE_KO
} from '../levels/Story51KitchenCourse';
import {
  STORY52_COURSE_ID,
  STORY52_COURSE_READINESS,
  STORY52_COURSE_TITLE_KO
} from '../levels/Story52KitchenCourse';
import { STORY53_COURSE_ID, STORY53_COURSE_TITLE_KO } from '../levels/Story53KitchenLayout';
import { STORY54_COURSE_ID, STORY54_COURSE_TITLE_KO } from '../levels/Story54KitchenLayout';
import { STORY55_COURSE_ID, STORY55_COURSE_TITLE_KO } from '../levels/Story55KitchenLayout';
import { STORY56_COURSE_ID, STORY56_COURSE_TITLE_KO } from '../levels/Story56KitchenLayout';
import { STORY61_COURSE_ID, STORY61_COURSE_TITLE_KO } from '../levels/Story61KitchenLayout';
import { STORY62_COURSE_ID, STORY62_COURSE_TITLE_KO } from '../levels/Story62KitchenLayout';
import { STORY63_COURSE_ID, STORY63_COURSE_TITLE_KO } from '../levels/Story63KitchenLayout';
import { STORY64_COURSE_ID, STORY64_COURSE_TITLE_KO } from '../levels/Story64KitchenLayout';
import { STORY65_COURSE_ID, STORY65_COURSE_TITLE_KO } from '../levels/Story65KitchenLayout';
import { STORY66_COURSE_ID, STORY66_COURSE_TITLE_KO } from '../levels/Story66KitchenLayout';
import { KEVIN1_COURSE_ID, KEVIN1_COURSE_TITLE_KO } from '../levels/Kevin1KitchenLayout';
import { KEVIN2_COURSE_ID, KEVIN2_COURSE_TITLE_KO } from '../levels/Kevin2KitchenLayout';
import { KEVIN3_COURSE_ID, KEVIN3_COURSE_TITLE_KO } from '../levels/Kevin3KitchenLayout';
import { KEVIN4_COURSE_ID, KEVIN4_COURSE_TITLE_KO } from '../levels/Kevin4KitchenLayout';
import { KEVIN5_COURSE_ID, KEVIN5_COURSE_TITLE_KO } from '../levels/Kevin5KitchenLayout';
import { KEVIN6_COURSE_ID, KEVIN6_COURSE_TITLE_KO } from '../levels/Kevin6KitchenLayout';
import { KEVIN7_COURSE_ID, KEVIN7_COURSE_TITLE_KO } from '../levels/Kevin7KitchenLayout';
import { KEVIN8_COURSE_ID, KEVIN8_COURSE_TITLE_KO } from '../levels/Kevin8KitchenLayout';
import { TUTORIAL_COURSE_ID, TUTORIAL_COURSE_TITLE_KO } from '../levels/TutorialKitchenLayout';

const KEVIN_COURSES: Readonly<Record<number, { readonly courseId: string; readonly title: string }>> = {
  1: { courseId: KEVIN1_COURSE_ID, title: KEVIN1_COURSE_TITLE_KO },
  2: { courseId: KEVIN2_COURSE_ID, title: KEVIN2_COURSE_TITLE_KO },
  3: { courseId: KEVIN3_COURSE_ID, title: KEVIN3_COURSE_TITLE_KO },
  4: { courseId: KEVIN4_COURSE_ID, title: KEVIN4_COURSE_TITLE_KO },
  5: { courseId: KEVIN5_COURSE_ID, title: KEVIN5_COURSE_TITLE_KO },
  6: { courseId: KEVIN6_COURSE_ID, title: KEVIN6_COURSE_TITLE_KO },
  7: { courseId: KEVIN7_COURSE_ID, title: KEVIN7_COURSE_TITLE_KO },
  8: { courseId: KEVIN8_COURSE_ID, title: KEVIN8_COURSE_TITLE_KO },
};

const WAVE9_STORY_COURSES: Readonly<Record<string, { readonly courseId: string; readonly title: string }>> = {
  'story-5-3': { courseId: STORY53_COURSE_ID, title: STORY53_COURSE_TITLE_KO },
  'story-5-4': { courseId: STORY54_COURSE_ID, title: STORY54_COURSE_TITLE_KO },
  'story-5-5': { courseId: STORY55_COURSE_ID, title: STORY55_COURSE_TITLE_KO },
  'story-5-6': { courseId: STORY56_COURSE_ID, title: STORY56_COURSE_TITLE_KO },
  'story-6-1': { courseId: STORY61_COURSE_ID, title: STORY61_COURSE_TITLE_KO },
  'story-6-2': { courseId: STORY62_COURSE_ID, title: STORY62_COURSE_TITLE_KO },
  'story-6-3': { courseId: STORY63_COURSE_ID, title: STORY63_COURSE_TITLE_KO },
  'story-6-4': { courseId: STORY64_COURSE_ID, title: STORY64_COURSE_TITLE_KO },
  'story-6-5': { courseId: STORY65_COURSE_ID, title: STORY65_COURSE_TITLE_KO },
  'story-6-6': { courseId: STORY66_COURSE_ID, title: STORY66_COURSE_TITLE_KO },
};

/** Story 5-1 opens only when the course module reports a playable course (not layout-only). */
const STORY51_LAUNCHABLE = (STORY51_COURSE_READINESS.status as string) === 'playable_dev';

/**
 * Story 5-2 opens in the menu only once its fire actually plays: the fire runtime is wired into the
 * play tick, extinguisher and restart, and the fire scene adapter is mounted (floor fire only blocks
 * chefs while it is drawn). The course readiness record must also leave `data_only_not_wired`
 * (course owner). Until both hold, the course is reachable only by its direct dev URL.
 */
const STORY52_FIRE_VISIBLE_IN_SCENE_DEV = true;
const STORY52_LAUNCHABLE =
  STORY52_FIRE_VISIBLE_IN_SCENE_DEV &&
  (STORY52_COURSE_READINESS.fireHazardRuntime as string) !== 'data_only_not_wired';

export interface CampaignLevelEntry {
  readonly id: string;
  readonly campaign: 'base' | 'surf_n_turf' | 'hangry_horde';
  readonly kind: 'tutorial' | 'story' | 'kevin' | 'surf_story' | 'horde_story';
  readonly world: number | null;
  readonly number: number;
  readonly title: string;
  readonly implementation: 'available' | 'candidate' | 'planned';
  readonly launchPath: string | null;
  /**
   * Original star score bands measured from a reference level card, when one exists.
   * Only courses with a measured card carry these; the rest leave both fields unset.
   */
  readonly starScoreThresholds?: readonly [number, number, number];
  /** 4th (hidden) star band from the same measured card, when the card shows a 4th slot. */
  readonly fourthStarScoreThreshold?: number;
}

/**
 * Story 1-6 star bands measured from the original level card (Story 1-6 verification
 * pack, PS4 capture 163226.png): star 1 = 200, star 2 = 240, star 3 = 340, plus the
 * greyed 4th slot at 1050. Other courses have no measured card yet, so they carry none.
 */
const STORY16_MEASURED_STAR_BANDS = {
  starScoreThresholds: [200, 240, 340] as const,
  fourthStarScoreThreshold: 1050
} as const;

const STORY52_MEASURED_STAR_BANDS = {
  starScoreThresholds: [240, 300, 420] as const,
  fourthStarScoreThreshold: 1100
} as const;

function storyEntry(world: number, number: number): CampaignLevelEntry {
  const id = `story-${world}-${number}`;
  const wave9 = WAVE9_STORY_COURSES[id];
  if (wave9) {
    return {
      id,
      campaign: 'base',
      kind: 'story',
      world,
      number,
      title: wave9.title,
      implementation: 'candidate',
      launchPath: `/fixtures/web/story-1-6/?mode=kitchen34&course=${wave9.courseId}&quality=low`,
    };
  }
  const isStory11 = world === 1 && number === 1;
  const isStory12 = world === 1 && number === 2;
  const isStory13 = world === 1 && number === 3;
  const isStory14 = world === 1 && number === 4;
  const isStory15 = world === 1 && number === 5;
  const isStory16 = world === 1 && number === 6;
  const isStory21 = world === 2 && number === 1;
  const isStory22 = world === 2 && number === 2;
  const isStory23 = world === 2 && number === 3;
  const isStory24 = world === 2 && number === 4;
  const isStory25 = world === 2 && number === 5;
  const isStory26 = world === 2 && number === 6;
  const isStory31 = world === 3 && number === 1;
  const isStory32 = world === 3 && number === 2;
  const isStory33 = world === 3 && number === 3;
  const isStory34 = world === 3 && number === 4;
  const isStory35 = world === 3 && number === 5;
  const isStory36 = world === 3 && number === 6;
  const isStory41 = world === 4 && number === 1;
  const isStory42 = world === 4 && number === 2;
  const isStory43 = world === 4 && number === 3;
  const isStory44 = world === 4 && number === 4;
  const isStory45 = world === 4 && number === 5;
  const isStory46 = world === 4 && number === 6;
  const isStory51 = world === 5 && number === 1;
  const story51Launchable = isStory51 && STORY51_LAUNCHABLE;
  const isStory52 = world === 5 && number === 2;
  const story52Launchable = isStory52 && STORY52_LAUNCHABLE;
  return {
    ...(isStory16 ? STORY16_MEASURED_STAR_BANDS : {}),
    id,
    campaign: 'base',
    kind: 'story',
    world,
    number,
    title: isStory11
      ? '스토리 1-1 · 사시미 주방'
      : isStory12
        ? '스토리 1-2 · 물가의 초밥 주방'
        : isStory13
          ? '스토리 1-3 · 두 구역의 초밥 주방'
          : isStory14
            ? '스토리 1-4 · 컨베이어 초밥 주방'
            : isStory21
              ? '스토리 2-1 · 강 위의 튀김 주방'
              : isStory22
                ? '스토리 2-2 · 하늘 위의 파스타 주방'
                : isStory23
                  ? '스토리 2-3 · 움직이는 전달 바구니'
                  : isStory24
                    ? '스토리 2-4 · 광산 부리토 주방'
                    : isStory25
                      ? '스토리 2-5 · 광산 교차 주방'
                      : isStory26
                        ? '스토리 2-6 · 회전 광산 버거 주방'
                        : isStory31
                          ? '스토리 3-1 · 마법 성 피자 주방'
                          : isStory32
                            ? '스토리 3-2 · 성 내부 포털 버거 주방'
                            : isStory33
                              ? '스토리 3-3 · 성 안의 회전 피자 주방'
                              : isStory34
                                ? '스토리 3-4 · 두 포털의 버거 주방'
                                : isStory35
                                  ? '스토리 3-5 · 강 위의 튀김 주방'
                                  : isStory36
                                    ? '스토리 3-6 · 광산 수상 주방'
                                    : isStory41
                                      ? '스토리 4-1 · 교통 체증 스시'
                                      : isStory42
                                        ? '스토리 4-2 · 두 뗏목 튀김·샐러드 주방'
                                        : isStory43
                                          ? '스토리 4-3 · 컨베이어 버거 주방'
                                          : isStory44
                                            ? '스토리 4-4 · 늪지 사원 튀김 주방'
                                            : isStory45
                                              ? '스토리 4-5 · 초밥 주방'
                                              : isStory46
                                                ? '스토리 4-6 · 광산 주방'
                                                : isStory51
                                                  ? STORY51_COURSE_TITLE_KO
                                                  : isStory52
                                                    ? STORY52_COURSE_TITLE_KO
                                                    : `스토리 ${world}-${number}`,
    ...(isStory16 ? STORY16_MEASURED_STAR_BANDS : isStory52 ? STORY52_MEASURED_STAR_BANDS : {}),
    implementation: isStory16
      ? 'available'
      : isStory11 ||
          isStory12 ||
          isStory13 ||
          isStory14 ||
          isStory15 ||
          isStory21 ||
          isStory22 ||
          isStory23 ||
          isStory24 ||
          isStory25 ||
          isStory26 ||
          isStory31 ||
          isStory32 ||
          isStory33 ||
          isStory34 ||
          isStory35 ||
          isStory36 ||
          isStory41 ||
          isStory42 ||
          isStory43 ||
          isStory44 ||
          isStory45 ||
          isStory46 ||
          story51Launchable ||
          story52Launchable
        ? 'candidate'
        : 'planned',
    launchPath: isStory16
      ? '/fixtures/web/story-1-6/?quality=low'
      : isStory11
        ? '/fixtures/web/story-1-6/?mode=kitchen34&course=course_story_1_1_sashimi&quality=low'
        : isStory12
          ? '/fixtures/web/story-1-6/?mode=kitchen34&course=course_story_1_2_sushi&quality=low'
          : isStory13
            ? '/fixtures/web/story-1-6/?mode=kitchen34&course=course_story_1_3_sushi_wash&quality=low'
            : isStory14
              ? '/fixtures/web/story-1-6/?mode=kitchen34&course=course_story_1_4_sushi_conveyors&quality=low'
              : isStory15
                ? '/fixtures/web/story-1-6/?mode=kitchen34&course=course_story_1_5_pasta&quality=low'
                : isStory21
                  ? '/fixtures/web/story-1-6/?mode=kitchen34&course=course_story_2_1_river_fry&quality=low'
                  : isStory22
                    ? '/fixtures/web/story-1-6/?mode=kitchen34&course=course_story_2_2_sky_pasta&quality=low'
                    : isStory23
                      ? '/fixtures/web/story-1-6/?mode=kitchen34&course=course_story_2_3_shuttle_pasta&quality=low'
                      : isStory24
                        ? '/fixtures/web/story-1-6/?mode=kitchen34&course=course_story_2_4_mine_burrito&quality=low'
                        : isStory25
                          ? '/fixtures/web/story-1-6/?mode=kitchen34&course=course_story_2_5_mine_burrito&quality=low'
                          : isStory26
                            ? '/fixtures/web/story-1-6/?mode=kitchen34&course=course_story_2_6_mine_burger&quality=low'
                            : isStory31
                              ? '/fixtures/web/story-1-6/?mode=kitchen34&course=course_story_3_1_castle_pizza&quality=low'
                              : isStory32
                                ? '/fixtures/web/story-1-6/?mode=kitchen34&course=course_story_3_2_castle_portal_burger&quality=low'
                                : isStory33
                                  ? '/fixtures/web/story-1-6/?mode=kitchen34&course=course_story_3_3_castle_orbit_pizza&quality=low'
                                  : isStory34
                                    ? '/fixtures/web/story-1-6/?mode=kitchen34&course=course_story_3_4_castle_portal_burger&quality=low'
                                    : isStory35
                                      ? '/fixtures/web/story-1-6/?mode=kitchen34&course=course_story_3_5_river_raft_fried&quality=low'
                                      : isStory36
                                        ? '/fixtures/web/story-1-6/?mode=kitchen34&course=course_story_3_6_mine_kitchen&quality=low'
                                        : isStory41
                                          ? '/fixtures/web/story-1-6/?mode=kitchen34&course=course_story_4_1_traffic_sushi&quality=low'
                                          : isStory42
                                            ? '/fixtures/web/story-1-6/?mode=kitchen34&course=course_story_4_2_raft_kitchen&quality=low'
                                            : isStory43
                                              ? '/fixtures/web/story-1-6/?mode=kitchen34&course=course_story_4_3_conveyor_burger&quality=low'
                                              : isStory44
                                                ? '/fixtures/web/story-1-6/?mode=kitchen34&course=course_story_4_4_temple_fry&quality=low'
                                                : isStory45
                                                  ? '/fixtures/web/story-1-6/?mode=kitchen34&course=course_story_4_5_sushi_kitchen&quality=low'
                                                  : isStory46
                                                    ? '/fixtures/web/story-1-6/?mode=kitchen34&course=course_story_4_6_mine_burger&quality=low'
                                                    : story51Launchable
                                                      ? `/fixtures/web/story-1-6/?mode=kitchen34&course=${STORY51_COURSE_ID}&quality=low`
                                                      : story52Launchable
                                                        ? `/fixtures/web/story-1-6/?mode=kitchen34&course=${STORY52_COURSE_ID}&quality=low`
                                                        : null,
  };
}

function kevinEntry(kevinNumber: number): CampaignLevelEntry {
  const course = KEVIN_COURSES[kevinNumber];
  if (course) {
    return {
      id: `kevin-${kevinNumber}`,
      campaign: 'base',
      kind: 'kevin',
      world: null,
      number: kevinNumber,
      title: course.title,
      implementation: 'candidate',
      launchPath: `/fixtures/web/story-1-6/?mode=kitchen34&course=${course.courseId}&quality=low`,
    };
  }
  return {
    id: `kevin-${kevinNumber}`,
    campaign: 'base',
    kind: 'kevin',
    world: null,
    number: kevinNumber,
    title: `Kevin ${kevinNumber}`,
    implementation: 'planned',
    launchPath: null,
  };
}

const BASE_CAMPAIGN_LEVELS: readonly CampaignLevelEntry[] = [
  // 튜토리얼
  {
    id: 'tutorial',
    campaign: 'base',
    kind: 'tutorial',
    world: null,
    number: 0,
    title: TUTORIAL_COURSE_TITLE_KO,
    implementation: 'candidate',
    launchPath: `/fixtures/web/story-1-6/?mode=kitchen34&course=${TUTORIAL_COURSE_ID}&quality=low`,
  },
  // world1..6 각 story1..6 (36개)
  ...Array.from({ length: 6 }, (_, w) =>
    Array.from({ length: 6 }, (_, n) => storyEntry(w + 1, n + 1))
  ).flat(),
  // Kevin 1..8 (8개)
  ...Array.from({ length: 8 }, (_, i) => kevinEntry(i + 1)),
];

/**
 * Surf 'n' Turf DLC levels with a playable candidate. Kept out of the base list (its count and
 * order stay unchanged); the select screen shows them in their own group.
 */
const SURF_CAMPAIGN_LEVELS: readonly CampaignLevelEntry[] = [
  {
    id: 'surf-3-4',
    campaign: 'surf_n_turf',
    kind: 'surf_story',
    world: 3,
    number: 4,
    title: "Surf 'n' Turf 3-4 · 파도가 바꾸는 해변 주방",
    implementation: 'candidate',
    launchPath: '/fixtures/web/story-1-6/?mode=kitchen34&course=course_surf_3_4_wave_beach&quality=low',
  },
  {
    // Hidden bonus level, separate from the 12 Surf stories and from base Kevin 1.
    id: 'surf-kevin-1',
    campaign: 'surf_n_turf',
    kind: 'surf_story',
    world: null,
    number: 1,
    title: "Surf 'n' Turf Kevin 1 · 수영장 가운데 발판 주방",
    implementation: 'candidate',
    launchPath: '/fixtures/web/story-1-6/?mode=kitchen34&course=course_surf_kevin_1_pool_platform&quality=low',
  },
];

/** Night of the Hangry Horde DLC levels with a playable candidate (own select-screen group). */
const HORDE_CAMPAIGN_LEVELS: readonly CampaignLevelEntry[] = [
  {
    id: 'horde-1-1',
    campaign: 'hangry_horde',
    kind: 'horde_story',
    world: 1,
    number: 1,
    title: '배고픈 무리의 밤 1-1 · 수프 주방',
    implementation: 'candidate',
    launchPath: '/fixtures/web/story-1-6/?mode=kitchen34&course=course_dlc_hangry_horde_1_1_soup&quality=low',
  },
  {
    id: 'horde-1-2',
    campaign: 'hangry_horde',
    kind: 'horde_story',
    world: 1,
    number: 2,
    title: '배고픈 무리의 밤 1-2 · 로스트 주방',
    implementation: 'candidate',
    launchPath: '/fixtures/web/story-1-6/?mode=kitchen34&course=course_dlc_hangry_horde_1_2_roast&quality=low',
  },
];

export function getHordeCampaignLevels(): readonly CampaignLevelEntry[] {
  return HORDE_CAMPAIGN_LEVELS.map((entry) => ({ ...entry }));
}

export function getBaseCampaignLevels(): readonly CampaignLevelEntry[] {
  return BASE_CAMPAIGN_LEVELS.map((entry) => ({ ...entry }));
}

export function getSurfCampaignLevels(): readonly CampaignLevelEntry[] {
  return SURF_CAMPAIGN_LEVELS.map((entry) => ({ ...entry }));
}

/** Base campaign followed by the DLC levels (select screen default). */
export function getAllCampaignLevels(): readonly CampaignLevelEntry[] {
  return [...getBaseCampaignLevels(), ...getSurfCampaignLevels(), ...getHordeCampaignLevels()];
}

export function getCampaignLevel(id: string): CampaignLevelEntry | null {
  if (!id) return null;
  const entry =
    BASE_CAMPAIGN_LEVELS.find((e) => e.id === id) ??
    SURF_CAMPAIGN_LEVELS.find((e) => e.id === id) ??
    HORDE_CAMPAIGN_LEVELS.find((e) => e.id === id);
  return entry ? { ...entry } : null;
}
