import type { PracticeSessionData, SessionItemData } from '@gtrack/types';
import {
  begin as beginLive,
  setbacksFor,
  snapshot,
  type Ball,
  type ItemProgress,
  type LiveSession,
} from './live-session';

/** The calls the store makes to SQLite: expo-sqlite's database on the phone, an in-memory one in Jest. */
export type Db = {
  execAsync(source: string): Promise<void>;
  runAsync(source: string, params: Value[]): Promise<unknown>;
  getAllAsync<T>(source: string, params: Value[]): Promise<T[]>;
  withTransactionAsync(task: () => Promise<void>): Promise<void>;
};

type Value = string | number | null;

/** One upload: the whole state, with the revision that lets the server ignore an older one. */
export type Snapshot = ReturnType<typeof snapshot> & { revision: number };

/** Sends an upload to the server, which answers with the session's status. */
export type UploadClient = (sessionId: string, body: Snapshot) => Promise<{ status: string }>;

/** Saves a Session Note on the server, which takes one only once the session has ended. */
export type NoteClient = (sessionId: string, note: string) => Promise<unknown>;

const TABLES = `
  CREATE TABLE IF NOT EXISTS live_sessions (
    id TEXT PRIMARY KEY NOT NULL,
    status TEXT NOT NULL,
    current INTEGER NOT NULL,
    revision INTEGER NOT NULL,
    confirmed_revision INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS live_session_items (
    id TEXT PRIMARY KEY NOT NULL,
    session_id TEXT NOT NULL REFERENCES live_sessions (id) ON DELETE CASCADE,
    position INTEGER NOT NULL,
    item TEXT NOT NULL,
    started_at TEXT,
    score INTEGER,
    setbacks INTEGER,
    played_at TEXT,
    balls TEXT NOT NULL,
    clock_started_at INTEGER,
    hole INTEGER NOT NULL,
    setback_holes TEXT NOT NULL,
    done INTEGER NOT NULL,
    dirty INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS session_notes (
    session_id TEXT PRIMARY KEY NOT NULL,
    text TEXT NOT NULL,
    revision INTEGER NOT NULL
  );
`;

type SessionRow = {
  id: string;
  status: LiveSession['status'];
  current: number;
  revision: number;
  confirmed_revision: number;
};

type NoteRow = { session_id: string; text: string; revision: number };

type ItemRow = {
  id: string;
  position: number;
  item: string;
  started_at: string | null;
  score: number | null;
  setbacks: number | null;
  played_at: string | null;
  balls: string;
  clock_started_at: number | null;
  hole: number;
  setback_holes: string;
  done: number;
  dirty: number;
};

/**
 * The live Practice Session kept on the phone in SQLite, so it survives a dropped connection
 * and the app being killed. Every tap is saved; uploads send the whole state and are retried
 * until the server confirms them; local rows go only once the final upload is confirmed.
 */
export async function openLiveStore(db: Db, upload: UploadClient, saveNote: NoteClient) {
  await db.execAsync(TABLES);

  // One operation at a time, so a tap's save never interleaves with another's.
  let queue: Promise<unknown> = Promise.resolve();
  const serially = <T>(task: () => Promise<T>): Promise<T> => {
    const run = queue.then(task);
    queue = run.catch(() => undefined);
    return run;
  };

  const sessionRow = async () =>
    (await db.getAllAsync<SessionRow>('SELECT * FROM live_sessions LIMIT 1', []))[0] ?? null;

  const read = async (): Promise<LiveSession | null> => {
    const row = await sessionRow();
    if (!row) return null;
    const items = await db.getAllAsync<ItemRow>(
      'SELECT * FROM live_session_items WHERE session_id = ? ORDER BY position',
      [row.id],
    );
    return {
      id: row.id,
      status: row.status,
      current: row.current,
      items: items.map((item) => JSON.parse(item.item) as SessionItemData),
      progress: items.map((item): ItemProgress => ({
        startedAt: item.started_at,
        balls: JSON.parse(item.balls) as Ball[],
        clockStartedAt: item.clock_started_at,
        hole: item.hole,
        setbacks: JSON.parse(item.setback_holes) as number[],
        done: item.done === 1,
        score: item.score,
        playedAt: item.played_at,
      })),
    };
  };

  /** What the server keeps of a Session Item, to tell whether a tap changed it. */
  const kept = (item: SessionItemData, progress: ItemProgress) =>
    JSON.stringify([
      progress.startedAt,
      progress.score,
      setbacksFor(item, progress),
      progress.playedAt,
    ]);
  const keptRow = (row: ItemRow) =>
    JSON.stringify([row.started_at, row.score, row.setbacks, row.played_at]);

  /**
   * Writes the whole state. A change to what the server keeps moves the snapshot revision on and
   * marks the Session Items it touched dirty until an upload of that revision is confirmed.
   */
  const write = async (state: LiveSession) => {
    const row = await sessionRow();
    if (!row || row.id !== state.id) return;
    const before = new Map(
      (
        await db.getAllAsync<ItemRow>('SELECT * FROM live_session_items WHERE session_id = ?', [
          state.id,
        ])
      ).map((item) => [item.id, item]),
    );
    const changed = state.items.filter((item, index) => {
      const old = before.get(item.id);
      return !old || keptRow(old) !== kept(item, state.progress[index]);
    });
    const revision =
      changed.length > 0 || row.status !== state.status ? row.revision + 1 : row.revision;

    await db.withTransactionAsync(async () => {
      await db.runAsync(
        'UPDATE live_sessions SET status = ?, current = ?, revision = ? WHERE id = ?',
        [state.status, state.current, revision, state.id],
      );
      for (const [index, item] of state.items.entries()) {
        const progress = state.progress[index];
        const dirty = changed.includes(item) ? revision : (before.get(item.id)?.dirty ?? 0);
        await db.runAsync(
          `INSERT OR REPLACE INTO live_session_items
            (id, session_id, position, item, started_at, score, setbacks, played_at,
             balls, clock_started_at, hole, setback_holes, done, dirty)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            item.id,
            state.id,
            index,
            JSON.stringify(item),
            progress.startedAt,
            progress.score,
            setbacksFor(item, progress),
            progress.playedAt,
            JSON.stringify(progress.balls),
            progress.clockStartedAt,
            progress.hole,
            JSON.stringify(progress.setbacks),
            progress.done ? 1 : 0,
            dirty,
          ],
        );
      }
    });
  };

  const pending = async () =>
    (
      await db.getAllAsync<{ count: number }>(
        'SELECT COUNT(*) AS count FROM live_session_items WHERE dirty > 0 AND score IS NOT NULL',
        [],
      )
    )[0].count;

  /**
   * Uploads the whole state. With nothing dirty it still goes, as a repeat that changes nothing,
   * to learn whether the session was abandoned on the web. A failure of any kind (no
   * connection, a 401, an access error, a refusal) discards nothing: the next sync sends it
   * all again.
   */
  const uploadState = async (): Promise<Sync> => {
    const outgoing = await serially(async () => {
      const row = await sessionRow();
      const state = await read();
      if (!row || !state) return null;
      return {
        id: row.id,
        dirty: row.revision > row.confirmed_revision,
        body: { ...snapshot(state), revision: row.revision },
      };
    });
    if (!outgoing) return { kind: 'nothing' };

    let answer: { status: string };
    try {
      answer = await upload(outgoing.id, outgoing.body);
    } catch (error) {
      return { kind: 'failed', error, pending: await serially(pending) };
    }

    return serially(async () => {
      // Once the session has ended on the server (the final upload, or Abandon on the web)
      // it takes no more uploads, so the phone's copy has done its job.
      if (answer.status !== 'in_progress') {
        await db.withTransactionAsync(async () => {
          await db.runAsync('DELETE FROM live_session_items WHERE session_id = ?', [outgoing.id]);
          await db.runAsync('DELETE FROM live_sessions WHERE id = ?', [outgoing.id]);
        });
        // Judged against what this upload sent, not the phone's copy now: an upload that
        // overlaps this one may already have wiped it.
        const elsewhere = answer.status !== outgoing.body.status;
        return { kind: 'ended', status: answer.status, elsewhere } as const;
      }
      if (!outgoing.dirty) return { kind: 'nothing' } as const;
      await db.withTransactionAsync(async () => {
        await db.runAsync(
          'UPDATE live_sessions SET confirmed_revision = MAX(confirmed_revision, ?) WHERE id = ?',
          [outgoing.body.revision, outgoing.id],
        );
        await db.runAsync(
          'UPDATE live_session_items SET dirty = 0 WHERE session_id = ? AND dirty <= ?',
          [outgoing.id, outgoing.body.revision],
        );
      });
      return { kind: 'uploaded' } as const;
    });
  };

  /** Sends each Session Note whose session has left the phone, and forgets it once saved. */
  const sendNotes = async () => {
    const waiting = await serially(() =>
      db.getAllAsync<NoteRow>(
        'SELECT * FROM session_notes WHERE session_id NOT IN (SELECT id FROM live_sessions)',
        [],
      ),
    );
    for (const note of waiting) {
      try {
        await saveNote(note.session_id, note.text);
      } catch {
        // Kept to try again, without holding back the notes of later sessions.
        continue;
      }
      // Typing since it was sent leaves the newer text to send next time.
      await serially(() =>
        db.runAsync('DELETE FROM session_notes WHERE session_id = ? AND revision = ?', [
          note.session_id,
          note.revision,
        ]),
      );
    }
  };

  return {
    /** The Practice Session left on the phone, in progress or ended but not yet uploaded. */
    resume: () => serially(read),

    /**
     * Carries on with a started Practice Session: from the phone's own copy when it has one,
     * otherwise from the server's, which then becomes the phone's copy.
     */
    begin: (session: PracticeSessionData, now: Date) =>
      serially(async () => {
        const row = await sessionRow();
        if (row && row.id !== session.id) {
          throw new Error('Upload the last Practice Session before starting another.');
        }
        if (!row) {
          await db.runAsync(
            'INSERT INTO live_sessions (id, status, current, revision, confirmed_revision) VALUES (?, ?, 0, ?, ?)',
            [session.id, 'in_progress', session.snapshot_revision, session.snapshot_revision],
          );
          await write(beginLive(session, now));
        }
        return (await read())!;
      }),

    /** Saves the state after a tap. */
    save: (state: LiveSession) => serially(() => write(state)),

    /** A new Practice Session can start only once the last one's final upload is confirmed. */
    canStart: () => serially(async () => (await sessionRow()) === null),

    /**
     * Keeps the Session Note as it's typed. It lives apart from the session's rows, so wiping
     * those after the final upload leaves it until its own save is confirmed.
     */
    writeNote: (sessionId: string, text: string) =>
      serially(async () => {
        await db.runAsync(
          `INSERT INTO session_notes (session_id, text, revision) VALUES (?, ?, 1)
           ON CONFLICT (session_id) DO UPDATE SET text = excluded.text, revision = revision + 1`,
          [sessionId, text],
        );
      }),

    /** The Session Note kept on the phone until the server confirms it, or null. */
    unsentNote: (sessionId: string) =>
      serially(async () => {
        const row = (
          await db.getAllAsync<NoteRow>('SELECT * FROM session_notes WHERE session_id = ?', [
            sessionId,
          ])
        )[0];
        return row?.text ?? null;
      }),

    /** Finished Games whose scores the server hasn't confirmed. */
    pending: () => serially(pending),

    /**
     * Uploads the whole state, then any Session Notes waiting. A note goes only once its
     * session's final upload is confirmed, since the server takes it only after the session
     * has ended. Failures discard nothing: the next sync tries again.
     */
    sync: async (): Promise<Sync> => {
      const state = await uploadState();
      await sendNotes();
      return state;
    },
  };
}

export type Sync =
  /** The server holds everything the phone has. */
  | { kind: 'uploaded' }
  /**
   * The session has ended on the server, with the status it ended with, so the phone's copy is
   * wiped. Elsewhere when that status isn't the one the phone sent: abandoned on the web.
   */
  | { kind: 'ended'; status: string; elsewhere: boolean }
  /** Nothing was waiting to upload, and the session is still in progress on the server. */
  | { kind: 'nothing' }
  /** Kept on the phone to try again later, with how many finished Games are waiting. */
  | { kind: 'failed'; error: unknown; pending: number };

export type LiveStore = Awaited<ReturnType<typeof openLiveStore>>;
