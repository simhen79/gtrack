import type { PracticeSessionData, SessionItemData } from '@gtrack/types';

/**
 * The live Practice Session on the phone: plain functions over plain state, so the screen
 * keeps one value and every tap makes the next. Only a finished Game's final score leaves the
 * phone; each ball, the clock and the setbacks stay here.
 */

/** A counter Game's ball is a hit or a Miss; a pad Game's is the value tapped. */
export type Ball = 'hit' | 'miss' | number;

export type ItemProgress = {
  /** When the golfer first opened it, so an unfinished Game counts as played. */
  startedAt: string | null;
  balls: Ball[];
  /**
   * Return Putt 18: when the clock started (ms), the hole being played, and each setback's
   * hole. A Game resumed from the server knows only how many setbacks, so their holes are 0.
   */
  clockStartedAt: number | null;
  hole: number;
  setbacks: number[];
  done: boolean;
  /** A finished Game's final score (seconds for the timer), and when it was finished. */
  score: number | null;
  playedAt: string | null;
};

export type LiveSession = {
  id: string;
  status: 'in_progress' | 'completed' | 'abandoned';
  items: SessionItemData[];
  progress: ItemProgress[];
  /** The Session Item on screen. */
  current: number;
};

const fresh = (item: SessionItemData): ItemProgress => ({
  startedAt: item.started_at,
  balls: [],
  clockStartedAt: null,
  hole: 1,
  setbacks: Array.from({ length: item.setbacks ?? 0 }, () => 0),
  done: item.score !== null,
  score: item.score,
  playedAt: item.played_at,
});

/** Picks up a started Practice Session from the server: scored Games stay finished. */
export function begin(session: PracticeSessionData, now: Date): LiveSession {
  const state: LiveSession = {
    id: session.id,
    status: 'in_progress',
    items: session.items,
    progress: session.items.map(fresh),
    current: 0,
  };
  const first = state.progress.findIndex((progress) => !progress.done);
  return open(state, first === -1 ? 0 : first, now);
}

/** Changes the Session Item on screen. Finishing the last one left completes the Practice Session. */
const change = (state: LiveSession, patch: Partial<ItemProgress>): LiveSession => {
  const progress = state.progress.map((item, index) =>
    index === state.current ? { ...item, ...patch } : item,
  );
  return {
    ...state,
    progress,
    status: progress.every((item) => item.done) ? 'completed' : state.status,
  };
};

/** Shows a Session Item, marking it played the first time. */
export function open(state: LiveSession, index: number, now: Date): LiveSession {
  const moved = { ...state, current: index };
  return moved.progress[index].startedAt === null
    ? change(moved, { startedAt: now.toISOString() })
    : moved;
}

/**
 * Whether the Game takes no more balls: every ball is in, or a Streak Game's current Streak
 * has reached its goal. Either way it can be finished, and Undo still works.
 */
export const ballsDone = (item: SessionItemData, progress: ItemProgress) =>
  progress.balls.length >= (item.balls ?? 0) ||
  (item.score_entry === 'streak' && item.goal !== null && streak(progress).current >= item.goal);

const ball = (state: LiveSession, value: Ball): LiveSession => {
  const item = state.items[state.current];
  const progress = state.progress[state.current];
  if (progress.done || ballsDone(item, progress)) return state;
  return change(state, { balls: [...progress.balls, value] });
};

export const hit = (state: LiveSession) => ball(state, 'hit');
export const miss = (state: LiveSession) => ball(state, 'miss');

/** Takes back the last ball. */
export function undo(state: LiveSession): LiveSession {
  const progress = state.progress[state.current];
  if (progress.done) return state;
  return change(state, { balls: progress.balls.slice(0, -1) });
}

/** The running total: hits on the counter, the sum on the pad. */
export const total = (progress: ItemProgress) =>
  progress.balls.reduce<number>(
    (sum, value) => sum + (value === 'hit' ? 1 : value === 'miss' ? 0 : value),
    0,
  );

export const pad = (state: LiveSession, value: number) => ball(state, value);

/** A Streak Game's hits in a row: the current Streak, which a Miss returns to 0, and the best. */
export const streak = (progress: ItemProgress) =>
  progress.balls.reduce(
    ({ current, best }, value) => {
      const next = value === 'hit' ? current + 1 : 0;
      return { current: next, best: Math.max(best, next) };
    },
    { current: 0, best: 0 },
  );

/** The line under the pips: "Ball N of M", noting a reached goal, or that every ball is in. */
export function ballLabel(item: SessionItemData, progress: ItemProgress): string {
  const balls = item.balls ?? 0;
  const played = progress.balls.length;
  if (played >= balls) return `All ${balls} balls in`;
  if (ballsDone(item, progress)) return `Ball ${played} of ${balls} · Goal of ${item.goal} reached`;
  return `Ball ${played + 1} of ${balls}`;
}

/** The final score: the best Streak on a Streak Game, the total on any other. */
const score = (item: SessionItemData, progress: ItemProgress) =>
  item.score_entry === 'streak' ? streak(progress).best : total(progress);

/**
 * Finishes the Session Item on screen. A counter, pad or Streak Game finishes once it takes no
 * more balls, with its total or best Streak as the final score; the warm-up and Drills have no score.
 */
export function finish(state: LiveSession, now: Date): LiveSession {
  const item = state.items[state.current];
  const progress = state.progress[state.current];
  if (progress.done) return state;
  if (item.kind !== 'game') return change(state, { done: true });
  if (item.score_entry === 'timer' || !ballsDone(item, progress)) return state;
  return change(state, { done: true, score: score(item, progress), playedAt: now.toISOString() });
}

/** Return Putt 18 starts its clock with the first putt. */
export function startClock(state: LiveSession, nowMs: number): LiveSession {
  const progress = state.progress[state.current];
  return progress.clockStartedAt === null && !progress.done
    ? change(state, { clockStartedAt: nowMs })
    : state;
}

/** Whole seconds on the clock: the final time once finished. */
export const elapsed = (progress: ItemProgress, nowMs: number) =>
  progress.done && progress.score !== null
    ? progress.score
    : progress.clockStartedAt === null
      ? 0
      : Math.floor((nowMs - progress.clockStartedAt) / 1000);

/** Clears the hole being played; clearing hole 18 stops the clock and finishes the Game. */
export function cleared(state: LiveSession, nowMs: number): LiveSession {
  const progress = state.progress[state.current];
  if (progress.done || progress.clockStartedAt === null) return state;
  if (progress.hole < 18) return change(state, { hole: progress.hole + 1 });
  return change(state, {
    done: true,
    score: elapsed(progress, nowMs),
    playedAt: new Date(nowMs).toISOString(),
  });
}

/**
 * A short opening putt or a missed return sends the golfer back one hole. On hole 1 they stay
 * on hole 1, and it still counts as a setback.
 */
export function backOneHole(state: LiveSession): LiveSession {
  const progress = state.progress[state.current];
  if (progress.done || progress.clockStartedAt === null) return state;
  return change(state, {
    hole: Math.max(1, progress.hole - 1),
    setbacks: [...progress.setbacks, progress.hole],
  });
}

/** Moves on to the next unfinished Session Item, wrapping round to any left behind. */
export function next(state: LiveSession, now: Date): LiveSession {
  const unfinished = state.progress
    .map((progress, index) => ({ progress, index }))
    .filter(({ progress }) => !progress.done)
    .map(({ index }) => index);
  if (unfinished.length === 0) return state;
  return open(state, unfinished.find((index) => index > state.current) ?? unfinished[0], now);
}

/** Ends early: finished Games keep their scores, and an unfinished one counts as played. */
export const end = (state: LiveSession): LiveSession => ({ ...state, status: 'abandoned' });

/** The whole state as the server takes it, keyed by Session Item: the same twice changes nothing. */
export function snapshot(state: LiveSession) {
  return {
    status: state.status,
    items: state.items
      .map((item, index) => ({ item, progress: state.progress[index] }))
      .filter(({ progress }) => progress.startedAt !== null)
      .map(({ item, progress }) => ({
        id: item.id,
        started_at: progress.startedAt,
        score: progress.score,
        setbacks: setbacksFor(item, progress),
        played_at: progress.playedAt,
      })),
  };
}

/** A timed Game's setbacks go up with its time; other Games have none. */
export const setbacksFor = (item: SessionItemData, progress: ItemProgress) =>
  item.score_entry === 'timer' && progress.score !== null ? progress.setbacks.length : null;
