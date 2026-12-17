// PROTOTYPE (#31 live Practice Session): throwaway, branch prototype/31-live-session only.
// Variant A, "As drawn": the LiveScore spec as the design system draws it. Header, segmented
// progress, item block with a Rules sheet, one giant number, and a row of 64px controls.

import { BottomSheet, Button } from 'heroui-native';
import { useState, type ReactNode } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { CategoryBadge, Section, targetsText } from '@/components/practice/parts';
import { fonts } from '@/lib/theme';
import { RETURN_PUTT_BEST_SECONDS, type LiveItem } from './data';
import { ConnectionChip, EndDialog } from './shared';
import { clock, useNow, verdict, type Live } from './store';

export const name = 'As drawn';

const tabular = { fontVariant: ['tabular-nums' as const] };

export function Variant({ live }: { live: Live }) {
  const [rules, setRules] = useState(false);
  const [ending, setEnding] = useState(false);
  const { item, state, items, states, index } = live;
  const unfinishedGame = item.kind === 'game' && !state.done ? item.name : null;

  return (
    <View className="flex-1 bg-background">
      <View className="gap-3 px-4 pt-2">
        <View className="flex-row items-center justify-between">
          <Button variant="ghost" className="rounded-[12px]" onPress={() => setEnding(true)}>
            <Button.Label style={{ fontFamily: fonts.bold }}>End</Button.Label>
          </Button>
          <Text className="text-[14px] text-muted" style={[{ fontFamily: fonts.bold }, tabular]}>
            {index + 1} of {items.length}
          </Text>
          <ConnectionChip connection={live.connection} />
        </View>
        <View className="flex-row gap-1">
          {items.map((it, i) => (
            <View
              key={it.id}
              className={`h-1.5 flex-1 rounded-full ${
                i === index
                  ? 'bg-highlight'
                  : states[i].done
                    ? 'bg-foreground'
                    : 'bg-surface-tertiary'
              }`}
            />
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
      </View>

      <Body live={live} />

      <RulesSheet item={item} open={rules} onOpenChange={setRules} />
      <EndDialog open={ending} onOpenChange={setEnding} onEnd={live.end} inGame={unfinishedGame} />
    </View>
  );
}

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

/** The bottom row of 64px controls. */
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
        <Control
          label="Done"
          primary
          onPress={() => {
            live.finish();
            live.next();
          }}
        />
      </Controls>
    </>
  );
}

function CounterBody({ live }: { live: Live }) {
  return (
    <>
      <Pressable
        onPress={() => live.count(1)}
        accessibilityRole="button"
        accessibilityLabel={`${live.state.count} hits. Tap for a hit`}
        className="mx-4 mt-3 flex-1 items-center justify-center rounded-[20px] bg-surface"
      >
        <Text
          className="text-[156px] leading-[164px] text-foreground"
          style={[{ fontFamily: fonts.extraBold }, tabular]}
        >
          {live.state.count}
        </Text>
        <Text className="text-[18px] text-muted" style={{ fontFamily: fonts.bold }}>
          Tap anywhere for a hit
        </Text>
        {live.item.balls !== null && (
          <Text className="mt-1 text-[15px] text-muted" style={{ fontFamily: fonts.body }}>
            {live.item.balls} balls
          </Text>
        )}
      </Pressable>
      <Controls>
        <Control label="−1" onPress={() => live.count(-1)} disabled={live.state.count === 0} />
        <Control label="Done" primary grow={1.3} onPress={live.finish} />
      </Controls>
    </>
  );
}

function PadBody({ live }: { live: Live }) {
  const { item, state, total } = live;
  const balls = item.balls ?? 0;
  const full = state.taps.length >= balls;
  const keys = item.padValues ?? [];
  return (
    <>
      <View className="flex-1 items-center justify-center">
        <Text
          className="text-[156px] leading-[164px] text-foreground"
          style={[{ fontFamily: fonts.extraBold }, tabular]}
        >
          {total}
        </Text>
        <Text className="text-[18px] text-muted" style={[{ fontFamily: fonts.bold }, tabular]}>
          {full ? `All ${balls} balls in` : `Ball ${state.taps.length + 1} of ${balls}`}
        </Text>
      </View>
      <View className="flex-row gap-2.5 px-4 pt-3.5">
        {keys.map((value) => (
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
      <View className="flex-1 items-center justify-center gap-1">
        <Text
          className="text-[112px] leading-[120px] text-foreground"
          style={[{ fontFamily: fonts.extraBold }, tabular]}
        >
          {clock(seconds)}
        </Text>
        <Text className="text-[20px] text-foreground" style={[{ fontFamily: fonts.bold }, tabular]}>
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
      <View className="flex-1 items-center justify-center gap-2 px-6">
        <Text className="text-[15px] text-muted" style={{ fontFamily: fonts.bold }}>
          Final score
        </Text>
        <Text
          className={`${item.entry === 'timer' ? 'text-[112px]' : 'text-[156px]'} text-foreground`}
          style={[{ fontFamily: fonts.extraBold }, tabular]}
        >
          {score === null ? '—' : item.entry === 'timer' ? clock(score) : score}
        </Text>
        {item.entry === 'timer' && (
          <Text className="text-[20px] text-foreground" style={{ fontFamily: fonts.bold }}>
            {state.setbacks} times back one hole
          </Text>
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
