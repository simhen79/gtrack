import {
  ballLabel,
  backOneHole,
  begin,
  cleared,
  end,
  elapsed,
  finish,
  hit,
  miss,
  next,
  open,
  pad,
  snapshot,
  startClock,
  streak,
  total,
  undo,
} from '../live-session';
import { at, item, session } from '../../testing/fixtures';

it('counts hits on the counter, records each ball as a hit or a Miss, and Undo takes back the last ball', () => {
  let state = begin(session(), at(0));
  state = { ...state, current: 1 };

  state = hit(state);
  state = miss(state);
  state = hit(state);
  expect(state.progress[1].balls).toEqual(['hit', 'miss', 'hit']);
  expect(total(state.progress[1])).toBe(2);

  state = undo(state);
  state = undo(state);
  expect(state.progress[1].balls).toEqual(['hit']);
  expect(total(state.progress[1])).toBe(1);
});

it("adds up the pad, keeps each ball's value, takes no more balls than the Game has, and finishes with the total", () => {
  let state = open(begin(session(), at(0)), 2, at(1));

  state = pad(state, 3);
  state = pad(state, 0);
  expect(finish(state, at(5))).toBe(state);
  state = pad(state, 2);
  state = pad(state, 3);
  expect(state.progress[2].balls).toEqual([3, 0, 2]);
  expect(total(state.progress[2])).toBe(5);

  state = finish(state, at(6));
  expect(state.progress[2]).toMatchObject({ done: true, score: 5, playedAt: at(6).toISOString() });
  expect(undo(state)).toBe(state);
});

it('runs the Return Putt 18 clock, moves on a hole with Cleared, and records each setback with the hole it happened on', () => {
  let state = open(begin(session(), at(0)), 3, at(1));
  expect(elapsed(state.progress[3], at(2).getTime())).toBe(0);

  state = startClock(state, at(2).getTime());
  expect(elapsed(state.progress[3], at(2).getTime() + 65_400)).toBe(65);

  // On hole 1 the golfer stays on hole 1, but it still counts as going back.
  state = backOneHole(state);
  expect(state.progress[3]).toMatchObject({ hole: 1, setbacks: [1] });
  state = cleared(state, at(3).getTime());
  state = cleared(state, at(4).getTime());
  state = cleared(state, at(5).getTime());
  expect(state.progress[3].hole).toBe(4);
  state = backOneHole(state);
  expect(state.progress[3]).toMatchObject({ hole: 3, setbacks: [1, 4] });
});

it('finishes Return Putt 18 on clearing hole 18, with the time in seconds and the setbacks', () => {
  let state = open(begin(session(), at(0)), 3, at(1));
  state = startClock(state, at(2).getTime());
  state = backOneHole(state);
  for (let hole = 1; hole < 18; hole++) state = cleared(state, at(10).getTime());
  expect(state.progress[3]).toMatchObject({ hole: 18, done: false });

  state = cleared(state, at(24).getTime() + 30_000);

  expect(state.progress[3]).toMatchObject({
    done: true,
    score: 22 * 60 + 30,
    setbacks: [1],
    playedAt: new Date(at(24).getTime() + 30_000).toISOString(),
  });
});

it('opens the first Session Item at once, keeps when each was first opened, and keeps a Game left part-way', () => {
  let state = begin(session(), at(0));
  expect(state.current).toBe(0);
  expect(state.progress[0].startedAt).toBe(at(0).toISOString());

  state = open(state, 1, at(2));
  state = hit(state);
  state = open(state, 2, at(3));
  state = open(state, 1, at(9));

  expect(state.progress[1]).toMatchObject({ startedAt: at(2).toISOString(), balls: ['hit'] });
  expect(state.progress[3].startedAt).toBeNull();
});

it('moves to the next unfinished Session Item, and completes the Practice Session when every one is done', () => {
  let state = finish(begin(session(), at(0)), at(1));
  state = next(state, at(1));
  expect(state.current).toBe(1);

  // Skip ahead to the pad Game and finish it, leaving the counter Game unfinished.
  state = open(state, 2, at(2));
  for (const value of [1, 2, 3]) state = pad(state, value);
  state = next(finish(state, at(3)), at(3));
  expect(state.current).toBe(3);
  state = startClock(state, at(4).getTime());
  for (let hole = 1; hole <= 18; hole++) state = cleared(state, at(30).getTime());
  state = next(state, at(30));
  expect(state).toMatchObject({ current: 1, status: 'in_progress' });

  for (let ball = 0; ball < 4; ball++) state = miss(state);
  state = finish(state, at(31));
  expect(state.status).toBe('completed');
});

it('completes the Practice Session when the last Session Item left is a timed Game cleared on hole 18', () => {
  let state = begin(session(), at(0));
  for (const index of [0, 1, 2]) {
    state = open(state, index, at(1));
    for (let ball = 0; ball < 4; ball++)
      state = state.items[index].score_entry === 'pad' ? pad(state, 1) : miss(state);
    state = finish(state, at(2));
  }
  expect(state.status).toBe('in_progress');

  state = open(state, 3, at(3));
  state = startClock(state, at(3).getTime());
  for (let hole = 1; hole <= 18; hole++) state = cleared(state, at(40).getTime());

  expect(state.status).toBe('completed');
});

it("ends early as abandoned, uploading finished Games' scores and an unfinished Game with no score", () => {
  let state = open(begin(session(), at(0)), 2, at(1));
  for (const value of [1, 2, 3]) state = pad(state, value);
  state = open(finish(state, at(2)), 3, at(3));
  state = startClock(state, at(3).getTime());
  state = backOneHole(state);

  state = end(state);

  expect(snapshot(state)).toEqual({
    status: 'abandoned',
    items: [
      { id: 'warm', started_at: at(0).toISOString(), score: null, setbacks: null, played_at: null },
      {
        id: 'rings',
        started_at: at(1).toISOString(),
        score: 6,
        setbacks: null,
        played_at: at(2).toISOString(),
      },
      { id: 'rp18', started_at: at(3).toISOString(), score: null, setbacks: null, played_at: null },
    ],
  });
});

it("uploads a timed Game's setbacks as a count, and leaves out Session Items never opened", () => {
  let state = open(begin(session(), at(0)), 3, at(1));
  state = startClock(state, at(1).getTime());
  state = backOneHole(state);
  state = cleared(state, at(2).getTime());
  state = backOneHole(state);
  for (let hole = 1; hole <= 18; hole++) state = cleared(state, at(21).getTime());

  expect(snapshot(state).items).toEqual([
    { id: 'warm', started_at: at(0).toISOString(), score: null, setbacks: null, played_at: null },
    {
      id: 'rp18',
      started_at: at(1).toISOString(),
      score: 20 * 60,
      setbacks: 2,
      played_at: at(21).toISOString(),
    },
  ]);
});

it('resumes from the server with scored Games finished, on the first Session Item left to play', () => {
  const resumed = session();
  resumed.items[0] = { ...resumed.items[0], started_at: at(0).toISOString() };
  resumed.items[1] = {
    ...resumed.items[1],
    started_at: at(1).toISOString(),
    score: 3,
    played_at: at(5).toISOString(),
  };

  const state = begin(resumed, at(20));

  expect(state.progress[1]).toMatchObject({ done: true, score: 3 });
  // The warm-up has no score, so the server can't say it was done.
  expect(state.current).toBe(0);
  expect(state.progress[0].startedAt).toBe(at(0).toISOString());
});

it('uploads a resumed timed Game with the setbacks the server already has', () => {
  const resumed = session();
  resumed.items[3] = {
    ...resumed.items[3],
    started_at: at(1).toISOString(),
    score: 1342,
    setbacks: 3,
    played_at: at(25).toISOString(),
  };

  const state = begin(resumed, at(30));

  expect(snapshot(state).items).toContainEqual({
    id: 'rp18',
    started_at: at(1).toISOString(),
    score: 1342,
    setbacks: 3,
    played_at: at(25).toISOString(),
  });
});

/** A started session of one Game, scored this way, on screen. */
const oneGame = (overrides: Parameters<typeof item>[0]) =>
  begin({ ...session(), items: [item({ id: 'game', ...overrides })] }, at(0));

const play = (state: ReturnType<typeof oneGame>, balls: ('hit' | 'miss')[]) =>
  balls.reduce((next, ball) => (ball === 'hit' ? hit(next) : miss(next)), state);

it("counts a Streak Game's hits in a row, starts again from 0 on a Miss, and finishes with the best Streak", () => {
  let state = play(oneGame({ score_entry: 'streak', balls: 4 }), ['hit', 'hit', 'miss', 'hit']);

  expect(streak(state.progress[0])).toEqual({ current: 1, best: 2 });

  state = finish(state, at(5));
  expect(state.progress[0]).toMatchObject({ done: true, score: 2 });
});

it("takes back a Streak Game's balls with Undo, putting the current and best Streak back too", () => {
  let state = play(oneGame({ score_entry: 'streak', balls: 4 }), ['hit', 'hit', 'miss', 'hit']);

  state = undo(undo(state));

  expect(streak(state.progress[0])).toEqual({ current: 2, best: 2 });
});

it('takes no more balls once the current Streak reaches the goal, finishes with the goal, and still lets Undo work', () => {
  let state = play(oneGame({ score_entry: 'streak', balls: 10, goal: 6 }), [
    'miss',
    'hit',
    'hit',
    'hit',
    'hit',
    'hit',
    'hit',
  ]);
  expect(streak(state.progress[0])).toEqual({ current: 6, best: 6 });

  expect(hit(state)).toBe(state);
  expect(miss(state)).toBe(state);
  const undone = undo(state);
  expect(streak(undone.progress[0])).toEqual({ current: 5, best: 5 });
  expect(finish(undone, at(5))).toBe(undone);

  state = finish(state, at(6));
  expect(state.progress[0]).toMatchObject({ done: true, score: 6 });
});

it('finishes a Streak Game with no goal with its best Streak once the last ball is in', () => {
  let state = play(oneGame({ score_entry: 'streak', balls: 5 }), ['hit', 'hit', 'hit', 'miss']);
  expect(finish(state, at(5))).toBe(state);

  state = finish(hit(state), at(6));

  expect(state.progress[0]).toMatchObject({ done: true, score: 3 });
});

it('still finishes a counter Game with its total hits', () => {
  const state = play(oneGame({ score_entry: 'counter', balls: 4 }), ['hit', 'hit', 'miss', 'hit']);

  expect(finish(state, at(5)).progress[0]).toMatchObject({ done: true, score: 3 });
});

it('keeps "Ball N of M" under the pips, and says so once a Streak Game reaches its goal', () => {
  let state = play(oneGame({ score_entry: 'streak', balls: 24, goal: 6 }), ['miss', 'hit']);
  expect(ballLabel(state.items[0], state.progress[0])).toBe('Ball 3 of 24');

  state = play(state, ['hit', 'hit', 'hit', 'hit', 'hit']);
  expect(ballLabel(state.items[0], state.progress[0])).toBe('Ball 7 of 24 · Goal of 6 reached');

  state = play(oneGame({ score_entry: 'counter', balls: 2 }), ['hit', 'miss']);
  expect(ballLabel(state.items[0], state.progress[0])).toBe('All 2 balls in');
});
