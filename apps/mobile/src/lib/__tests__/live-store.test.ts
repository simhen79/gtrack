import { Offline, SignedOut } from '../api';
import {
  backOneHole,
  cleared,
  end,
  finish,
  hit,
  miss,
  open,
  pad,
  startClock,
  type LiveSession,
} from '../live-session';
import { openLiveStore, type Snapshot } from '../live-store';
import { at, session } from '../../testing/fixtures';
import { memoryDb } from '../../testing/memory-db';

/**
 * The server, as far as the store sees it: it takes each upload or fails like the network or
 * the server would, ignores one older than what it holds, and answers with the session's status.
 */
function fakeServer() {
  const server = {
    uploads: [] as Snapshot[],
    held: null as Snapshot | null,
    failWith: null as unknown,
    upload: async (id: string, body: Snapshot) => {
      if (server.failWith) throw server.failWith;
      server.uploads.push(body);
      if (!server.held || body.revision >= server.held.revision) server.held = body;
      return { status: server.held.status };
    },
    notes: [] as { id: string; note: string }[],
    noteFailsWith: null as unknown,
    saveNote: async (id: string, note: string) => {
      if (server.noteFailsWith) throw server.noteFailsWith;
      server.notes.push({ id, note });
    },
  };
  return server;
}

/** Each tap goes through the store, as on the live screen. */
async function play(
  store: { save: (state: LiveSession) => Promise<void> },
  state: LiveSession,
  ...taps: ((state: LiveSession) => LiveSession)[]
) {
  for (const tap of taps) {
    state = tap(state);
    await store.save(state);
  }
  return state;
}

it('restores the same Session Item, counter, timer and setbacks when the app is killed mid-Game and reopened', async () => {
  const db = memoryDb();
  const server = fakeServer();
  const store = await openLiveStore(db, server.upload, server.saveNote);
  let state = await store.begin(session(), at(0));

  state = await play(
    store,
    state,
    (live) => open(live, 1, at(1)),
    hit,
    miss,
    hit,
    (live) => open(live, 3, at(2)),
    (live) => startClock(live, at(3).getTime()),
    (live) => cleared(live, at(4).getTime()),
    (live) => cleared(live, at(5).getTime()),
    backOneHole,
  );

  const reopened = await openLiveStore(db, server.upload, server.saveNote);
  const resumed = await reopened.resume();
  expect(resumed).toEqual(state);
  expect(resumed?.current).toBe(3);
  expect(resumed?.progress[1].balls).toEqual(['hit', 'miss', 'hit']);
  expect(resumed?.progress[3]).toMatchObject({
    clockStartedAt: at(3).getTime(),
    hole: 2,
    setbacks: [3],
  });
});

it('keeps Session Items finished with no connection on the phone, marked dirty, and sends them in one upload when it returns', async () => {
  const server = fakeServer();
  const store = await openLiveStore(memoryDb(), server.upload, server.saveNote);
  let state = await store.begin(session(), at(0));
  server.failWith = new Offline();

  state = await play(
    store,
    state,
    (live) => open(live, 1, at(1)),
    hit,
    hit,
    miss,
    hit,
    (live) => finish(live, at(3)),
  );
  expect(await store.sync()).toMatchObject({ kind: 'failed', pending: 1 });
  state = await play(
    store,
    state,
    (live) => open(live, 2, at(4)),
    (live) => pad(live, 3),
    (live) => pad(live, 2),
    (live) => pad(live, 0),
    (live) => finish(live, at(6)),
  );
  expect(await store.sync()).toMatchObject({ kind: 'failed', pending: 2 });
  expect(await store.pending()).toBe(2);
  expect(server.uploads).toEqual([]);

  server.failWith = null;
  expect(await store.sync()).toEqual({ kind: 'uploaded' });
  expect(server.uploads).toHaveLength(1);
  expect(server.uploads[0]).toMatchObject({ status: 'in_progress' });
  expect(server.uploads[0].items).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ id: 'flag', score: 3, played_at: at(3).toISOString() }),
      expect.objectContaining({ id: 'rings', score: 5, played_at: at(6).toISOString() }),
    ]),
  );
  expect(await store.pending()).toBe(0);

  // Nothing new: the repeat only asks whether the session is still in progress.
  expect(await store.sync()).toEqual({ kind: 'nothing' });
  expect(server.uploads[1]).toEqual(server.uploads[0]);
});

it('discards nothing when an upload gets a 401 or an access error, and tries again later', async () => {
  const db = memoryDb();
  const server = fakeServer();
  const store = await openLiveStore(db, server.upload, server.saveNote);
  let state = await store.begin(session(), at(0));
  state = await play(
    store,
    state,
    (live) => open(live, 1, at(1)),
    hit,
    hit,
    hit,
    miss,
    (live) => finish(live, at(3)),
  );

  server.failWith = new SignedOut();
  expect(await store.sync()).toMatchObject({ kind: 'failed', pending: 1 });
  server.failWith = new Error('The server answered 403.');
  expect(await store.sync()).toMatchObject({ kind: 'failed', pending: 1 });
  expect(await (await openLiveStore(db, server.upload, server.saveNote)).resume()).toEqual(state);

  server.failWith = null;
  expect(await store.sync()).toEqual({ kind: 'uploaded' });
  expect(server.uploads[0].items).toContainEqual(expect.objectContaining({ id: 'flag', score: 3 }));
});

it('keeps a change made while an upload is on its way dirty after that older upload is confirmed', async () => {
  const server = fakeServer();
  const onTheWay: (() => void)[] = [];
  const slow = (id: string, body: Snapshot) =>
    new Promise<{ status: string }>((resolve) => {
      onTheWay.push(() => resolve(server.upload(id, body)));
    });
  /** Lets the upload on its way reach the server. */
  const arrive = async () => {
    while (onTheWay.length === 0) await new Promise((resolve) => setTimeout(resolve, 0));
    onTheWay.shift()!();
  };
  const store = await openLiveStore(memoryDb(), slow, server.saveNote);
  let state = await store.begin(session(), at(0));
  state = await play(
    store,
    state,
    (live) => open(live, 1, at(1)),
    hit,
    hit,
    hit,
    hit,
    (live) => finish(live, at(3)),
  );

  const first = store.sync();
  state = await play(
    store,
    state,
    (live) => open(live, 2, at(4)),
    (live) => pad(live, 1),
    (live) => pad(live, 1),
    (live) => pad(live, 1),
    (live) => finish(live, at(6)),
  );
  await arrive();
  expect(await first).toEqual({ kind: 'uploaded' });
  expect(server.uploads[0].items).not.toContainEqual(expect.objectContaining({ id: 'rings' }));
  expect(await store.pending()).toBe(1);

  const second = store.sync();
  await arrive();
  expect(await second).toEqual({ kind: 'uploaded' });
  expect(server.uploads[1].revision).toBeGreaterThan(server.uploads[0].revision);
  expect(server.uploads[1].items).toContainEqual(
    expect.objectContaining({ id: 'rings', score: 3 }),
  );
  expect(await store.pending()).toBe(0);
});

it('wipes the local rows once the final upload is confirmed, and refuses a new Practice Session until then', async () => {
  const db = memoryDb();
  const server = fakeServer();
  const store = await openLiveStore(db, server.upload, server.saveNote);
  let state = await store.begin(session(), at(0));
  state = await play(
    store,
    state,
    (live) => open(live, 1, at(1)),
    hit,
    hit,
    miss,
    miss,
    (live) => finish(live, at(3)),
  );
  expect(await store.canStart()).toBe(false);

  server.failWith = new Offline();
  state = await play(store, state, end);
  expect(await store.sync()).toMatchObject({ kind: 'failed' });
  const reopened = await openLiveStore(db, server.upload, server.saveNote);
  expect(await reopened.resume()).toEqual(state);
  expect(await reopened.canStart()).toBe(false);
  await expect(reopened.begin({ ...session(), id: 'next' }, at(30))).rejects.toThrow(
    'Upload the last Practice Session before starting another.',
  );

  server.failWith = null;
  expect(await reopened.sync()).toEqual({ kind: 'ended', status: 'abandoned', elsewhere: false });
  expect(server.uploads.at(-1)).toMatchObject({ status: 'abandoned' });
  expect(await reopened.resume()).toBeNull();
  expect(await reopened.canStart()).toBe(true);
  expect((await reopened.begin({ ...session(), id: 'next' }, at(30))).id).toBe('next');
});

it('wipes the local rows when the Practice Session was abandoned on the web, since the server takes no more uploads', async () => {
  const server = fakeServer();
  const store = await openLiveStore(
    memoryDb(),
    async (id, body) => {
      await server.upload(id, body);
      return { status: 'abandoned' };
    },
    server.saveNote,
  );
  let state = await store.begin(session(), at(0));
  state = await play(store, state, (live) => open(live, 1, at(1)));

  expect(await store.sync()).toEqual({ kind: 'ended', status: 'abandoned', elsewhere: true });
  expect(await store.resume()).toBeNull();
  expect(await store.canStart()).toBe(true);
});

it('wipes the local rows when the Practice Session was abandoned on the web after everything was uploaded', async () => {
  const server = fakeServer();
  let status = 'in_progress';
  const store = await openLiveStore(
    memoryDb(),
    async (id, body) => {
      await server.upload(id, body);
      return { status };
    },
    server.saveNote,
  );
  let state = await store.begin(session(), at(0));
  state = await play(store, state, (live) => open(live, 1, at(1)));
  expect(await store.sync()).toEqual({ kind: 'uploaded' });

  status = 'abandoned';
  expect(await store.sync()).toEqual({ kind: 'ended', status: 'abandoned', elsewhere: true });
  expect(await store.resume()).toBeNull();
  expect(await store.canStart()).toBe(true);
});

it('tells every upload that overlaps an Abandon on the web that it happened there', async () => {
  const server = fakeServer();
  const store = await openLiveStore(
    memoryDb(),
    async (id, body) => {
      await server.upload(id, body);
      return { status: 'abandoned' };
    },
    server.saveNote,
  );
  let state = await store.begin(session(), at(0));
  state = await play(store, state, (live) => open(live, 1, at(1)));

  // On opening the app, the live screen and the network listener both upload at once.
  const both = await Promise.all([store.sync(), store.sync()]);

  expect(both).toEqual([
    { kind: 'ended', status: 'abandoned', elsewhere: true },
    { kind: 'ended', status: 'abandoned', elsewhere: true },
  ]);
  expect(await store.resume()).toBeNull();
});

it('keeps the newer scores when an older upload reaches the server after a newer one', async () => {
  const server = fakeServer();
  const onTheWay: (() => void)[] = [];
  const slow = (id: string, body: Snapshot) =>
    new Promise<{ status: string }>((resolve) => {
      onTheWay.push(() => resolve(server.upload(id, body)));
    });
  const store = await openLiveStore(memoryDb(), slow, server.saveNote);
  let state = await store.begin(session(), at(0));
  state = await play(
    store,
    state,
    (live) => open(live, 1, at(1)),
    hit,
    hit,
    hit,
    hit,
    (live) => finish(live, at(3)),
  );
  const older = store.sync();
  state = await play(
    store,
    state,
    (live) => open(live, 2, at(4)),
    (live) => pad(live, 1),
    (live) => pad(live, 1),
    (live) => pad(live, 1),
    (live) => finish(live, at(6)),
  );
  const newer = store.sync();
  while (onTheWay.length < 2) await new Promise((resolve) => setTimeout(resolve, 0));

  onTheWay[1]();
  expect(await newer).toEqual({ kind: 'uploaded' });
  onTheWay[0]();
  expect(await older).toEqual({ kind: 'uploaded' });

  expect(server.held?.items).toContainEqual(expect.objectContaining({ id: 'rings', score: 3 }));
  expect(await store.pending()).toBe(0);
});

describe('Session Note', () => {
  /** A Practice Session played and ended early, as the end screen finds it. */
  async function ended(store: Awaited<ReturnType<typeof openLiveStore>>) {
    const state = await store.begin(session(), at(0));
    return play(store, state, (live) => open(live, 1, at(1)), end);
  }

  it('keeps a note being typed on the end screen when the app is killed and reopened', async () => {
    const db = memoryDb();
    const server = fakeServer();
    server.failWith = new Offline();
    const store = await openLiveStore(db, server.upload, server.saveNote);
    await ended(store);

    await store.writeNote('session', 'Hold');
    await store.writeNote('session', 'Hold the finish');

    const reopened = await openLiveStore(db, server.upload, server.saveNote);
    expect(await reopened.unsentNote('session')).toBe('Hold the finish');
  });

  it('keeps a note written with no connection marked unsent, and sends it when the connection returns', async () => {
    const server = fakeServer();
    const store = await openLiveStore(memoryDb(), server.upload, server.saveNote);
    await ended(store);
    expect(await store.sync()).toMatchObject({ kind: 'ended' });
    server.failWith = new Offline();
    server.noteFailsWith = new Offline();

    await store.writeNote('session', 'Tempo, not grip.');
    await store.sync();
    expect(await store.unsentNote('session')).toBe('Tempo, not grip.');
    expect(server.notes).toEqual([]);

    server.failWith = null;
    server.noteFailsWith = null;
    await store.sync();
    expect(server.notes).toEqual([{ id: 'session', note: 'Tempo, not grip.' }]);
    expect(await store.unsentNote('session')).toBeNull();
  });

  it('sends the final state upload first and the note after it when the connection returns', async () => {
    const server = fakeServer();
    const calls: string[] = [];
    const store = await openLiveStore(
      memoryDb(),
      async (id, body) => {
        const answer = await server.upload(id, body);
        calls.push(`upload ${body.status}`);
        return answer;
      },
      async (id, note) => {
        await server.saveNote(id, note);
        calls.push(`note ${note}`);
      },
    );
    server.failWith = new Offline();
    await ended(store);
    await store.writeNote('session', 'Hold the finish.');

    expect(await store.sync()).toMatchObject({ kind: 'failed' });
    expect(calls).toEqual([]);
    expect(await store.unsentNote('session')).toBe('Hold the finish.');

    server.failWith = null;
    expect(await store.sync()).toMatchObject({ kind: 'ended', status: 'abandoned' });
    expect(calls).toEqual(['upload abandoned', 'note Hold the finish.']);
    expect(await store.unsentNote('session')).toBeNull();
  });

  it('lets the golfer start a new session with a note still unsent once the scores are uploaded, and sends the note later', async () => {
    const server = fakeServer();
    const store = await openLiveStore(memoryDb(), server.upload, server.saveNote);
    await ended(store);
    await store.writeNote('session', 'Low hands on the chips.');
    server.noteFailsWith = new SignedOut();

    expect(await store.sync()).toMatchObject({ kind: 'ended' });
    expect(await store.canStart()).toBe(true);
    server.held = null; // The fake holds one session at a time.
    let next = await store.begin({ ...session(), id: 'next' }, at(30));
    next = await play(store, next, (live) => open(live, 1, at(31)));
    expect(await store.unsentNote('session')).toBe('Low hands on the chips.');

    server.noteFailsWith = null;
    expect(await store.sync()).toEqual({ kind: 'uploaded' });
    expect(server.notes).toEqual([{ id: 'session', note: 'Low hands on the chips.' }]);
    expect(await store.resume()).toEqual(next);
  });

  it("keeps an unconfirmed note when the session's other local rows are wiped, until its own save is confirmed", async () => {
    const db = memoryDb();
    const server = fakeServer();
    const store = await openLiveStore(db, server.upload, server.saveNote);
    await ended(store);
    await store.writeNote('session', 'Tempo, not grip.');
    server.noteFailsWith = new Offline();

    expect(await store.sync()).toMatchObject({ kind: 'ended' });
    expect(await store.resume()).toBeNull();
    const reopened = await openLiveStore(db, server.upload, server.saveNote);
    expect(await reopened.unsentNote('session')).toBe('Tempo, not grip.');

    server.noteFailsWith = null;
    await reopened.sync();
    expect(await reopened.unsentNote('session')).toBeNull();
    expect(server.notes).toEqual([{ id: 'session', note: 'Tempo, not grip.' }]);
  });

  it('sends a later session’s note when an earlier one is refused, and keeps the refused one', async () => {
    const server = fakeServer();
    const store = await openLiveStore(memoryDb(), server.upload, async (id, note) => {
      if (id === 'session') throw new Error('The server answered 404.');
      await server.saveNote(id, note);
    });
    await ended(store);
    await store.writeNote('session', 'Hold the finish.');
    expect(await store.sync()).toMatchObject({ kind: 'ended' });
    server.held = null; // The fake holds one session at a time.
    const next = await store.begin({ ...session(), id: 'next' }, at(30));
    await play(store, next, (live) => open(live, 1, at(31)), end);
    await store.writeNote('next', 'Tempo, not grip.');

    expect(await store.sync()).toMatchObject({ kind: 'ended' });

    expect(server.notes).toEqual([{ id: 'next', note: 'Tempo, not grip.' }]);
    expect(await store.unsentNote('next')).toBeNull();
    expect(await store.unsentNote('session')).toBe('Hold the finish.');
  });

  it('keeps and sends text typed while the note’s save is on its way', async () => {
    const server = fakeServer();
    let arrive = () => {};
    const store = await openLiveStore(
      memoryDb(),
      server.upload,
      (id, note) =>
        new Promise<void>((resolve) => {
          arrive = () => resolve(server.saveNote(id, note));
        }),
    );
    await ended(store);
    expect(await store.sync()).toMatchObject({ kind: 'ended' });
    await store.writeNote('session', 'Hold');

    const sending = store.sync();
    while (server.notes.length === 0) {
      await new Promise((resolve) => setTimeout(resolve, 0));
      arrive();
    }
    await store.writeNote('session', 'Hold the finish.');
    await sending;
    expect(await store.unsentNote('session')).toBe('Hold the finish.');

    const resending = store.sync();
    while (server.notes.length === 1) {
      await new Promise((resolve) => setTimeout(resolve, 0));
      arrive();
    }
    await resending;
    expect(server.notes.map((sent) => sent.note)).toEqual(['Hold', 'Hold the finish.']);
    expect(await store.unsentNote('session')).toBeNull();
  });
});
