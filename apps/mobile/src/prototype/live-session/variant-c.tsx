// PROTOTYPE (#31 live Practice Session): throwaway, branch prototype/31-live-session only.
// Variant C, "Deck": the whole session is a horizontal deck of Session Item cards, the next one
// peeking at the right edge. Swipe to any card; tap a card to flip it to its rules. The scoring
// controls sit in a dock under the deck, for the current card only.
// Asks: is moving freely between Session Items (and seeing what's next) worth more than a strict
// one-at-a-time screen?

import { type ReactNode, useEffect, useRef, useState } from 'react';
import {
  Pressable,
  ScrollView,
  type ScrollViewInstance,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { CategoryBadge, targetsText } from '@/components/practice/parts';
import { fonts } from '@/lib/theme';
import type { LiveItem } from './data';
import { ConnectionChip, EndDialog } from './shared';
import { clock, type ItemState, type Live, useNow, verdict } from './store';

export const name = 'Deck';

const GAP = 12;
const SIDE = 16;

const kindWord = (item: LiveItem) =>
  item.kind === 'warm_up' ? 'Warm-up' : item.kind === 'drill' ? 'Drill' : 'Game';

export function Variant({ live }: { live: Live }) {
  const { width } = useWindowDimensions();
  const cardWidth = Math.round(width * 0.86);
  const interval = cardWidth + GAP;
  const deck = useRef<ScrollViewInstance>(null);
  const [flipped, setFlipped] = useState<number | null>(null);
  const [ending, setEnding] = useState(false);

  const running = live.item.entry === 'timer' && !!live.state.clockStartedAt && !live.state.done;
  const now = useNow(running);

  // Next (or the store opening another item) scrolls the deck to that card.
  useEffect(() => {
    deck.current?.scrollTo({ x: live.index * interval, animated: true });
    setFlipped(null);
  }, [live.index, interval]);

  const inGame = live.item.kind === 'game' && !live.state.done ? live.item.name : null;

  return (
    <View className="flex-1 bg-background">
      {/* Top bar: End, the session's dots, the connection. */}
      <View className="flex-row items-center justify-between px-4 py-2">
        <Pressable
          onPress={() => setEnding(true)}
          accessibilityRole="button"
          className="h-11 justify-center rounded-[12px] px-3"
        >
          <Text className="text-[15px] text-foreground" style={{ fontFamily: fonts.bold }}>
            End
          </Text>
        </Pressable>
        <View className="flex-row gap-1.5">
          {live.items.map((item, i) => (
            <View
              key={item.id}
              className={`h-2 rounded-full ${
                i === live.index
                  ? 'w-5 bg-highlight'
                  : live.states[i].done
                    ? 'w-2 bg-foreground'
                    : 'w-2 bg-surface-tertiary'
              }`}
            />
          ))}
        </View>
        <ConnectionChip connection={live.connection} />
      </View>

      {/* The deck. */}
      <ScrollView
        ref={deck}
        horizontal
        showsHorizontalScrollIndicator={false}
        snapToInterval={interval}
        decelerationRate="fast"
        contentContainerStyle={{ paddingHorizontal: SIDE, gap: GAP }}
        contentOffset={{ x: live.index * interval, y: 0 }}
        onMomentumScrollEnd={(event) => {
          const index = Math.round(event.nativeEvent.contentOffset.x / interval);
          const clamped = Math.max(0, Math.min(live.items.length - 1, index));
          if (clamped !== live.index) live.open(clamped);
        }}
        className="flex-1"
      >
        {live.items.map((item, i) => (
          <Card
            key={item.id}
            item={item}
            state={live.states[i]}
            current={i === live.index}
            back={flipped === i}
            width={cardWidth}
            now={now}
            total={i === live.index ? live.total : null}
            onFlip={() => setFlipped(flipped === i ? null : i)}
          />
        ))}
      </ScrollView>

      {/* The dock: controls for the current card only. */}
      <Dock live={live} />

      <EndDialog open={ending} onOpenChange={setEnding} onEnd={live.end} inGame={inGame} />
    </View>
  );
}

function Card({
  item,
  state,
  current,
  back,
  width,
  now,
  total,
  onFlip,
}: {
  item: LiveItem;
  state: ItemState;
  current: boolean;
  back: boolean;
  width: number;
  now: number;
  total: number | null;
  onFlip: () => void;
}) {
  const meta = [
    kindWord(item),
    item.level !== null ? `Level ${item.level}` : null,
    item.facility_name,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <Pressable
      onPress={onFlip}
      accessibilityRole="button"
      accessibilityHint={back ? 'Shows the score' : 'Shows the rules'}
      style={{ width }}
      className={`rounded-[24px] p-5 ${current ? 'bg-surface' : 'bg-surface-secondary'}`}
    >
      <View className="flex-row items-center gap-2">
        {item.sg_category && <CategoryBadge category={item.sg_category} />}
        <Text className="flex-1 text-[13px] text-muted" style={{ fontFamily: fonts.bold }}>
          {meta}
        </Text>
        <Text className="text-[13px] text-muted" style={{ fontFamily: fonts.bold }}>
          {back ? 'Score' : 'Rules'} ↻
        </Text>
      </View>
      <Text
        className="mt-2 text-[30px] leading-[36px] text-foreground"
        style={{ fontFamily: fonts.extraBold }}
      >
        {item.name}
      </Text>
      <Text className="text-[15px] text-muted" style={{ fontFamily: fonts.body }}>
        {item.minutes} min{item.balls ? ` · ${item.balls} balls` : ''}
      </Text>
      <View className="flex-1 justify-center">
        {back ? <Rules item={item} /> : <Face item={item} state={state} now={now} total={total} />}
      </View>
    </Pressable>
  );
}

function Rules({ item }: { item: LiveItem }) {
  const lines =
    item.kind === 'game'
      ? [
          item.wording,
          item.scoring,
          item.level !== null && item.up !== null && item.down !== null && item.score_better
            ? targetsText(item.score_better, item.level, item.up, item.down)
            : null,
        ]
      : [item.setup];
  return (
    <ScrollView className="mt-4" contentContainerStyle={{ gap: 12 }}>
      {lines.filter(Boolean).map((line) => (
        <Text
          key={line}
          className="text-[17px] leading-[25px] text-foreground"
          style={{ fontFamily: fonts.body }}
        >
          {line}
        </Text>
      ))}
    </ScrollView>
  );
}

function Face({
  item,
  state,
  now,
  total,
}: {
  item: LiveItem;
  state: ItemState;
  now: number;
  total: number | null;
}) {
  if (item.kind !== 'game') {
    return (
      <Text
        className="text-[19px] leading-[28px] text-foreground"
        style={{ fontFamily: fonts.body }}
      >
        {state.done ? 'Done.' : item.setup}
      </Text>
    );
  }

  const timer = item.entry === 'timer';
  let big: string;
  let under: string;
  if (state.done) {
    big = state.score === null ? '—' : timer ? clock(state.score) : String(state.score);
    under = timer ? `${state.setbacks} back one hole` : 'Final score';
  } else if (timer) {
    big = clock(state.clockStartedAt ? (now - state.clockStartedAt) / 1000 : 0);
    under = state.clockStartedAt
      ? `Hole ${state.hole} of 18 · ${state.setbacks} back`
      : 'Starts with your first putt';
  } else if (total !== null || state.startedAt) {
    const sum = item.entry === 'pad' ? state.taps.reduce((a, b) => a + b, 0) : state.count;
    big = String(total ?? sum);
    under =
      item.entry === 'pad'
        ? `Ball ${Math.min(state.taps.length + 1, item.balls ?? 0)} of ${item.balls}`
        : 'Hits so far';
  } else {
    big = '–';
    under = 'Not started';
  }

  const result = state.done && state.score !== null ? verdict(item, state.score) : null;

  return (
    <View className="items-center">
      <Text
        className="text-foreground"
        style={{
          fontFamily: fonts.extraBold,
          fontSize: timer ? 88 : 132,
          lineHeight: timer ? 100 : 144,
          fontVariant: ['tabular-nums'],
        }}
      >
        {big}
      </Text>
      <Text className="text-[15px] text-muted" style={{ fontFamily: fonts.bold }}>
        {under}
      </Text>
      {result && (
        <View
          className={`mt-3 rounded-[12px] px-3 py-1.5 ${
            result.tone === 'up' ? 'bg-highlight' : 'bg-surface-tertiary'
          }`}
        >
          <Text
            className={`text-[15px] ${result.tone === 'up' ? 'text-highlight-foreground' : 'text-foreground'}`}
            style={{ fontFamily: fonts.extraBold }}
          >
            {result.words}
          </Text>
        </View>
      )}
    </View>
  );
}

/** One 64px+ button. `go` is the one accent action. */
function Key({
  label,
  onPress,
  go,
  disabled,
  flex = 1,
}: {
  label: string;
  onPress: () => void;
  go?: boolean;
  disabled?: boolean;
  flex?: number;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      style={{ flex }}
      className={`min-h-[64px] items-center justify-center rounded-[16px] ${
        go ? 'bg-accent' : 'bg-surface-secondary'
      } ${disabled ? 'opacity-40' : ''}`}
    >
      <Text
        className={`text-[22px] ${go ? 'text-accent-foreground' : 'text-foreground'}`}
        style={{ fontFamily: fonts.extraBold }}
      >
        {label}
      </Text>
    </Pressable>
  );
}

function Dock({ live }: { live: Live }) {
  const { item, state } = live;
  const done = () => {
    live.finish();
    live.next();
  };

  let body: ReactNode;
  if (state.done) {
    body = <Key label="Next" go onPress={live.next} />;
  } else if (item.kind !== 'game') {
    body = <Key label="Done" go onPress={done} />;
  } else if (item.entry === 'counter') {
    body = (
      <View className="gap-2">
        <Pressable
          onPress={() => live.count(1)}
          accessibilityRole="button"
          accessibilityLabel="Add a hit"
          className="h-[140px] items-center justify-center rounded-[16px] border-2 border-accent"
        >
          <Text className="text-[34px] text-accent" style={{ fontFamily: fonts.extraBold }}>
            +1 Hit
          </Text>
        </Pressable>
        <View className="flex-row gap-2">
          <Key label="−1" onPress={() => live.count(-1)} disabled={state.count === 0} />
          <Key label="Done" go onPress={live.finish} flex={2} />
        </View>
      </View>
    );
  } else if (item.entry === 'pad') {
    const full = item.balls !== null && state.taps.length >= item.balls;
    body = (
      <View className="gap-2">
        <View className="flex-row gap-2">
          {(item.padValues ?? []).map((value) => (
            <Key
              key={value}
              label={String(value)}
              onPress={() => live.tap(value)}
              disabled={full}
            />
          ))}
        </View>
        <View className="flex-row gap-2">
          <Key label="Undo" onPress={live.undo} disabled={state.taps.length === 0} />
          <Key label="Done" go onPress={live.finish} disabled={!full} flex={2} />
        </View>
      </View>
    );
  } else {
    body = state.clockStartedAt ? (
      <View className="flex-row gap-2">
        <Key label="Back one hole" onPress={live.backOne} />
        <Key label={state.hole === 18 ? 'Cleared 18' : 'Cleared'} go onPress={live.cleared} />
      </View>
    ) : (
      <Key label="Start the clock" go onPress={live.startClock} />
    );
  }

  return <View className="px-4 pt-3 pb-4">{body}</View>;
}
