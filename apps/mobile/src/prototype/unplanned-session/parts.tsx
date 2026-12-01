// PROTOTYPE (#29 Unplanned Session) — throwaway. Branch prototype/29-unplanned-session only.
// Small pieces the variants share. Layout stays in each variant.

import { formatSG } from '@gtrack/design';
import { Alert, BottomSheet, Button, Slider } from 'heroui-native';
import { type ReactNode } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useCSSVariable } from 'uniwind';
import { Icon } from '@/components/icons';
import { fonts } from '@/lib/theme';
import {
  alternatives,
  CAT_BG,
  CAT_NAME,
  FACILITIES,
  FACILITY_NAME,
  FACILITY_SHORT,
  HANDICAP,
  SG,
  type Cat,
  type FacilityKey,
  type Ground,
  type Item,
  type Plan,
  type Setup,
  type Split,
} from './data';

export type VariantProps = { grounds: Ground[]; online: boolean };

export const T = ({
  children,
  className = '',
  weight = 'body',
  lines,
}: {
  children: ReactNode;
  className?: string;
  weight?: keyof typeof fonts;
  lines?: number;
}) => (
  <Text className={className} style={{ fontFamily: fonts[weight] }} numberOfLines={lines}>
    {children}
  </Text>
);

export function useColors() {
  const [fg, muted, accentFg] = useCSSVariable([
    '--color-foreground',
    '--color-muted',
    '--color-accent-foreground',
  ]) as string[];
  return { fg, muted, accentFg };
}

export function CatBadge({ cat }: { cat: Cat }) {
  return (
    <View className={`rounded-[6px] px-1.5 py-0.5 ${CAT_BG[cat]}`}>
      <T className="text-[11px] text-cat-foreground" weight="extraBold">
        {cat}
      </T>
    </View>
  );
}

export function LevelMeter({ level }: { level: number }) {
  return (
    <View
      className="flex-row items-center gap-2"
      accessibilityRole="progressbar"
      accessibilityLabel={`Level ${level} of 5`}
    >
      <View className="flex-row gap-1">
        {[1, 2, 3, 4, 5].map((n) => (
          <View
            key={n}
            className={`h-2 w-4 rounded-[4px] ${n <= level ? 'bg-highlight' : 'bg-surface-tertiary'}`}
          />
        ))}
      </View>
      <T className="text-[12px] text-muted" weight="bold">
        Level {level}
      </T>
    </View>
  );
}

/** The split as one stacked bar, each SG Category in its colour. */
export function SplitBar({ split, height = 'h-3' }: { split: Split; height?: string }) {
  const total = split.blocks.reduce((sum, b) => sum + b.minutes, 0) || 1;
  return (
    <View className={`flex-row gap-1 overflow-hidden rounded-full ${height}`}>
      {split.blocks.map((b) => (
        <View
          key={b.cat}
          className={`${CAT_BG[b.cat]} rounded-full`}
          style={{ flex: b.minutes / total }}
        />
      ))}
    </View>
  );
}

export function SkipNotes({ split }: { split: Split }) {
  if (!split.skipped.length && !split.capNote) return null;
  return (
    <View className="gap-2">
      {split.skipped.map((s) => (
        <Alert key={s.cat} status="warning">
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Title>{CAT_NAME[s.cat]} skipped</Alert.Title>
            <Alert.Description>
              {s.reason}. Its share moves to the next-weakest SG Category.
            </Alert.Description>
          </Alert.Content>
        </Alert>
      ))}
      {split.capNote && (
        <Alert status="default">
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Title>Ball cap</Alert.Title>
            <Alert.Description>
              {split.capNote}. Other Facilities keep their time.
            </Alert.Description>
          </Alert.Content>
        </Alert>
      )}
    </View>
  );
}

export function NoConnection({ onRetry }: { onRetry: () => void }) {
  return (
    <Alert status="danger">
      <Alert.Indicator />
      <Alert.Content>
        <Alert.Title>No connection</Alert.Title>
        <Alert.Description>Generating a Practice Session needs a connection.</Alert.Description>
        <Button size="sm" variant="secondary" className="mt-2 self-start" onPress={onRetry}>
          <Button.Label>Try again</Button.Label>
        </Button>
      </Alert.Content>
    </Alert>
  );
}

/* ---------- Setup controls ---------- */

export function GroundChips({
  grounds,
  setup,
  onPick,
}: {
  grounds: Ground[];
  setup: Setup;
  onPick: (g: Ground) => void;
}) {
  return (
    <View className="flex-row flex-wrap gap-2">
      {grounds.map((g) => {
        const on = g.id === setup.groundId;
        return (
          <Pressable
            key={g.id}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            onPress={() => onPick(g)}
            className={`rounded-[12px] px-3 py-2 ${on ? 'bg-segment' : 'bg-surface-secondary'}`}
          >
            <T
              className={`text-[14px] ${on ? 'text-segment-foreground' : 'text-foreground'}`}
              weight="bold"
            >
              {g.name}
            </T>
          </Pressable>
        );
      })}
    </View>
  );
}

export function MinutesSlider({
  minutes,
  onChange,
}: {
  minutes: number;
  onChange: (m: number) => void;
}) {
  return (
    <Slider
      value={minutes}
      onChange={(v) => onChange(v as number)}
      minValue={20}
      maxValue={120}
      step={5}
    >
      <View className="flex-row items-baseline justify-between">
        <T className="text-[13px] text-foreground" weight="bold">
          Minutes
        </T>
        <T className="text-[32px] text-foreground" weight="extraBold">
          {minutes}
          <T className="text-[15px] text-muted" weight="bold">
            {' '}
            min
          </T>
        </T>
      </View>
      <Slider.Track>
        <Slider.Fill />
        <Slider.Thumb />
      </Slider.Track>
    </Slider>
  );
}

/** Only the Facilities the Practice Ground has; each is a full-width toggle, as in the ground editor. */
export function FacilityToggles({
  ground,
  setup,
  onToggle,
}: {
  ground: Ground | undefined;
  setup: Setup;
  onToggle: (f: FacilityKey) => void;
}) {
  return (
    <View className="gap-2">
      {FACILITIES.filter((f) => ground?.facilities.includes(f)).map((f) => {
        const on = setup.facilities.includes(f);
        return (
          <Pressable
            key={f}
            accessibilityRole="switch"
            accessibilityState={{ checked: on }}
            onPress={() => onToggle(f)}
            className={`flex-row items-center justify-between rounded-[12px] px-4 py-3 ${on ? 'bg-highlight' : 'bg-surface-secondary'}`}
          >
            <T className={on ? 'text-highlight-foreground' : 'text-muted'} weight="bold">
              {FACILITY_NAME[f]}
            </T>
            {on ? (
              <View className="size-6 items-center justify-center rounded-full bg-black">
                <Icon name="Check" color="white" size={14} />
              </View>
            ) : (
              <View className="size-6 rounded-full border-2 border-separator" />
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

/** Four short segments: lit when on today, dimmed when the ground lacks it. */
export function FacilityStrip({
  ground,
  setup,
  onToggle,
}: {
  ground: Ground | undefined;
  setup: Setup;
  onToggle: (f: FacilityKey) => void;
}) {
  return (
    <View className="flex-row gap-1.5">
      {FACILITIES.map((f) => {
        const has = ground?.facilities.includes(f);
        const on = setup.facilities.includes(f);
        return (
          <Pressable
            key={f}
            disabled={!has}
            accessibilityRole="switch"
            accessibilityState={{ checked: on, disabled: !has }}
            onPress={() => onToggle(f)}
            className={`flex-1 rounded-[12px] py-2.5 ${on ? 'bg-highlight' : 'bg-surface-secondary'} ${has ? '' : 'opacity-40'}`}
          >
            <T
              className={`text-center text-[12px] ${on ? 'text-highlight-foreground' : 'text-muted'} ${has ? '' : 'line-through'}`}
              weight="bold"
            >
              {FACILITY_SHORT[f]}
            </T>
          </Pressable>
        );
      })}
    </View>
  );
}

const CAPS = [null, 30, 50, 75, 100];

export function BallCapChips({
  setup,
  onChange,
}: {
  setup: Setup;
  onChange: (cap: number | null) => void;
}) {
  return (
    <View className="flex-row gap-2">
      {CAPS.map((cap) => {
        const on = setup.ballCap === cap;
        return (
          <Pressable
            key={String(cap)}
            onPress={() => onChange(cap)}
            className={`flex-1 rounded-[12px] py-2 ${on ? 'bg-segment' : 'bg-surface-secondary'}`}
          >
            <T
              className={`text-center text-[13px] ${on ? 'text-segment-foreground' : 'text-foreground'}`}
              weight="bold"
            >
              {cap ?? 'No cap'}
            </T>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Setup changes shared by every variant. */
export function setupActions(setup: Setup, grounds: Ground[], set: (s: Setup) => void) {
  return {
    ground: grounds.find((g) => g.id === setup.groundId),
    pickGround: (g: Ground) => set({ ...setup, groundId: g.id, facilities: [...g.facilities] }),
    setMinutes: (minutes: number) => set({ ...setup, minutes }),
    toggleFacility: (f: FacilityKey) =>
      set({
        ...setup,
        facilities: setup.facilities.includes(f)
          ? setup.facilities.filter((x) => x !== f)
          : [...setup.facilities, f],
      }),
    setCap: (ballCap: number | null) => set({ ...setup, ballCap }),
  };
}

export const firstSetup = (grounds: Ground[]): Setup => ({
  groundId: grounds[0].id,
  minutes: 60,
  facilities: [...grounds[0].facilities],
  ballCap: null,
});

/* ---------- Session Items ---------- */

export function ItemMeta({ item }: { item: Item }) {
  return (
    <T className="text-[12px] text-muted" weight="bold">
      {item.kind === 'warmup' ? 'Unscored' : item.kind === 'drill' ? 'Drill' : 'Game'} ·{' '}
      {item.minutes} min{item.balls ? ` · ${item.balls} balls` : ''}
    </T>
  );
}

export function ItemNotes({ item }: { item: Item }) {
  return (
    <>
      {item.level !== null && <LevelMeter level={item.level} />}
      {item.startingLevel && (
        <T className="text-[12px] text-muted">
          Never played: starts at Level {item.level} from your {HANDICAP.toFixed(1)} Handicap Index
        </T>
      )}
      {item.focus && (
        <T className="text-[12px] text-highlight" weight="bold">
          {item.focus}
        </T>
      )}
    </>
  );
}

export function SwapButton({ onPress, name }: { onPress: () => void; name: string }) {
  const c = useColors();
  return (
    <Button
      isIconOnly
      size="sm"
      variant="ghost"
      accessibilityLabel={`Swap ${name}`}
      onPress={onPress}
    >
      <Icon name="ArrowRightArrowLeft" color={c.muted} size={16} />
    </Button>
  );
}

/** Pick another Session Item in the same SG Category. */
export function SwapSheet({
  plan,
  item,
  onPick,
  onClose,
}: {
  plan: Plan | null;
  item: Item | null;
  onPick: (next: Item) => void;
  onClose: () => void;
}) {
  const options = plan && item ? alternatives(plan, item) : [];
  return (
    <BottomSheet isOpen={item !== null} onOpenChange={(open) => !open && onClose()}>
      <BottomSheet.Portal>
        <BottomSheet.Overlay />
        <BottomSheet.Content snapPoints={['60%']} backgroundClassName="rounded-t-[24px] bg-overlay">
          {item && (
            <ScrollView contentContainerClassName="gap-3 p-5 pb-10">
              <BottomSheet.Title
                className="text-[20px] text-foreground"
                style={{ fontFamily: fonts.extraBold }}
              >
                Swap {item.name}
              </BottomSheet.Title>
              <T className="text-[13px] text-muted">
                Other {item.kind === 'drill' ? 'Drills' : 'Games'} for{' '}
                {item.cat && CAT_NAME[item.cat]} you can play today, least recently played first.
              </T>
              {options.length === 0 && (
                <T className="text-[15px] text-foreground">Nothing else fits today’s Facilities.</T>
              )}
              {options.map((o) => (
                <Pressable
                  key={o.key}
                  onPress={() => onPick(o)}
                  className="gap-1.5 rounded-[18px] bg-surface-secondary p-4"
                >
                  <T className="text-[16px] text-foreground" weight="bold">
                    {o.name}
                  </T>
                  <ItemMeta item={o} />
                  <ItemNotes item={o} />
                </Pressable>
              ))}
            </ScrollView>
          )}
        </BottomSheet.Content>
      </BottomSheet.Portal>
    </BottomSheet>
  );
}

export function SgLine({ cat }: { cat: Cat }) {
  return (
    <T
      className={`text-[13px] ${SG[cat] < 0 ? 'text-sg-negative' : 'text-sg-positive'}`}
      weight="extraBold"
    >
      {formatSG(SG[cat])}
    </T>
  );
}

/** Where a prototype stops: Start would call the server and open the live screen. */
export function StartedNote({ onBack }: { onBack: () => void }) {
  return (
    <View className="gap-3 rounded-[24px] bg-surface p-5">
      <T className="text-[18px] text-foreground" weight="bold">
        Practice Session started
      </T>
      <T className="text-[14px] text-muted">
        Prototype stops here. The real Start fixes each Game’s Level, targets and wording in one
        call, then opens the live screen in Range.
      </T>
      <Button variant="secondary" onPress={onBack}>
        <Button.Label>Back to the preview</Button.Label>
      </Button>
    </View>
  );
}
