import { Chip, Meter } from '@heroui/react';
import type { ReactNode } from 'react';

/**
 * A Game's Level as five pips beside "Level N", or over it when stacked for a narrow column, read
 * out as "Level N of 5". Never pips alone.
 */
export function LevelMeter({ level, stacked = false }: { level: number; stacked?: boolean }) {
    return (
        <Meter
            value={level}
            minValue={1}
            maxValue={5}
            aria-label="Level"
            valueLabel={`Level ${level} of 5`}
            className={stacked ? 'flex flex-col items-start gap-1' : 'flex items-center gap-3'}
        >
            <span aria-hidden className="flex gap-1">
                {[1, 2, 3, 4, 5].map((pip) => (
                    <span key={pip} className={`h-2 w-4 rounded-[4px] ${pip <= level ? 'bg-highlight' : 'bg-surface-tertiary'}`} />
                ))}
            </span>
            <b className="text-[14px] whitespace-nowrap">Level {level}</b>
        </Meter>
    );
}

/** A Level change: up on `highlight`, down outlined in `sg-negative`. */
export function LevelChangeChip({ up, children }: { up: boolean; children: ReactNode }) {
    return (
        <Chip
            size="sm"
            className={`w-max text-[12px] font-bold whitespace-nowrap tabular-nums ${up ? 'bg-highlight text-highlight-foreground' : 'bg-transparent text-sg-negative ring-[1.5px] ring-sg-negative ring-inset'}`}
        >
            {children}
        </Chip>
    );
}
