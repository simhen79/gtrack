import type { PracticeSessionData, SessionItemData } from '@gtrack/types';

/** Session Items and a started Practice Session as the server sends them, for the live-session tests. */

export const item = (overrides: Partial<SessionItemData>): SessionItemData => ({
  id: 'item',
  position: 0,
  kind: 'game',
  sg_category: 'approach',
  facility_id: 'range',
  facility_name: 'Range bay',
  name: 'Game',
  minutes: 7,
  balls: 10,
  game_id: 'game',
  game_version_id: 'version',
  drill_id: null,
  level: 3,
  starting_level: false,
  up: 5,
  down: 3,
  goal: null,
  score_better: 'higher',
  wording: 'Hit 10 balls.',
  scoring: '1 point per hit.',
  focus: null,
  score_entry: 'counter',
  pad_values: [],
  started_at: null,
  score: null,
  setbacks: null,
  played_at: null,
  ...overrides,
});

/** A started session: the warm-up, a counter Game of 4 balls, a pad Game of 3 and Return Putt 18. */
export const session = (): PracticeSessionData => ({
  id: 'session',
  status: 'in_progress',
  date: '2026-12-17',
  weekly_plan_id: null,
  practice_ground_id: 'ground',
  practice_ground_name: 'Home club',
  minutes: 60,
  ball_cap: null,
  picked_sg_categories: null,
  facility_ids: ['range'],
  categories: [],
  skips: [],
  focuses: [],
  snapshot_revision: 0,
  ai_limit_reached: false,
  session_note: null,
  items: [
    item({
      id: 'warm',
      position: 0,
      kind: 'warm_up',
      name: 'Warm-up',
      score_entry: null,
      balls: null,
    }),
    item({ id: 'flag', position: 1, name: 'Flag Zone', balls: 4 }),
    item({
      id: 'rings',
      position: 2,
      name: 'Tee Rings',
      balls: 3,
      score_entry: 'pad',
      pad_values: [0, 1, 2, 3],
    }),
    item({
      id: 'rp18',
      position: 3,
      name: 'Return Putt 18',
      balls: null,
      score_entry: 'timer',
      level: null,
    }),
  ],
});

/** 09:mm on 17 December 2026, Johannesburg time. */
export const at = (minute: number) => new Date(Date.UTC(2026, 11, 17, 7, minute));
