import type { PracticeSessionData, SessionItemData } from '@gtrack/types';
import { Button, Spinner } from 'heroui-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { BackHandler, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useCSSVariable } from 'uniwind';
import { Icon } from '@/components/icons';
import { ConnectionChip, type Connection } from '@/components/live/connection-chip';
import { ConnectionDialog, EndDialog, RulesDialog } from '@/components/live/dialogs';
import { clock, ScoringArea, type Scoring } from '@/components/live/scoring';
import { CategoryBadge } from '@/components/practice/parts';
import { Offline } from '@/lib/api';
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
  scored,
  snapshot,
  startClock,
  undo,
  type ItemProgress,
  type LiveSession,
} from '@/lib/live-session';
import { useSession } from '@/lib/session';
import { fonts, setRangeTheme } from '@/lib/theme';

const tabular = { fontVariant: ['tabular-nums' as const] };

/**
 * The live Practice Session: one Session Item at a time on the Range theme. Every tap goes
 * through the live-session store; whenever what the server keeps changes (an item opened, a
 * Game finished, the session ended) the whole state is uploaded.
 */
export default function LivePracticeSession() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { call } = useSession();
  const insets = useSafeAreaInsets();
  const [state, setState] = useState<LiveSession | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [connection, setConnection] = useState<Connection>({ kind: 'online' });
  const [refused, setRefused] = useState<string | null>(null);
  const [rules, setRules] = useState(false);
  const [ending, setEnding] = useState(false);
  const [explaining, setExplaining] = useState(false);
  // Games left part-way, so coming back to one says so.
  const [leftPartWay, setLeftPartWay] = useState<string[]>([]);

  const latest = useRef<LiveSession | null>(null);
  // How many scores the server holds, for "Offline · N scores saved".
  const confirmed = useRef(0);
  const uploading = useRef(false);
  const uploadAgain = useRef(false);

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
    const current = latest.current;
    if (!current) return;
    if (uploading.current) {
      uploadAgain.current = true;
      return;
    }
    uploading.current = true;
    setConnection({ kind: 'uploading', sent: 1, of: 1 });
    try {
      await call(`/practice-sessions/${current.id}/snapshot`, {
        method: 'PUT',
        body: snapshot(current),
      });
      confirmed.current = scored(current);
      setRefused(null);
      setConnection({ kind: 'online' });
    } catch (error) {
      if (!(error instanceof Offline)) setRefused(error instanceof Error ? error.message : null);
      // Nothing is lost: the next upload sends the whole state again.
      setConnection({ kind: 'offline', saved: scored(current) - confirmed.current });
    } finally {
      uploading.current = false;
      if (uploadAgain.current) {
        uploadAgain.current = false;
        upload();
      }
    }
  }, [call]);

  const load = useCallback(async () => {
    setLoadFailed(false);
    try {
      const session = await call<PracticeSessionData>(`/practice-sessions/${id}`);
      const live = begin(session, new Date());
      latest.current = live;
      confirmed.current = scored(live);
      setState(live);
      // Opening the first Session Item marks it played.
      upload();
    } catch {
      setLoadFailed(true);
    }
  }, [call, id, upload]);

  useEffect(() => {
    load();
  }, [load]);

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
      if (JSON.stringify(snapshot(after)) !== JSON.stringify(snapshot(before))) upload();
    },
    [upload],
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
        refused={refused}
        onRetry={upload}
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

/** After the last Session Item, or after ending early: each Game's score, and whether it's uploaded. */
function Summary({
  state,
  connection,
  refused,
  onRetry,
  insetTop,
  insetBottom,
}: {
  state: LiveSession;
  connection: Connection;
  refused: string | null;
  onRetry: () => void;
  insetTop: number;
  insetBottom: number;
}) {
  const uploaded = connection.kind === 'online';
  const games = state.items
    .map((item, index) => ({ item, progress: state.progress[index] }))
    .filter(({ item }) => item.kind === 'game');
  return (
    <View
      className="flex-1 gap-4 bg-background px-5"
      style={{ paddingTop: insetTop + 24, paddingBottom: insetBottom + 16 }}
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
      <View className="mt-auto gap-3">
        {!uploaded && (
          <Text className="text-[15px] text-foreground" style={{ fontFamily: fonts.body }}>
            {connection.kind === 'uploading'
              ? 'Uploading your scores…'
              : (refused ??
                'Your scores aren’t uploaded yet. Check you’re online, then try again.')}
          </Text>
        )}
        {uploaded ? (
          <Button onPress={() => router.back()}>
            <Button.Label style={{ fontFamily: fonts.extraBold }}>Back to Practice</Button.Label>
          </Button>
        ) : (
          <Button isDisabled={connection.kind === 'uploading'} onPress={onRetry}>
            <Button.Label style={{ fontFamily: fonts.extraBold }}>Try again</Button.Label>
          </Button>
        )}
      </View>
    </View>
  );
}
