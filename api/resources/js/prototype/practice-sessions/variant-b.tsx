/**
 * PROTOTYPE (#34). B: a journal. One column of sessions, newest first, each led by its Session
 * Note, with its Session Items as compact rows whose score is a button that opens the editor.
 * Return Putt 18 sits pinned at the top, a tab per Practice Ground. A Practice Ground filter
 * narrows the feed.
 */
import { Tabs } from '@heroui/react';
import { useState } from 'react';
import { LevelMeter } from '../../components/level-meter';
import { SgCategoryBadge } from '../../components/sg-category';
import { PRACTICE_GROUNDS, type GameItem, type Session } from './data';
import {
    formatScore,
    isLocked,
    LockedNotice,
    longDate,
    mmss,
    NoteBox,
    returnPuttByGround,
    ScoreModal,
    shortDate,
    StatusChip,
    verdict,
    VersionChip,
    type Store,
} from './shared';

export function VariantB({ store }: { store: Store }) {
    const [ground, setGround] = useState('all');
    const sessions = store.sessions.filter((session) => ground === 'all' || session.ground === ground);

    return (
        <div className="mx-auto flex max-w-3xl flex-col gap-4">
            <ReturnPuttCard store={store} />

            <Tabs selectedKey={ground} onSelectionChange={(key) => setGround(String(key))} className="w-max">
                <Tabs.ListContainer>
                    <Tabs.List aria-label="Practice Ground">
                        {['all', ...PRACTICE_GROUNDS].map((key) => (
                            <Tabs.Tab key={key} id={key} className="whitespace-nowrap">
                                {key === 'all' ? 'All Practice Grounds' : key}
                                <Tabs.Indicator />
                            </Tabs.Tab>
                        ))}
                    </Tabs.List>
                </Tabs.ListContainer>
            </Tabs>

            {sessions.map((session) => (
                <Entry key={session.id} session={session} store={store} />
            ))}
        </div>
    );
}

function ReturnPuttCard({ store }: { store: Store }) {
    const grounds = returnPuttByGround(store.sessions);
    const [tab, setTab] = useState(grounds[0]?.ground ?? '');
    const current = grounds.find((entry) => entry.ground === tab) ?? grounds[0];
    if (!current) return null;
    const worst = Math.max(...current.times.map((time) => time.seconds));

    return (
        <section className="flex flex-col gap-4 rounded-[24px] bg-surface p-6">
            <div className="flex items-center justify-between gap-4">
                <h2 className="flex items-center gap-2 text-[18px] font-bold">
                    <SgCategoryBadge category="put" />
                    Return Putt 18
                </h2>
                <Tabs selectedKey={current.ground} onSelectionChange={(key) => setTab(String(key))}>
                    <Tabs.ListContainer>
                        <Tabs.List aria-label="Return Putt 18 by Practice Ground">
                            {grounds.map((entry) => (
                                <Tabs.Tab key={entry.ground} id={entry.ground} className="whitespace-nowrap">
                                    {entry.ground}
                                    <Tabs.Indicator />
                                </Tabs.Tab>
                            ))}
                        </Tabs.List>
                    </Tabs.ListContainer>
                </Tabs>
            </div>
            <div className="flex items-end gap-8">
                <div>
                    <p className="text-[13px] font-bold text-muted">Best time</p>
                    <p className="text-[48px] leading-none font-extrabold tabular-nums">{mmss(current.best)}</p>
                </div>
                <ol className="flex h-24 flex-1 items-end gap-2" aria-label="Times, oldest first">
                    {current.times.map((time) => (
                        <li key={time.sessionId} className="flex flex-1 flex-col items-center gap-1">
                            <span className="text-[12px] font-bold tabular-nums">{mmss(time.seconds)}</span>
                            {/* Lower is better, so a faster time is a taller bar. */}
                            <span
                                className={`w-full rounded-t-[6px] ${time.seconds === current.best ? 'bg-highlight' : 'bg-chart-bar'}`}
                                style={{ height: `${20 + ((worst - time.seconds) / Math.max(1, worst - current.best)) * 40}px` }}
                            />
                            <span className="text-[11px] text-muted">{shortDate(time.date)}</span>
                        </li>
                    ))}
                </ol>
            </div>
        </section>
    );
}

function Entry({ session, store }: { session: Session; store: Store }) {
    const [editing, setEditing] = useState<GameItem | null>(null);

    return (
        <article className="flex flex-col gap-4 rounded-[24px] bg-surface p-6">
            <header className="flex items-start justify-between gap-4">
                <div>
                    <h2 className="text-[20px] font-extrabold">{longDate(session.date)}</h2>
                    <p className="text-[13px] text-muted">
                        {session.ground} · {session.minutes} min
                    </p>
                </div>
                <StatusChip status={session.status} />
            </header>

            {isLocked(session) ? <LockedNotice /> : <NoteBox session={session} store={store} />}

            <ul className="flex flex-col divide-y divide-separator">
                {session.items.map((item) =>
                    item.kind === 'warmup' ? null : (
                        <li key={item.id} className="flex items-center gap-3 py-2.5">
                            <SgCategoryBadge category={item.category} />
                            <span className="min-w-0 flex-1">
                                <span className="flex items-center gap-2 font-bold">
                                    {item.name}
                                    {item.kind === 'game' && <VersionChip version={item.version} />}
                                </span>
                                {item.kind === 'game' && item.variation && <span className="block truncate text-[13px] text-muted">{item.variation}</span>}
                                {item.kind === 'drill' && <span className="block text-[13px] text-muted">Drill · {item.minutes} min</span>}
                            </span>
                            {item.kind === 'game' && (
                                <>
                                    <span className="w-36 shrink-0">{item.level && <LevelMeter level={item.level} />}</span>
                                    <button
                                        type="button"
                                        disabled={isLocked(session)}
                                        onClick={() => setEditing(item)}
                                        aria-label={`Correct ${item.name}’s score`}
                                        className={`min-w-20 rounded-[12px] px-3 py-1.5 text-right tabular-nums ${isLocked(session) ? '' : 'bg-surface-secondary hover:bg-surface-tertiary'}`}
                                    >
                                        {item.score === null ? (
                                            <span className="text-[13px] text-muted">Not finished</span>
                                        ) : (
                                            <b
                                                className={`text-[18px] font-extrabold ${verdict(item) === 'up' ? 'text-success' : verdict(item) === 'down' ? 'text-danger' : ''}`}
                                            >
                                                {formatScore(item)}
                                            </b>
                                        )}
                                    </button>
                                </>
                            )}
                        </li>
                    ),
                )}
            </ul>

            <ScoreModal session={session} item={editing} onClose={() => setEditing(null)} store={store} />
        </article>
    );
}
