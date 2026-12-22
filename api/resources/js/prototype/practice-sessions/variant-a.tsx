/**
 * PROTOTYPE (#34). A: list and detail, as Rounds does it. Sessions by month on the left; the
 * selected one on the right with its Session Note, a Table of Session Items, and Return Putt 18's
 * history at that Practice Ground when the session played it.
 */
import { Pencil, TrashBin } from '@gravity-ui/icons';
import { Button, Table } from '@heroui/react';
import { useState } from 'react';
import { ConfirmDialog, ConfirmName } from '../../components/confirm-dialog';
import { LevelMeter } from '../../components/level-meter';
import { SgCategoryBadge } from '../../components/sg-category';
import { Dashboard } from './dashboard';
import { RETURN_PUTT, type GameItem, type Session } from './data';
import {
    formatScore,
    games,
    groupBy,
    isLocked,
    LockedNotice,
    longDate,
    mmss,
    monthOf,
    NoteBox,
    returnPuttByGround,
    ScoreModal,
    shortDate,
    StatusChip,
    verdict,
    VersionChip,
    type Store,
} from './shared';

export function VariantA({ store }: { store: Store }) {
    const [selectedId, setSelectedId] = useState(store.sessions[1].id);
    const selected = store.sessions.find((session) => session.id === selectedId)!;
    const months = groupBy(store.sessions, (session) => monthOf(session.date));

    return (
        <div className="flex h-[calc(100vh-140px)] flex-col gap-4">
            <Dashboard sessions={store.sessions} />
            <div className="grid min-h-0 flex-1 grid-cols-[340px_1fr] gap-4">
                <div className="flex min-h-0 rounded-[24px] bg-surface p-3">
                    <div className="flex flex-1 flex-col gap-2 overflow-y-auto">
                        {months.map(([month, sessions]) => (
                            <section key={month} className="flex flex-col gap-1">
                                <h2 className="sticky top-0 z-10 bg-surface px-4 pt-3 pb-1 text-[11px] font-extrabold tracking-widest text-muted uppercase">
                                    {month}
                                </h2>
                                {sessions.map((session) => {
                                    const current = session.id === selected.id;
                                    const played = games(session);
                                    return (
                                        <button
                                            key={session.id}
                                            type="button"
                                            onClick={() => setSelectedId(session.id)}
                                            className={`flex w-full items-center justify-between gap-3 rounded-[16px] px-4 py-3 text-left ${current ? 'bg-segment text-segment-foreground' : 'hover:bg-surface-secondary'}`}
                                        >
                                            <span>
                                                <span className="block font-bold">{shortDate(session.date)}</span>
                                                <span className="text-[13px] opacity-70">
                                                    {session.ground} · {played.filter((item) => item.score !== null).length}/{played.length} scored
                                                </span>
                                            </span>
                                            <StatusChip status={session.status} onSegment={current} />
                                        </button>
                                    );
                                })}
                            </section>
                        ))}
                    </div>
                </div>
                <div className="overflow-y-auto rounded-[24px] bg-surface p-7">
                    <Detail key={selected.id} session={selected} store={store} />
                </div>
            </div>
        </div>
    );
}

function Detail({ session, store }: { session: Session; store: Store }) {
    const [editing, setEditing] = useState<GameItem | null>(null);
    const returnPutt = games(session).some((item) => item.name === RETURN_PUTT)
        ? returnPuttByGround(store.sessions).find((entry) => entry.ground === session.ground)
        : undefined;

    return (
        <div className="flex max-w-5xl flex-col gap-6">
            <div className="flex items-start justify-between gap-4">
                <div>
                    <p className="text-[13px] text-muted">
                        {session.ground} · {session.minutes} min
                    </p>
                    <h2 className="text-[28px] font-extrabold">{longDate(session.date)}</h2>
                </div>
                <StatusChip status={session.status} />
            </div>

            {isLocked(session) ? (
                <LockedNotice />
            ) : (
                <section className="flex flex-col gap-2 rounded-[18px] bg-surface-secondary p-5">
                    <h3 className="text-[13px] font-bold text-muted">Session Note</h3>
                    <NoteBox session={session} store={store} />
                </section>
            )}

            <Table>
                <Table.ScrollContainer>
                    <Table.Content aria-label="Session Items">
                        <Table.Header>
                            <Table.Column isRowHeader>Session Item</Table.Column>
                            <Table.Column>Level</Table.Column>
                            <Table.Column>Version</Table.Column>
                            <Table.Column className="text-right">Score</Table.Column>
                            <Table.Column className="w-24">
                                <span className="sr-only">Correct or delete</span>
                            </Table.Column>
                        </Table.Header>
                        <Table.Body>
                            {session.items.map((item) => (
                                <Table.Row key={item.id}>
                                    <Table.Cell>
                                        {item.kind === 'warmup' ? (
                                            <span className="text-muted">Warm-up · {item.minutes} min</span>
                                        ) : (
                                            <span className="flex items-center gap-3">
                                                <SgCategoryBadge category={item.category} />
                                                <span>
                                                    <span className="block font-bold">{item.name}</span>
                                                    <span className="text-[13px] text-muted">
                                                        {item.kind === 'drill' ? 'Drill' : (item.variation ?? 'No Variation')} · {item.facility}
                                                    </span>
                                                </span>
                                            </span>
                                        )}
                                    </Table.Cell>
                                    <Table.Cell>
                                        {item.kind === 'game' && item.level ? <LevelMeter level={item.level} /> : <span className="text-muted">—</span>}
                                    </Table.Cell>
                                    <Table.Cell>{item.kind === 'game' ? <VersionChip version={item.version} /> : null}</Table.Cell>
                                    <Table.Cell className="text-right">{item.kind === 'game' ? <Score item={item} /> : null}</Table.Cell>
                                    <Table.Cell>
                                        {item.kind === 'game' && !isLocked(session) && (
                                            <span className="flex justify-end gap-1">
                                                <Button
                                                    isIconOnly
                                                    size="sm"
                                                    variant="ghost"
                                                    aria-label={`Correct ${item.name}’s score`}
                                                    onPress={() => setEditing(item)}
                                                >
                                                    <Pencil className="size-4" />
                                                </Button>
                                                {item.score === null ? (
                                                    <span aria-hidden className="size-8" />
                                                ) : (
                                                    <ConfirmDialog
                                                        trigger={`Delete ${item.name}’s score`}
                                                        triggerIcon={<TrashBin className="size-4" />}
                                                        className="text-danger"
                                                        heading="Delete this score?"
                                                        keep="Keep score"
                                                        confirm="Delete score"
                                                        onConfirm={({ onFinish }) => {
                                                            store.saveScore(session.id, item.id, null);
                                                            onFinish();
                                                        }}
                                                    >
                                                        <ConfirmName>{formatScore(item)}</ConfirmName> for {item.name} goes. The Game still counts as played,
                                                        and the Practice Session stays. This can’t be undone.
                                                    </ConfirmDialog>
                                                )}
                                            </span>
                                        )}
                                    </Table.Cell>
                                </Table.Row>
                            ))}
                        </Table.Body>
                    </Table.Content>
                </Table.ScrollContainer>
            </Table>

            {returnPutt && (
                <section className="flex flex-col gap-3 rounded-[18px] bg-surface-secondary p-5">
                    <div className="flex items-baseline justify-between">
                        <h3 className="text-[18px] font-bold">Return Putt 18 at {returnPutt.ground}</h3>
                        <span className="text-[13px] text-muted">
                            Best <b className="text-[32px] font-extrabold text-foreground tabular-nums">{mmss(returnPutt.best)}</b>
                        </span>
                    </div>
                    <ol className="flex flex-wrap gap-2">
                        {returnPutt.times.map((time) => (
                            <li
                                key={time.sessionId}
                                className={`rounded-[12px] px-3 py-2 tabular-nums ${time.sessionId === session.id ? 'bg-highlight text-highlight-foreground' : 'bg-surface-tertiary'}`}
                            >
                                <span className="block text-[11px] font-bold opacity-70">{shortDate(time.date)}</span>
                                <b>{mmss(time.seconds)}</b>
                            </li>
                        ))}
                    </ol>
                    <p className="text-[13px] text-muted">Only times at this Practice Ground compare.</p>
                </section>
            )}

            <ScoreModal session={session} item={editing} onClose={() => setEditing(null)} store={store} />
        </div>
    );
}

function Score({ item }: { item: GameItem }) {
    const moved = verdict(item);
    return (
        <span className="inline-flex items-baseline gap-2">
            {item.score === null ? (
                <span className="text-[13px] text-muted">Not finished</span>
            ) : (
                <b className="text-[18px] font-extrabold tabular-nums">{formatScore(item)}</b>
            )}
            {item.entry === 'timer' && item.setbacks !== null && <span className="text-[13px] text-muted">{item.setbacks} back</span>}
            {moved === 'up' && <span className="text-[12px] font-bold text-success">≥ up</span>}
            {moved === 'down' && <span className="text-[12px] font-bold text-danger">≤ down</span>}
        </span>
    );
}
