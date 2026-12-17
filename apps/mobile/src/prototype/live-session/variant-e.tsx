// PROTOTYPE (#31 live Practice Session): throwaway, branch prototype/31-live-session only.
// Variant E, "A with pips": A's layout with B's ball pips, after the first look on the emulator.
// The golfer can also move between Session Items: tap any progress segment, or ‹ › beside the
// count. Leaving a Game keeps its pips; coming back picks it up where it was.

import { BottomSheet, Button } from 'heroui-native';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useCSSVariable } from 'uniwind';
import { Icon } from '@/components/icons';
import { CategoryBadge, Section, targetsText } from '@/components/practice/parts';
import { fonts } from '@/lib/theme';
import { RETURN_PUTT_BEST_SECONDS, type LiveItem } from './data';
import { ConnectionChip, EndDialog } from './shared';
import { clock, useNow, verdict, type ItemState, type Live } from './store';

export const name = 'A with pips';

const tabular = { fontVariant: ['tabular-nums' as const] };

export function Variant({ live }: { live: Live }) {
  const [rules, setRules] = useState(false);
  const [ending, setEnding] = useState(false);
  const [foreground] = useCSSVariable(['--color-foreground']) as string[];
  const { item, state, items, states, index } = live;
  const unfinishedGame = item.kind === 'game' && !state.done ? item.name : null;
  const first = index === 0;
  const last = index === items.length - 1;

  // Session Items the golfer left part-way, so coming back can say so.
  const [leftPartWay, setLeftPartWay] = useState<string[]>([]);
  const previous = useRef(index);
  useEffect(() => {
    const was = previous.current;
    previous.current = index;
    if (was !== index && hasProgress(states[was]) && !states[was].done)
      setLeftPartWay((ids) => [...ids, items[was].id]);
  }, [index, items, states]);

  return (
    <View className="flex-1 bg-background">
      <View className="gap-3 px-4 pt-2">
        <View className="flex-row items-center justify-between">
          <Button variant="ghost" className="rounded-[12px]" onPress={() => setEnding(true)}>
            <Button.Label style={{ fontFamily: fonts.bold }}>End</Button.Label>
          </Button>
          <View className="flex-row items-center">
            <Pressable
              onPress={() => live.open(index - 1)}
              disabled={first}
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
              {index + 1} of {items.length}
            </Text>
            <Pressable
              onPress={() => live.open(index + 1)}
              disabled={last}
              accessibilityLabel="Next Session Item"
              className="h-11 w-11 items-center justify-center"
              style={{ opacity: last ? 0.3 : 1 }}
            >
              <Icon name="ChevronRight" color={foreground} />
            </Pressable>
          </View>
          <ConnectionChip connection={live.connection} />
        </View>

        {/* Each segment is a Session Item: tap one to go to it. The tap area is taller than the bar. */}
        <View className="flex-row gap-1">
          {items.map((it, i) => (
            <Pressable
              key={it.id}
              onPress={() => live.open(i)}
              accessibilityLabel={`Go to ${it.name}`}
              className="flex-1 py-2"
            >
              <View
                className={`h-1.5 rounded-full ${
                  i === index
                    ? 'bg-highlight'
                    : states[i].done
                      ? 'bg-foreground'
                      : states[i].startedAt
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
        {/* A Game left part-way says so, so coming back to it isn't a surprise. */}
        {item.kind === 'game' && !state.done && leftPartWay.includes(item.id) && (
          <Text className="text-[13px] text-muted" style={{ fontFamily: fonts.bold }}>
            In progress, carrying on where you left it
          </Text>
        )}
      </View>

      <Body live={live} />

      <RulesSheet item={item} open={rules} onOpenChange={setRules} />
      <EndDialog open={ending} onOpenChange={setEnding} onEnd={live.end} inGame={unfinishedGame} />
    </View>
  );
}

const hasProgress = (state: ItemState) =>
  state.taps.length > 0 || state.count > 0 || state.clockStartedAt !== null;

function kindLine(item: LiveItem) {
  const kind = item.kind === 'game' ? 'Game' : item.kind === 'drill' ? 'Drill' : 'Warm-up';
  const level = item.level !== null ? ` · Level ${item.level}` : '';
  return `${kind}${level} · ${item.facility_name}`;
}

function Body({ live }: { live: Live }) {
  const { item, state } = live;
  if (item.kind !== 'game') return <SetupBody live={live} />;
  if (state.done) return <FinishedBody live={live} />;
  if (item.entry === 'counter') return <CounterBody live={live} />;
  if (item.entry === 'pad') return <PadBody live={live} />;
  return <TimerBody live={live} />;
}

function Controls({ children }: { children: ReactNode }) {
  return <View className="flex-row gap-2.5 px-4 pt-3.5 pb-5">{children}</View>;
}

function Control({
  label,
  onPress,
  primary,
  disabled,
  grow = 1,
}: {
  label: string;
  onPress: () => void;
  primary?: boolean;
  disabled?: boolean;
  grow?: number;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={{ flex: grow, opacity: disabled ? 0.35 : 1 }}
      className={`h-16 items-center justify-center rounded-[14px] ${
        primary ? 'bg-accent' : 'border-2 border-foreground'
      }`}
    >
      <Text
        className={`text-[20px] ${primary ? 'text-accent-foreground' : 'text-foreground'}`}
        style={{ fontFamily: fonts.extraBold }}
      >
        {label}
      </Text>
    </Pressable>
  );
}

/** One pip per ball: a hit filled, a miss hollow and crossed, a pad value written in. */
function BallPips({ item, state }: { item: LiveItem; state: ItemState }) {
  const balls = item.balls ?? 0;
  const played = state.taps.length;
  return (
    <View className="items-center gap-2">
      <View className="flex-row flex-wrap justify-center gap-2" style={{ maxWidth: 360 }}>
        {Array.from({ length: balls }, (_, i) => {
          const value = state.taps[i];
          const current = i === played && !state.done;
          if (value === undefined)
            return (
              <View
                key={i}
                className={`h-11 w-11 rounded-full ${current ? 'border-highlight' : 'border-2 border-surface-tertiary'}`}
                style={current ? { borderWidth: 4 } : undefined}
              />
            );
          if (item.entry === 'counter')
            return value === 1 ? (
              <View key={i} className="h-11 w-11 rounded-full bg-accent" />
            ) : (
              <View
                key={i}
                className="h-11 w-11 items-center justify-center rounded-full border-2 border-muted"
              >
                <Text className="text-[18px] text-muted" style={{ fontFamily: fonts.extraBold }}>
                  ✕
                </Text>
              </View>
            );
          return (
            <View
              key={i}
              className={`h-11 w-11 items-center justify-center rounded-full ${value > 0 ? 'bg-surface-tertiary' : 'border-2 border-muted'}`}
            >
              <Text className="text-[18px] text-foreground" style={{ fontFamily: fonts.extraBold }}>
                {value}
              </Text>
            </View>
          );
        })}
      </View>
      <Text className="text-[16px] text-muted" style={[{ fontFamily: fonts.bold }, tabular]}>
        {played < balls ? `Ball ${played + 1} of ${balls}` : `All ${balls} balls in`}
      </Text>
    </View>
  );
}

/** Return Putt 18: a pip per hole, cleared ones filled, setbacks as dots under the hole. */
function HolePips({ state }: { state: ItemState }) {
  return (
    <View className="flex-row flex-wrap justify-center gap-x-1.5 gap-y-2 px-4">
      {Array.from({ length: 18 }, (_, i) => {
        const hole = i + 1;
        const cleared = state.done || hole < state.hole;
        const current = hole === state.hole && !state.done;
        const dots = state.setbackHoles.filter((h) => h === hole).length;
        return (
          <View key={hole} className="items-center gap-1" style={{ width: '10%' }}>
            <View
              className={`h-9 w-9 items-center justify-center rounded-full ${cleared ? 'bg-accent' : current ? 'border-highlight' : 'border-2 border-surface-tertiary'}`}
              style={current ? { borderWidth: 4 } : undefined}
            >
              <Text
                className={`text-[13px] ${cleared ? 'text-accent-foreground' : 'text-foreground'}`}
                style={{ fontFamily: fonts.extraBold }}
              >
                {hole}
              </Text>
            </View>
            <View className="h-1.5 flex-row gap-0.5">
              {Array.from({ length: dots }, (_, d) => (
                <View key={d} className="h-1.5 w-1.5 rounded-full bg-warning" />
              ))}
            </View>
          </View>
        );
      })}
    </View>
  );
}

function SetupBody({ live }: { live: Live }) {
  return (
    <>
      <ScrollView className="flex-1" contentContainerClassName="px-4 pt-4">
        <Text
          className="text-[20px] leading-[30px] text-foreground"
          style={{ fontFamily: fonts.body }}
        >
          {live.item.setup}
        </Text>
        {live.item.balls !== null && (
          <Text className="mt-3 text-[15px] text-muted" style={{ fontFamily: fonts.bold }}>
            {live.item.balls} balls · {live.item.minutes} min
          </Text>
        )}
      </ScrollView>
      <Controls>
        {live.state.done ? (
          <Control label="Next" primary onPress={live.next} />
        ) : (
          <Control
            label="Done"
            primary
            onPress={() => {
              live.finish();
              live.next();
            }}
          />
        )}
      </Controls>
    </>
  );
}

function CounterBody({ live }: { live: Live }) {
  const { item, state } = live;
  const full = state.taps.length >= (item.balls ?? 0);
  const undo = () => {
    const lastTap = state.taps[state.taps.length - 1];
    if (lastTap === undefined) return;
    live.undo();
    if (lastTap === 1) live.count(-1);
  };
  return (
    <>
      <Pressable
        onPress={() => {
          live.tap(1);
          live.count(1);
        }}
        disabled={full}
        accessibilityRole="button"
        accessibilityLabel={`${state.count} hits. Tap for a hit`}
        className="mx-4 mt-3 flex-1 items-center justify-center rounded-[20px] bg-surface"
      >
        <Text
          className="text-[132px] leading-[140px] text-foreground"
          style={[{ fontFamily: fonts.extraBold }, tabular]}
        >
          {state.count}
        </Text>
        <Text className="text-[18px] text-muted" style={{ fontFamily: fonts.bold }}>
          {full ? 'All balls in' : 'Tap anywhere for a hit'}
        </Text>
      </Pressable>
      <View className="pt-3.5">
        <BallPips item={item} state={state} />
      </View>
      <Controls>
        {full ? (
          <>
            <Control label="Undo" onPress={undo} />
            <Control label="Done" primary grow={1.3} onPress={live.finish} />
          </>
        ) : (
          <>
            <Control label="Undo" onPress={undo} disabled={state.taps.length === 0} />
            <Control label="Miss" grow={1.3} onPress={() => live.tap(0)} />
          </>
        )}
      </Controls>
    </>
  );
}

function PadBody({ live }: { live: Live }) {
  const { item, state, total } = live;
  const full = state.taps.length >= (item.balls ?? 0);
  return (
    <>
      <View className="flex-1 items-center justify-center gap-3">
        <Text
          className="text-[132px] leading-[140px] text-foreground"
          style={[{ fontFamily: fonts.extraBold }, tabular]}
        >
          {total}
        </Text>
        <BallPips item={item} state={state} />
      </View>
      <View className="flex-row gap-2.5 px-4 pt-3.5">
        {(item.padValues ?? []).map((value) => (
          <Control
            key={value}
            label={String(value)}
            disabled={full}
            onPress={() => live.tap(value)}
          />
        ))}
      </View>
      <Controls>
        <Control label="Undo" onPress={live.undo} disabled={state.taps.length === 0} />
        <Control label="Done" primary grow={1.3} disabled={!full} onPress={live.finish} />
      </Controls>
    </>
  );
}

function TimerBody({ live }: { live: Live }) {
  const { state } = live;
  const startedAt = state.clockStartedAt;
  const now = useNow(startedAt !== null);
  const seconds = startedAt !== null ? Math.floor((now - startedAt) / 1000) : 0;
  return (
    <>
      <View className="flex-1 items-center justify-center gap-3">
        <Text
          className="text-[112px] leading-[120px] text-foreground"
          style={[{ fontFamily: fonts.extraBold }, tabular]}
        >
          {clock(seconds)}
        </Text>
        <HolePips state={state} />
        <Text className="text-[18px] text-foreground" style={[{ fontFamily: fonts.bold }, tabular]}>
          Hole {state.hole} of 18 · {state.setbacks} back
        </Text>
        <Text className="text-[15px] text-muted" style={[{ fontFamily: fonts.body }, tabular]}>
          Best here {clock(RETURN_PUTT_BEST_SECONDS)}
        </Text>
      </View>
      <Controls>
        {startedAt !== null ? (
          <>
            <Control label="Back one hole" onPress={live.backOne} />
            <Control
              label={state.hole === 18 ? 'Cleared 18' : 'Cleared'}
              primary
              onPress={live.cleared}
            />
          </>
        ) : (
          <Control label="Start the clock" primary onPress={live.startClock} />
        )}
      </Controls>
    </>
  );
}

function FinishedBody({ live }: { live: Live }) {
  const { item, state } = live;
  const score = state.score;
  const judged = score !== null ? verdict(item, score) : null;
  return (
    <>
      <View className="flex-1 items-center justify-center gap-3 px-6">
        <Text className="text-[15px] text-muted" style={{ fontFamily: fonts.bold }}>
          Final score
        </Text>
        <Text
          className={`${item.entry === 'timer' ? 'text-[112px]' : 'text-[132px]'} text-foreground`}
          style={[{ fontFamily: fonts.extraBold }, tabular]}
        >
          {score === null ? '—' : item.entry === 'timer' ? clock(score) : score}
        </Text>
        {item.entry === 'timer' ? (
          <>
            <HolePips state={state} />
            <Text className="text-[18px] text-foreground" style={{ fontFamily: fonts.bold }}>
              {state.setbacks} {state.setbacks === 1 ? 'time' : 'times'} back one hole
            </Text>
          </>
        ) : (
          <BallPips item={item} state={state} />
        )}
        {judged && (
          <Text
            className={`text-center text-[20px] ${judged.tone === 'up' ? 'text-highlight' : 'text-foreground'}`}
            style={{ fontFamily: fonts.bold }}
          >
            {judged.words}
          </Text>
        )}
      </View>
      <Controls>
        <Control label="Next" primary onPress={live.next} />
      </Controls>
    </>
  );
}

function RulesSheet({
  item,
  open,
  onOpenChange,
}: {
  item: LiveItem;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const targets =
    item.level !== null && item.up !== null && item.down !== null && item.score_better
      ? targetsText(item.score_better, item.level, item.up, item.down)
      : null;
  return (
    <BottomSheet isOpen={open} onOpenChange={onOpenChange}>
      <BottomSheet.Portal>
        <BottomSheet.Overlay />
        <BottomSheet.Content snapPoints={['70%']} backgroundClassName="rounded-t-[24px] bg-overlay">
          <ScrollView contentContainerClassName="gap-4 px-5 pb-10">
            <Text className="text-[24px] text-foreground" style={{ fontFamily: fonts.extraBold }}>
              {item.name}
            </Text>
            {item.wording && <Section title="Rules">{item.wording}</Section>}
            {item.scoring && <Section title="Scoring">{item.scoring}</Section>}
            {targets && <Section title={`Targets at Level ${item.level}`}>{targets}</Section>}
            {item.setup && <Section title="Setup">{item.setup}</Section>}
          </ScrollView>
        </BottomSheet.Content>
      </BottomSheet.Portal>
    </BottomSheet>
  );
}
