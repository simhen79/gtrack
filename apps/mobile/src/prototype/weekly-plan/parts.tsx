// PROTOTYPE (#35), not for main. Phone pieces the Weekly Plan variants share: the WeekStrip,
// the split bar, a Session Item row, the open day's session and the visit sheet.
import { BottomSheet, Button } from 'heroui-native';
import type { ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';
import { SheetScrollView } from '@/components/sheet-scroll-view';
import { fonts } from '@/lib/theme';
import {
  ALLOWS,
  CATEGORY_NAME,
  dayName,
  dayNumber,
  dayState,
  FACILITY_NAME,
  facilityList,
  GROUNDS,
  groundOf,
  TODAY,
  type DayState,
  type Facility,
  type Item,
  type PlannedSession,
  type SgCategoryKey,
  type Split,
  type Visit,
} from './data';
import type { Store } from './store';

export const CAT_BG: Record<SgCategoryKey, string> = {
  ott: 'bg-cat-ott',
  app: 'bg-cat-app',
  shg: 'bg-cat-shg',
  put: 'bg-cat-put',
};

export function T({
  children,
  className = 'text-foreground',
  weight = 'body',
  lines,
}: {
  children: ReactNode;
  className?: string;
  weight?: keyof typeof fonts;
  lines?: number;
}) {
  return (
    <Text className={className} style={{ fontFamily: fonts[weight] }} numberOfLines={lines}>
      {children}
    </Text>
  );
}

export function Badge({ category }: { category: SgCategoryKey }) {
  return (
    <View className={`rounded-[6px] px-1.5 py-0.5 ${CAT_BG[category]}`}>
      <T className="text-[11px] text-cat-foreground" weight="extraBold">
        {category.toUpperCase()}
      </T>
    </View>
  );
}

/** The split as one bar, each part labelled with its code and minutes. */
export function SplitBar({ split, height = 'h-8' }: { split: Split[]; height?: string }) {
  const total = split.reduce((sum, part) => sum + part.minutes, 0) || 1;
  return (
    <View className={`flex-row gap-1 ${height}`}>
      {split.map(({ category, minutes }) => (
        <View
          key={category}
          style={{ flex: minutes / total }}
          className={`flex-row items-center justify-between rounded-[8px] px-2 ${CAT_BG[category]}`}
        >
          <T className="text-[11px] text-cat-foreground" weight="extraBold">
            {category.toUpperCase()}
          </T>
          <T className="text-[11px] text-cat-foreground" weight="extraBold">
            {minutes}m
          </T>
        </View>
      ))}
    </View>
  );
}

/** Seven day tiles, as the WeekStrip spec draws them. A lapsed day looks like a Rest day. */
export function WeekStrip({
  days,
  sessionOf,
  open,
  onOpen,
  draft = false,
}: {
  days: string[];
  sessionOf: (date: string) => { minutes: number; session?: PlannedSession } | undefined;
  open: string;
  onOpen: (date: string) => void;
  draft?: boolean;
}) {
  return (
    <View className="flex-row gap-1.5">
      {days.map((date) => {
        const day = sessionOf(date);
        const state: DayState | 'draft' = draft
          ? day
            ? 'draft'
            : 'rest'
          : dayState(day?.session, date);
        const filled = !['rest', 'lapsed'].includes(state);
        const selected = date === open;
        const look = selected
          ? 'bg-highlight'
          : filled
            ? 'bg-surface-tertiary'
            : 'border border-border';
        const tone = selected ? 'text-highlight-foreground' : 'text-foreground';
        const foot = {
          rest: 'Rest',
          lapsed: 'Lapsed',
          completed: 'Played',
          in_progress: 'On',
          planned: `${day?.minutes}m`,
          today: `${day?.minutes}m`,
          draft: `${day?.minutes}m`,
        }[state];
        return (
          <Pressable
            key={date}
            onPress={() => onOpen(date)}
            className={`h-[72px] flex-1 items-center justify-center rounded-[16px] ${look}`}
          >
            <T className={`text-[11px] opacity-75 ${tone}`} weight="bold">
              {dayName(date)}
            </T>
            <T className={`text-[20px] ${tone}`} weight="extraBold">
              {dayNumber(date)}
            </T>
            <T className={`text-[10px] ${filled ? '' : 'opacity-60'} ${tone}`} weight="bold">
              {foot}
            </T>
          </Pressable>
        );
      })}
    </View>
  );
}

export function ItemRow({
  item,
  onSwap,
  levelNote,
}: {
  item: Item;
  onSwap?: () => void;
  levelNote?: string;
}) {
  if (item.kind === 'warmup') {
    return (
      <View className="flex-row justify-between py-2">
        <T className="text-[15px] text-muted">Warm-up</T>
        <T className="text-[15px] text-muted">{item.minutes} min</T>
      </View>
    );
  }
  return (
    <View className="flex-row items-center gap-3 border-t border-separator py-2.5">
      <Badge category={item.category} />
      <View className="flex-1">
        <T className="text-[15px] text-foreground" weight="bold">
          {item.name}
        </T>
        <T className="text-[12px] text-muted">
          {item.kind === 'drill'
            ? 'Drill'
            : item.level
              ? `Level ${item.level}${levelNote ? ` ${levelNote}` : ''}`
              : 'No Levels'}{' '}
          · {item.minutes} min
        </T>
      </View>
      {onSwap && item.kind === 'game' && (
        <Pressable onPress={onSwap} className="rounded-[12px] bg-surface-tertiary px-3 py-1.5">
          <T className="text-[13px] text-foreground" weight="bold">
            Swap
          </T>
        </Pressable>
      )}
    </View>
  );
}

/** The open day's session in walking order, one card per Facility. */
export function SessionCards({
  session,
  store,
  interactive,
  levelNote,
}: {
  session: PlannedSession;
  store: Store;
  interactive: boolean;
  levelNote?: string;
}) {
  const stations: [Facility | 'warmup', Item[]][] = [];
  session.items.forEach((item) => {
    const key = item.kind === 'warmup' ? 'warmup' : item.facility;
    const last = stations.at(-1);
    if (last && last[0] === key) last[1].push(item);
    else stations.push([key, [item]]);
  });
  return (
    <View className="gap-3">
      {stations.map(([facility, items], index) =>
        facility === 'warmup' ? (
          <View key="warmup" className="rounded-[24px] bg-surface px-4 py-1">
            {items.map((item) => (
              <ItemRow key={item.id} item={item} />
            ))}
          </View>
        ) : (
          <View key={`${facility}-${index}`} className="rounded-[24px] bg-surface px-4 pt-3 pb-1">
            <View className="mb-1 flex-row justify-between">
              <T className="text-[17px] text-foreground" weight="bold">
                {index}. {FACILITY_NAME[facility]}
              </T>
              <T className="text-[15px] text-foreground" weight="extraBold">
                {items.reduce((sum, item) => sum + item.minutes, 0)} min
              </T>
            </View>
            {items.map((item) => (
              <ItemRow
                key={item.id}
                item={item}
                levelNote={levelNote}
                onSwap={interactive ? () => store.swap(session.id, item.id) : undefined}
              />
            ))}
          </View>
        ),
      )}
    </View>
  );
}

export function SessionHeader({ session }: { session: PlannedSession }) {
  return (
    <View className="gap-2">
      <T className="text-[13px] text-muted">
        {groundOf(session.ground).name} · {session.minutes} min
        {session.picked.length
          ? ` · picked ${session.picked.map((c) => c.toUpperCase()).join(' and ')}`
          : ''}
      </T>
      <SplitBar split={session.split} />
    </View>
  );
}

function Pill({
  label,
  on,
  disabled,
  onPress,
}: {
  label: string;
  on: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      disabled={disabled}
      onPress={onPress}
      className={`rounded-[12px] px-3.5 py-2 ${on ? 'bg-highlight' : 'bg-surface-secondary'} ${disabled ? 'opacity-40' : ''}`}
    >
      <T
        className={`text-[14px] ${on ? 'text-highlight-foreground' : 'text-foreground'}`}
        weight="bold"
      >
        {label}
      </T>
    </Pressable>
  );
}

/** A planned visit's setup: Practice Ground, minutes, Facilities, and an optional SG Category pick. */
export function VisitFields({
  visit,
  onChange,
}: {
  visit: Visit;
  onChange: (visit: Visit) => void;
}) {
  const ground = groundOf(visit.ground);
  const reason = (category: SgCategoryKey) =>
    ALLOWS[category].some((facility) => visit.facilities.includes(facility))
      ? null
      : `${category.toUpperCase()} needs ${facilityList(ALLOWS[category])}`;
  const label = (text: string) => (
    <T className="text-[13px] text-muted" weight="bold">
      {text}
    </T>
  );

  return (
    <View className="gap-4">
      <View className="gap-2">
        {label('Practice Ground')}
        <View className="flex-row flex-wrap gap-2">
          {GROUNDS.map((option) => (
            <Pill
              key={option.id}
              label={option.name}
              on={visit.ground === option.id}
              onPress={() =>
                onChange({ ...visit, ground: option.id, facilities: option.facilities, picked: [] })
              }
            />
          ))}
        </View>
      </View>
      <View className="gap-2">
        {label('Minutes')}
        <View className="flex-row flex-wrap gap-2">
          {[30, 45, 60, 75, 90, 120].map((minutes) => (
            <Pill
              key={minutes}
              label={String(minutes)}
              on={visit.minutes === minutes}
              onPress={() => onChange({ ...visit, minutes })}
            />
          ))}
        </View>
      </View>
      <View className="gap-2">
        {label('Facilities on this visit')}
        <View className="flex-row flex-wrap gap-2">
          {ground.facilities.map((facility) => {
            const on = visit.facilities.includes(facility);
            return (
              <Pill
                key={facility}
                label={FACILITY_NAME[facility]}
                on={on}
                onPress={() => {
                  const facilities = on
                    ? visit.facilities.filter((f) => f !== facility)
                    : [...visit.facilities, facility];
                  onChange({
                    ...visit,
                    facilities,
                    picked: visit.picked.filter((c) =>
                      ALLOWS[c].some((f) => facilities.includes(f)),
                    ),
                  });
                }}
              />
            );
          })}
        </View>
      </View>
      <View className="gap-2">
        {label('SG Categories')}
        <View className="flex-row flex-wrap gap-2">
          <Pill
            label="Automatic"
            on={visit.picked.length === 0}
            onPress={() => onChange({ ...visit, picked: [] })}
          />
          {(['ott', 'app', 'shg', 'put'] as const).map((category) => {
            const on = visit.picked.includes(category);
            return (
              <Pill
                key={category}
                label={category.toUpperCase()}
                on={on}
                disabled={reason(category) !== null}
                onPress={() => {
                  const picked = on
                    ? visit.picked.filter((c) => c !== category)
                    : [...visit.picked, category].slice(-2);
                  onChange({ ...visit, picked });
                }}
              />
            );
          })}
        </View>
        <T className="text-[12px] text-muted">
          {visit.picked.length === 0
            ? 'This visit takes its share of the week.'
            : visit.picked.length === 1
              ? `All ${visit.minutes - 5} min on ${CATEGORY_NAME[visit.picked[0]]}.`
              : 'Split 2:1 towards the weaker.'}
          {(['ott', 'app', 'shg', 'put'] as const)
            .map(reason)
            .filter(Boolean)
            .map((text) => ` ${text}.`)
            .join('')}
        </T>
      </View>
    </View>
  );
}

/** The visit's fields in a bottom sheet, with Remove. */
export function VisitSheet({
  visit,
  title,
  onChange,
  onRemove,
  onClose,
}: {
  visit: Visit | null;
  title: string;
  onChange: (visit: Visit) => void;
  onRemove: () => void;
  onClose: () => void;
}) {
  return (
    <BottomSheet isOpen={visit !== null} onOpenChange={(open) => !open && onClose()}>
      <BottomSheet.Portal>
        <BottomSheet.Overlay />
        <BottomSheet.Content
          snapPoints={['85%']}
          enableOverDrag={false}
          enableDynamicSizing={false}
          contentContainerClassName="h-full"
          backgroundClassName="rounded-t-[24px] bg-overlay"
        >
          {visit && (
            <SheetScrollView contentContainerClassName="gap-5 p-5 pb-10">
              <BottomSheet.Title
                className="text-[20px] text-foreground"
                style={{ fontFamily: fonts.extraBold }}
              >
                {title}
              </BottomSheet.Title>
              <VisitFields visit={visit} onChange={onChange} />
              <Button onPress={onClose}>
                <Button.Label style={{ fontFamily: fonts.extraBold }}>Done</Button.Label>
              </Button>
              <Button variant="danger-soft" onPress={onRemove}>
                <Button.Label style={{ fontFamily: fonts.extraBold }}>Remove visit</Button.Label>
              </Button>
            </SheetScrollView>
          )}
        </BottomSheet.Content>
      </BottomSheet.Portal>
    </BottomSheet>
  );
}

export const isToday = (date: string) => date === TODAY;
