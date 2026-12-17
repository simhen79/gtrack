// PROTOTYPE (#31 live Practice Session): throwaway, branch prototype/31-live-session only.
// Variant D, Scoreboard: the Level's targets sit on a track under the score while the golfer
// plays, with live words ("2 more for Level 4"), and Return Putt 18 races a pace bar against the
// best time here. Asks: does seeing the targets during a Game help, or add pressure?

import { BottomSheet, Button } from 'heroui-native';
import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { CategoryBadge, targetsText } from '@/components/practice/parts';
import { fonts } from '@/lib/theme';
import { RETURN_PUTT_BEST_SECONDS, type LiveItem } from './data';
import { ConnectionChip, EndDialog } from './shared';
import { clock, useNow, verdict, type Live } from './store';

export const name = 'Scoreboard';

export function Variant({ live }: { live: Live }) {
  const { item, state } = live;
  const [ending, setEnding] = useState(false);
  const [rules, setRules] = useState(false);
  const done = live.states.filter((s) => s.done).length;
  const unfinishedGame = item.kind === 'game' && !state.done ? item.name : null;

  return (
    <View className="flex-1 bg-background">
      <View className="h-1 bg-surface-tertiary">
        <View
          className="h-1 bg-highlight"
          style={{ width: `${(done / live.items.length) * 100}%` }}
        />
      </View>
      <View className="flex-row items-center gap-2 px-3 py-2">
        <Button variant="ghost" size="sm" onPress={() => setEnding(true)}>
          <Button.Label>End</Button.Label>
        </Button>
        <View className="flex-1 flex-row items-center gap-1.5">
          {item.sg_category && <CategoryBadge category={item.sg_category} />}
          <Text
            numberOfLines={1}
            className="flex-1 text-[15px] text-foreground"
            style={{ fontFamily: fonts.extraBold }}
          >
            {item.name}
          </Text>
        </View>
        <ConnectionChip connection={live.connection} />
      </View>

      {item.kind !== 'game' ? (
        <Setup live={live} />
      ) : state.done ? (
        <Finished live={live} />
      ) : item.entry === 'timer' ? (
        <Timer live={live} onRules={() => setRules(true)} />
      ) : (
        <Scored live={live} onRules={() => setRules(true)} />
      )}

      <EndDialog open={ending} onOpenChange={setEnding} onEnd={live.end} inGame={unfinishedGame} />
      <RulesSheet item={item} open={rules} onOpenChange={setRules} />
    </View>
  );
}

/** Warm-up and Drills: what to do, then Done. */
function Setup({ live }: { live: Live }) {
  const { item } = live;
  return (
    <View className="flex-1 px-4 pb-4">
      <ScrollView className="flex-1" contentContainerClassName="gap-3 pt-6">
        <Text className="text-[13px] text-muted" style={{ fontFamily: fonts.bold }}>
          {item.kind === 'warm_up' ? 'Warm-up' : 'Drill · no score'} · {item.facility_name} ·{' '}
          {item.minutes} min
        </Text>
        <Text
          className="text-[24px] leading-[34px] text-foreground"
          style={{ fontFamily: fonts.bold }}
        >
          {item.setup}
        </Text>
      </ScrollView>
      <BigButton
        accent
        label="Done"
        onPress={() => {
          live.finish();
          live.next();
        }}
      />
    </View>
  );
}

/** Counter and pad Games: the score over its target track, then the controls. */
function Scored({ live, onRules }: { live: Live; onRules: () => void }) {
  const { item, state, total } = live;
  const counter = item.entry === 'counter';
  const values = item.padValues ?? [0, 1];
  const balls = item.balls ?? 0;
  const ballsLeft = counter ? null : balls - state.taps.length;
  const complete = ballsLeft === 0;
  const max = counter ? balls : balls * Math.max(...values);

  const board = (
    <View className="flex-1 items-center justify-center gap-3 px-5">
      <Text
        className="text-foreground"
        style={{ fontFamily: fonts.extraBold, fontSize: 156, lineHeight: 166 }}
      >
        {total}
      </Text>
      <Text className="text-[15px] text-muted" style={{ fontFamily: fonts.bold }}>
        {counter
          ? 'Tap anywhere for a hit'
          : `Ball ${Math.min(state.taps.length + 1, balls)} of ${balls}`}
      </Text>
      <TargetTrack item={item} score={total} max={max} ballsLeft={ballsLeft} />
      <Text
        className="text-center text-[20px] text-foreground"
        style={{ fontFamily: fonts.extraBold }}
      >
        {liveWords(item, total, ballsLeft, values)}
      </Text>
    </View>
  );

  return (
    <View className="flex-1">
      {counter ? (
        <Pressable
          onPress={() => live.count(1)}
          accessibilityLabel={`Hit. ${total} so far`}
          className="mx-3 flex-[2] rounded-[20px] bg-surface active:bg-surface-secondary"
        >
          {board}
        </Pressable>
      ) : (
        <View className="flex-[2]">{board}</View>
      )}
      <RulesStrip item={item} onPress={onRules} />
      <View className="gap-2 px-3 pb-3">
        {counter ? (
          <View className="flex-row gap-2">
            <BigButton label="−1" onPress={() => live.count(-1)} />
            <BigButton accent label="Finish Game" onPress={live.finish} wide />
          </View>
        ) : complete ? (
          <View className="flex-row gap-2">
            <BigButton label="Undo" onPress={live.undo} />
            <BigButton accent label="Finish Game" onPress={live.finish} wide />
          </View>
        ) : (
          <View className="flex-row gap-2">
            {values.map((value) => (
              <BigButton key={value} label={String(value)} onPress={() => live.tap(value)} />
            ))}
            <BigButton label="Undo" onPress={live.undo} disabled={!state.taps.length} />
          </View>
        )}
      </View>
    </View>
  );
}

/** "2 more for Level 4", "Level 4 is out of reach", "Keep it to 17 or fewer". */
function liveWords(item: LiveItem, score: number, ballsLeft: number | null, values: number[]) {
  if (item.level === null || item.up === null || item.down === null) return '';
  const nextLevel = item.level + 1;
  if (item.level === 5) return 'Level 5 is the top';
  if (item.score_better === 'higher') {
    if (score >= item.up) return `Counts towards Level ${nextLevel}`;
    if (ballsLeft === null) return `${item.up} counts towards Level ${nextLevel}`;
    if (score + ballsLeft * Math.max(...values) < item.up)
      return `Level ${nextLevel} is out of reach`;
    return `${item.up - score} more for Level ${nextLevel}`;
  }
  const floor = score + (ballsLeft ?? 0) * Math.min(...values);
  if (floor > item.up) return `Level ${nextLevel} is out of reach`;
  return `Keep it to ${item.up} or fewer for Level ${nextLevel}`;
}

/** 0 to the most possible, with the down and up targets, the score and the best still open. */
function TargetTrack({
  item,
  score,
  max,
  ballsLeft,
}: {
  item: LiveItem;
  score: number;
  max: number;
  ballsLeft: number | null;
}) {
  if (item.level === null || item.up === null || item.down === null || max <= 0) return null;
  const at = (n: number) => `${Math.min(100, Math.max(0, (n / max) * 100))}%` as const;
  const higher = item.score_better === 'higher';
  const values = item.padValues ?? [0, 1];
  const reach =
    ballsLeft === null
      ? null
      : score + ballsLeft * (higher ? Math.max(...values) : Math.min(...values));

  return (
    <View className="w-full gap-1 pt-2">
      <View className="h-6 w-full justify-center">
        <View className="h-2 w-full rounded-full bg-surface-tertiary" />
        {reach !== null && reach !== score && (
          <View
            className="absolute h-2 rounded-full border border-border bg-surface-secondary"
            style={{
              left: at(Math.min(score, reach)),
              width: `${(Math.abs(reach - score) / max) * 100}%`,
            }}
          />
        )}
        {item.level > 1 && <Tick left={at(item.down)} className="bg-danger" />}
        {item.level < 5 && <Tick left={at(item.up)} className="bg-success" />}
        <View
          className="absolute h-6 w-6 rounded-full border-2 border-background bg-highlight"
          style={{ left: at(score), marginLeft: -12 }}
        />
      </View>
      <View className="h-5 w-full">
        {item.level > 1 && (
          <TickLabel left={at(item.down)}>{`${item.down} · Level ${item.level - 1}`}</TickLabel>
        )}
        {item.level < 5 && (
          <TickLabel left={at(item.up)}>{`${item.up} · Level ${item.level + 1}`}</TickLabel>
        )}
      </View>
    </View>
  );
}

function Tick({ left, className }: { left: `${number}%`; className: string }) {
  return (
    <View
      className={`absolute h-6 w-1 rounded-full ${className}`}
      style={{ left, marginLeft: -2 }}
    />
  );
}

function TickLabel({ left, children }: { left: `${number}%`; children: string }) {
  return (
    <Text
      className="absolute w-24 text-center text-[12px] text-muted"
      style={{ left, marginLeft: -48, fontFamily: fonts.bold }}
    >
      {children}
    </Text>
  );
}

/** Return Putt 18: the clock, a pace bar against the best time here, and the hole. */
function Timer({ live, onRules }: { live: Live; onRules: () => void }) {
  const { item, state } = live;
  const startedAt = state.clockStartedAt;
  const now = useNow(startedAt !== null);
  const elapsed = startedAt !== null ? (now - startedAt) / 1000 : 0;
  const pace = ((state.hole - 1) * RETURN_PUTT_BEST_SECONDS) / 18;
  const gap = elapsed - pace;

  return (
    <View className="flex-1">
      <View className="flex-[2] items-center justify-center gap-3 px-5">
        <Text
          className="text-foreground"
          style={{ fontFamily: fonts.extraBold, fontSize: 112, lineHeight: 120 }}
        >
          {clock(elapsed)}
        </Text>
        <Text className="text-[20px] text-foreground" style={{ fontFamily: fonts.extraBold }}>
          Hole {state.hole} of 18 · {state.setbacks} back
        </Text>
        <View className="w-full gap-1 pt-2">
          <View className="h-6 w-full justify-center">
            <View className="h-2 w-full rounded-full bg-surface-tertiary" />
            <View
              className="absolute h-2 rounded-full bg-highlight"
              style={{ width: `${Math.min(100, (elapsed / RETURN_PUTT_BEST_SECONDS) * 100)}%` }}
            />
            <Tick left={`${(pace / RETURN_PUTT_BEST_SECONDS) * 100}%`} className="bg-success" />
          </View>
          <View className="flex-row justify-between">
            <Text className="text-[12px] text-muted" style={{ fontFamily: fonts.bold }}>
              0:00
            </Text>
            <Text className="text-[12px] text-muted" style={{ fontFamily: fonts.bold }}>
              Best here {clock(RETURN_PUTT_BEST_SECONDS)}
            </Text>
          </View>
        </View>
        <Text
          className={`text-center text-[20px] ${startedAt === null ? 'text-muted' : gap <= 0 ? 'text-success' : 'text-danger'}`}
          style={{ fontFamily: fonts.extraBold }}
        >
          {startedAt === null
            ? 'Start the clock with your first putt'
            : gap <= 0
              ? `${clock(-gap)} ahead of best pace`
              : `${clock(gap)} behind best pace`}
        </Text>
      </View>
      <RulesStrip item={item} onPress={onRules} />
      <View className="flex-row gap-2 px-3 pb-3">
        {startedAt !== null ? (
          <>
            <BigButton label="Back one hole" onPress={live.backOne} wide />
            <BigButton accent label="Cleared" onPress={live.cleared} wide />
          </>
        ) : (
          <BigButton accent label="Start clock" onPress={live.startClock} wide />
        )}
      </View>
    </View>
  );
}

/** A finished Game: the score, where it leaves the Level, and Next. */
function Finished({ live }: { live: Live }) {
  const { item, state } = live;
  const score = state.score;
  const timer = item.entry === 'timer';
  const result = score === null ? null : verdict(item, score);
  return (
    <View className="flex-1 px-3 pb-3">
      <View className="flex-1 items-center justify-center gap-3">
        <Text className="text-[15px] text-muted" style={{ fontFamily: fonts.bold }}>
          Final score
        </Text>
        <Text
          className="text-foreground"
          style={{
            fontFamily: fonts.extraBold,
            fontSize: timer ? 112 : 156,
            lineHeight: timer ? 120 : 166,
          }}
        >
          {score === null ? '—' : timer ? clock(score) : score}
        </Text>
        {timer && score !== null && (
          <Text className="text-[20px] text-foreground" style={{ fontFamily: fonts.extraBold }}>
            {state.setbacks} back ·{' '}
            {score < RETURN_PUTT_BEST_SECONDS
              ? 'New best here'
              : `Best here ${clock(RETURN_PUTT_BEST_SECONDS)}`}
          </Text>
        )}
        {result && (
          <Text
            className={`text-[20px] ${result.tone === 'up' ? 'text-success' : result.tone === 'down' ? 'text-danger' : 'text-foreground'}`}
            style={{ fontFamily: fonts.extraBold }}
          >
            {result.words}
          </Text>
        )}
      </View>
      <BigButton accent label="Next" onPress={live.next} />
    </View>
  );
}

/** Always above the controls: the scoring line, opening the full rules. */
function RulesStrip({ item, onPress }: { item: LiveItem; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel="Rules"
      className="mx-3 my-2 min-h-[48px] flex-row items-center gap-3 rounded-[14px] bg-surface px-4"
    >
      <Text
        numberOfLines={1}
        className="flex-1 text-[13px] text-muted"
        style={{ fontFamily: fonts.body }}
      >
        {item.scoring}
      </Text>
      <Text className="text-[13px] text-foreground" style={{ fontFamily: fonts.extraBold }}>
        Rules ▴
      </Text>
    </Pressable>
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
  return (
    <BottomSheet isOpen={open} onOpenChange={onOpenChange}>
      <BottomSheet.Portal>
        <BottomSheet.Overlay />
        <BottomSheet.Content snapPoints={['70%']} backgroundClassName="rounded-t-[24px] bg-overlay">
          <ScrollView contentContainerClassName="gap-4 px-5 pb-10">
            <Text className="text-[24px] text-foreground" style={{ fontFamily: fonts.extraBold }}>
              {item.name}
            </Text>
            <Block title="Rules">{item.wording ?? item.setup ?? ''}</Block>
            {item.scoring && <Block title="Scoring">{item.scoring}</Block>}
            {item.level !== null && item.up !== null && item.down !== null && item.score_better && (
              <Block title={`Level ${item.level}`}>
                {targetsText(item.score_better, item.level, item.up, item.down)}
              </Block>
            )}
          </ScrollView>
        </BottomSheet.Content>
      </BottomSheet.Portal>
    </BottomSheet>
  );
}

function Block({ title, children }: { title: string; children: string }) {
  return (
    <View className="gap-1">
      <Text className="text-[13px] text-muted" style={{ fontFamily: fonts.bold }}>
        {title}
      </Text>
      <Text
        className="text-[17px] leading-[25px] text-foreground"
        style={{ fontFamily: fonts.body }}
      >
        {children}
      </Text>
    </View>
  );
}

function BigButton({
  label,
  onPress,
  accent,
  wide,
  disabled,
}: {
  label: string;
  onPress: () => void;
  accent?: boolean;
  wide?: boolean;
  disabled?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      className={`min-h-[72px] items-center justify-center rounded-[16px] px-2 ${wide ? 'flex-[2]' : 'flex-1'} ${accent ? 'bg-accent' : 'bg-surface-secondary'} ${disabled ? 'opacity-40' : ''}`}
    >
      <Text
        className={`text-[22px] ${accent ? 'text-accent-foreground' : 'text-foreground'}`}
        style={{ fontFamily: fonts.extraBold }}
      >
        {label}
      </Text>
    </Pressable>
  );
}
