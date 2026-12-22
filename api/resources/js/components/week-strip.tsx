import type { PlanDayState } from '@gtrack/types';
import { ToggleButton, ToggleButtonGroup } from '@heroui/react';

export type StripDay = { date: string; state: PlanDayState; minutes: number | null };

/** "Thu" for 2026-12-24, read as the golfer's local day. */
export const weekday = (date: string, weekday: 'short' | 'long' = 'short') => new Date(`${date}T00:00`).toLocaleDateString(undefined, { weekday });

/** "Thursday 24 December" */
export const longDate = (date: string) => new Date(`${date}T00:00`).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });

const FOOT: Record<PlanDayState, (minutes: number | null) => string> = {
    rest: () => 'Rest',
    lapsed: () => 'Lapsed',
    planned: (minutes) => `${minutes} min`,
    in_progress: () => 'Playing',
    completed: () => 'Played',
    abandoned: () => 'Played',
};

/**
 * The Weekly Plan as seven day tiles with one open. Planned days are filled; a Rest day is an
 * outline, and so is a lapsed one, which simply says so: never red, never overdue.
 */
export function WeekStrip({ days, today, open, onOpen }: { days: StripDay[]; today: string; open: string; onOpen: (date: string) => void }) {
    return (
        <ToggleButtonGroup
            aria-label="Days of the Weekly Plan"
            selectionMode="single"
            disallowEmptySelection
            selectedKeys={[open]}
            onSelectionChange={(keys) => onOpen(String([...keys][0]))}
            className="grid w-full grid-cols-7 gap-1.5 rounded-[24px] bg-surface p-2 sm:gap-2 sm:p-3"
        >
            {days.map(({ date, state, minutes }) => {
                const outline = state === 'rest' || state === 'lapsed';
                return (
                    <ToggleButton
                        key={date}
                        id={date}
                        aria-label={`${longDate(date)}, ${FOOT[state](minutes)}`}
                        className={`flex h-[86px] w-full min-w-0 flex-col items-center justify-center gap-0.5 rounded-[18px] px-0 ${
                            outline ? 'border border-border bg-transparent' : 'bg-surface-tertiary'
                        } data-[selected=true]:border-transparent data-[selected=true]:bg-highlight data-[selected=true]:text-highlight-foreground`}
                    >
                        <span className="text-[12px] font-bold opacity-75">{date === today ? 'Today' : weekday(date)}</span>
                        <span className="text-[26px] leading-none font-extrabold tabular-nums">{Number(date.slice(8))}</span>
                        <span className={`truncate text-[11px] font-bold sm:text-[12px] ${outline ? 'opacity-60' : ''}`}>{FOOT[state](minutes)}</span>
                    </ToggleButton>
                );
            })}
        </ToggleButtonGroup>
    );
}
