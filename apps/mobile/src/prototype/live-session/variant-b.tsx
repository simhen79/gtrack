// PROTOTYPE (#31 live Practice Session): throwaway, branch prototype/31-live-session only.
// Variant B, "Ball by ball": a grid of pips, one per ball (or per hole for Return Putt 18), sits
// at the centre and fills as the golfer plays. It challenges the spec's tap-anywhere counter
// with −1: is seeing "ball 7 of 10" worth a Miss tap on every ball?

import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { CategoryBadge } from '@/components/practice/parts';
import { fonts } from '@/lib/theme';
import { RETURN_PUTT_BEST_SECONDS, type LiveItem } from './data';
import { ConnectionChip, EndDialog } from './shared';
import { clock, useNow, verdict, type ItemState, type Live } from './store';

export const name = 'Ball by ball';

export function Variant({ live }: { live: Live }) {
  const { item, state } = live;
  const [ending, setEnding] = useState(false);
  const [rules, setRules] = useState(false);
  // Holes where the golfer was sent back, per Session Item, so the pips can mark them.
  const [setbackHoles, setSetbackHoles] = useState<Record<string, number[]>>({});

  const isGame = item.kind === 'game';
  const holes = setbackHoles[item.id] ?? [];

  return (
    <View className="flex-1 bg-background">
      <Header
        live={live}
        rules={rules}
        onRules={() => setRules((r) => !r)}
        onEnd={() => setEnding(true)}
      />

      <ScrollView className="flex-1" contentContainerClassName="gap-4 px-4 pb-4">
        {rules && (
          <View className="gap-2 rounded-[18px] bg-surface p-4">
            <Text
              className="text-[15px] leading-[22px] text-foreground"
              style={{ fontFamily: fonts.body }}
            >
              {isGame ? item.wording : item.setup}
            </Text>
            {item.scoring && (
              <Text
                className="text-[15px] leading-[22px] text-muted"
                style={{ fontFamily: fonts.body }}
              >
                {item.scoring}
              </Text>
            )}
          </View>
        )}

        {!isGame && !rules && (
          <Text
            className="pt-4 text-[22px] leading-[32px] text-foreground"
            style={{ fontFamily: fonts.bold }}
          >
            {item.setup}
          </Text>
        )}

        {isGame && state.done && <Finished item={item} state={state} />}

        {isGame && !state.done && item.entry !== 'timer' && <BallPips item={item} state={state} />}

        {isGame && !state.done && item.entry === 'timer' && (
          <HolePips state={state} setbackHoles={holes} />
        )}
      </ScrollView>

      <View className="gap-2 px-4 pb-3">
        {!isGame && (
          <Big
            accent
            label="Done"
            onPress={() => {
              live.finish();
              live.next();
            }}
          />
        )}
        {isGame && state.done && <Big accent label="Next" onPress={live.next} />}
        {isGame && !state.done && item.entry === 'counter' && <CounterKeys live={live} />}
        {isGame && !state.done && item.entry === 'pad' && <PadKeys live={live} />}
        {isGame && !state.done && item.entry === 'timer' && (
          <TimerKeys
            live={live}
            onBack={() => setSetbackHoles((all) => ({ ...all, [item.id]: [...holes, state.hole] }))}
          />
        )}
      </View>

      <EndDialog
        open={ending}
        onOpenChange={setEnding}
        onEnd={live.end}
        inGame={isGame && !state.done ? item.name : null}
      />
    </View>
  );
}

function Header({
  live,
  rules,
  onRules,
  onEnd,
}: {
  live: Live;
  rules: boolean;
  onRules: () => void;
  onEnd: () => void;
}) {
  const { item, state, index, items } = live;
  const showTotal = item.kind === 'game' && item.entry !== 'timer' && !state.done;
  return (
    <View className="gap-3 px-4 pt-2 pb-3">
      <View className="flex-row items-center justify-between">
        <Pressable
          onPress={onEnd}
          className="min-h-[44px] justify-center rounded-[12px] px-3"
          accessibilityRole="button"
        >
          <Text className="text-[15px] text-muted" style={{ fontFamily: fonts.bold }}>
            End
          </Text>
        </Pressable>
        <Text className="text-[13px] text-muted" style={{ fontFamily: fonts.bold }}>
          {index + 1} of {items.length}
        </Text>
        <Pressable
          onPress={onRules}
          className="min-h-[44px] justify-center rounded-[12px] bg-surface px-3"
          accessibilityRole="button"
        >
          <Text className="text-[15px] text-foreground" style={{ fontFamily: fonts.bold }}>
            {rules ? 'Hide rules' : 'Rules'}
          </Text>
        </Pressable>
      </View>

      <View className="flex-row">
        <ConnectionChip connection={live.connection} />
      </View>

      <View className="flex-row items-end justify-between gap-3">
        <View className="flex-1 gap-1">
          <View className="flex-row items-center gap-2">
            {item.sg_category && <CategoryBadge category={item.sg_category} />}
            <Text className="text-[13px] text-muted" style={{ fontFamily: fonts.bold }}>
              {item.kind === 'warm_up' ? 'Warm-up' : item.kind === 'drill' ? 'Drill' : 'Game'}
              {item.level !== null ? ` · Level ${item.level}` : ''} · {item.facility_name}
            </Text>
          </View>
          <Text className="text-[28px] text-foreground" style={{ fontFamily: fonts.extraBold }}>
            {item.name}
          </Text>
        </View>
        {showTotal && (
          <Text
            className="text-[32px] text-foreground"
            style={{ fontFamily: fonts.extraBold, fontVariant: ['tabular-nums'] }}
          >
            {live.total}
          </Text>
        )}
      </View>
    </View>
  );
}

/** One pip per ball: hit filled, miss hollow and crossed, pad values written in. */
function BallPips({ item, state }: { item: LiveItem; state: ItemState }) {
  const balls = item.balls ?? 0;
  const played = state.taps.length;
  return (
    <View className="items-center gap-4 pt-4">
      <Text
        className="text-[17px] text-foreground"
        style={{ fontFamily: fonts.bold, fontVariant: ['tabular-nums'] }}
      >
        {played < balls ? `Ball ${played + 1} of ${balls}` : `All ${balls} balls in`}
      </Text>
      <View className="flex-row flex-wrap justify-center gap-3" style={{ maxWidth: 340 }}>
        {Array.from({ length: balls }, (_, i) => {
          const value = state.taps[i];
          const current = i === played;
          if (value === undefined)
            return (
              <View
                key={i}
                className={`h-14 w-14 rounded-full ${current ? 'border-highlight' : 'border-2 border-surface-tertiary'}`}
                style={current ? { borderWidth: 4 } : undefined}
              />
            );
          if (item.entry === 'counter')
            return value === 1 ? (
              <View key={i} className="h-14 w-14 rounded-full bg-accent" />
            ) : (
              <View
                key={i}
                className="h-14 w-14 items-center justify-center rounded-full border-2 border-muted"
              >
                <Text className="text-[22px] text-muted" style={{ fontFamily: fonts.extraBold }}>
                  ✕
                </Text>
              </View>
            );
          return (
            <View
              key={i}
              className={`h-14 w-14 items-center justify-center rounded-full ${value > 0 ? 'bg-surface-tertiary' : 'border-2 border-muted'}`}
            >
              <Text className="text-[22px] text-foreground" style={{ fontFamily: fonts.extraBold }}>
                {value}
              </Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}

/** Return Putt 18: one pip per hole, the clock above them, setbacks as dots under the hole. */
function HolePips({ state, setbackHoles }: { state: ItemState; setbackHoles: number[] }) {
  const now = useNow(state.clockStartedAt !== null);
  const seconds = state.clockStartedAt ? Math.max(0, (now - state.clockStartedAt) / 1000) : 0;
  return (
    <View className="gap-4 pt-2">
      <View className="flex-row items-baseline justify-between">
        <Text
          className="text-[56px] text-foreground"
          style={{ fontFamily: fonts.extraBold, fontVariant: ['tabular-nums'] }}
        >
          {clock(seconds)}
        </Text>
        <View className="items-end">
          <Text className="text-[17px] text-foreground" style={{ fontFamily: fonts.bold }}>
            Hole {state.hole} of 18
          </Text>
          <Text className="text-[13px] text-muted" style={{ fontFamily: fonts.bold }}>
            {state.setbacks} back · best {clock(RETURN_PUTT_BEST_SECONDS)}
          </Text>
        </View>
      </View>
      <View className="flex-row flex-wrap justify-between gap-y-3">
        {Array.from({ length: 18 }, (_, i) => {
          const hole = i + 1;
          const cleared = hole < state.hole;
          const current = hole === state.hole;
          const dots = setbackHoles.filter((h) => h === hole).length;
          return (
            <View key={hole} className="w-[15%] items-center gap-1">
              <View
                className={`h-12 w-12 items-center justify-center rounded-full ${cleared ? 'bg-accent' : current ? 'border-highlight' : 'border-2 border-surface-tertiary'}`}
                style={current ? { borderWidth: 4 } : undefined}
              >
                <Text
                  className={`text-[15px] ${cleared ? 'text-accent-foreground' : 'text-foreground'}`}
                  style={{ fontFamily: fonts.extraBold }}
                >
                  {hole}
                </Text>
              </View>
              <View className="h-2 flex-row gap-0.5">
                {Array.from({ length: dots }, (_, d) => (
                  <View key={d} className="h-1.5 w-1.5 rounded-full bg-warning" />
                ))}
              </View>
            </View>
          );
        })}
      </View>
    </View>
  );
}

function Finished({ item, state }: { item: LiveItem; state: ItemState }) {
  const judged = state.score !== null && item.entry !== 'timer' ? verdict(item, state.score) : null;
  return (
    <View className="items-center gap-3 pt-10">
      <Text className="text-[15px] text-muted" style={{ fontFamily: fonts.bold }}>
        Final score
      </Text>
      <Text
        className="text-[96px] text-foreground"
        style={{ fontFamily: fonts.extraBold, fontVariant: ['tabular-nums'] }}
      >
        {state.score === null ? '–' : item.entry === 'timer' ? clock(state.score) : state.score}
      </Text>
      {item.entry === 'timer' && (
        <Text className="text-[17px] text-foreground" style={{ fontFamily: fonts.bold }}>
          {state.setbacks} {state.setbacks === 1 ? 'time' : 'times'} back one hole
        </Text>
      )}
      {judged && (
        <Text
          className={`text-center text-[17px] ${judged.tone === 'up' ? 'text-highlight' : 'text-foreground'}`}
          style={{ fontFamily: fonts.bold }}
        >
          {judged.words}
        </Text>
      )}
    </View>
  );
}

function CounterKeys({ live }: { live: Live }) {
  const { item, state } = live;
  const full = state.taps.length >= (item.balls ?? 0);
  const undo = () => {
    const last = state.taps[state.taps.length - 1];
    if (last === undefined) return;
    live.undo();
    if (last === 1) live.count(-1);
  };
  if (full)
    return (
      <View className="gap-2">
        <Big accent label={`Finish Game · ${live.total}`} onPress={live.finish} />
        <Big label="Undo" onPress={undo} />
      </View>
    );
  return (
    <View className="gap-2">
      <View className="h-[220px] flex-row gap-2">
        <Pressable
          onPress={() => live.tap(0)}
          className="flex-1 items-center justify-center rounded-[16px] bg-surface"
          accessibilityRole="button"
        >
          <Text className="text-[34px] text-foreground" style={{ fontFamily: fonts.extraBold }}>
            Miss
          </Text>
        </Pressable>
        <Pressable
          onPress={() => {
            live.tap(1);
            live.count(1);
          }}
          className="flex-1 items-center justify-center rounded-[16px] bg-accent"
          accessibilityRole="button"
        >
          <Text
            className="text-[34px] text-accent-foreground"
            style={{ fontFamily: fonts.extraBold }}
          >
            Hit
          </Text>
        </Pressable>
      </View>
      <Big label="Undo" onPress={undo} disabled={state.taps.length === 0} />
    </View>
  );
}

function PadKeys({ live }: { live: Live }) {
  const { item, state } = live;
  const full = state.taps.length >= (item.balls ?? 0);
  if (full)
    return (
      <View className="gap-2">
        <Big accent label={`Finish Game · ${live.total}`} onPress={live.finish} />
        <Big label="Undo" onPress={live.undo} />
      </View>
    );
  return (
    <View className="gap-2">
      <View className="flex-row gap-2">
        {(item.padValues ?? []).map((value) => (
          <Pressable
            key={value}
            onPress={() => live.tap(value)}
            className="h-[88px] flex-1 items-center justify-center rounded-[16px] bg-surface-secondary"
            accessibilityRole="button"
          >
            <Text className="text-[40px] text-foreground" style={{ fontFamily: fonts.extraBold }}>
              {value}
            </Text>
          </Pressable>
        ))}
      </View>
      <Big label="Undo" onPress={live.undo} disabled={state.taps.length === 0} />
    </View>
  );
}

function TimerKeys({ live, onBack }: { live: Live; onBack: () => void }) {
  const { state } = live;
  if (!state.clockStartedAt)
    return <Big accent label="Start the clock" onPress={live.startClock} />;
  return (
    <View className="h-[120px] flex-row gap-2">
      <Pressable
        onPress={() => {
          onBack();
          live.backOne();
        }}
        className="flex-1 items-center justify-center rounded-[16px] bg-surface"
        accessibilityRole="button"
      >
        <Text className="text-[22px] text-foreground" style={{ fontFamily: fonts.extraBold }}>
          Back one hole
        </Text>
      </Pressable>
      <Pressable
        onPress={live.cleared}
        className="flex-1 items-center justify-center rounded-[16px] bg-accent"
        accessibilityRole="button"
      >
        <Text
          className="text-[22px] text-accent-foreground"
          style={{ fontFamily: fonts.extraBold }}
        >
          {state.hole === 18 ? 'Cleared 18 · Stop' : 'Cleared'}
        </Text>
      </Pressable>
    </View>
  );
}

function Big({
  label,
  onPress,
  accent,
  disabled,
}: {
  label: string;
  onPress: () => void;
  accent?: boolean;
  disabled?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      className={`min-h-[64px] items-center justify-center rounded-[16px] ${accent ? 'bg-accent' : 'bg-surface'} ${disabled ? 'opacity-40' : ''}`}
      accessibilityRole="button"
    >
      <Text
        className={`text-[20px] ${accent ? 'text-accent-foreground' : 'text-foreground'}`}
        style={{ fontFamily: fonts.extraBold }}
      >
        {label}
      </Text>
    </Pressable>
  );
}
