import { STORY42_ROUND_DURATION_SECONDS_DEV } from '../levels/Story42KitchenLayout';
import { STORY43_ROUND_DURATION_SECONDS_DEV } from '../levels/Story43KitchenLayout';
import { STORY44_ROUND_DURATION_SECONDS_OBSERVED } from '../levels/Story44KitchenLayout';
import { HANGRY_HORDE11_ROUND_DURATION_SECONDS_DEV } from '../levels/HangryHorde11KitchenLayout';
import {
  HANGRY_HORDE12_COURSE_ID,
  HANGRY_HORDE12_COURSE_TITLE_KO,
  HANGRY_HORDE12_LEVEL_ID,
  HANGRY_HORDE12_ROUND_DURATION_SECONDS_DEV
} from '../levels/HangryHorde12KitchenLayout';
import {
  SURF_KEVIN1_COURSE_ID,
  SURF_KEVIN1_COURSE_TITLE_KO,
  SURF_KEVIN1_LEVEL_ID,
  SURF_KEVIN1_ROUND_DURATION_SECONDS_DEV
} from '../levels/SurfKevin1KitchenLayout';
import { STORY53_COURSE_ID, STORY53_COURSE_TITLE_KO, STORY53_LEVEL_ID, STORY53_ROUND_DURATION_SECONDS_DEV } from '../levels/Story53KitchenLayout';
import { STORY54_COURSE_ID, STORY54_COURSE_TITLE_KO, STORY54_LEVEL_ID, STORY54_ROUND_DURATION_SECONDS_DEV } from '../levels/Story54KitchenLayout';
import { STORY55_COURSE_ID, STORY55_COURSE_TITLE_KO, STORY55_LEVEL_ID, STORY55_ROUND_DURATION_SECONDS_DEV } from '../levels/Story55KitchenLayout';
import { STORY56_COURSE_ID, STORY56_COURSE_TITLE_KO, STORY56_LEVEL_ID, STORY56_ROUND_DURATION_SECONDS_DEV } from '../levels/Story56KitchenLayout';
import { STORY61_COURSE_ID, STORY61_COURSE_TITLE_KO, STORY61_LEVEL_ID, STORY61_ROUND_DURATION_SECONDS_DEV } from '../levels/Story61KitchenLayout';
import { STORY62_COURSE_ID, STORY62_COURSE_TITLE_KO, STORY62_LEVEL_ID, STORY62_ROUND_DURATION_SECONDS_DEV } from '../levels/Story62KitchenLayout';
import { STORY63_COURSE_ID, STORY63_COURSE_TITLE_KO, STORY63_LEVEL_ID, STORY63_ROUND_DURATION_SECONDS_DEV } from '../levels/Story63KitchenLayout';
import { STORY64_COURSE_ID, STORY64_COURSE_TITLE_KO, STORY64_LEVEL_ID, STORY64_ROUND_DURATION_SECONDS_DEV } from '../levels/Story64KitchenLayout';
import { STORY65_COURSE_ID, STORY65_COURSE_TITLE_KO, STORY65_LEVEL_ID, STORY65_ROUND_DURATION_SECONDS_DEV } from '../levels/Story65KitchenLayout';
import { STORY66_COURSE_ID, STORY66_COURSE_TITLE_KO, STORY66_LEVEL_ID, STORY66_ROUND_DURATION_SECONDS_DEV } from '../levels/Story66KitchenLayout';
import { KEVIN1_COURSE_ID, KEVIN1_COURSE_TITLE_KO, KEVIN1_LEVEL_ID, KEVIN1_ROUND_DURATION_SECONDS_DEV } from '../levels/Kevin1KitchenLayout';
import { KEVIN2_COURSE_ID, KEVIN2_COURSE_TITLE_KO, KEVIN2_LEVEL_ID, KEVIN2_ROUND_DURATION_SECONDS_DEV } from '../levels/Kevin2KitchenLayout';
import { KEVIN3_COURSE_ID, KEVIN3_COURSE_TITLE_KO, KEVIN3_LEVEL_ID, KEVIN3_ROUND_DURATION_SECONDS_DEV } from '../levels/Kevin3KitchenLayout';
import { KEVIN4_COURSE_ID, KEVIN4_COURSE_TITLE_KO, KEVIN4_LEVEL_ID, KEVIN4_ROUND_DURATION_SECONDS_DEV } from '../levels/Kevin4KitchenLayout';
import { KEVIN5_COURSE_ID, KEVIN5_COURSE_TITLE_KO, KEVIN5_LEVEL_ID, KEVIN5_ROUND_DURATION_SECONDS_DEV } from '../levels/Kevin5KitchenLayout';
import { KEVIN6_COURSE_ID, KEVIN6_COURSE_TITLE_KO, KEVIN6_LEVEL_ID, KEVIN6_ROUND_DURATION_SECONDS_DEV } from '../levels/Kevin6KitchenLayout';
import { KEVIN7_COURSE_ID, KEVIN7_COURSE_TITLE_KO, KEVIN7_LEVEL_ID, KEVIN7_ROUND_DURATION_SECONDS_DEV } from '../levels/Kevin7KitchenLayout';
import { KEVIN8_COURSE_ID, KEVIN8_COURSE_TITLE_KO, KEVIN8_LEVEL_ID, KEVIN8_ROUND_DURATION_SECONDS_DEV } from '../levels/Kevin8KitchenLayout';
import { TUTORIAL_COURSE_ID, TUTORIAL_COURSE_TITLE_KO, TUTORIAL_LEVEL_ID, TUTORIAL_ROUND_DURATION_SECONDS_DEV } from '../levels/TutorialKitchenLayout';

const WAVE9_ROUND_CONFIGS: Readonly<Record<string, { readonly levelId: string; readonly title: string; readonly durationSeconds: number }>> = {
  [TUTORIAL_COURSE_ID]: { levelId: TUTORIAL_LEVEL_ID, title: TUTORIAL_COURSE_TITLE_KO, durationSeconds: TUTORIAL_ROUND_DURATION_SECONDS_DEV },
  [STORY53_COURSE_ID]: { levelId: STORY53_LEVEL_ID, title: STORY53_COURSE_TITLE_KO, durationSeconds: STORY53_ROUND_DURATION_SECONDS_DEV },
  [STORY54_COURSE_ID]: { levelId: STORY54_LEVEL_ID, title: STORY54_COURSE_TITLE_KO, durationSeconds: STORY54_ROUND_DURATION_SECONDS_DEV },
  [STORY55_COURSE_ID]: { levelId: STORY55_LEVEL_ID, title: STORY55_COURSE_TITLE_KO, durationSeconds: STORY55_ROUND_DURATION_SECONDS_DEV },
  [STORY56_COURSE_ID]: { levelId: STORY56_LEVEL_ID, title: STORY56_COURSE_TITLE_KO, durationSeconds: STORY56_ROUND_DURATION_SECONDS_DEV },
  [STORY61_COURSE_ID]: { levelId: STORY61_LEVEL_ID, title: STORY61_COURSE_TITLE_KO, durationSeconds: STORY61_ROUND_DURATION_SECONDS_DEV },
  [STORY62_COURSE_ID]: { levelId: STORY62_LEVEL_ID, title: STORY62_COURSE_TITLE_KO, durationSeconds: STORY62_ROUND_DURATION_SECONDS_DEV },
  [STORY63_COURSE_ID]: { levelId: STORY63_LEVEL_ID, title: STORY63_COURSE_TITLE_KO, durationSeconds: STORY63_ROUND_DURATION_SECONDS_DEV },
  [STORY64_COURSE_ID]: { levelId: STORY64_LEVEL_ID, title: STORY64_COURSE_TITLE_KO, durationSeconds: STORY64_ROUND_DURATION_SECONDS_DEV },
  [STORY65_COURSE_ID]: { levelId: STORY65_LEVEL_ID, title: STORY65_COURSE_TITLE_KO, durationSeconds: STORY65_ROUND_DURATION_SECONDS_DEV },
  [STORY66_COURSE_ID]: { levelId: STORY66_LEVEL_ID, title: STORY66_COURSE_TITLE_KO, durationSeconds: STORY66_ROUND_DURATION_SECONDS_DEV },
  [KEVIN1_COURSE_ID]: { levelId: KEVIN1_LEVEL_ID, title: KEVIN1_COURSE_TITLE_KO, durationSeconds: KEVIN1_ROUND_DURATION_SECONDS_DEV },
  [KEVIN2_COURSE_ID]: { levelId: KEVIN2_LEVEL_ID, title: KEVIN2_COURSE_TITLE_KO, durationSeconds: KEVIN2_ROUND_DURATION_SECONDS_DEV },
  [KEVIN3_COURSE_ID]: { levelId: KEVIN3_LEVEL_ID, title: KEVIN3_COURSE_TITLE_KO, durationSeconds: KEVIN3_ROUND_DURATION_SECONDS_DEV },
  [KEVIN4_COURSE_ID]: { levelId: KEVIN4_LEVEL_ID, title: KEVIN4_COURSE_TITLE_KO, durationSeconds: KEVIN4_ROUND_DURATION_SECONDS_DEV },
  [KEVIN5_COURSE_ID]: { levelId: KEVIN5_LEVEL_ID, title: KEVIN5_COURSE_TITLE_KO, durationSeconds: KEVIN5_ROUND_DURATION_SECONDS_DEV },
  [KEVIN6_COURSE_ID]: { levelId: KEVIN6_LEVEL_ID, title: KEVIN6_COURSE_TITLE_KO, durationSeconds: KEVIN6_ROUND_DURATION_SECONDS_DEV },
  [KEVIN7_COURSE_ID]: { levelId: KEVIN7_LEVEL_ID, title: KEVIN7_COURSE_TITLE_KO, durationSeconds: KEVIN7_ROUND_DURATION_SECONDS_DEV },
  [KEVIN8_COURSE_ID]: { levelId: KEVIN8_LEVEL_ID, title: KEVIN8_COURSE_TITLE_KO, durationSeconds: KEVIN8_ROUND_DURATION_SECONDS_DEV },
};
import {
  STORY51_COURSE_ID,
  STORY51_COURSE_TITLE_KO,
  STORY51_LEVEL_KEY,
  STORY51_ROUND_DURATION_SECONDS_DEV
} from '../levels/Story51KitchenLayout';
import {
  STORY52_COURSE_ID,
  STORY52_COURSE_TITLE_KO,
  STORY52_LEVEL_KEY,
  STORY52_ROUND_DURATION_SECONDS_DEV
} from '../levels/Story52KitchenLayout';
/** Round flow for campaign maps hosted by the common kitchen engine. No browser clock. */
export type KitchenCampaignRoundPhase = 'READY' | 'PLAYING' | 'ENDED';

export interface KitchenCampaignRoundConfig {
  readonly levelId: string;
  readonly title: string;
  readonly durationSeconds: number;
  readonly timingSource: 'development' | 'measured';
  readonly startTimerOnFirstServe?: boolean;
}

export interface KitchenCampaignRoundSnapshot {
  readonly levelId: string;
  readonly title: string;
  readonly phase: KitchenCampaignRoundPhase;
  readonly isPreparing?: boolean;
  readonly durationSeconds: number;
  readonly remainingSeconds: number;
  readonly formattedTime: string;
  readonly timingSource: KitchenCampaignRoundConfig['timingSource'];
  readonly score: number;
  readonly deliveredCount: number;
  readonly expiredOrderCount: number;
  readonly isTestScore: boolean;
  readonly roundEndSequence: number;
}

/** Read-only structural port; the visual bridge keeps its own independent event cursor. */
export interface KitchenRoundSimulationSource {
  getSnapshot(): {
    readonly scoreTotal: number;
    readonly eventsCount: number;
    readonly isRetailExactMatch: boolean;
  };
  getEventsSince(fromIndex?: number): readonly { readonly type: string }[];
}

// Original Story 1-5 duration is not established by the available mid-round footage.
// This is an authored playable limit, never an original-game timing or unlock threshold.
export const STORY15_DURATION_SECONDS_DEV = 180;
// Footage shows 02:30 at READY; its countdown/start rules are not established.
export const STORY11_DURATION_SECONDS_DEV = 150;
// Footage shows 02:30 at READY; its countdown/start rules are not established.
export const STORY12_DURATION_SECONDS_DEV = 150;
// Footage shows 03:00 at READY; the start condition is not established.
export const STORY13_DURATION_SECONDS_DEV = 180;
// Footage shows 03:30 at READY; the start trigger and difficulty rules are not established.
export const STORY14_DURATION_SECONDS_DEV = 210;
// Footage shows 02:20 at READY; the exact start condition and difficulty are not established.
export const STORY21_DURATION_SECONDS_DEV = 140;
// Footage shows 03:30 at READY; the exact start condition and difficulty are not established.
export const STORY22_DURATION_SECONDS_DEV = 210;
// Footage shows 03:30 at READY; the exact start condition and difficulty are not established.
export const STORY23_DURATION_SECONDS_DEV = 210;
// Footage shows 04:00 at 00:12; the exact start condition is not established.
export const STORY24_DURATION_SECONDS_DEV = 240;
// Footage shows 03:30 at READY; the exact start condition is not established.
export const STORY25_DURATION_SECONDS_DEV = 210;
// Footage shows 04:00 on the initial frame; the start condition and exact original duration are unconfirmed.
export const STORY26_DURATION_SECONDS_DEV = 240;
// Footage shows 03:30 at READY; the exact start condition is not established.
export const STORY31_DURATION_SECONDS_DEV = 210;
// Footage shows 04:00 at READY and 03:42 at score 0; normal countdown from round start (DEV).
export const STORY32_DURATION_SECONDS_DEV = 240;
// Footage shows 04:00 at opening and 03:37 before first serve; normal countdown from round start (DEV).
export const STORY33_DURATION_SECONDS_DEV = 240;
// Source clock counts down normally from round start before first serve (DEV duration).
export const STORY34_DURATION_SECONDS_DEV = 240;
// Source clock counts down normally from round start before first serve (DEV duration).
export const STORY35_DURATION_SECONDS_DEV = 240;
// Source shows READY 04:10 (250s), 04:09 at opening, and normal countdown through waterfall (DEV duration).
export const STORY36_DURATION_SECONDS_DEV = 250;
// Surf 'n' Turf 3-4: four wave layouts (~58 s each, DEV) then the maze; round length unmeasured (DEV).
export const SURF34_DURATION_SECONDS_DEV = 240;
// Hangry Horde 1-1: normal countdown from round start; length unmeasured (course data DEV value).
export const HORDE11_DURATION_SECONDS_DEV = HANGRY_HORDE11_ROUND_DURATION_SECONDS_DEV;
// Hangry Horde 1-2 roast kitchen: normal countdown; length unmeasured (course data DEV value).
export const HORDE12_DURATION_SECONDS_DEV = HANGRY_HORDE12_ROUND_DURATION_SECONDS_DEV;
// Surf 'n' Turf Kevin 1 (bonus pool platform): length unmeasured (course data DEV value).
export const SURF_KEVIN1_DURATION_SECONDS_DEV = SURF_KEVIN1_ROUND_DURATION_SECONDS_DEV;
// Source fresh run after restart shows 03:00 (180s) normal countdown from round start (DEV duration).
export const STORY41_DURATION_SECONDS_DEV = 180;
// Story 4-2: frames show 03:48 and 01:57 remaining; the 04:00 opening was not captured (DEV 240 s).
export const STORY42_DURATION_SECONDS_DEV = STORY42_ROUND_DURATION_SECONDS_DEV;
// Story 4-3: course data DEV round length (opening clock not captured).
export const STORY43_DURATION_SECONDS_DEV = STORY43_ROUND_DURATION_SECONDS_DEV;
// Story 4-4: preview-1 READY shows 03:30 (210 s observed); normal countdown from round start.
export const STORY44_DURATION_SECONDS_DEV = STORY44_ROUND_DURATION_SECONDS_OBSERVED;
// Story 4-5: stills show 02:43 / 02:16 / 00:43 only; round length unresolved (DEV 240 s).
export const STORY45_DURATION_SECONDS_DEV = 240;
// Story 4-6: stills are mid-round only; round length unresolved (DEV 240 s).
export const STORY46_DURATION_SECONDS_DEV = 240;

export function createKitchenCampaignRound(courseId: string): KitchenCampaignRound | null {
  if (courseId === 'course_story_1_1_sashimi') {
    return new KitchenCampaignRound({
      levelId: 'story-1-1',
      title: '스토리 1-1 · 사시미 주방',
      durationSeconds: STORY11_DURATION_SECONDS_DEV,
      timingSource: 'development'
    });
  }
  if (courseId === 'course_story_1_2_sushi') {
    return new KitchenCampaignRound({
      levelId: 'story-1-2',
      title: '스토리 1-2 · 물가의 초밥 주방',
      durationSeconds: STORY12_DURATION_SECONDS_DEV,
      timingSource: 'development'
    });
  }
  if (courseId === 'course_story_1_3_sushi_wash') {
    return new KitchenCampaignRound({
      levelId: 'story-1-3',
      title: '스토리 1-3 · 두 구역의 초밥 주방',
      durationSeconds: STORY13_DURATION_SECONDS_DEV,
      timingSource: 'development'
    });
  }
  if (courseId === 'course_story_1_4_sushi_conveyors') {
    return new KitchenCampaignRound({
      levelId: 'story-1-4',
      title: '스토리 1-4 · 컨베이어 초밥 주방',
      durationSeconds: STORY14_DURATION_SECONDS_DEV,
      timingSource: 'development'
    });
  }
  if (courseId === 'course_story_2_1_river_fry') {
    return new KitchenCampaignRound({
      levelId: 'story-2-1',
      title: '스토리 2-1 · 강 위의 튀김 주방',
      durationSeconds: STORY21_DURATION_SECONDS_DEV,
      timingSource: 'development'
    });
  }
  if (courseId === 'course_story_2_2_sky_pasta') {
    return new KitchenCampaignRound({
      levelId: 'story-2-2',
      title: '스토리 2-2 · 하늘 위의 파스타 주방',
      durationSeconds: STORY22_DURATION_SECONDS_DEV,
      timingSource: 'development'
    });
  }
  if (courseId === 'course_story_2_3_shuttle_pasta') {
    return new KitchenCampaignRound({
      levelId: 'story-2-3',
      title: '스토리 2-3 · 움직이는 전달 바구니',
      durationSeconds: STORY23_DURATION_SECONDS_DEV,
      timingSource: 'development'
    });
  }
  if (courseId === 'course_story_2_4_mine_burrito') {
    return new KitchenCampaignRound({
      levelId: 'story-2-4',
      title: '스토리 2-4 · 광산 부리토 주방',
      durationSeconds: STORY24_DURATION_SECONDS_DEV,
      timingSource: 'development'
    });
  }
  if (courseId === 'course_story_2_5_mine_burrito') {
    return new KitchenCampaignRound({
      levelId: 'story-2-5',
      title: '스토리 2-5 · 광산 교차 주방',
      durationSeconds: STORY25_DURATION_SECONDS_DEV,
      timingSource: 'development'
    });
  }
  if (courseId === 'course_story_2_6_mine_burger') {
    return new KitchenCampaignRound({
      levelId: 'story-2-6',
      title: '스토리 2-6 · 회전 광산 버거 주방',
      durationSeconds: STORY26_DURATION_SECONDS_DEV,
      timingSource: 'development',
      startTimerOnFirstServe: true
    });
  }
  if (courseId === 'course_story_3_1_castle_pizza') {
    return new KitchenCampaignRound({
      levelId: 'story-3-1',
      title: '스토리 3-1 · 마법 성 피자 주방',
      durationSeconds: STORY31_DURATION_SECONDS_DEV,
      timingSource: 'development',
      // Observed through the first serve; the original frame-exact trigger is unmeasured.
      startTimerOnFirstServe: true
    });
  }
  if (courseId === 'course_story_3_2_castle_portal_burger') {
    return new KitchenCampaignRound({
      levelId: 'story-3-2',
      title: '스토리 3-2 · 성 내부 포털 버거 주방',
      durationSeconds: STORY32_DURATION_SECONDS_DEV,
      timingSource: 'development'
    });
  }
  if (courseId === 'course_story_3_3_castle_orbit_pizza') {
    return new KitchenCampaignRound({
      levelId: 'story-3-3',
      title: '스토리 3-3 · 성 안의 회전 피자 주방',
      durationSeconds: STORY33_DURATION_SECONDS_DEV,
      timingSource: 'development'
    });
  }
  if (courseId === 'course_story_3_4_castle_portal_burger') {
    return new KitchenCampaignRound({
      levelId: 'story-3-4',
      title: '스토리 3-4 · 두 포털의 버거 주방',
      durationSeconds: STORY34_DURATION_SECONDS_DEV,
      timingSource: 'development'
    });
  }
  if (courseId === 'course_story_3_5_river_raft_fried') {
    return new KitchenCampaignRound({
      levelId: 'story-3-5',
      title: '스토리 3-5 · 강 위의 튀김 주방',
      durationSeconds: STORY35_DURATION_SECONDS_DEV,
      timingSource: 'development'
    });
  }
  if (courseId === HANGRY_HORDE12_COURSE_ID) {
    return new KitchenCampaignRound({
      levelId: HANGRY_HORDE12_LEVEL_ID,
      title: HANGRY_HORDE12_COURSE_TITLE_KO,
      durationSeconds: HORDE12_DURATION_SECONDS_DEV,
      timingSource: 'development'
    });
  }
  if (courseId === SURF_KEVIN1_COURSE_ID) {
    return new KitchenCampaignRound({
      levelId: SURF_KEVIN1_LEVEL_ID,
      title: SURF_KEVIN1_COURSE_TITLE_KO,
      durationSeconds: SURF_KEVIN1_DURATION_SECONDS_DEV,
      timingSource: 'development'
    });
  }
  const wave9 = WAVE9_ROUND_CONFIGS[courseId];
  if (wave9) {
    return new KitchenCampaignRound({
      levelId: wave9.levelId,
      title: wave9.title,
      durationSeconds: wave9.durationSeconds,
      timingSource: 'development'
    });
  }
  if (courseId === 'course_dlc_hangry_horde_1_1_soup') {
    return new KitchenCampaignRound({
      levelId: 'horde-1-1',
      title: '배고픈 무리의 밤 1-1 · 수프 주방',
      durationSeconds: HORDE11_DURATION_SECONDS_DEV,
      timingSource: 'development'
    });
  }
  if (courseId === 'course_surf_3_4_wave_beach') {
    return new KitchenCampaignRound({
      levelId: 'surf-3-4',
      title: "Surf 'n' Turf 3-4 · 파도가 바꾸는 해변 주방",
      durationSeconds: SURF34_DURATION_SECONDS_DEV,
      timingSource: 'development'
    });
  }
  if (courseId === 'course_story_3_6_mine_kitchen') {
    return new KitchenCampaignRound({
      levelId: 'story-3-6',
      title: '스토리 3-6 · 광산 수상 주방',
      durationSeconds: STORY36_DURATION_SECONDS_DEV,
      timingSource: 'development'
    });
  }
  if (courseId === 'course_story_4_2_raft_kitchen') {
    return new KitchenCampaignRound({
      levelId: 'story-4-2',
      title: '스토리 4-2 · 두 뗏목 튀김·샐러드 주방',
      durationSeconds: STORY42_DURATION_SECONDS_DEV,
      timingSource: 'development'
    });
  }
  if (courseId === 'course_story_4_3_conveyor_burger') {
    return new KitchenCampaignRound({
      levelId: 'story-4-3',
      title: '스토리 4-3 · 컨베이어 버거 주방',
      durationSeconds: STORY43_DURATION_SECONDS_DEV,
      timingSource: 'development'
    });
  }
  if (courseId === 'course_story_4_4_temple_fry') {
    return new KitchenCampaignRound({
      levelId: 'story-4-4',
      title: '스토리 4-4 · 늪지 사원 튀김 주방',
      durationSeconds: STORY44_DURATION_SECONDS_DEV,
      timingSource: 'development'
    });
  }
  if (courseId === 'course_story_4_5_sushi_kitchen') {
    return new KitchenCampaignRound({
      levelId: 'story-4-5',
      title: '스토리 4-5 · 초밥 주방',
      durationSeconds: STORY45_DURATION_SECONDS_DEV,
      timingSource: 'development'
    });
  }
  if (courseId === 'course_story_4_6_mine_burger') {
    return new KitchenCampaignRound({
      levelId: 'story-4-6',
      title: '스토리 4-6 · 광산 주방',
      durationSeconds: STORY46_DURATION_SECONDS_DEV,
      timingSource: 'development'
    });
  }
  if (courseId === STORY51_COURSE_ID) {
    // 04:00 READY is observed in the 2P/1P recordings; the start rule stays DEV.
    return new KitchenCampaignRound({
      levelId: STORY51_LEVEL_KEY,
      title: STORY51_COURSE_TITLE_KO,
      durationSeconds: STORY51_ROUND_DURATION_SECONDS_DEV,
      timingSource: 'development'
    });
  }
  if (courseId === STORY52_COURSE_ID) {
    // 04:00 → 00:00 observed (countdown from GO!); the round length is the observed 240 s.
    return new KitchenCampaignRound({
      levelId: STORY52_LEVEL_KEY,
      title: STORY52_COURSE_TITLE_KO,
      durationSeconds: STORY52_ROUND_DURATION_SECONDS_DEV,
      timingSource: 'development'
    });
  }
  if (courseId === 'course_story_4_1_traffic_sushi') {
    return new KitchenCampaignRound({
      levelId: 'story-4-1',
      title: '스토리 4-1 · 교통 체증 스시',
      durationSeconds: STORY41_DURATION_SECONDS_DEV,
      timingSource: 'development'
    });
  }
  if (courseId !== 'course_story_1_5_pasta') return null;
  return new KitchenCampaignRound({
    levelId: 'story-1-5',
    title: '스토리 1-5 · 곤돌라 파스타',
    durationSeconds: STORY15_DURATION_SECONDS_DEV,
    timingSource: 'development'
  });
}

export class KitchenCampaignRound {
  private readonly config: KitchenCampaignRoundConfig;
  private phase: KitchenCampaignRoundPhase = 'READY';
  private remainingSeconds: number;
  private score = 0;
  private deliveredCount = 0;
  private expiredOrderCount = 0;
  private isTestScore = true;
  private roundEndSequence = 0;
  private eventCursor = 0;
  private finalStatsCaptured = false;
  private timerStarted = true;

  constructor(config: KitchenCampaignRoundConfig) {
    if (!config.levelId || !config.title ||
        !Number.isFinite(config.durationSeconds) || config.durationSeconds <= 0) {
      throw new Error('A campaign round needs a level id, title and positive finite duration.');
    }
    this.config = { startTimerOnFirstServe: false, ...config };
    this.remainingSeconds = config.durationSeconds;
    this.timerStarted = !this.config.startTimerOnFirstServe;
  }

  public start(): boolean {
    if (this.phase !== 'READY') return false;
    this.phase = 'PLAYING';
    this.timerStarted = !this.config.startTimerOnFirstServe;
    return true;
  }

  /** QA helper (`?timeLeft=`): sets remaining time directly and ensures the countdown is active. */
  public setRemainingSecondsForQa(seconds: number): void {
    if (!Number.isFinite(seconds)) return;
    this.remainingSeconds = Math.max(0, Math.min(this.config.durationSeconds, seconds));
    this.timerStarted = true;
  }

  /**
   * Return only the playable part of this frame. The caller gives that SAME dt to movement,
   * moving platforms and kitchen simulation, then captures their final statistics. First-serve
   * prep rounds return the full valid dt without decrementing the round clock.
   * READY/ENDED return zero; a paused host simply does not advance this object.
   */
  public advance(dtSeconds: number): number {
    if (this.phase !== 'PLAYING' || !Number.isFinite(dtSeconds) || dtSeconds <= 0) return 0;
    if (!this.timerStarted) return dtSeconds;
    const playableSeconds = Math.min(dtSeconds, this.remainingSeconds);
    this.remainingSeconds = Math.max(0, this.remainingSeconds - playableSeconds);
    if (this.remainingSeconds === 0) {
      this.phase = 'ENDED';
      this.roundEndSequence += 1;
    }
    return playableSeconds;
  }

  /** Capture after the allowed simulation slice, including once on the frame that ends it. */
  public captureSimulation(source: KitchenRoundSimulationSource): void {
    if (this.finalStatsCaptured) return;
    const sim = source.getSnapshot();
    const eventCount = Math.max(0, Math.floor(sim.eventsCount));
    // A newly selected/restarted course owns a fresh simulation. Normally reset() is called
    // alongside it; this also avoids an out-of-range cursor if an external reset occurs.
    if (eventCount < this.eventCursor) {
      this.eventCursor = 0;
      this.deliveredCount = 0;
      this.expiredOrderCount = 0;
      this.timerStarted = !this.config.startTimerOnFirstServe;
    }
    const events = source.getEventsSince(this.eventCursor);
    const newEventCount = Math.min(events.length, Math.max(0, eventCount - this.eventCursor));
    for (let i = 0; i < newEventCount; i += 1) {
      if (events[i].type === 'OrderServed') {
        this.deliveredCount += 1;
        if (this.phase === 'PLAYING' && this.config.startTimerOnFirstServe) {
          this.timerStarted = true;
        }
      } else if (events[i].type === 'OrderTimedOut') this.expiredOrderCount += 1;
    }
    this.eventCursor = eventCount;
    this.score = Number.isFinite(sim.scoreTotal) ? sim.scoreTotal : 0;
    this.isTestScore = !sim.isRetailExactMatch;
    if (this.phase === 'ENDED') this.finalStatsCaptured = true;
  }

  /** The host must also reset the actual kitchen, chef hands, spawns and input state. */
  public reset(): void {
    this.phase = 'READY';
    this.remainingSeconds = this.config.durationSeconds;
    this.score = 0;
    this.deliveredCount = 0;
    this.expiredOrderCount = 0;
    this.isTestScore = true;
    this.eventCursor = 0;
    this.finalStatsCaptured = false;
    this.timerStarted = !this.config.startTimerOnFirstServe;
    // Sequence remains monotonic so the host can save/show each round end exactly once.
  }

  public getSnapshot(): KitchenCampaignRoundSnapshot {
    const wholeSeconds = Math.ceil(this.remainingSeconds);
    return {
      levelId: this.config.levelId,
      title: this.config.title,
      phase: this.phase,
      isPreparing:
        this.phase === 'PLAYING' &&
        this.config.startTimerOnFirstServe === true &&
        !this.timerStarted,
      durationSeconds: this.config.durationSeconds,
      remainingSeconds: this.remainingSeconds,
      formattedTime: `${String(Math.floor(wholeSeconds / 60)).padStart(2, '0')}:${String(wholeSeconds % 60).padStart(2, '0')}`,
      timingSource: this.config.timingSource,
      score: this.score,
      deliveredCount: this.deliveredCount,
      expiredOrderCount: this.expiredOrderCount,
      isTestScore: this.isTestScore,
      roundEndSequence: this.roundEndSequence
    };
  }
}
