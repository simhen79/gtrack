import type {
  CurrentWeeklyPlanData,
  PracticeGroundsData,
  PracticeSessionData,
  SessionItemData,
  SessionNoteData,
  WeeklyPlanData,
  WeekSplitData,
} from '@gtrack/types';
import { Alert, Button, Card, Skeleton, Spinner } from 'heroui-native';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import { Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import { useCSSVariable } from 'uniwind';
import { ItemRow } from '@/components/practice/item-row';
import { ItemSheet } from '@/components/practice/item-sheet';
import { LastSessionNote } from '@/components/practice/last-session-note';
import { CATEGORIES, CategoryBadge, NoConnection, SplitBar } from '@/components/practice/parts';
import { VisitFields, type VisitDraft } from '@/components/practice/visit-fields';
import { WeekStrip, type StripDay } from '@/components/practice/week-strip';
import { Invalid, Offline } from '@/lib/api';
import { liveStore } from '@/lib/live-db';
import { useSession } from '@/lib/session';
import { fonts } from '@/lib/theme';
import { longDate, weekFrom } from '@/lib/week';

/** How long the visit's controls must rest before the split is asked for again. */
const SPLIT_DELAY_MS = 300;

/** What went wrong last: no connection, or the server's own words. */
type Problem = { offline: true } | { message: string } | null;

const problemOf = (error: unknown): Problem =>
  error instanceof Offline
    ? { offline: true }
    : { message: error instanceof Invalid ? error.message : 'Something went wrong. Try again.' };

/**
 * Practice: the Weekly Plan as the WeekStrip over a pager of its seven days. Swipe sideways and
 * the strip follows, or tap a tile to jump. Today's session starts from its page; other days
 * offer Practise now, an Unplanned Session that leaves the plan as it is. Without a plan, the
 * same pager plans the week, each day's visit right on its page.
 */
export default function Practice() {
  const { call } = useSession();
  const [current, setCurrent] = useState<CurrentWeeklyPlanData | null>(null);
  const [grounds, setGrounds] = useState<PracticeGroundsData | null>(null);
  const [onPhone, setOnPhone] = useState<string | null>(null);
  const [problem, setProblem] = useState<Problem>(null);

  const load = useCallback(async () => {
    setProblem(null);
    try {
      // A Practice Session left on the phone is carried on, even offline.
      const live = await liveStore();
      const local = await live.resume();
      setOnPhone(local?.id ?? null);
      // A Session Note written offline goes up first, so the latest one below includes it.
      if (!local) await live.sync();
      const [plan, loaded] = await Promise.all([
        call<CurrentWeeklyPlanData>('/weekly-plan'),
        call<PracticeGroundsData>('/practice-grounds'),
      ]);
      setCurrent(plan);
      setGrounds(loaded);
    } catch (error) {
      setProblem(problemOf(error));
    }
  }, [call]);

  // Again on coming back, as a session may have been played or a Round saved on the web.
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  if (problem && 'offline' in problem && !current) {
    return (
      <View className="flex-1 gap-4 bg-background px-4">
        <Title>Practice</Title>
        <NoConnection onRetry={load} />
      </View>
    );
  }

  if (!current || !grounds) {
    return (
      <View className="flex-1 gap-3 bg-background px-4">
        <Title>Practice</Title>
        <Skeleton className="h-[72px] rounded-[16px]" />
        <Skeleton className="h-40 rounded-[24px]" />
      </View>
    );
  }

  if (grounds.practice_grounds.length === 0) {
    return (
      <View className="flex-1 gap-4 bg-background px-4">
        <Title>Practice</Title>
        <Card>
          <Card.Body className="gap-3">
            <Card.Description>
              Add a Practice Ground with its Facilities first, so each Practice Session only
              includes what you can play there.
            </Card.Description>
            <Button variant="secondary" onPress={() => router.push('/practice-grounds')}>
              <Button.Label>Add a Practice Ground</Button.Label>
            </Button>
          </Card.Body>
        </Card>
      </View>
    );
  }

  return current.weekly_plan ? (
    <PlanPager
      plan={current.weekly_plan}
      today={current.today}
      lastNote={current.latest_session_note}
      onPhone={onPhone}
      onChanged={load}
    />
  ) : (
    <CreatePager
      today={current.today}
      grounds={grounds}
      lastNote={current.latest_session_note}
      onCreated={load}
    />
  );
}

function Title({ children }: { children: string }) {
  return (
    <Text className="text-[34px] text-foreground" style={{ fontFamily: fonts.serif }}>
      {children}
    </Text>
  );
}

/** A horizontal pager of the week's days that keeps the open day and the strip in step. */
function usePager(days: string[], first: string) {
  const { width } = useWindowDimensions();
  const ref = useRef<ComponentRef<typeof ScrollView>>(null);
  const [open, setOpen] = useState(first);
  return {
    width,
    ref,
    open,
    jump(date: string) {
      setOpen(date);
      ref.current?.scrollTo({ x: days.indexOf(date) * width, animated: true });
    },
    onSettle(x: number) {
      setOpen(days[Math.round(x / width)] ?? first);
    },
    initial: { x: Math.max(0, days.indexOf(first)) * width, y: 0 },
  };
}

function PlanPager({
  plan,
  today,
  lastNote,
  onPhone,
  onChanged,
}: {
  plan: WeeklyPlanData;
  today: string;
  lastNote: SessionNoteData | null;
  onPhone: string | null;
  onChanged: () => void;
}) {
  const { call } = useSession();
  const [muted] = useCSSVariable(['--color-muted']) as string[];
  const days = plan.days.map((day) => day.date);
  const pager = usePager(days, days.includes(today) ? today : days[0]);
  const [opened, setOpened] = useState<{
    session: PracticeSessionData;
    item: SessionItemData;
  } | null>(null);
  const [starting, setStarting] = useState(false);
  const [problem, setProblem] = useState<Problem>(null);
  // The bar over the pages' foot grows with the Session Note, so the pages leave room for it.
  const [barHeight, setBarHeight] = useState(0);
  const openDay = plan.days.find((day) => day.date === pager.open)!;
  const inProgress =
    onPhone ?? plan.days.find((day) => day.state === 'in_progress')?.session?.id ?? null;
  const strip: StripDay[] = plan.days.map(({ date, state, session }) => ({
    date,
    state,
    minutes: session?.minutes ?? null,
  }));

  const start = async (session: PracticeSessionData) => {
    setStarting(true);
    setProblem(null);
    try {
      await call<PracticeSessionData>(`/practice-sessions/${session.id}/start`, { method: 'POST' });
      router.push(`/live/${session.id}`);
    } catch (error) {
      setProblem(
        error instanceof Offline
          ? {
              message:
                'Starting a Practice Session needs a connection. Try again when you’re online.',
            }
          : problemOf(error),
      );
    } finally {
      setStarting(false);
    }
  };

  const swap = async (session: PracticeSessionData, item: SessionItemData, pickedId: string) => {
    const next = await call<PracticeSessionData>(
      `/practice-sessions/${session.id}/items/${item.id}`,
      {
        method: 'PUT',
        body: { id: pickedId },
      },
    );
    setOpened({
      session: next,
      item: next.items.find((other) => other.position === item.position)!,
    });
    onChanged();
  };

  return (
    <View className="flex-1 bg-background">
      <View className="gap-3 px-4 pb-3">
        <Title>Practice</Title>
        <WeekStrip days={strip} today={today} open={pager.open} onOpen={pager.jump} />
        {problem && 'message' in problem && (
          <Alert status="warning">
            <Alert.Indicator />
            <Alert.Content>
              <Alert.Title>{problem.message}</Alert.Title>
            </Alert.Content>
          </Alert>
        )}
      </View>
      <ScrollView
        ref={pager.ref}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        contentOffset={pager.initial}
        onMomentumScrollEnd={(event) => pager.onSettle(event.nativeEvent.contentOffset.x)}
      >
        {plan.days.map(({ date, state, session }) => (
          <ScrollView
            key={date}
            style={{ width: pager.width }}
            contentContainerClassName="gap-4 px-4"
            contentContainerStyle={{ paddingBottom: Math.max(128, barHeight + 16) }}
          >
            <Text className="text-[20px] text-foreground" style={{ fontFamily: fonts.extraBold }}>
              {longDate(date)}
            </Text>
            {!session && (
              <View className="items-center gap-2 rounded-[24px] bg-surface p-8">
                <Text className="text-[17px] text-foreground" style={{ fontFamily: fonts.bold }}>
                  Rest
                </Text>
                <Text className="text-center text-muted" style={{ fontFamily: fonts.body }}>
                  Practising anyway? An Unplanned Session leaves the plan as it is.
                </Text>
              </View>
            )}
            {session && <SessionHeader session={session} />}
            {state === 'lapsed' && (
              <View className="rounded-[18px] border border-border p-4">
                <Text className="text-[14px] text-muted" style={{ fontFamily: fonts.body }}>
                  This Practice Session lapsed. Nothing carries over to the rest of the week.
                </Text>
              </View>
            )}
            {(state === 'completed' || state === 'abandoned') && (
              <Text className="text-muted" style={{ fontFamily: fonts.body }}>
                Played. Its scores are on the web, in the Practice Session.
              </Text>
            )}
            {session && (
              <View
                className={`gap-1 rounded-[24px] bg-surface p-4 ${state === 'lapsed' ? 'opacity-50' : ''}`}
              >
                {session.items.map((item, row) => (
                  <ItemRow
                    key={item.id}
                    item={item}
                    first={row === 0}
                    chevron={muted}
                    onOpen={() => setOpened({ session, item })}
                  />
                ))}
                {state === 'planned' && (
                  <Text className="pt-2 text-[12px] text-muted" style={{ fontFamily: fonts.body }}>
                    Levels are set when you start.
                  </Text>
                )}
              </View>
            )}
          </ScrollView>
        ))}
      </ScrollView>

      <View
        className="absolute inset-x-0 bottom-0 gap-3 bg-background px-4 pt-3 pb-4"
        onLayout={(event) => setBarHeight(event.nativeEvent.layout.height)}
      >
        {lastNote && !inProgress && <LastSessionNote note={lastNote} />}
        {inProgress ? (
          <Button onPress={() => router.push(`/live/${inProgress}`)}>
            <Button.Label style={{ fontFamily: fonts.extraBold }}>
              Carry on with Practice Session
            </Button.Label>
          </Button>
        ) : openDay.state === 'planned' && openDay.date === today && openDay.session ? (
          <Button isDisabled={starting} onPress={() => start(openDay.session!)}>
            {starting && <Spinner size="sm" />}
            <Button.Label style={{ fontFamily: fonts.extraBold }}>
              Start Practice Session
            </Button.Label>
          </Button>
        ) : (
          <Button variant="secondary" onPress={() => router.push('/practise-now')}>
            <Button.Label style={{ fontFamily: fonts.extraBold }}>Practise now</Button.Label>
          </Button>
        )}
      </View>

      {opened && (
        <ItemSheet
          sessionId={opened.session.id}
          item={opened.item}
          canSwap={
            plan.days.find((day) => day.session?.id === opened.session.id)?.state === 'planned'
          }
          onSwapped={(pickedId) => swap(opened.session, opened.item, pickedId)}
          onClose={() => setOpened(null)}
        />
      )}
    </View>
  );
}

/** The day's Practice Ground and minutes, and its split, weakest first. */
function SessionHeader({ session }: { session: PracticeSessionData }) {
  return (
    <View className="gap-3 rounded-[24px] bg-surface p-4">
      <View className="flex-row items-baseline justify-between">
        <Text
          className="flex-1 text-[18px] text-foreground"
          style={{ fontFamily: fonts.bold }}
          numberOfLines={1}
        >
          {session.practice_ground_name}
        </Text>
        <Text className="text-[15px] text-foreground" style={{ fontFamily: fonts.extraBold }}>
          {session.minutes} min
        </Text>
      </View>
      <Split categories={session.categories} />
      {session.picked_sg_categories && (
        <Text className="text-[12px] text-muted" style={{ fontFamily: fonts.body }}>
          Picked{' '}
          {session.picked_sg_categories.map((category) => CATEGORIES[category].name).join(' and ')}
        </Text>
      )}
    </View>
  );
}

function Split({ categories }: { categories: PracticeSessionData['categories'] }) {
  return (
    <View className="gap-2">
      <SplitBar categories={categories} />
      <View className="flex-row flex-wrap gap-x-4 gap-y-1">
        {categories.map((category) => (
          <View key={category.sg_category} className="flex-row items-center gap-1.5">
            <CategoryBadge category={category.sg_category} />
            <Text className="text-[13px] text-foreground" style={{ fontFamily: fonts.bold }}>
              {CATEGORIES[category.sg_category].name} {category.minutes} min
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

/** The server's split for the visits as they stand, refreshed as they change, with any field it refuses. */
function usePreview(visits: VisitDraft[]) {
  const { call } = useSession();
  const [preview, setPreview] = useState<WeekSplitData | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const body = JSON.stringify(visits);

  useEffect(() => {
    let current = true;
    if (visits.length === 0) {
      setPreview(null);
      setErrors({});
      return;
    }
    const timer = setTimeout(() => {
      call<WeekSplitData>('/weekly-plans/preview', { method: 'POST', body: { visits } })
        .then((next) => {
          if (!current) return;
          setPreview(next);
          setErrors({});
        })
        .catch((error) => {
          if (!current) return;
          // Offline: the fields stay, without a split.
          setErrors(error instanceof Invalid ? firstMessages(error.errors) : {});
        });
    }, SPLIT_DELAY_MS);
    return () => {
      current = false;
      clearTimeout(timer);
    };
    // The visits are compared by value.
  }, [call, body]);

  return { preview, errors };
}

const firstMessages = (errors: Record<string, string[]>) =>
  Object.fromEntries(Object.entries(errors).map(([key, messages]) => [key, messages[0]]));

function CreatePager({
  today,
  grounds,
  lastNote,
  onCreated,
}: {
  today: string;
  grounds: PracticeGroundsData;
  lastNote: SessionNoteData | null;
  onCreated: () => void;
}) {
  const { call } = useSession();
  const days = weekFrom(today);
  const pager = usePager(days, today);
  const [draft, setDraft] = useState<VisitDraft[]>([]);
  const [submitted, setSubmitted] = useState<Record<string, string>>({});
  const [creating, setCreating] = useState(false);
  const [rebuilding, setRebuilding] = useState(false);
  const [problem, setProblem] = useState<Problem>(null);
  const { preview, errors: previewErrors } = usePreview(draft);
  const errors = { ...previewErrors, ...submitted };
  const strip: StripDay[] = days.map((date) => {
    const planned = draft.find((visit) => visit.date === date);
    return { date, state: planned ? 'planned' : 'rest', minutes: planned?.minutes ?? null };
  });
  const errorsFor = (index: number) =>
    Object.fromEntries(
      Object.entries(errors)
        .filter(([key]) => key.startsWith(`visits.${index}.`))
        .map(([key, message]) => [key.split('.')[2], message]),
    );

  const setVisit = (date: string, next: VisitDraft | null) => {
    setSubmitted({});
    setDraft((visits) =>
      [...visits.filter((visit) => visit.date !== date), ...(next ? [next] : [])].sort((a, b) =>
        a.date.localeCompare(b.date),
      ),
    );
  };

  const create = async () => {
    setCreating(true);
    setProblem(null);
    try {
      await call('/weekly-plans', { method: 'POST', body: { visits: draft } });
      onCreated();
    } catch (error) {
      if (error instanceof Invalid) setSubmitted(firstMessages(error.errors));
      setProblem(
        error instanceof Offline
          ? { message: 'Creating a Weekly Plan needs a connection. Try again when you’re online.' }
          : problemOf(error),
      );
    } finally {
      setCreating(false);
    }
  };

  // A plan made meanwhile, on the web, refuses this one: rebuild that one instead.
  const rebuild = async () => {
    setRebuilding(true);
    try {
      await call('/weekly-plan/rebuild', { method: 'POST' });
      onCreated();
    } catch (error) {
      setProblem(problemOf(error));
    } finally {
      setRebuilding(false);
    }
  };

  const first = grounds.practice_grounds[0];

  return (
    <View className="flex-1 bg-background">
      <View className="gap-3 px-4 pb-3">
        <View className="flex-row items-baseline justify-between">
          <Title>Plan the week</Title>
          <Pressable accessibilityRole="button" onPress={() => router.push('/practise-now')}>
            <Text
              className="text-[13px] text-foreground underline"
              style={{ fontFamily: fonts.bold }}
            >
              Practise now
            </Text>
          </Pressable>
        </View>
        {/* Without a plan, Practise now is the Start, so the note sits by it. */}
        {lastNote && <LastSessionNote note={lastNote} />}
        <Text className="text-[13px] text-muted" style={{ fontFamily: fonts.body }}>
          {draft.length} {draft.length === 1 ? 'visit' : 'visits'} ·{' '}
          {draft.reduce((sum, visit) => sum + visit.minutes, 0)} min. Swipe through the days.
        </Text>
        <WeekStrip days={strip} today={today} open={pager.open} onOpen={pager.jump} />
        {problem && 'message' in problem && (
          <Alert status="warning">
            <Alert.Indicator />
            <Alert.Content>
              <Alert.Title>{problem.message}</Alert.Title>
            </Alert.Content>
            {errors.weekly_plan && (
              <Button size="sm" variant="tertiary" isDisabled={rebuilding} onPress={rebuild}>
                <Button.Label>Rebuild unplayed sessions</Button.Label>
              </Button>
            )}
          </Alert>
        )}
      </View>
      <ScrollView
        ref={pager.ref}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={(event) => pager.onSettle(event.nativeEvent.contentOffset.x)}
      >
        {days.map((date) => {
          const index = draft.findIndex((visit) => visit.date === date);
          const visit = draft[index];
          return (
            <ScrollView
              key={date}
              style={{ width: pager.width }}
              contentContainerClassName="gap-4 px-4 pb-32"
            >
              <Text className="text-[20px] text-foreground" style={{ fontFamily: fonts.extraBold }}>
                {longDate(date)}
              </Text>
              {visit ? (
                <>
                  {preview?.visits[index] && preview.visits[index].length > 0 && (
                    <View className="rounded-[18px] bg-surface-secondary p-4">
                      <Split categories={preview.visits[index]} />
                    </View>
                  )}
                  <VisitFields
                    visit={visit}
                    grounds={grounds.practice_grounds}
                    facilities={grounds.facilities}
                    unavailable={preview?.unavailable[index] ?? []}
                    errors={errorsFor(index)}
                    onChange={(next) => setVisit(date, next)}
                  />
                  <Button variant="danger-soft" onPress={() => setVisit(date, null)}>
                    <Button.Label style={{ fontFamily: fonts.extraBold }}>
                      Remove visit
                    </Button.Label>
                  </Button>
                </>
              ) : (
                <View className="gap-3 rounded-[24px] bg-surface p-5">
                  <Text className="text-muted" style={{ fontFamily: fonts.body }}>
                    No visit planned: a Rest day.
                  </Text>
                  <Button
                    variant="secondary"
                    onPress={() =>
                      setVisit(date, {
                        date,
                        practice_ground_id: first.id,
                        minutes: 60,
                        facility_ids: first.facility_ids,
                        sg_categories: [],
                      })
                    }
                  >
                    <Button.Label style={{ fontFamily: fonts.extraBold }}>Add a visit</Button.Label>
                  </Button>
                </View>
              )}
            </ScrollView>
          );
        })}
      </ScrollView>
      <View className="absolute inset-x-0 bottom-0 bg-background px-4 pt-3 pb-4">
        <Button isDisabled={draft.length === 0 || creating} onPress={create}>
          {creating && <Spinner size="sm" />}
          <Button.Label style={{ fontFamily: fonts.extraBold }}>Create Weekly Plan</Button.Label>
        </Button>
      </View>
    </View>
  );
}
