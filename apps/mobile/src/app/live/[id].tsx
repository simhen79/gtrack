import type { PracticeSessionData, SessionItemData } from '@gtrack/types';
import * as Network from 'expo-network';
import { Button, Label, Spinner, TextArea, TextField, useToast } from 'heroui-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AppState,
  BackHandler,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useCSSVariable } from 'uniwind';
import { Icon } from '@/components/icons';
import { ConnectionChip, type Connection } from '@/components/live/connection-chip';
import { ConnectionDialog, EndDialog, RulesDialog } from '@/components/live/dialogs';
import { clock, ScoringArea, type Scoring } from '@/components/live/scoring';
import { CategoryBadge } from '@/components/practice/parts';
import { Offline, SignedOut } from '@/lib/api';
import { liveStore } from '@/lib/live-db';
import {
  backOneHole,
  begin,
  cleared,
  end,
  finish,
  hit,
  miss,
  next,
  open,
  pad,
  snapshot,
  startClock,
  undo,
  type ItemProgress,
  type LiveSession,
} from '@/lib/live-session';
import type { LiveStore } from '@/lib/live-store';
import { useSession } from '@/lib/session';
import { fonts, setRangeTheme } from '@/lib/theme';

const tabular = { fontVariant: ['tabular-nums' as const] };

/** How often an upload that failed is tried again, besides on reconnecting. */
const RETRY_MS = 30_000;

/** How long typing in the Session Note must pause before it's sent. */
const NOTE_DELAY_MS = 1_500;

/**
 * The live Practice Session: one Session Item at a time on the Range theme. Every tap is saved
 * on the phone, so the session survives a dropped connection and the app being killed, and
 * opening it again carries on where it was. Whenever what the server keeps changes (an item
 * opened, a Game finished, the session ended) the whole state is uploaded, and again on
 * reconnecting, until the server confirms it.
 */
export default function LivePracticeSession() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { call, refresh } = useSession();
  const { toast } = useToast();
  const insets = useSafeAreaInsets();
  const [state, setState] = useState<LiveSession | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [connection, setConnection] = useState<Connection>({ kind: 'online' });
  const [refused, setRefused] = useState<string | null>(null);
  const [signedOut, setSignedOut] = useState(false);
  // The server confirmed the final upload (or the session was abandoned on the web).
  const [ended, setEnded] = useState<'here' | 'elsewhere' | null>(null);
  const [rules, setRules] = useState(false);
  const [ending, setEnding] = useState(false);
  const [explaining, setExplaining] = useState(false);
  // Games left part-way, so coming back to one says so.
  const [leftPartWay, setLeftPartWay] = useState<string[]>([]);
  // The Session Note as typed, and whether the phone still holds it unsent.
  const [note, setNote] = useState<string | null>(null);
  const [noteUnsent, setNoteUnsent] = useState(false);
  const noteTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const latest = useRef<LiveSession | null>(null);
  const store = useRef<LiveStore | null>(null);
  // An upload failed, so the next one that gets through says the scores caught up.
  const behind = useRef(false);
  // HeroUI's show changes with every toast shown: a ref keeps upload, and so load, steady.
  const showToast = useRef(toast.show);
  useEffect(() => {
    showToast.current = toast.show;
  }, [toast]);

  useEffect(() => {
    setRangeTheme(true);
    return () => setRangeTheme(false);
  }, []);

  // Android's back button and gesture don't leave a session in progress: End does.
  // (`gestureEnabled: false` in the root layout covers the iOS swipe.)
  const inProgress = state?.status === 'in_progress';
  useEffect(() => {
    if (!inProgress) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => true);
    return () => subscription.remove();
  }, [inProgress]);

  const upload = useCallback(async () => {
    const live = store.current;
    if (!live) return;
    setConnection((now) => (now.kind === 'online' ? now : { kind: 'uploading', sent: 1, of: 1 }));
    const result = await live.sync();
    if (latest.current) setNoteUnsent((await live.unsentNote(latest.current.id)) !== null);
    if (result.kind === 'failed') {
      // Nothing is lost: the store keeps it all and the next upload sends the whole state again.
      const { error } = result;
      behind.current = true;
      setSignedOut(error instanceof SignedOut);
      setRefused(
        error instanceof Offline || error instanceof SignedOut
          ? null
          : error instanceof Error
            ? error.message
            : null,
      );
      setConnection({
        kind: error instanceof SignedOut ? 'signedOut' : 'offline',
        saved: result.pending,
      });
      return;
    }
    if (behind.current && result.kind !== 'nothing') {
      // At the bottom, so it doesn't cover End, the Session Item arrows or the ConnectionChip.
      showToast.current({ variant: 'success', label: 'Scores uploaded', placement: 'bottom' });
    }
    behind.current = false;
    setRefused(null);
    setSignedOut(false);
    setConnection({ kind: 'online' });
    if (result.kind === 'ended') {
      // Ended with a status other than the phone's: abandoned on the web, even if the phone
      // had ended it too.
      const before = latest.current;
      const { elsewhere } = result;
      setEnded(elsewhere ? 'elsewhere' : 'here');
      if (before && elsewhere) {
        latest.current = { ...before, status: 'abandoned' };
        setState(latest.current);
      }
    }
  }, []);

  const load = useCallback(async () => {
    setLoadFailed(false);
    try {
      const live = await liveStore();
      store.current = live;
      // The phone's own copy wins: it may hold scores the server hasn't had yet.
      const local = await live.resume();
      if (local && local.id !== id) {
        router.replace(`/live/${local.id}`);
        return;
      }
      const resumed =
        local ??
        (await live.begin(await call<PracticeSessionData>(`/practice-sessions/${id}`), new Date()));
      latest.current = resumed;
      setState(resumed);
      setNote(await live.unsentNote(resumed.id));
      setLeftPartWay(
        resumed.items
          .filter((_, at) => !resumed.progress[at].done && hasProgress(resumed.progress[at]))
          .map((item) => item.id),
      );
      // Opening the first Session Item marks it played, and anything left from before goes up.
      upload();
    } catch {
      setLoadFailed(true);
    }
  }, [call, id, upload]);

  useEffect(() => {
    load();
  }, [load]);

  // Uploads catch up on reconnecting, on coming back to the app, and every so often while
  // they're failing, such as after a 401.
  useEffect(() => {
    const network = Network.addNetworkStateListener(({ isConnected, isInternetReachable }) => {
      if (isConnected && isInternetReachable !== false) upload();
    });
    const app = AppState.addEventListener('change', (next) => {
      if (next === 'active') upload();
    });
    return () => {
      network.remove();
      app.remove();
    };
  }, [upload]);
  const failing = connection.kind === 'offline' || connection.kind === 'signedOut';
  useEffect(() => {
    if (!failing) return;
    const timer = setInterval(upload, RETRY_MS);
    return () => clearInterval(timer);
  }, [failing, upload]);

  /** Applies a change from the store, uploading when it changes what the server keeps. */
  const act = useCallback(
    (change: (state: LiveSession) => LiveSession) => {
      const before = latest.current;
      if (!before || before.status !== 'in_progress') return;
      const after = change(before);
      if (after === before) return;
      if (after.current !== before.current) {
        const left = before.progress[before.current];
        const item = before.items[before.current];
        if (!left.done && hasProgress(left)) setLeftPartWay((ids) => [...ids, item.id]);
      }
      latest.current = after;
      setState(after);
      // Saved on every tap, so killing the app loses nothing.
      store.current?.save(after);
      if (JSON.stringify(snapshot(after)) !== JSON.stringify(snapshot(before))) upload();
    },
    [upload],
  );

  /** Keeps the Session Note as it's typed, and sends it once typing pauses. */
  const writeNote = (text: string) => {
    const live = store.current;
    if (!live || !latest.current) return;
    setNote(text);
    setNoteUnsent(true);
    live.writeNote(latest.current.id, text);
    if (noteTimer.current) clearTimeout(noteTimer.current);
    noteTimer.current = setTimeout(upload, NOTE_DELAY_MS);
  };
  useEffect(
    () => () => {
      if (noteTimer.current) clearTimeout(noteTimer.current);
    },
    [],
  );

  if (!state) {
    return (
      <View
        className="flex-1 items-center justify-center gap-4 bg-background px-6"
        style={{ paddingTop: insets.top }}
      >
        {loadFailed ? (
          <>
            <Text
              className="text-center text-[18px] text-foreground"
              style={{ fontFamily: fonts.bold }}
            >
              The Practice Session didn’t load. Check you’re online, then try again.
            </Text>
            <Button variant="secondary" onPress={load}>
              <Button.Label>Try again</Button.Label>
            </Button>
          </>
        ) : (
          <Spinner />
        )}
      </View>
    );
  }

  if (state.status !== 'in_progress') {
    return (
      <Summary
        state={state}
        connection={connection}
        ended={ended}
        refused={refused}
        signedOut={signedOut}
        note={note}
        noteUnsent={noteUnsent}
        onNote={writeNote}
        onRetry={upload}
        onSignIn={refresh}
        insetTop={insets.top}
        insetBottom={insets.bottom}
      />
    );
  }

  const index = state.current;
  const item = state.items[index];
  const progress = state.progress[index];
  const now = () => new Date();
  const scoring: Scoring = {
    hit: () => act(hit),
    miss: () => act(miss),
    pad: (value) => act((live) => pad(live, value)),
    undo: () => act(undo),
    startClock: () => act((live) => startClock(live, Date.now())),
    cleared: () => act((live) => cleared(live, Date.now())),
    backOneHole: () => act(backOneHole),
    finish: () => act((live) => finish(live, now())),
    next: () => act((live) => next(live, now())),
  };
  const go = (to: number) => act((live) => open(live, to, now()));
  const unfinishedGame =
    item.kind === 'game' && !progress.done && progress.startedAt !== null ? item.name : null;

  return (
    <View
      className="flex-1 bg-background"
      style={{ paddingTop: insets.top + 8, paddingBottom: insets.bottom }}
    >
      <View className="gap-3 px-4">
        <View className="flex-row items-center justify-between">
          <Button variant="ghost" className="rounded-[12px]" onPress={() => setEnding(true)}>
            <Button.Label style={{ fontFamily: fonts.bold }}>End</Button.Label>
          </Button>
          <ItemCount index={index} count={state.items.length} onGo={go} />
        </View>
        {/* A row of its own, so its longest words fit on a narrow phone. */}
        <View className="flex-row justify-end">
          <ConnectionChip connection={connection} onPress={() => setExplaining(true)} />
        </View>

        {/* Each segment is a Session Item: tap one to go to it. The tap area is taller than the bar. */}
        <View className="flex-row gap-1">
          {state.items.map((other, at) => (
            <Pressable
              key={other.id}
              onPress={() => go(at)}
              accessibilityRole="button"
              accessibilityLabel={`Go to ${other.name}`}
              className="flex-1 py-2"
            >
              <View
                className={`h-1.5 rounded-full ${
                  at === index
                    ? 'bg-highlight'
                    : state.progress[at].done
                      ? 'bg-foreground'
                      : state.progress[at].startedAt
                        ? 'bg-muted'
                        : 'bg-surface-tertiary'
                }`}
              />
            </Pressable>
          ))}
        </View>

        <View className="flex-row items-center gap-2">
          {item.sg_category && <CategoryBadge category={item.sg_category} />}
          <Text className="flex-1 text-[14px] text-muted" style={{ fontFamily: fonts.bold }}>
            {kindLine(item)}
          </Text>
          <Button variant="ghost" className="rounded-[12px]" onPress={() => setRules(true)}>
            <Button.Label style={{ fontFamily: fonts.bold }}>Rules</Button.Label>
          </Button>
        </View>
        <Text
          className="text-[34px] leading-[40px] text-foreground"
          style={{ fontFamily: fonts.extraBold }}
        >
          {item.name}
        </Text>
        {item.kind === 'game' && !progress.done && leftPartWay.includes(item.id) && (
          <Text className="text-[13px] text-muted" style={{ fontFamily: fonts.bold }}>
            In progress, carrying on where you left it
          </Text>
        )}
      </View>

      <ScoringArea item={item} progress={progress} scoring={scoring} />

      <RulesDialog item={item} open={rules} onOpenChange={setRules} />
      <ConnectionDialog
        connection={connection}
        open={explaining}
        onOpenChange={setExplaining}
        onRetry={upload}
        onSignIn={refresh}
      />
      <EndDialog
        open={ending}
        onOpenChange={setEnding}
        onEnd={() => act(end)}
        unfinishedGame={unfinishedGame}
      />
    </View>
  );
}

const hasProgress = (progress: ItemProgress) =>
  progress.balls.length > 0 || progress.clockStartedAt !== null;

/** "Game · Level 3 · Range bay" */
function kindLine(item: SessionItemData) {
  const kind = item.kind === 'game' ? 'Game' : item.kind === 'drill' ? 'Drill' : 'Warm-up';
  const level = item.level !== null ? ` · Level ${item.level}` : '';
  return `${kind}${level} · ${item.facility_name}`;
}

/** ‹ 3 of 9 › */
function ItemCount({
  index,
  count,
  onGo,
}: {
  index: number;
  count: number;
  onGo: (index: number) => void;
}) {
  const [foreground] = useCSSVariable(['--color-foreground']) as string[];
  const first = index === 0;
  const last = index === count - 1;
  return (
    <View className="flex-row items-center">
      <Pressable
        onPress={() => onGo(index - 1)}
        disabled={first}
        accessibilityRole="button"
        accessibilityLabel="Previous Session Item"
        className="h-11 w-11 items-center justify-center"
        style={{ opacity: first ? 0.3 : 1 }}
      >
        <Icon name="ChevronLeft" color={foreground} />
      </Pressable>
      <Text
        className="w-16 text-center text-[14px] text-muted"
        style={[{ fontFamily: fonts.bold }, tabular]}
      >
        {index + 1} of {count}
      </Text>
      <Pressable
        onPress={() => onGo(index + 1)}
        disabled={last}
        accessibilityRole="button"
        accessibilityLabel="Next Session Item"
        className="h-11 w-11 items-center justify-center"
        style={{ opacity: last ? 0.3 : 1 }}
      >
        <Icon name="ChevronRight" color={foreground} />
      </Pressable>
    </View>
  );
}

/**
 * After the last Session Item, or after ending early: each Game's score, whether it's uploaded,
 * and an optional Session Note. The golfer leaves once the final upload is confirmed; until then
 * the scores stay on the phone and a new Practice Session can't start. An unsent Session Note
 * never holds the golfer here: the phone keeps it and sends it later.
 */
function Summary({
  state,
  connection,
  ended,
  refused,
  signedOut,
  note,
  noteUnsent,
  onNote,
  onRetry,
  onSignIn,
  insetTop,
  insetBottom,
}: {
  state: LiveSession;
  connection: Connection;
  ended: 'here' | 'elsewhere' | null;
  refused: string | null;
  signedOut: boolean;
  note: string | null;
  noteUnsent: boolean;
  onNote: (text: string) => void;
  onRetry: () => void;
  onSignIn: () => void;
  insetTop: number;
  insetBottom: number;
}) {
  const uploaded = ended !== null;
  const [writing, setWriting] = useState(false);
  const games = state.items
    .map((item, index) => ({ item, progress: state.progress[index] }))
    .filter(({ item }) => item.kind === 'game');
  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      className="flex-1 gap-4 bg-background px-5"
      style={{ paddingTop: insetTop + 24, paddingBottom: insetBottom + 16 }}
    >
      <ScrollView
        className="flex-1"
        contentContainerClassName="gap-4"
        keyboardShouldPersistTaps="handled"
      >
        <View className="flex-row items-center justify-between">
          <Text className="text-[34px] text-foreground" style={{ fontFamily: fonts.serif }}>
            {state.status === 'completed' ? 'Practice Session done' : 'Practice Session ended'}
          </Text>
        </View>
        <View className="gap-2">
          {games.map(({ item, progress }) => (
            <View
              key={item.id}
              className="flex-row items-center justify-between gap-3 rounded-[18px] bg-surface p-4"
            >
              <Text
                className="flex-1 text-[15px] text-foreground"
                style={{ fontFamily: fonts.bold }}
                numberOfLines={1}
              >
                {item.name}
              </Text>
              <Text
                className={`text-[15px] ${progress.score === null ? 'text-muted' : 'text-foreground'}`}
                style={[{ fontFamily: fonts.extraBold }, tabular]}
              >
                {progress.score === null
                  ? progress.startedAt
                    ? 'Unfinished'
                    : 'Not played'
                  : item.score_entry === 'timer'
                    ? clock(progress.score)
                    : progress.score}
              </Text>
            </View>
          ))}
        </View>
        {note === null && !writing ? (
          <Button variant="secondary" onPress={() => setWriting(true)}>
            <Button.Label style={{ fontFamily: fonts.extraBold }}>Add a Session Note</Button.Label>
          </Button>
        ) : (
          <TextField>
            <Label>Session Note (optional)</Label>
            <TextArea
              value={note ?? ''}
              onChangeText={onNote}
              placeholder="What worked today, and which feels worked?"
              maxLength={2000}
              numberOfLines={5}
              autoFocus={writing}
            />
            {noteUnsent && uploaded && (
              <Text className="text-[13px] text-muted" style={{ fontFamily: fonts.body }}>
                Kept on this phone until it’s sent. You can leave: it’s sent when you’re online.
              </Text>
            )}
          </TextField>
        )}
      </ScrollView>
      <View className="gap-3">
        {ended === 'elsewhere' && (
          <Text className="text-[15px] text-foreground" style={{ fontFamily: fonts.body }}>
            This Practice Session was abandoned on the web. Scores uploaded before then are kept.
          </Text>
        )}
        {!uploaded && (
          <Text className="text-[15px] text-foreground" style={{ fontFamily: fonts.body }}>
            {connection.kind === 'uploading'
              ? 'Uploading your scores…'
              : signedOut
                ? 'Sign in again to upload your scores. They’re kept on this phone until then.'
                : (refused ??
                  'Your scores aren’t uploaded yet. They’re kept on this phone: check you’re online, then try again.')}
          </Text>
        )}
        {uploaded ? (
          <Button onPress={() => router.back()}>
            <Button.Label style={{ fontFamily: fonts.extraBold }}>Back to Practice</Button.Label>
          </Button>
        ) : signedOut ? (
          <Button onPress={onSignIn}>
            <Button.Label style={{ fontFamily: fonts.extraBold }}>Sign in again</Button.Label>
          </Button>
        ) : (
          <Button isDisabled={connection.kind === 'uploading'} onPress={onRetry}>
            <Button.Label style={{ fontFamily: fonts.extraBold }}>Try again</Button.Label>
          </Button>
        )}
      </View>
    </KeyboardAvoidingView>
  );
}
