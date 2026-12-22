import type {
  PracticeGroundsData,
  PracticeSessionData,
  SessionItemData,
  UnplannedSetupData,
} from '@gtrack/types';
import { Alert, Button, Card, Skeleton, Spinner } from 'heroui-native';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useCSSVariable } from 'uniwind';
import { Icon } from '@/components/icons';
import { ItemSheet } from '@/components/practice/item-sheet';
import {
  CATEGORIES,
  CategoryBadge,
  FACILITY_SHORT,
  FocusChip,
  LevelMeter,
  NoConnection,
  SplitBar,
  SplitNotes,
} from '@/components/practice/parts';
import { SetupSheet, type Setup } from '@/components/practice/setup-sheet';
import { Invalid, Offline } from '@/lib/api';
import { useSession } from '@/lib/session';
import { fonts } from '@/lib/theme';

/** What went wrong last: no connection, or the server's own words. */
type Problem = { offline: true } | { message: string } | null;

const problemOf = (error: unknown): Problem =>
  error instanceof Offline
    ? { offline: true }
    : { message: error instanceof Invalid ? error.message : 'Something went wrong. Try again.' };

/**
 * Practise now: opening it generates an Unplanned Session at once from the setup used last
 * time. The setup is a one-line summary that opens a sheet with the live split; Session Items
 * sit in one card per Facility, numbered in walking order, and open a sheet to read or swap.
 */
export default function Practice() {
  const { call } = useSession();
  const [muted, foreground] = useCSSVariable(['--color-muted', '--color-foreground']) as string[];
  const [grounds, setGrounds] = useState<PracticeGroundsData | null>(null);
  const [setup, setSetup] = useState<Setup | null>(null);
  const [noGround, setNoGround] = useState(false);
  const [draft, setDraft] = useState<Setup | null>(null);
  const [session, setSession] = useState<PracticeSessionData | null>(null);
  const [generating, setGenerating] = useState(false);
  const [starting, setStarting] = useState(false);
  const [problem, setProblem] = useState<Problem>(null);
  const [opened, setOpened] = useState<SessionItemData | null>(null);
  const [inProgress, setInProgress] = useState<string | null>(null);

  const generate = useCallback(
    async (next: Setup) => {
      setGenerating(true);
      setProblem(null);
      try {
        setSession(
          await call<PracticeSessionData>('/unplanned-sessions', { method: 'POST', body: next }),
        );
      } catch (error) {
        setProblem(problemOf(error));
      } finally {
        setGenerating(false);
      }
    },
    [call],
  );

  const load = useCallback(async () => {
    setProblem(null);
    setGenerating(true);
    try {
      const [loaded, last] = await Promise.all([
        call<PracticeGroundsData>('/practice-grounds'),
        call<UnplannedSetupData>('/unplanned-sessions/setup'),
      ]);
      setGrounds(loaded);
      // A Practice Session in progress is carried on, not replaced.
      setInProgress(last.in_progress_id);
      if (last.in_progress_id !== null) {
        setSession(null);
        setGenerating(false);
        return;
      }
      if (last.practice_ground_id === null) {
        setNoGround(true);
        setGenerating(false);
        return;
      }
      const first = {
        practice_ground_id: last.practice_ground_id,
        minutes: last.minutes,
        facility_ids: last.facility_ids,
        ball_cap: last.ball_cap,
      };
      setNoGround(false);
      setSetup(first);
      await generate(first);
    } catch (error) {
      setProblem(problemOf(error));
      setGenerating(false);
    }
  }, [call, generate]);

  // Generate once on first opening, and again on coming back after adding a Practice Ground
  // or from a Practice Session, which may have ended. A failed first load waits for Try again
  // rather than retrying on its own.
  const loadedOnce = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (loadedOnce.current && !noGround && inProgress === null) return;
      loadedOnce.current = true;
      load();
    }, [noGround, inProgress, load]),
  );

  const retry = () => (setup ? generate(setup) : load());

  const start = async () => {
    if (!session) return;
    setStarting(true);
    setProblem(null);
    try {
      await call<PracticeSessionData>(`/practice-sessions/${session.id}/start`, {
        method: 'POST',
      });
      setInProgress(session.id);
      setSession(null);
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

  const swap = async (item: SessionItemData, pickedId: string) => {
    if (!session) return;
    const next = await call<PracticeSessionData>(
      `/practice-sessions/${session.id}/items/${item.id}`,
      {
        method: 'PUT',
        body: { id: pickedId },
      },
    );
    setSession(next);
    // The sheet shows the pick in the swapped item's place.
    setOpened(next.items.find((other) => other.position === item.position) ?? null);
  };

  if (noGround) {
    return (
      <View className="flex-1 gap-4 bg-background px-4">
        {/* PROTOTYPE (#35): opens the Weekly Plan variants on sample data. */}
        {__DEV__ && (
          <Button variant="secondary" onPress={() => router.push('/week-prototype' as never)}>
            <Button.Label style={{ fontFamily: fonts.extraBold }}>
              Weekly Plan (prototype)
            </Button.Label>
          </Button>
        )}
        <Title />
        <Card>
          <Card.Body className="gap-3">
            <Card.Description>
              Add a Practice Ground with its Facilities first, so the Practice Session only includes
              what you can play there.
            </Card.Description>
            <Button variant="secondary" onPress={() => router.push('/practice-grounds')}>
              <Button.Label>Add a Practice Ground</Button.Label>
            </Button>
          </Card.Body>
        </Card>
      </View>
    );
  }

  const ground = grounds?.practice_grounds.find((other) => other.id === setup?.practice_ground_id);
  const facilities = grounds?.facilities ?? [];
  const started = inProgress !== null || (session !== null && session.status !== 'planned');

  // One card per Facility, in walking order; the warm-up sits with the first.
  const stations: { facilityId: string; name: string; items: SessionItemData[] }[] = [];
  for (const item of session?.items ?? []) {
    const last = stations[stations.length - 1];
    if (last?.facilityId === item.facility_id) last.items.push(item);
    else stations.push({ facilityId: item.facility_id, name: item.facility_name, items: [item] });
  }

  return (
    <View className="flex-1 bg-background">
      <ScrollView contentContainerClassName="gap-4 px-4 pb-28">
        {/* PROTOTYPE (#35): opens the Weekly Plan variants on sample data. */}
        {__DEV__ && (
          <Button variant="secondary" onPress={() => router.push('/week-prototype' as never)}>
            <Button.Label style={{ fontFamily: fonts.extraBold }}>
              Weekly Plan (prototype)
            </Button.Label>
          </Button>
        )}
        <View className="flex-row items-center justify-between">
          <Title />
          <Button
            isIconOnly
            variant="secondary"
            size="sm"
            isDisabled={generating || setup === null || started}
            accessibilityLabel="Regenerate"
            onPress={() => setup && generate(setup)}
          >
            {generating && session ? (
              <Spinner size="sm" />
            ) : (
              <Icon name="ArrowsRotateRight" color={foreground} size={16} />
            )}
          </Button>
        </View>

        {setup && !inProgress && (
          <Pressable
            onPress={() => setDraft(setup)}
            disabled={started}
            accessibilityRole="button"
            accessibilityLabel="Change today’s setup"
            className="flex-row items-center gap-3 rounded-[18px] bg-surface px-4 py-3"
          >
            <Icon name="Sliders" color={muted} size={18} />
            <View className="flex-1">
              <Text
                className="text-[15px] text-foreground"
                style={{ fontFamily: fonts.bold }}
                numberOfLines={1}
              >
                {ground?.name} · {setup.minutes} min
              </Text>
              <Text
                className="text-[12px] text-muted"
                style={{ fontFamily: fonts.body }}
                numberOfLines={1}
              >
                {facilities
                  .filter((facility) => setup.facility_ids.includes(facility.id))
                  .map((facility) => FACILITY_SHORT[facility.key] ?? facility.name)
                  .join(', ')}
                {setup.ball_cap ? ` · ${setup.ball_cap} balls` : ''}
              </Text>
            </View>
            {!started && (
              <Text className="text-[13px] text-muted" style={{ fontFamily: fonts.bold }}>
                Change
              </Text>
            )}
          </Pressable>
        )}

        {problem && 'offline' in problem && <NoConnection onRetry={retry} />}
        {problem && 'message' in problem && (
          <Alert status="warning">
            <Alert.Indicator />
            <Alert.Content>
              <Alert.Title>{problem.message}</Alert.Title>
            </Alert.Content>
          </Alert>
        )}

        {generating && !session && (
          <View className="gap-3">
            <Skeleton className="h-24 rounded-[24px]" />
            <Skeleton className="h-40 rounded-[24px]" />
          </View>
        )}

        {inProgress && (
          <Card>
            <Card.Body className="gap-3">
              <Card.Title>Practice Session in progress</Card.Title>
              <Card.Description>
                Carry on where you left it, or end it there to start another.
              </Card.Description>
              <Button onPress={() => router.push(`/live/${inProgress}`)}>
                <Button.Label style={{ fontFamily: fonts.extraBold }}>
                  Carry on with Practice Session
                </Button.Label>
              </Button>
            </Card.Body>
          </Card>
        )}

        {session && !(problem && 'offline' in problem) && (
          <View className={`gap-4 ${generating ? 'opacity-40' : ''}`}>
            <View className="gap-2">
              <SplitBar categories={session.categories} />
              <View className="flex-row flex-wrap gap-x-4 gap-y-1">
                {session.categories.map((category) => (
                  <View key={category.sg_category} className="flex-row items-center gap-1.5">
                    <CategoryBadge category={category.sg_category} />
                    <Text
                      className="text-[13px] text-foreground"
                      style={{ fontFamily: fonts.bold }}
                    >
                      {CATEGORIES[category.sg_category].name} {category.minutes} min
                    </Text>
                  </View>
                ))}
              </View>
              <SplitNotes skips={session.skips} ballCap={session.ball_cap} />
            </View>

            {stations.map((station, index) => (
              <View
                key={`${station.facilityId}-${index}`}
                className="gap-1 rounded-[24px] bg-surface p-4"
              >
                <View className="mb-1 flex-row items-baseline justify-between">
                  <Text className="text-[18px] text-foreground" style={{ fontFamily: fonts.bold }}>
                    {index + 1}. {station.name}
                  </Text>
                  <Text
                    className="text-[15px] text-foreground"
                    style={{ fontFamily: fonts.extraBold }}
                  >
                    {station.items.reduce((sum, item) => sum + item.minutes, 0)} min
                  </Text>
                </View>
                {station.items.map((item, row) => (
                  <ItemRow
                    key={item.id}
                    item={item}
                    first={row === 0}
                    chevron={muted}
                    onOpen={() => setOpened(item)}
                  />
                ))}
              </View>
            ))}
          </View>
        )}
      </ScrollView>

      {!started && (
        <View className="absolute inset-x-0 bottom-0 bg-background px-4 pt-3 pb-4">
          <Button isDisabled={generating || starting || !session} onPress={start}>
            {(generating || starting) && <Spinner size="sm" />}
            <Button.Label style={{ fontFamily: fonts.extraBold }}>
              Start Practice Session
            </Button.Label>
          </Button>
        </View>
      )}

      {grounds && (
        <SetupSheet
          draft={draft}
          grounds={grounds.practice_grounds}
          facilities={facilities}
          onChange={setDraft}
          onClose={() => setDraft(null)}
          onApply={(next) => {
            setSetup(next);
            setDraft(null);
            generate(next);
          }}
        />
      )}

      {session && (
        <ItemSheet
          sessionId={session.id}
          item={opened}
          canSwap={!started}
          onSwapped={(pickedId) => (opened ? swap(opened, pickedId) : Promise.resolve())}
          onClose={() => setOpened(null)}
        />
      )}
    </View>
  );
}

function Title() {
  return (
    <Text className="text-[34px] text-foreground" style={{ fontFamily: fonts.serif }}>
      Practise now
    </Text>
  );
}

/** Minutes on the left, then the SG Category and name, and what kind of item it is. */
function ItemRow({
  item,
  first,
  chevron,
  onOpen,
}: {
  item: SessionItemData;
  first: boolean;
  chevron: string;
  onOpen: () => void;
}) {
  return (
    <Pressable
      onPress={onOpen}
      accessibilityRole="button"
      accessibilityLabel={`Open ${item.name}`}
      className={`flex-row items-center gap-3 py-2 ${first ? '' : 'border-t border-separator'}`}
    >
      <Text className="w-9 text-[15px] text-foreground" style={{ fontFamily: fonts.extraBold }}>
        {item.minutes}′
      </Text>
      <View className="flex-1 gap-1">
        <View className="flex-row items-center gap-2">
          {item.sg_category && <CategoryBadge category={item.sg_category} />}
          <Text
            className="flex-1 text-[15px] text-foreground"
            style={{ fontFamily: fonts.bold }}
            numberOfLines={1}
          >
            {item.name}
          </Text>
        </View>
        {item.kind === 'game' && item.level !== null && (
          <View className="flex-row flex-wrap items-center gap-x-2">
            <LevelMeter level={item.level} />
            {item.starting_level && (
              <Text className="text-[11px] text-muted" style={{ fontFamily: fonts.body }}>
                from Handicap Index
              </Text>
            )}
          </View>
        )}
        {item.kind === 'drill' && (
          <Text className="text-[12px] text-muted" style={{ fontFamily: fonts.bold }}>
            Drill{item.balls ? ` · ${item.balls} balls` : ''}
          </Text>
        )}
        {item.kind === 'warm_up' && (
          <Text className="text-[12px] text-muted" style={{ fontFamily: fonts.bold }}>
            Unscored
          </Text>
        )}
        {item.focus && <FocusChip text={item.focus} />}
      </View>
      <Icon name="ChevronRight" color={chevron} size={16} />
    </Pressable>
  );
}
