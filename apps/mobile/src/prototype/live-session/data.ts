// PROTOTYPE (#31 live Practice Session): throwaway, branch prototype/31-live-session only.
// A started Unplanned Session at the Home club, with one of every kind of Session Item the live
// screen must handle. Wording is copied from api/database/catalogue/v1.yaml with Level settings
// filled in. The real SessionItemData has no score entry or pad values yet, so they're stubbed.

import type { SessionItemData } from '@gtrack/types';

export type Entry = 'counter' | 'pad' | 'timer';

export type LiveItem = SessionItemData & {
  /** Games only: how the golfer scores it. */
  entry: Entry | null;
  /** Pad Games only: the keys, in order. */
  padValues: number[] | null;
  /** Drills and the warm-up: what to do. */
  setup: string | null;
};

const base = {
  game_id: null,
  game_version_id: null,
  drill_id: null,
  level: null,
  starting_level: false,
  up: null,
  down: null,
  score_better: null,
  wording: null,
  scoring: null,
  entry: null,
  padValues: null,
  setup: null,
} as const;

export const SESSION = {
  practice_ground_name: 'Home club',
  minutes: 90,
};

export const ITEMS: LiveItem[] = [
  {
    ...base,
    id: 'i0',
    position: 0,
    kind: 'warm_up',
    sg_category: null,
    facility_id: 'f-range',
    facility_name: 'Range bay',
    name: 'Warm-up',
    minutes: 5,
    balls: null,
    setup: 'Ten easy wedge swings, then five with a 7-iron. No targets yet.',
  },
  {
    ...base,
    id: 'i1',
    position: 1,
    kind: 'drill',
    sg_category: 'approach',
    facility_id: 'f-range',
    facility_name: 'Range bay',
    name: 'Short Middle Long',
    minutes: 6,
    balls: 9,
    drill_id: 'd1',
    setup:
      'Pick a flag and hit your usual club at it. Then hit the next longer club at a spot 10 m beyond it, and the next shorter club at a spot 10 m short, on the same line. Go round three times.',
  },
  {
    ...base,
    id: 'i2',
    position: 2,
    kind: 'game',
    sg_category: 'approach',
    facility_id: 'f-range',
    facility_name: 'Range bay',
    name: 'Flag Zone 100-150',
    minutes: 7,
    balls: 10,
    game_id: 'g2',
    level: 3,
    up: 5,
    down: 3,
    score_better: 'higher',
    wording:
      'Pick a flag between 100 and 150 m away and hit 10 balls at it. A ball is a hit when it first lands within 12 m of the flag.',
    scoring: '1 point per hit. Judge where the ball first lands, not where it stops.',
    entry: 'counter',
  },
  {
    ...base,
    id: 'i3',
    position: 3,
    kind: 'game',
    sg_category: 'short_game',
    facility_id: 'f-chip',
    facility_name: 'Chipping area',
    name: 'Tee Rings',
    minutes: 15,
    balls: 12,
    game_id: 'g3',
    level: 3,
    up: 20,
    down: 16,
    score_better: 'higher',
    wording:
      'Push a tee into the green, or into a flat patch of grass, as the target. Mark three rings round it with more tees: 1 m, 2 m and 3 m from it. Chip 12 balls from different spots.',
    scoring:
      'Each ball scores 3 inside the inner ring, 2 inside the middle ring, 1 inside the outer ring, and 0 outside.',
    entry: 'pad',
    padValues: [0, 1, 2, 3],
  },
  {
    ...base,
    id: 'i4',
    position: 4,
    kind: 'drill',
    sg_category: 'putting',
    facility_id: 'f-putt',
    facility_name: 'Putting green',
    name: 'Gate',
    minutes: 5,
    balls: 10,
    drill_id: 'd4',
    setup:
      'Push a tee into the green either side of the putter head, with just room for it to pass. Putt from 1 to 3 m without touching either tee.',
  },
  {
    ...base,
    id: 'i5',
    position: 5,
    kind: 'game',
    sg_category: 'putting',
    facility_id: 'f-putt',
    facility_name: 'Putting green',
    name: 'Long-Putt Proximity',
    minutes: 5,
    balls: 10,
    game_id: 'g5',
    level: 3,
    starting_level: true,
    up: 17,
    down: 21,
    score_better: 'lower',
    wording: 'Hit 10 putts from 10 m, each from a different line to the hole.',
    scoring:
      'Each putt scores 0 if holed, 1 if it stops within a putter length of the hole, 2 within two putter lengths, and 4 beyond that.',
    entry: 'pad',
    padValues: [0, 1, 2, 4],
  },
  {
    ...base,
    id: 'i6',
    position: 6,
    kind: 'game',
    sg_category: 'putting',
    facility_id: 'f-putt',
    facility_name: 'Putting green',
    name: 'Return Putt 18',
    minutes: 25,
    balls: null,
    game_id: 'g6',
    score_better: 'lower',
    wording:
      "Play the 18-hole putting course in order with one ball. Start each hole's opening putt where that green is laid out. The opening putt must finish past the hole, then hole the return putt. Holing the opening putt clears the hole too. Leaving the opening putt short, or missing the return, sends you back one hole; on hole 1 you stay on hole 1. Start the timer with your first putt and stop it when you clear hole 18.",
    scoring:
      'Your time from the first putt to clearing hole 18, with the number of times you went back one hole noted beside it.',
    entry: 'timer',
  },
];

/** Return Putt 18's best time here, for the timer to show beside the clock. */
export const RETURN_PUTT_BEST_SECONDS = 1342;
