// PROTOTYPE (#35). A: strip and day, as the web's A. The WeekStrip on top and the open day below
// it in the Practice tab's station cards. Building the plan uses the same strip, each day's visit
// in a sheet. Start sits at the bottom on today's session only.
import { Alert, Button } from 'heroui-native';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { fonts } from '@/lib/theme';
import { dayState, groundOf, longDate, shortDate, splitWeek, TODAY, weekOf } from './data';
import { SessionCards, SessionHeader, SplitBar, T, VisitSheet, WeekStrip } from './parts';
import type { Store } from './store';

export const name = 'Strip and day';

export function VariantA({ store }: { store: Store }) {
  return store.plan ? <PlanView store={store} /> : <CreateView store={store} />;
}

function PlanView({ store }: { store: Store }) {
  const plan = store.plan!;
  const days = weekOf(plan.start);
  const [open, setOpen] = useState(days.includes(TODAY) ? TODAY : days[0]);
  const session = plan.sessions.find((candidate) => candidate.date === open);
  const state = dayState(session, open);

  return (
    <View className="flex-1">
      <ScrollView contentContainerClassName="gap-4 px-4 pt-2 pb-32">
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
        <T className="text-[13px] text-muted">
          Weekly Plan · {shortDate(days[0])} to {shortDate(days[6])}
        </T>
        {store.refusal && (
          <Alert status="warning">
            <Alert.Content>
              <Alert.Title>{store.refusal}</Alert.Title>
            </Alert.Content>
          </Alert>
        )}
        <WeekStrip
          days={days}
          open={open}
          onOpen={setOpen}
          sessionOf={(date) => {
            const found = plan.sessions.find((candidate) => candidate.date === date);
            return found && { minutes: found.minutes, session: found };
          }}
        />
        <T className="text-[20px] text-foreground" weight="extraBold">
          {longDate(open)}
        </T>
        {!session && (
          <View className="gap-3 rounded-[24px] bg-surface p-5">
            <T className="text-muted">
              Rest day. Practising anyway? An Unplanned Session leaves the plan as it is.
            </T>
            <Button variant="secondary">
              <Button.Label style={{ fontFamily: fonts.extraBold }}>Practise now</Button.Label>
            </Button>
          </View>
        )}
        {session && (
          <>
            <SessionHeader session={session} />
            {state === 'lapsed' && (
              <T className="text-muted">
                This session lapsed. Nothing carries over to the rest of the week.
              </T>
            )}
            {state === 'completed' && (
              <T className="text-muted">Played. Its scores are in Practice Sessions.</T>
            )}
            {state !== 'lapsed' && (
              <SessionCards
                session={session}
                store={store}
                interactive={state === 'today' || state === 'planned'}
                levelNote={state === 'today' || state === 'planned' ? 'now' : undefined}
              />
            )}
          </>
        )}
      </ScrollView>
      {session && state === 'today' && (
        <View className="absolute inset-x-0 bottom-0 bg-background px-4 pt-3 pb-4">
          <Button onPress={() => store.start(session.id)}>
            <Button.Label style={{ fontFamily: fonts.extraBold }}>
              Start Practice Session
            </Button.Label>
          </Button>
        </View>
      )}
    </View>
  );
}

function CreateView({ store }: { store: Store }) {
  const days = weekOf(TODAY);
  const [open, setOpen] = useState(TODAY);
  const [editing, setEditing] = useState(false);
  const visit = store.draft.find((candidate) => candidate.date === open);
  const { splits } = splitWeek(store.draft);
  const split = splits[store.draft.findIndex((candidate) => candidate.date === open)];

  return (
    <View className="flex-1">
      <ScrollView contentContainerClassName="gap-4 px-4 pt-2 pb-32">
        <T className="text-[34px] text-foreground" weight="serif">
          Plan the week
        </T>
        <T className="text-[13px] text-muted">
          {store.draft.length} visits · {store.draft.reduce((sum, v) => sum + v.minutes, 0)} min.
          Tap a day to plan a visit.
        </T>
        <WeekStrip
          draft
          days={days}
          open={open}
          onOpen={setOpen}
          sessionOf={(date) => {
            const found = store.draft.find((candidate) => candidate.date === date);
            return found && { minutes: found.minutes };
          }}
        />
        <T className="text-[20px] text-foreground" weight="extraBold">
          {longDate(open)}
        </T>
        {visit ? (
          <Pressable
            onPress={() => setEditing(true)}
            className="gap-3 rounded-[24px] bg-surface p-5"
          >
            <View className="flex-row justify-between">
              <T className="text-[17px] text-foreground" weight="bold">
                {groundOf(visit.ground).name} · {visit.minutes} min
              </T>
              <T className="text-[13px] text-muted" weight="bold">
                Change
              </T>
            </View>
            {split?.length ? (
              <SplitBar split={split} />
            ) : (
              <T className="text-muted">No SG Category fits.</T>
            )}
            <T className="text-[12px] text-muted">
              {visit.picked.length
                ? `Picked ${visit.picked.map((c) => c.toUpperCase()).join(' and ')}`
                : 'Automatic'}
            </T>
          </Pressable>
        ) : (
          <Button
            variant="secondary"
            onPress={() => {
              store.setVisit(open, {
                date: open,
                ground: 'riverside',
                minutes: 60,
                facilities: ['range_bay', 'chipping_area', 'practice_bunker', 'putting_green'],
                picked: [],
              });
              setEditing(true);
            }}
          >
            <Button.Label style={{ fontFamily: fonts.extraBold }}>Add a visit</Button.Label>
          </Button>
        )}
      </ScrollView>
      <View className="absolute inset-x-0 bottom-0 bg-background px-4 pt-3 pb-4">
        <Button isDisabled={!store.draft.length} onPress={() => store.createPlan()}>
          <Button.Label style={{ fontFamily: fonts.extraBold }}>Create Weekly Plan</Button.Label>
        </Button>
      </View>
      <VisitSheet
        visit={editing ? (visit ?? null) : null}
        title={longDate(open)}
        onChange={(next) => store.setVisit(open, next)}
        onRemove={() => {
          store.setVisit(open, null);
          setEditing(false);
        }}
        onClose={() => setEditing(false)}
      />
    </View>
  );
}
