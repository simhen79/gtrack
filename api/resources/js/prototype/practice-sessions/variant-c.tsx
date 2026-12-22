/**
 * PROTOTYPE (#34). C: by Game, not by session. The main card is every Game played, under its SG
 * Category, with its latest Level, best score and a strip of every score. Return Putt 18 gets a
 * row per Practice Ground. Opening a Game lists each time it was played, with Level, version,
 * Variation and a Correct button. The sessions themselves sit in a narrow column, each opening a
 * Sheet with its Session Items and Session Note.
 */
import { ChevronDown, ChevronRight, Pencil } from '@gravity-ui/icons';
import { SG_CATEGORIES } from '@gtrack/design';
import { Button, Sheet } from '@heroui/react';
import { Fragment, useState } from 'react';
import { LevelMeter } from '../../components/level-meter';
import { SgCategoryBadge } from '../../components/sg-category';
import { RETURN_PUTT, type GameItem, type Session } from './data';
import {
    formatScore,
    games,
    groupBy,
    isLocked,
    LockedNotice,
    longDate,
    mmss,
    NoteBox,
    ScoreModal,
    shortDate,
    StatusChip,
    verdict,
    VersionChip,
    type Store,
} from './shared';

type Play = { session: Session; item: GameItem };

export function VariantC({ store }: { store: Store }) {
    const [openSession, setOpenSession] = useState<string | null>(null);
    const [editing, setEditing] = useState<Play | null>(null);
    const plays: Play[] = store.sessions.flatMap((session) => games(session).map((item) => ({ session, item })));
    // Return Putt 18 splits by Practice Ground, so only like times sit together.
    const rows = groupBy(plays, ({ session, item }) => (item.name === RETURN_PUTT ? `${item.name} · ${session.ground}` : item.name));
    const session = store.sessions.find((s) => s.id === openSession) ?? null;

    return (
        <div className="grid grid-cols-[1fr_300px] items-start gap-4">
            <section className="rounded-[24px] bg-surface p-6">
                <h2 className="mb-4 text-[18px] font-bold">Games played</h2>
                {SG_CATEGORIES.map(({ key, name }) => {
                    const inCategory = rows.filter(([, list]) => list[0].item.category === key);
                    if (inCategory.length === 0) return null;
                    return (
                        <Fragment key={key}>
                            <h3 className="mt-4 mb-1 flex items-center gap-2 text-[13px] font-bold text-muted">
                                <SgCategoryBadge category={key} />
                                {name}
                            </h3>
                            <ul className="flex flex-col">
                                {inCategory.map(([label, list]) => (
                                    <GameRow key={label} label={label} plays={list} onEdit={setEditing} onOpenSession={setOpenSession} />
                                ))}
                            </ul>
                        </Fragment>
                    );
                })}
            </section>

            <aside className="sticky top-4 flex flex-col gap-1 rounded-[24px] bg-surface p-3">
                <h2 className="px-3 pt-2 pb-1 text-[11px] font-extrabold tracking-widest text-muted uppercase">Practice Sessions</h2>
                {store.sessions.map((s) => (
                    <button
                        key={s.id}
                        type="button"
                        onClick={() => setOpenSession(s.id)}
                        className="flex items-center justify-between gap-2 rounded-[14px] px-3 py-2 text-left hover:bg-surface-secondary"
                    >
                        <span>
                            <span className="block text-[14px] font-bold">{shortDate(s.date)}</span>
                            <span className="text-[12px] text-muted">{s.ground}</span>
                        </span>
                        <StatusChip status={s.status} />
                    </button>
                ))}
            </aside>

            <Sheet isOpen={session !== null} onOpenChange={(open) => !open && setOpenSession(null)} placement="right">
                <Sheet.Backdrop variant="transparent">
                    <Sheet.Content className="w-full max-w-[520px]">
                        <Sheet.Dialog aria-label="Practice Session" className="rounded-r-none">
                            {session && <SessionSheet key={session.id} session={session} store={store} onEdit={setEditing} />}
                        </Sheet.Dialog>
                    </Sheet.Content>
                </Sheet.Backdrop>
            </Sheet>

            <ScoreModal session={editing?.session ?? store.sessions[0]} item={editing?.item ?? null} onClose={() => setEditing(null)} store={store} />
        </div>
    );
}

function GameRow({ label, plays, onEdit, onOpenSession }: { label: string; plays: Play[]; onEdit: (play: Play) => void; onOpenSession: (id: string) => void }) {
    const [open, setOpen] = useState(false);
    const latest = plays[0].item;
    const scored = plays.filter(({ item }) => item.score !== null).map(({ item }) => item.score!);
    const best = scored.length ? (latest.better === 'higher' ? Math.max(...scored) : Math.min(...scored)) : null;
    const show = (score: number) => (latest.entry === 'timer' ? mmss(score) : String(score));

    return (
        <li className="border-b border-separator last:border-b-0">
            <button
                type="button"
                onClick={() => setOpen(!open)}
                className="grid w-full grid-cols-[20px_1fr_150px_90px_200px] items-center gap-3 py-3 text-left"
            >
                {open ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}
                <span>
                    <span className="block font-bold">{label}</span>
                    <span className="text-[13px] text-muted">
                        {plays.length} played · {latest.better === 'higher' ? 'higher' : 'lower'} is better
                    </span>
                </span>
                <span>{latest.level ? <LevelMeter level={latest.level} /> : <span className="text-[13px] text-muted">No Levels</span>}</span>
                <span className="text-right">
                    <span className="block text-[11px] font-bold text-muted">Best</span>
                    <b className="text-[20px] font-extrabold tabular-nums">{best === null ? '—' : show(best)}</b>
                </span>
                {/* Oldest to newest, left to right. */}
                <span className="flex justify-end gap-1">
                    {[...plays].reverse().map(({ item }) => (
                        <span
                            key={item.id}
                            className={`rounded-[6px] px-1.5 py-0.5 text-[12px] font-bold tabular-nums ${
                                item.score === null
                                    ? 'text-muted'
                                    : verdict(item) === 'up'
                                      ? 'bg-highlight text-highlight-foreground'
                                      : verdict(item) === 'down'
                                        ? 'bg-danger-soft text-danger'
                                        : 'bg-surface-tertiary'
                            }`}
                        >
                            {item.score === null ? '·' : show(item.score)}
                        </span>
                    ))}
                </span>
            </button>
            {open && (
                <table className="mb-3 ml-8 w-[calc(100%-2rem)] text-[14px]">
                    <thead className="text-left text-[12px] text-muted">
                        <tr>
                            <th className="py-1 font-medium">Date</th>
                            <th className="font-medium">Practice Ground</th>
                            <th className="font-medium">Level</th>
                            <th className="font-medium">Version</th>
                            <th className="font-medium">Variation</th>
                            <th className="text-right font-medium">Score</th>
                            <th />
                        </tr>
                    </thead>
                    <tbody>
                        {plays.map((play) => (
                            <tr key={play.item.id} className="border-t border-separator">
                                <td className="py-1.5">
                                    <button
                                        type="button"
                                        className="font-bold underline-offset-2 hover:underline"
                                        onClick={() => onOpenSession(play.session.id)}
                                    >
                                        {shortDate(play.session.date)}
                                    </button>
                                </td>
                                <td>{play.session.ground}</td>
                                <td className="tabular-nums">{play.item.level ? `Level ${play.item.level}` : '—'}</td>
                                <td>
                                    <VersionChip version={play.item.version} />
                                </td>
                                <td className="text-muted">{play.item.variation ?? '—'}</td>
                                <td className="text-right font-extrabold tabular-nums">
                                    {play.item.score === null ? <span className="font-medium text-muted">Not finished</span> : formatScore(play.item)}
                                </td>
                                <td className="w-10 text-right">
                                    {!isLocked(play.session) && (
                                        <Button
                                            isIconOnly
                                            size="sm"
                                            variant="ghost"
                                            aria-label={`Correct the score from ${shortDate(play.session.date)}`}
                                            onPress={() => onEdit(play)}
                                        >
                                            <Pencil className="size-4" />
                                        </Button>
                                    )}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            )}
        </li>
    );
}

function SessionSheet({ session, store, onEdit }: { session: Session; store: Store; onEdit: (play: Play) => void }) {
    return (
        <div className="flex h-full flex-col gap-5 overflow-y-auto p-6">
            <div className="flex items-start justify-between gap-3">
                <div>
                    <p className="text-[13px] text-muted">
                        {session.ground} · {session.minutes} min
                    </p>
                    <h2 className="text-[24px] font-extrabold">{longDate(session.date)}</h2>
                </div>
                <StatusChip status={session.status} />
            </div>
            {isLocked(session) ? (
                <LockedNotice />
            ) : (
                <section className="flex flex-col gap-2 rounded-[18px] bg-surface-secondary p-4">
                    <h3 className="text-[13px] font-bold text-muted">Session Note</h3>
                    <NoteBox session={session} store={store} compact />
                </section>
            )}
            <ol className="flex flex-col gap-2">
                {session.items.map((item, index) => (
                    <li key={item.id} className="flex items-center gap-3 rounded-[14px] bg-surface-secondary px-3 py-2.5">
                        <span className="w-5 text-[12px] text-muted tabular-nums">{index + 1}</span>
                        {item.kind === 'warmup' ? (
                            <span className="text-muted">Warm-up · {item.minutes} min</span>
                        ) : (
                            <>
                                <SgCategoryBadge category={item.category} />
                                <span className="min-w-0 flex-1">
                                    <span className="block font-bold">{item.name}</span>
                                    <span className="block truncate text-[12px] text-muted">
                                        {item.kind === 'drill'
                                            ? 'Drill'
                                            : [item.level ? `Level ${item.level}` : null, `v${item.version}`, item.variation].filter(Boolean).join(' · ')}
                                    </span>
                                </span>
                                {item.kind === 'game' && (
                                    <button
                                        type="button"
                                        disabled={isLocked(session)}
                                        onClick={() => onEdit({ session, item })}
                                        className="rounded-[10px] px-2 py-1 text-right font-extrabold tabular-nums enabled:hover:bg-surface-tertiary"
                                    >
                                        {item.score === null ? <span className="text-[12px] font-medium text-muted">Not finished</span> : formatScore(item)}
                                    </button>
                                )}
                            </>
                        )}
                    </li>
                ))}
            </ol>
        </div>
    );
}
