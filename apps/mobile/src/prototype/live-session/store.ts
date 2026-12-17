// PROTOTYPE (#31 live Practice Session): throwaway, branch prototype/31-live-session only.
// The live-session state every variant reads, in memory. It lives in the route, so flipping
// variants keeps the golfer at the same point in the session. The real build keeps this in
// SQLite and tests it with Jest; here it only has to behave.

import { useCallback, useEffect, useMemo, useReducer, useState } from 'react';
import { ITEMS, type LiveItem } from './data';

export type ItemState = {
  /** Set when the golfer first opens the Session Item, so an unfinished Game counts as played. */
  startedAt: number | null;
  /** Counter Games: hits so far. */
  count: number;
  /** Pad Games: each ball's value, in order. */
  taps: number[];
  /** Timer Games: when the clock started, the current hole and the times sent back one hole. */
  clockStartedAt: number | null;
  hole: number;
  setbacks: number;
  /** The hole each setback happened on, for pips that mark them. */
  setbackHoles: number[];
  /** Set when finished: the final score (seconds for the timer), or null for a Drill. */
  done: boolean;
  score: number | null;
};

export type SessionStatus = 'in_progress' | 'completed' | 'abandoned';

type State = {
  current: number;
  status: SessionStatus;
  items: ItemState[];
  /** Finished Games whose score hasn't reached the server yet. */
  queued: string[];
  /** While a reconnect uploads: how long the queue was when it started. */
  uploading: { of: number } | null;
};

const blank = (): ItemState => ({
  startedAt: null,
  count: 0,
  taps: [],
  clockStartedAt: null,
  hole: 1,
  setbacks: 0,
  setbackHoles: [],
  done: false,
  score: null,
});

const initial = (): State => ({
  current: 0,
  status: 'in_progress',
  items: ITEMS.map((_, i) => ({ ...blank(), startedAt: i === 0 ? Date.now() : null })),
  queued: [],
  uploading: null,
});

type Action =
  | { type: 'open'; index: number }
  | { type: 'count'; by: 1 | -1 }
  | { type: 'tap'; value: number }
  | { type: 'undo' }
  | { type: 'startClock' }
  | { type: 'cleared'; online: boolean }
  | { type: 'backOne' }
  | { type: 'finish'; online: boolean }
  | { type: 'next' }
  | { type: 'end' }
  | { type: 'uploadStep' }
  | { type: 'reset' };

const patch = (state: State, change: Partial<ItemState>): State => ({
  ...state,
  items: state.items.map((item, i) => (i === state.current ? { ...item, ...change } : item)),
});

function reduce(state: State, action: Action): State {
  const item = state.items[state.current];
  const def = ITEMS[state.current];
  switch (action.type) {
    case 'open': {
      const items = state.items.map((it, i) =>
        i === action.index && it.startedAt === null ? { ...it, startedAt: Date.now() } : it,
      );
      return { ...state, current: action.index, items };
    }
    case 'count':
      return patch(state, { count: Math.max(0, item.count + action.by) });
    case 'tap':
      if (def.balls !== null && item.taps.length >= def.balls) return state;
      return patch(state, { taps: [...item.taps, action.value] });
    case 'undo':
      return patch(state, { taps: item.taps.slice(0, -1) });
    case 'startClock':
      return item.clockStartedAt ? state : patch(state, { clockStartedAt: Date.now() });
    case 'cleared': {
      if (!item.clockStartedAt) return patch(state, { clockStartedAt: Date.now() });
      if (item.hole < 18) return patch(state, { hole: item.hole + 1 });
      // Clearing hole 18 stops the clock and finishes the Game.
      return reduce(state, { type: 'finish', online: action.online });
    }
    case 'backOne':
      // Hole 1 stays on hole 1, but still counts as a setback. Open question for the spec.
      return patch(state, {
        hole: Math.max(1, item.hole - 1),
        setbacks: item.setbacks + 1,
        setbackHoles: [...item.setbackHoles, item.hole],
      });
    case 'finish': {
      if (item.done) return state;
      const score =
        def.kind !== 'game'
          ? null
          : def.entry === 'counter'
            ? item.count
            : def.entry === 'pad'
              ? item.taps.reduce((a, b) => a + b, 0)
              : item.clockStartedAt
                ? Math.round((Date.now() - item.clockStartedAt) / 1000)
                : null;
      const next = patch(state, { done: true, score });
      return def.kind === 'game' && !action.online
        ? { ...next, queued: [...next.queued, def.id] }
        : next;
    }
    case 'next': {
      const after = state.items.findIndex((it, i) => i > state.current && !it.done);
      const any = after === -1 ? state.items.findIndex((it) => !it.done) : after;
      if (any === -1) return { ...state, status: 'completed' };
      return reduce(state, { type: 'open', index: any });
    }
    case 'end':
      return { ...state, status: 'abandoned' };
    case 'uploadStep': {
      if (!state.queued.length) return { ...state, uploading: null };
      const of = state.uploading?.of ?? state.queued.length;
      return {
        ...state,
        queued: state.queued.slice(1),
        uploading: state.queued.length > 1 ? { of } : null,
      };
    }
    case 'reset':
      return initial();
  }
}

export type Connection =
  | { kind: 'online' }
  | { kind: 'offline'; saved: number }
  | { kind: 'uploading'; sent: number; of: number };

export function useLiveSession(online: boolean) {
  const [state, dispatch] = useReducer(reduce, undefined, initial);

  // Coming back online sends the queue one score at a time, so "Uploading N of M" shows.
  useEffect(() => {
    if (!online || !state.queued.length) return;
    const timer = setTimeout(() => dispatch({ type: 'uploadStep' }), 700);
    return () => clearTimeout(timer);
  }, [online, state.queued.length]);

  const of = state.uploading?.of ?? state.queued.length;
  const connection: Connection = !online
    ? { kind: 'offline', saved: state.queued.length }
    : state.queued.length
      ? { kind: 'uploading', sent: of - state.queued.length + 1, of }
      : { kind: 'online' };

  const actions = useMemo(
    () => ({
      open: (index: number) => dispatch({ type: 'open', index }),
      count: (by: 1 | -1) => dispatch({ type: 'count', by }),
      tap: (value: number) => dispatch({ type: 'tap', value }),
      undo: () => dispatch({ type: 'undo' }),
      startClock: () => dispatch({ type: 'startClock' }),
      backOne: () => dispatch({ type: 'backOne' }),
      next: () => dispatch({ type: 'next' }),
      end: () => dispatch({ type: 'end' }),
      reset: () => dispatch({ type: 'reset' }),
    }),
    [],
  );
  const finish = useCallback(() => dispatch({ type: 'finish', online }), [online]);
  const cleared = useCallback(() => dispatch({ type: 'cleared', online }), [online]);

  const current: LiveItem = ITEMS[state.current];
  const now = state.items[state.current];
  return {
    items: ITEMS,
    states: state.items,
    index: state.current,
    item: current,
    state: now,
    status: state.status,
    connection,
    /** The running total for the current Game, whatever its entry. */
    total: current.entry === 'pad' ? now.taps.reduce((a, b) => a + b, 0) : now.count,
    ...actions,
    finish,
    cleared,
  };
}

export type Live = ReturnType<typeof useLiveSession>;

/** Ticks every 250ms while a clock runs, for the timer's display. */
export function useNow(running: boolean) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(timer);
  }, [running]);
  return now;
}

export const clock = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

/** Where a finished score leaves the golfer against the Level's targets. */
export function verdict(item: LiveItem, score: number) {
  if (item.level === null || item.up === null || item.down === null || !item.score_better)
    return null;
  const higher = item.score_better === 'higher';
  if (higher ? score >= item.up : score <= item.up)
    return { tone: 'up' as const, words: `Counts towards Level ${item.level + 1}` };
  if (higher ? score <= item.down : score >= item.down)
    return { tone: 'down' as const, words: `Counts towards Level ${item.level - 1}` };
  return { tone: 'hold' as const, words: `Between targets. Staying at Level ${item.level}` };
}
