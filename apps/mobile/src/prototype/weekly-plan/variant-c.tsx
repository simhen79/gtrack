// PROTOTYPE (#35). C: day pager. The WeekStrip over a pager of seven days: swipe sideways to move
// a day and the strip follows, or tap a tile to jump. Building the plan uses the same pager, each
// day's visit fields right on its page, with no sheet.
import { Alert, Button } from 'heroui-native';
import { useRef, useState, type ComponentRef } from 'react';
import { Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import { fonts } from '@/lib/theme';
import { dayState, longDate, splitWeek, TODAY, weekOf } from './data';
import { SessionCards, SessionHeader, SplitBar, T, VisitFields, WeekStrip } from './parts';
import type { Store } from './store';

export const name = 'Day pager';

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
    initial: { x: days.indexOf(first) * width, y: 0 },
  };
}

export function VariantC({ store }: { store: Store }) {
  return store.plan ? <PlanView store={store} /> : <CreateView store={store} />;
}

function PlanView({ store }: { store: Store }) {
  const plan = store.plan!;
  const days = weekOf(plan.start);
  const pager = usePager(days, days.includes(TODAY) ? TODAY : days[0]);
  const openSession = plan.sessions.find((session) => session.date === pager.open);

  return (
    <View className="flex-1">
      <View className="gap-3 px-4 pt-2 pb-3">
        <View className="flex-row items-baseline justify-between">
          <T className="text-[34px] text-foreground" weight="serif">
            Practice
          </T>
          <Pressable onPress={() => store.createPlan()}>
            <T className="text-[13px] text-accent" weight="bold">
              New Weekly Plan
            </T>
          </Pressable>
        </View>
        {store.refusal && (
          <Alert status="warning">
            <Alert.Content>
              <Alert.Title>{store.refusal}</Alert.Title>
            </Alert.Content>
          </Alert>
        )}
        <WeekStrip
          days={days}
          open={pager.open}
          onOpen={pager.jump}
          sessionOf={(date) => {
            const found = plan.sessions.find((candidate) => candidate.date === date);
            return found && { minutes: found.minutes, session: found };
          }}
        />
      </View>
      <ScrollView
        ref={pager.ref}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        contentOffset={pager.initial}
        onMomentumScrollEnd={(event) => pager.onSettle(event.nativeEvent.contentOffset.x)}
      >
        {days.map((date) => {
          const session = plan.sessions.find((candidate) => candidate.date === date);
          const state = dayState(session, date);
          return (
            <ScrollView
              key={date}
              style={{ width: pager.width }}
              contentContainerClassName="gap-4 px-4 pb-32"
            >
              <T className="text-[20px] text-foreground" weight="extraBold">
                {longDate(date)}
              </T>
              {!session && (
                <View className="items-center gap-3 rounded-[24px] bg-surface p-8">
                  <T className="text-[17px] text-foreground" weight="bold">
                    Rest
                  </T>
                  <T className="text-center text-muted">
                    Practising anyway? An Unplanned Session leaves the plan alone.
                  </T>
                </View>
              )}
              {session && <SessionHeader session={session} />}
              {state === 'lapsed' && (
                <View className="rounded-[24px] border border-border p-5">
                  <T className="text-muted">
                    Lapsed. Missed sessions don’t carry over: the rest of the week stays as planned.
                  </T>
                </View>
              )}
              {state === 'completed' && (
                <T className="text-muted">Played. Its scores are in Practice Sessions.</T>
              )}
              {session && state !== 'lapsed' && (
                <SessionCards
                  session={session}
                  store={store}
                  interactive={state === 'today' || state === 'planned'}
                  levelNote={state === 'today' || state === 'planned' ? 'now' : undefined}
                />
              )}
            </ScrollView>
          );
        })}
      </ScrollView>
      <View className="absolute inset-x-0 bottom-0 bg-background px-4 pt-3 pb-4">
        {openSession && dayState(openSession, pager.open) === 'today' ? (
          <Button onPress={() => store.start(openSession.id)}>
            <Button.Label style={{ fontFamily: fonts.extraBold }}>
              Start Practice Session
            </Button.Label>
          </Button>
        ) : (
          <Button variant="secondary">
            <Button.Label style={{ fontFamily: fonts.extraBold }}>Practise now</Button.Label>
          </Button>
        )}
      </View>
    </View>
  );
}

function CreateView({ store }: { store: Store }) {
  const days = weekOf(TODAY);
  const pager = usePager(days, TODAY);
  const { splits } = splitWeek(store.draft);

  return (
    <View className="flex-1">
      <View className="gap-3 px-4 pt-2 pb-3">
        <T className="text-[34px] text-foreground" weight="serif">
          Plan the week
        </T>
        <T className="text-[13px] text-muted">
          {store.draft.length} visits · {store.draft.reduce((sum, v) => sum + v.minutes, 0)} min.
          Swipe through the days.
        </T>
        <WeekStrip
          draft
          days={days}
          open={pager.open}
          onOpen={pager.jump}
          sessionOf={(date) => {
            const found = store.draft.find((candidate) => candidate.date === date);
            return found && { minutes: found.minutes };
          }}
        />
      </View>
      <ScrollView
        ref={pager.ref}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={(event) => pager.onSettle(event.nativeEvent.contentOffset.x)}
      >
        {days.map((date) => {
          const index = store.draft.findIndex((candidate) => candidate.date === date);
          const visit = store.draft[index];
          return (
            <ScrollView
              key={date}
              style={{ width: pager.width }}
              contentContainerClassName="gap-4 px-4 pb-32"
            >
              <T className="text-[20px] text-foreground" weight="extraBold">
                {longDate(date)}
              </T>
              {visit ? (
                <>
                  {splits[index]?.length > 0 && <SplitBar split={splits[index]} />}
                  <VisitFields visit={visit} onChange={(next) => store.setVisit(date, next)} />
                  <Button variant="danger-soft" onPress={() => store.setVisit(date, null)}>
                    <Button.Label style={{ fontFamily: fonts.extraBold }}>
                      Remove visit
                    </Button.Label>
                  </Button>
                </>
              ) : (
                <Button
                  variant="secondary"
                  onPress={() =>
                    store.setVisit(date, {
                      date,
                      ground: 'riverside',
                      minutes: 60,
                      facilities: [
                        'range_bay',
                        'chipping_area',
                        'practice_bunker',
                        'putting_green',
                      ],
                      picked: [],
                    })
                  }
                >
                  <Button.Label style={{ fontFamily: fonts.extraBold }}>Add a visit</Button.Label>
                </Button>
              )}
            </ScrollView>
          );
        })}
      </ScrollView>
      <View className="absolute inset-x-0 bottom-0 bg-background px-4 pt-3 pb-4">
        <Button isDisabled={!store.draft.length} onPress={() => store.createPlan()}>
          <Button.Label style={{ fontFamily: fonts.extraBold }}>Create Weekly Plan</Button.Label>
        </Button>
      </View>
    </View>
  );
}
