import type { PlanDayState } from '@gtrack/types';
import { Pressable, Text, View } from 'react-native';
import { fonts } from '@/lib/theme';
import { longDate, weekday } from '@/lib/week';

export type StripDay = { date: string; state: PlanDayState; minutes: number | null };

const FOOT: Record<PlanDayState, (minutes: number | null) => string> = {
  rest: () => 'Rest',
  lapsed: () => 'Lapsed',
  planned: (minutes) => `${minutes}m`,
  in_progress: () => 'On',
  completed: () => 'Played',
  abandoned: () => 'Played',
};

/**
 * The Weekly Plan as seven day tiles with one open, as tabs. Planned days are filled; a Rest day
 * is an outline, and so is a lapsed one, which simply says so: never red, never overdue.
 */
export function WeekStrip({
  days,
  today,
  open,
  onOpen,
}: {
  days: StripDay[];
  today: string;
  open: string;
  onOpen: (date: string) => void;
}) {
  return (
    <View className="flex-row gap-1.5" accessibilityRole="tablist">
      {days.map(({ date, state, minutes }) => {
        const selected = date === open;
        const outline = state === 'rest' || state === 'lapsed';
        const look = selected
          ? 'bg-highlight'
          : outline
            ? 'border border-border'
            : 'bg-surface-tertiary';
        const tone = selected ? 'text-highlight-foreground' : 'text-foreground';
        return (
          <Pressable
            key={date}
            onPress={() => onOpen(date)}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            accessibilityLabel={`${longDate(date)}, ${FOOT[state](minutes)}`}
            className={`h-[72px] flex-1 items-center justify-center rounded-[16px] ${look}`}
          >
            <Text className={`text-[11px] opacity-75 ${tone}`} style={{ fontFamily: fonts.bold }}>
              {date === today ? 'Today' : weekday(date)}
            </Text>
            <Text className={`text-[20px] ${tone}`} style={{ fontFamily: fonts.extraBold }}>
              {Number(date.slice(8))}
            </Text>
            <Text
              className={`text-[10px] ${outline && !selected ? 'opacity-60' : ''} ${tone}`}
              style={{ fontFamily: fonts.bold }}
              numberOfLines={1}
            >
              {FOOT[state](minutes)}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
