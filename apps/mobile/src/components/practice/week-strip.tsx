import type { PlanDayState } from '@gtrack/types';
import { Tabs } from 'heroui-native';
import { Text } from 'react-native';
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
 * The Weekly Plan as seven day tiles with one open, built on Tabs. Planned days are filled; a Rest
 * day is an outline, and so is a lapsed one, which simply says so: never red, never overdue. The
 * open tile's fill marks it, so there's no sliding indicator.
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
    <Tabs value={open} onValueChange={onOpen} variant="secondary">
      <Tabs.List className="gap-1.5 self-stretch border-b-0 p-0">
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
            <Tabs.Trigger
              key={date}
              value={date}
              accessibilityLabel={`${longDate(date)}, ${FOOT[state](minutes)}`}
              className={`h-[72px] flex-1 flex-col gap-0 px-0 py-0 rounded-[16px] ${look}`}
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
            </Tabs.Trigger>
          );
        })}
      </Tabs.List>
    </Tabs>
  );
}
