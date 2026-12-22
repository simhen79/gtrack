import { SG_CATEGORIES } from '@gtrack/design';
import type { PracticeDashboardData, SgCategory, TimedGameHistoryData } from '@gtrack/types';
import type { ReactNode } from 'react';
import { clock } from '../lib/clock';
import { LevelChangeChip } from './level-meter';
import type { SgCategoryKey } from './sg-category';

/** Literal so Tailwind generates them. */
const BACKGROUND: Record<SgCategoryKey, string> = { ott: 'bg-cat-ott', app: 'bg-cat-app', shg: 'bg-cat-shg', put: 'bg-cat-put' };

const CATEGORY: Record<SgCategoryKey, SgCategory> = { ott: 'off_the_tee', app: 'approach', shg: 'short_game', put: 'putting' };

/**
 * The strip over past Practice Sessions: how often and how long the golfer practises and on
 * what, which Games' Levels moved, and Return Putt 18's best at each Practice Ground.
 */
export function PracticeDashboard({ dashboard, timedGames }: { dashboard: PracticeDashboardData; timedGames: TimedGameHistoryData[] }) {
    const busiest = Math.max(1, ...dashboard.weeks);
    const minutes = (key: SgCategoryKey) => dashboard.minutes[CATEGORY[key]] ?? 0;
    const total = SG_CATEGORIES.reduce((sum, { key }) => sum + minutes(key), 0);
    const share = (key: SgCategoryKey) => (total ? (minutes(key) / total) * 100 : 0);

    return (
        <div className="grid shrink-0 grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Tile title="Practice Sessions">
                <p className="flex items-baseline gap-2">
                    <b className="text-[32px] leading-none font-extrabold tabular-nums">{dashboard.sessions_30_days}</b>
                    <span className="text-[13px] text-muted">in 30 days</span>
                </p>
                <div className="mt-auto flex h-10 items-end gap-1" role="img" aria-label="Practice Sessions a week, last 8 weeks">
                    {dashboard.weeks.map((count, index) => (
                        <span
                            key={index}
                            title={`${count} that week`}
                            className={`flex-1 rounded-t-[4px] ${index === dashboard.weeks.length - 1 ? 'bg-accent' : 'bg-chart-bar'}`}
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
                            <span key={key} className={BACKGROUND[key]} style={{ width: `${share(key)}%` }} />
                        ))}
                    </div>
                    <p className="flex justify-between text-[11px] font-bold text-muted tabular-nums">
                        {SG_CATEGORIES.map(({ key, code }) => (
                            <span key={key}>
                                {code} {Math.round(share(key))}%
                            </span>
                        ))}
                    </p>
                </div>
            </Tile>

            <Tile title="Levels">
                <p className="flex items-baseline gap-2">
                    <b className="text-[32px] leading-none font-extrabold tabular-nums">{dashboard.games_up}</b>
                    <span className="text-[13px] text-muted">{dashboard.games_up === 1 ? 'Game' : 'Games'} up a Level</span>
                </p>
                <ul className="mt-auto flex flex-col gap-0.5 text-[13px]">
                    {dashboard.level_moves.slice(0, 2).map(({ name, from, to }) => (
                        <li key={name} className="flex justify-between gap-2">
                            <span className="truncate">{name}</span>
                            <LevelChangeChip up={to > from}>
                                {from} → {to}
                            </LevelChangeChip>
                        </li>
                    ))}
                    {dashboard.level_moves.length === 0 && <li className="text-muted">No Level has moved yet.</li>}
                </ul>
            </Tile>

            <Tile title="Return Putt 18 best">
                <ul className="mt-auto flex flex-col gap-1.5">
                    {timedGames.map(({ game_id, practice_ground_id, practice_ground_name, times, best }) => (
                        <li key={`${game_id} ${practice_ground_id}`} className="flex items-baseline justify-between gap-2">
                            <span className="truncate text-[13px] text-muted">{practice_ground_name}</span>
                            <span className="flex items-baseline gap-2 whitespace-nowrap">
                                <b className="text-[20px] font-extrabold tabular-nums">{clock(best)}</b>
                                {times[0].score > best && (
                                    <span className="text-[12px] font-bold text-success tabular-nums" title="Faster than the first time there">
                                        −{clock(times[0].score - best)}
                                    </span>
                                )}
                            </span>
                        </li>
                    ))}
                    {timedGames.length === 0 && <li className="text-[13px] text-muted">No times yet.</li>}
                </ul>
            </Tile>
        </div>
    );
}

function Tile({ title, children }: { title: string; children: ReactNode }) {
    return (
        <section className="flex min-h-[132px] flex-col gap-2 rounded-[24px] bg-surface p-5">
            <h2 className="text-[13px] font-bold text-muted">{title}</h2>
            {children}
        </section>
    );
}
