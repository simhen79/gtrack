// PROTOTYPE (#35). B: today first. Today's planned session is the hero with Start; the WeekStrip
// sits under it, and another day opens in a sheet. Building the plan is a list of the seven days
// under a live "how the week splits" card, each visit edited in a sheet.
import { Alert, BottomSheet, Button } from 'heroui-native';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { SheetScrollView } from '@/components/sheet-scroll-view';
import { fonts } from '@/lib/theme';
import {
  dayName,
  dayState,
  groundOf,
  longDate,
  shortDate,
  splitWeek,
  targets,
  TODAY,
  weekOf,
  type Split,
} from './data';
import {
  Badge,
  CAT_BG,
  SessionCards,
  SessionHeader,
  SplitBar,
  T,
  VisitSheet,
  WeekStrip,
} from './parts';
import type { Store } from './store';

export const name = 'Today first';

export function VariantB({ store }: { store: Store }) {
  return store.plan ? <PlanView store={store} /> : <CreateView store={store} />;
}

function PlanView({ store }: { store: Store }) {
  const plan = store.plan!;
  const days = weekOf(plan.start);
  const today = plan.sessions.find((session) => session.date === TODAY);
  const [peek, setPeek] = useState<string | null>(null);
  const peeked = plan.sessions.find((session) => session.date === peek);
  const peekState = peek ? dayState(peeked, peek) : 'rest';

  return (
    <View className="flex-1">
      <ScrollView contentContainerClassName="gap-4 px-4 pt-2 pb-10">
        <T className="text-[34px] text-foreground" weight="serif">
          Practice
        </T>
        {today && today.status === 'planned' ? (
          <View className="gap-4 rounded-[24px] bg-surface p-5">
            <T className="text-[13px] text-highlight" weight="extraBold">
              TODAY'S PLANNED SESSION
            </T>
            <View className="flex-row items-end justify-between">
              <T className="text-[22px] text-foreground" weight="extraBold">
                {groundOf(today.ground).name}
              </T>
              <T className="text-[32px] text-foreground" weight="extraBold">
                {today.minutes}
                <T className="text-[13px] text-muted"> min</T>
              </T>
            </View>
            <SplitBar split={today.split} height="h-9" />
            <T className="text-[13px] text-muted">
              {today.items.filter((item) => item.kind === 'game').length} Games,{' '}
              {today.items.filter((item) => item.kind === 'drill').length} Drills. Levels are set
              when you start.
            </T>
            <Button onPress={() => store.start(today.id)}>
              <Button.Label style={{ fontFamily: fonts.extraBold }}>
                Start Practice Session
              </Button.Label>
            </Button>
            <Pressable onPress={() => setPeek(TODAY)}>
              <T className="text-center text-[13px] text-muted" weight="bold">
                See the Session Items
              </T>
            </Pressable>
          </View>
        ) : (
          <View className="gap-3 rounded-[24px] bg-surface p-5">
            <T className="text-[17px] text-foreground" weight="bold">
              {today ? 'Today’s session is under way.' : 'Nothing planned today.'}
            </T>
            <Button variant="secondary">
              <Button.Label style={{ fontFamily: fonts.extraBold }}>Practise now</Button.Label>
            </Button>
          </View>
        )}
        {store.refusal && (
          <Alert status="warning">
            <Alert.Content>
              <Alert.Title>{store.refusal}</Alert.Title>
            </Alert.Content>
          </Alert>
        )}
        <View className="flex-row items-baseline justify-between">
          <T className="text-[13px] text-muted" weight="bold">
            Weekly Plan · {shortDate(days[0])} to {shortDate(days[6])}
          </T>
          <Pressable onPress={() => store.createPlan()}>
            <T className="text-[13px] text-accent" weight="bold">
              New
            </T>
          </Pressable>
        </View>
        <WeekStrip
          days={days}
          open={TODAY}
          onOpen={setPeek}
          sessionOf={(date) => {
            const found = plan.sessions.find((candidate) => candidate.date === date);
            return found && { minutes: found.minutes, session: found };
          }}
        />
        <WeekTotals
          planned={plan.sessions
            .filter((s) => dayState(s, s.date) !== 'lapsed')
            .flatMap((s) => s.split)}
          target={targets(plan.sessions, plan.rank)}
        />
      </ScrollView>

      <BottomSheet isOpen={peek !== null} onOpenChange={(open) => !open && setPeek(null)}>
        <BottomSheet.Portal>
          <BottomSheet.Overlay />
          <BottomSheet.Content
            snapPoints={['85%']}
            enableDynamicSizing={false}
            contentContainerClassName="h-full"
            backgroundClassName="rounded-t-[24px] bg-overlay"
          >
            {peek && (
              <SheetScrollView contentContainerClassName="gap-4 p-5 pb-10">
                <BottomSheet.Title
                  className="text-[20px] text-foreground"
                  style={{ fontFamily: fonts.extraBold }}
                >
                  {longDate(peek)}
                </BottomSheet.Title>
                {!peeked && <T className="text-muted">Rest day.</T>}
                {peeked && <SessionHeader session={peeked} />}
                {peekState === 'lapsed' && (
                  <T className="text-muted">Lapsed. Nothing carries over.</T>
                )}
                {peekState === 'completed' && <T className="text-muted">Played.</T>}
                {peeked && peekState !== 'lapsed' && (
                  <SessionCards
                    session={peeked}
                    store={store}
                    interactive={peekState === 'today' || peekState === 'planned'}
                    levelNote={peekState === 'today' || peekState === 'planned' ? 'now' : undefined}
                  />
                )}
              </SheetScrollView>
            )}
          </BottomSheet.Content>
        </BottomSheet.Portal>
      </BottomSheet>
    </View>
  );
}

function WeekTotals({ planned, target }: { planned: Split[]; target: Split[] }) {
  return (
    <View className="gap-2.5 rounded-[24px] bg-surface p-5">
      <T className="text-[13px] text-muted" weight="bold">
        How the week splits
      </T>
      {target.map(({ category, minutes }) => {
        const got = planned
          .filter((part) => part.category === category)
          .reduce((sum, part) => sum + part.minutes, 0);
        return (
          <View key={category} className="gap-1">
            <View className="flex-row items-center justify-between">
              <Badge category={category} />
              <T className="text-[13px] text-foreground" weight="bold">
                {got} <T className="text-muted">/ {minutes} min</T>
              </T>
            </View>
            <View className="h-1.5 overflow-hidden rounded-full bg-surface-tertiary">
              <View
                className={`h-full rounded-full ${CAT_BG[category]}`}
                style={{ width: `${Math.min(100, minutes ? (got / minutes) * 100 : 0)}%` }}
              />
            </View>
          </View>
        );
      })}
    </View>
  );
}

function CreateView({ store }: { store: Store }) {
  const days = weekOf(TODAY);
  const [editing, setEditing] = useState<string | null>(null);
  const { splits } = splitWeek(store.draft);
  const visit = store.draft.find((candidate) => candidate.date === editing) ?? null;

  return (
    <View className="flex-1">
      <ScrollView contentContainerClassName="gap-3 px-4 pt-2 pb-32">
        <T className="text-[34px] text-foreground" weight="serif">
          Plan the week
        </T>
        <WeekTotals planned={splits.flat()} target={targets(store.draft)} />
        {days.map((date) => {
          const index = store.draft.findIndex((candidate) => candidate.date === date);
          const day = store.draft[index];
          return (
            <Pressable
              key={date}
              onPress={() => {
                if (!day)
                  store.setVisit(date, {
                    date,
                    ground: 'riverside',
                    minutes: 60,
                    facilities: ['range_bay', 'chipping_area', 'practice_bunker', 'putting_green'],
                    picked: [],
                  });
                setEditing(date);
              }}
              className={`gap-2 rounded-[18px] p-4 ${day ? 'bg-surface' : 'border border-border'}`}
            >
              <View className="flex-row justify-between">
                <T className="text-[16px] text-foreground" weight="bold">
                  {date === TODAY ? 'Today' : dayName(date, 'long')}{' '}
                  <T className="text-muted">{shortDate(date)}</T>
                </T>
                <T className="text-[13px] text-muted" weight="bold">
                  {day ? `${groundOf(day.ground).name} · ${day.minutes}m` : '+ Add a visit'}
                </T>
              </View>
              {day && splits[index]?.length > 0 && <SplitBar split={splits[index]} height="h-6" />}
            </Pressable>
          );
        })}
      </ScrollView>
      <View className="absolute inset-x-0 bottom-0 bg-background px-4 pt-3 pb-4">
        <Button isDisabled={!store.draft.length} onPress={() => store.createPlan()}>
          <Button.Label style={{ fontFamily: fonts.extraBold }}>Create Weekly Plan</Button.Label>
        </Button>
      </View>
      <VisitSheet
        visit={visit}
        title={editing ? longDate(editing) : ''}
        onChange={(next) => editing && store.setVisit(editing, next)}
        onRemove={() => {
          if (editing) store.setVisit(editing, null);
          setEditing(null);
        }}
        onClose={() => setEditing(null)}
      />
    </View>
  );
}
