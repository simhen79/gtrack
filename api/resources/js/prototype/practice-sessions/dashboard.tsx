/**
 * PROTOTYPE (#34). A strip of four tiles over Variant A: how often, how long and on what the
 * golfer practises, which Levels moved, and Return Putt 18 per Practice Ground. Worked out from
 * the in-memory sessions, so correcting or deleting a score changes it.
 */
import { SG_CATEGORIES } from '@gtrack/design';
import type { ReactNode } from 'react';
import type { SgCategoryKey } from '../../components/sg-category';
import type { Session } from './data';
import { games, mmss, returnPuttByGround } from './shared';

/** The sample data's today. */
const TODAY = new Date('2026-12-22T00:00');
const DAY = 86_400_000;

const ageInDays = (date: string) => Math.round((TODAY.getTime() - new Date(`${date}T00:00`).getTime()) / DAY);

/** Literal so Tailwind generates them. */
const BACKGROUND: Record<SgCategoryKey, string> = { ott: 'bg-cat-ott', app: 'bg-cat-app', shg: 'bg-cat-shg', put: 'bg-cat-put' };

export function Dashboard({ sessions }: { sessions: Session[] }) {
    const recent = sessions.filter((session) => ageInDays(session.date) < 30);

    // Sessions a week, oldest week first, the last bar being this week.
    const weeks = Array.from({ length: 8 }, (_, index) => sessions.filter((session) => Math.floor(ageInDays(session.date) / 7) === 7 - index).length);
    const busiest = Math.max(1, ...weeks);

    const minutes = Object.fromEntries(SG_CATEGORIES.map(({ key }) => [key, 0])) as Record<SgCategoryKey, number>;
    for (const session of recent) for (const item of session.items) if (item.kind !== 'warmup') minutes[item.category] += item.minutes;
    const total = Object.values(minutes).reduce((sum, value) => sum + value, 0);

    // Oldest to newest, so a Game's first and latest Level are its ends.
    const levels = new Map<string, number[]>();
    for (const session of [...sessions].reverse())
        for (const item of games(session)) if (item.level) levels.set(item.name, [...(levels.get(item.name) ?? []), item.level]);
    const moved = [...levels]
        .map(([name, list]) => ({ name, from: list[0], to: list.at(-1)! }))
        .filter(({ from, to }) => from !== to)
        .sort((a, b) => b.to - b.from - (a.to - a.from));

    return (
        <div className="grid shrink-0 grid-cols-4 gap-4">
            <Tile title="Practice Sessions">
                <p className="flex items-baseline gap-2">
                    <b className="text-[32px] leading-none font-extrabold tabular-nums">{recent.length}</b>
                    <span className="text-[13px] text-muted">in 30 days</span>
                </p>
                <div className="mt-auto flex h-10 items-end gap-1" aria-label="Practice Sessions a week, last 8 weeks">
                    {weeks.map((count, index) => (
                        <span
                            key={index}
                            title={`${count} that week`}
                            className={`flex-1 rounded-t-[4px] ${index === 7 ? 'bg-accent' : 'bg-chart-bar'}`}
                            style={{ height: count === 0 ? 2 : `${(count / busiest) * 100}%` }}
                        />
                    ))}
                </div>
            </Tile>

            <Tile title="Time practised">
                <p className="flex items-baseline gap-2">
                    <b className="text-[32px] leading-none font-extrabold tabular-nums">{(total / 60).toFixed(1)}</b>
                    <span className="text-[13px] text-muted">hours in 30 days</span>
                </p>
                <div className="mt-auto flex flex-col gap-1.5">
                    <div className="flex h-2.5 overflow-hidden rounded-full bg-surface-tertiary">
                        {SG_CATEGORIES.map(({ key }) => (
                            <span key={key} className={BACKGROUND[key]} style={{ width: `${total ? (minutes[key] / total) * 100 : 0}%` }} />
                        ))}
                    </div>
                    <p className="flex justify-between text-[11px] font-bold text-muted tabular-nums">
                        {SG_CATEGORIES.map(({ key, code }) => (
                            <span key={key}>
                                {code} {total ? Math.round((minutes[key] / total) * 100) : 0}%
                            </span>
                        ))}
                    </p>
                </div>
            </Tile>

            <Tile title="Levels">
                <p className="flex items-baseline gap-2">
                    <b className="text-[32px] leading-none font-extrabold tabular-nums">{moved.filter(({ from, to }) => to > from).length}</b>
                    <span className="text-[13px] text-muted">Games up a Level</span>
                </p>
                <ul className="mt-auto flex flex-col gap-0.5 text-[13px]">
                    {moved.slice(0, 2).map(({ name, from, to }) => (
                        <li key={name} className="flex justify-between gap-2">
                            <span className="truncate">{name}</span>
                            <b className={`whitespace-nowrap tabular-nums ${to > from ? 'text-success' : 'text-danger'}`}>
                                {from} → {to}
                            </b>
                        </li>
                    ))}
                    {moved.length === 0 && <li className="text-muted">No Level has moved yet.</li>}
                </ul>
            </Tile>

            <Tile title="Return Putt 18 best">
                <ul className="mt-auto flex flex-col gap-1.5">
                    {returnPuttByGround(sessions).map(({ ground, times, best }) => (
                        <li key={ground} className="flex items-baseline justify-between gap-2">
                            <span className="truncate text-[13px] text-muted">{ground}</span>
                            <span className="flex items-baseline gap-2 whitespace-nowrap">
                                <b className="text-[20px] font-extrabold tabular-nums">{mmss(best)}</b>
                                {times[0].seconds > best && (
                                    <span className="text-[12px] font-bold text-success tabular-nums">−{mmss(times[0].seconds - best)}</span>
                                )}
                            </span>
                        </li>
                    ))}
                </ul>
            </Tile>
        </div>
    );
}

function Tile({ title, children }: { title: string; children: ReactNode }) {
    return (
        <section className="flex h-[132px] flex-col gap-2 rounded-[24px] bg-surface p-5">
            <h2 className="text-[13px] font-bold text-muted">{title}</h2>
            {children}
        </section>
    );
}
