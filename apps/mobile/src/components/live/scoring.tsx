import type { SessionItemData } from '@gtrack/types';
import { PressableFeedback } from 'heroui-native';
import { useEffect, useState, type ReactNode } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { elapsed, total, type ItemProgress } from '@/lib/live-session';
import { fonts } from '@/lib/theme';

const tabular = { fontVariant: ['tabular-nums' as const] };

/** "22:30" */
export const clock = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

/** Ticks while a clock runs, for the timer's display. */
function useNow(running: boolean) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(timer);
  }, [running]);
  return now;
}

/** What the scoring area can do; the screen supplies each from the live-session store. */
export type Scoring = {
  hit: () => void;
  miss: () => void;
  pad: (value: number) => void;
  undo: () => void;
  startClock: () => void;
  cleared: () => void;
  backOneHole: () => void;
  finish: () => void;
  next: () => void;
};

/** The score and controls for the Session Item on screen: a Game's entry, or a Drill's Done. */
export function ScoringArea({
  item,
  progress,
  scoring,
}: {
  item: SessionItemData;
  progress: ItemProgress;
  scoring: Scoring;
}) {
  if (item.kind !== 'game') return <SetupBody item={item} progress={progress} scoring={scoring} />;
  if (progress.done) return <FinishedBody item={item} progress={progress} scoring={scoring} />;
  if (item.score_entry === 'pad')
    return <PadBody item={item} progress={progress} scoring={scoring} />;
  if (item.score_entry === 'timer') return <TimerBody progress={progress} scoring={scoring} />;
  return <CounterBody item={item} progress={progress} scoring={scoring} />;
}

function Controls({ children }: { children: ReactNode }) {
  return <View className="flex-row gap-2.5 px-4 pt-3.5 pb-5">{children}</View>;
}

/** At least 64px tall for gloves and sun; the one forward action is lime `accent`. */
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
    <PressableFeedback
      onPress={onPress}
      isDisabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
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
    </PressableFeedback>
  );
}

function BigNumber({
  children,
  size = 'score',
}: {
  children: ReactNode;
  size?: 'score' | 'clock';
}) {
  return (
    <Text
      className={
        size === 'score'
          ? 'text-[156px] leading-[156px] tracking-[-2px] text-foreground'
          : 'text-[112px] leading-[112px] tracking-[-2px] text-foreground'
      }
      style={[{ fontFamily: fonts.extraBold }, tabular]}
    >
      {children}
    </Text>
  );
}

/** A pip per ball: a hit filled, a Miss hollow and crossed, a pad value written in. */
function BallPips({ item, progress }: { item: SessionItemData; progress: ItemProgress }) {
  const balls = item.balls ?? 0;
  const played = progress.balls.length;
  return (
    <View className="items-center gap-2">
      <View className="flex-row flex-wrap justify-center gap-2" style={{ maxWidth: 360 }}>
        {Array.from({ length: balls }, (_, index) => {
          const value = progress.balls[index];
          if (value === undefined) {
            const current = index === played && !progress.done;
            return (
              <View
                key={index}
                className={`h-11 w-11 rounded-full ${current ? 'border-highlight' : 'border-2 border-surface-tertiary'}`}
                style={current ? { borderWidth: 4 } : undefined}
              />
            );
          }
          if (value === 'hit')
            return <View key={index} className="h-11 w-11 rounded-full bg-accent" />;
          if (value === 'miss')
            return (
              <View
                key={index}
                className="h-11 w-11 items-center justify-center rounded-full border-2 border-muted"
              >
                <Text className="text-[18px] text-muted" style={{ fontFamily: fonts.extraBold }}>
                  ✕
                </Text>
              </View>
            );
          return (
            <View
              key={index}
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

/** Return Putt 18: a pip per hole, cleared ones filled, a dot under a hole for each setback on it. */
function HolePips({ progress }: { progress: ItemProgress }) {
  return (
    <View className="flex-row flex-wrap justify-center gap-x-1.5 gap-y-2 px-4">
      {Array.from({ length: 18 }, (_, index) => {
        const hole = index + 1;
        const cleared = progress.done || hole < progress.hole;
        const current = hole === progress.hole && !progress.done;
        const setbacks = progress.setbacks.filter((on) => on === hole).length;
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
              {Array.from({ length: setbacks }, (_, dot) => (
                <View key={dot} className="h-1.5 w-1.5 rounded-full bg-warning" />
              ))}
            </View>
          </View>
        );
      })}
    </View>
  );
}

function SetupBody({
  item,
  progress,
  scoring,
}: {
  item: SessionItemData;
  progress: ItemProgress;
  scoring: Scoring;
}) {
  return (
    <>
      <ScrollView className="flex-1" contentContainerClassName="px-4 pt-4">
        <Text
          className="text-[20px] leading-[30px] text-foreground"
          style={{ fontFamily: fonts.body }}
        >
          {item.wording ?? 'Loosen up with easy swings before the first Game.'}
        </Text>
        <Text className="mt-3 text-[15px] text-muted" style={{ fontFamily: fonts.bold }}>
          {item.balls !== null ? `${item.balls} balls · ` : ''}
          {item.minutes} min
        </Text>
      </ScrollView>
      <Controls>
        {progress.done ? (
          <Control label="Next" primary onPress={scoring.next} />
        ) : (
          <Control
            label="Done"
            primary
            onPress={() => {
              scoring.finish();
              scoring.next();
            }}
          />
        )}
      </Controls>
    </>
  );
}

function CounterBody({
  item,
  progress,
  scoring,
}: {
  item: SessionItemData;
  progress: ItemProgress;
  scoring: Scoring;
}) {
  const full = progress.balls.length >= (item.balls ?? 0);
  const hits = total(progress);
  return (
    <>
      <PressableFeedback
        onPress={scoring.hit}
        isDisabled={full}
        accessibilityRole="button"
        accessibilityLabel={`${hits} hits. Tap for a hit`}
        className="mx-4 mt-3 flex-1 items-center justify-center rounded-[20px] bg-surface"
      >
        <BigNumber>{hits}</BigNumber>
        <Text className="text-[18px] text-muted" style={{ fontFamily: fonts.bold }}>
          {full ? 'All balls in' : 'Tap anywhere for a hit'}
        </Text>
      </PressableFeedback>
      <View className="pt-3.5">
        <BallPips item={item} progress={progress} />
      </View>
      <Controls>
        <Control label="Undo" onPress={scoring.undo} disabled={progress.balls.length === 0} />
        {full ? (
          <Control label="Done" primary grow={1.3} onPress={scoring.finish} />
        ) : (
          <Control label="Miss" grow={1.3} onPress={scoring.miss} />
        )}
      </Controls>
    </>
  );
}

function PadBody({
  item,
  progress,
  scoring,
}: {
  item: SessionItemData;
  progress: ItemProgress;
  scoring: Scoring;
}) {
  const full = progress.balls.length >= (item.balls ?? 0);
  return (
    <>
      <View className="flex-1 items-center justify-center gap-3">
        <BigNumber>{total(progress)}</BigNumber>
        <BallPips item={item} progress={progress} />
      </View>
      <View className="flex-row gap-2.5 px-4 pt-3.5">
        {item.pad_values.map((value) => (
          <Control
            key={value}
            label={String(value)}
            disabled={full}
            onPress={() => scoring.pad(value)}
          />
        ))}
      </View>
      <Controls>
        <Control label="Undo" onPress={scoring.undo} disabled={progress.balls.length === 0} />
        <Control label="Done" primary grow={1.3} disabled={!full} onPress={scoring.finish} />
      </Controls>
    </>
  );
}

function TimerBody({ progress, scoring }: { progress: ItemProgress; scoring: Scoring }) {
  const running = progress.clockStartedAt !== null;
  const now = useNow(running);
  return (
    <>
      <View className="flex-1 items-center justify-center gap-3">
        <BigNumber size="clock">{clock(elapsed(progress, now))}</BigNumber>
        <HolePips progress={progress} />
        <Text className="text-[18px] text-foreground" style={[{ fontFamily: fonts.bold }, tabular]}>
          Hole {progress.hole} of 18 · {progress.setbacks.length} back
        </Text>
      </View>
      <Controls>
        {running ? (
          <>
            <Control label="Back one hole" onPress={scoring.backOneHole} />
            <Control
              label={progress.hole === 18 ? 'Cleared 18' : 'Cleared'}
              primary
              onPress={scoring.cleared}
            />
          </>
        ) : (
          <Control label="Start the clock" primary onPress={scoring.startClock} />
        )}
      </Controls>
    </>
  );
}

function FinishedBody({
  item,
  progress,
  scoring,
}: {
  item: SessionItemData;
  progress: ItemProgress;
  scoring: Scoring;
}) {
  const timed = item.score_entry === 'timer';
  return (
    <>
      <View className="flex-1 items-center justify-center gap-3 px-6">
        <Text className="text-[15px] text-muted" style={{ fontFamily: fonts.bold }}>
          Final score
        </Text>
        <BigNumber size={timed ? 'clock' : 'score'}>
          {progress.score === null ? '—' : timed ? clock(progress.score) : progress.score}
        </BigNumber>
        {timed ? (
          <>
            <HolePips progress={progress} />
            <Text className="text-[18px] text-foreground" style={{ fontFamily: fonts.bold }}>
              {progress.setbacks.length} {progress.setbacks.length === 1 ? 'time' : 'times'} back
              one hole
            </Text>
          </>
        ) : (
          progress.balls.length > 0 && <BallPips item={item} progress={progress} />
        )}
      </View>
      <Controls>
        <Control label="Next" primary onPress={scoring.next} />
      </Controls>
    </>
  );
}
