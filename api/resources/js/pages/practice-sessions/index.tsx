import { ArrowLeft, Pencil, TrashBin } from '@gravity-ui/icons';
import { Alert, Button, Chip, Link, Table } from '@heroui/react';
import type {
    PracticeDashboardData,
    PracticeSessionData,
    PracticeSessionStatus,
    PracticeSessionSummaryData,
    SessionItemData,
    TimedGameHistoryData,
} from '@gtrack/types';
import { Head, Link as InertiaLink, router, usePage } from '@inertiajs/react';
import { useState } from 'react';
import { ConfirmDialog, ConfirmName } from '../../components/confirm-dialog';
import { CorrectScore } from '../../components/correct-score';
import { LevelMeter } from '../../components/level-meter';
import { PracticeDashboard } from '../../components/practice-dashboard';
import { SessionNote } from '../../components/session-note';
import { SgCategoryBadge, sgCategoryKey } from '../../components/sg-category';
import type { ShellProps } from '../../layouts/app-shell';
import { clock } from '../../lib/clock';
import { useMediaQuery } from '../../lib/media';

/** From here the list sits beside the open Practice Session. */
const WIDE = '(min-width: 64rem)';

type Props = {
    practice_sessions: PracticeSessionSummaryData[];
    practice_session: PracticeSessionData | null;
    timed_games: TimedGameHistoryData[];
    dashboard: PracticeDashboardData;
};

/**
 * The golfer's past Practice Sessions: a strip summing up their practice, then the sessions by
 * month beside the open one, with its Session Note, its Session Items' scores to correct or
 * delete, and Return Putt 18's times at its Practice Ground. Narrower, a session opens on its own.
 */
export default function PracticeSessions({ practice_sessions: sessions, practice_session: open, timed_games, dashboard }: Props) {
    const wide = useMediaQuery(WIDE);
    const { url } = usePage();
    const opened = url.split('?')[0] !== '/practice-sessions';

    if (sessions.length === 0 || open === null) {
        return (
            <>
                <Head title="Practice Sessions" />
                <p className="text-muted">No Practice Sessions yet. Start one on the phone, and it shows here once it begins.</p>
            </>
        );
    }

    const detail = <Detail key={open.id} session={open} timedGames={timed_games} />;

    if (!wide) {
        return (
            <div className="flex flex-col gap-4">
                <Head title="Practice Sessions" />
                {opened ? (
                    <>
                        <Link href="/practice-sessions" className="self-start">
                            <ArrowLeft className="size-4" /> All Practice Sessions
                        </Link>
                        <div className="rounded-[24px] bg-surface p-5">{detail}</div>
                    </>
                ) : (
                    <>
                        <PracticeDashboard dashboard={dashboard} timedGames={timed_games} />
                        <SessionList sessions={sessions} />
                    </>
                )}
            </div>
        );
    }

    return (
        <div className="flex h-[calc(100vh-140px)] flex-col gap-4">
            <Head title="Practice Sessions" />
            <PracticeDashboard dashboard={dashboard} timedGames={timed_games} />
            <div className="grid min-h-0 flex-1 grid-cols-[340px_1fr] gap-4">
                <SessionList sessions={sessions} openId={open.id} />
                <div className="overflow-y-auto rounded-[24px] bg-surface p-7">{detail}</div>
            </div>
        </div>
    );
}

PracticeSessions.layout = { title: 'Practice Sessions' } satisfies ShellProps;

const STATUS: Record<Exclude<PracticeSessionStatus, 'planned'>, { label: string; color: 'success' | 'danger' | 'warning' }> = {
    completed: { label: 'Completed', color: 'success' },
    abandoned: { label: 'Ended early', color: 'danger' },
    in_progress: { label: 'In progress', color: 'warning' },
};

/** On the selected row the soft colours vanish on segment, so the Chip takes the row's text colour. */
function StatusChip({ status, onSegment = false }: { status: PracticeSessionStatus; onSegment?: boolean }) {
    if (status === 'planned') return null;
    return onSegment ? (
        <Chip size="sm" className="bg-segment-foreground/15 text-segment-foreground">
            {STATUS[status].label}
        </Chip>
    ) : (
        <Chip size="sm" variant="soft" color={STATUS[status].color}>
            {STATUS[status].label}
        </Chip>
    );
}

/**
 * Newest first under sticky month headings. It scrolls inside the padded card, so a heading
 * sticks at the card's inner edge and nothing shows above it or past the rounded corners.
 */
function SessionList({ sessions, openId }: { sessions: PracticeSessionSummaryData[]; openId?: string }) {
    return (
        <div className="flex min-h-0 rounded-[24px] bg-surface p-3">
            <div className="flex flex-1 flex-col gap-2 overflow-y-auto">
                {byMonth(sessions).map(([month, monthSessions]) => (
                    <section key={month} className="flex flex-col gap-1">
                        <h2 className="sticky top-0 z-10 bg-surface px-4 pt-3 pb-1 text-[11px] font-extrabold tracking-widest text-muted uppercase">{month}</h2>
                        <ul className="flex flex-col gap-1">
                            {monthSessions.map((session) => {
                                const current = session.id === openId;
                                return (
                                    <li key={session.id}>
                                        <InertiaLink
                                            href={`/practice-sessions/${session.id}`}
                                            only={['practice_session']}
                                            preserveState
                                            preserveScroll
                                            aria-current={current}
                                            className={`flex w-full items-center justify-between gap-3 rounded-[16px] px-4 py-3 text-left ${
                                                current ? 'bg-segment text-segment-foreground' : 'hover:bg-surface-secondary'
                                            }`}
                                        >
                                            <span>
                                                <span className="block font-bold">{shortDate(session.date)}</span>
                                                <span className="text-[13px] opacity-70">
                                                    {session.practice_ground_name} · {session.scored}/{session.games} scored
                                                </span>
                                            </span>
                                            <StatusChip status={session.status} onSegment={current} />
                                        </InertiaLink>
                                    </li>
                                );
                            })}
                        </ul>
                    </section>
                ))}
            </div>
        </div>
    );
}

function Detail({ session, timedGames }: { session: PracticeSessionData; timedGames: TimedGameHistoryData[] }) {
    const { errors } = usePage<{ errors: Record<string, string> }>().props;
    const [correcting, setCorrecting] = useState<SessionItemData | null>(null);
    const inProgress = session.status === 'in_progress';
    const timed = timedGames.filter(
        (history) =>
            history.practice_ground_id === session.practice_ground_id &&
            session.items.some((item) => item.score_entry === 'timer' && item.game_id === history.game_id),
    );
    const refusal = errors.score ?? errors.practice_session;

    return (
        <div className="flex max-w-5xl flex-col gap-6">
            <div className="flex items-start justify-between gap-4">
                <div>
                    <p className="text-[13px] text-muted">
                        {session.practice_ground_name} · {session.minutes} min
                    </p>
                    <h2 className="text-[28px] font-extrabold">{longDate(session.date)}</h2>
                </div>
                <StatusChip status={session.status} />
            </div>

            {refusal && (
                <Alert status="danger">
                    <Alert.Indicator />
                    <Alert.Content>
                        <Alert.Title>{refusal}</Alert.Title>
                    </Alert.Content>
                </Alert>
            )}

            {inProgress ? (
                <Alert status="warning">
                    <Alert.Indicator />
                    <Alert.Content>
                        <Alert.Title>In progress on your phone</Alert.Title>
                        <Alert.Description>
                            This Practice Session is still in progress on the phone. Scores lock until it ends, and the Session Note opens then. Scores show
                            here as each Game is finished and your phone is online.
                        </Alert.Description>
                    </Alert.Content>
                </Alert>
            ) : (
                <SessionNote session={session} />
            )}

            <Table>
                <Table.ScrollContainer>
                    <Table.Content aria-label="Session Items">
                        <Table.Header>
                            <Table.Column isRowHeader>Session Item</Table.Column>
                            <Table.Column className="whitespace-nowrap">Level and version</Table.Column>
                            <Table.Column className="text-right">Score</Table.Column>
                            <Table.Column className="w-24">
                                <span className="sr-only">Correct or delete</span>
                            </Table.Column>
                        </Table.Header>
                        <Table.Body>
                            {session.items.map((item) => (
                                <Table.Row key={item.id}>
                                    <Table.Cell>
                                        {item.sg_category === null ? (
                                            <span className="text-muted">
                                                {item.name} · {item.minutes} min
                                            </span>
                                        ) : (
                                            <span className="flex items-center gap-3">
                                                <SgCategoryBadge category={sgCategoryKey(item.sg_category)} />
                                                <span className="min-w-28">
                                                    <span className="block font-bold">{item.name}</span>
                                                    <span className="text-[13px] text-muted">
                                                        {item.kind === 'drill' ? 'Drill' : (item.variation ?? 'No Variation')} · {item.facility_name}
                                                    </span>
                                                </span>
                                            </span>
                                        )}
                                    </Table.Cell>
                                    <Table.Cell>
                                        <span className="flex items-center gap-2">
                                            {item.level !== null ? <LevelMeter level={item.level} stacked /> : <span className="text-muted">—</span>}
                                            {item.version !== null && (
                                                <Chip size="sm" variant="secondary" className="tabular-nums">
                                                    v{item.version}
                                                </Chip>
                                            )}
                                        </span>
                                    </Table.Cell>
                                    <Table.Cell className="text-right">{item.kind === 'game' && <Score item={item} />}</Table.Cell>
                                    <Table.Cell>
                                        {item.kind === 'game' && item.score !== null && !inProgress && (
                                            <span className="flex justify-end gap-1">
                                                <Button
                                                    isIconOnly
                                                    size="sm"
                                                    variant="ghost"
                                                    aria-label={`Correct ${item.name}’s score`}
                                                    onPress={() => setCorrecting(item)}
                                                >
                                                    <Pencil className="size-4" />
                                                </Button>
                                                <ConfirmDialog
                                                    trigger={`Delete ${item.name}’s score`}
                                                    triggerIcon={<TrashBin className="size-4" />}
                                                    className="text-danger"
                                                    heading="Delete this score?"
                                                    keep="Keep score"
                                                    confirm="Delete score"
                                                    onConfirm={(visit) =>
                                                        router.delete(`/practice-sessions/${session.id}/items/${item.id}/score`, {
                                                            preserveScroll: true,
                                                            ...visit,
                                                        })
                                                    }
                                                >
                                                    <ConfirmName>{formatScore(item)}</ConfirmName> for {item.name} goes. The Game still counts as played, and
                                                    the Practice Session stays. This can’t be undone.
                                                </ConfirmDialog>
                                            </span>
                                        )}
                                    </Table.Cell>
                                </Table.Row>
                            ))}
                        </Table.Body>
                    </Table.Content>
                </Table.ScrollContainer>
            </Table>

            {timed.map((history) => (
                <section key={history.game_id} className="flex flex-col gap-3 rounded-[18px] bg-surface-secondary p-5">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <h3 className="text-[18px] font-bold">
                            {history.name} at {history.practice_ground_name}
                        </h3>
                        <span className="text-[13px] text-muted">
                            Best <b className="text-[32px] font-extrabold text-foreground tabular-nums">{clock(history.best)}</b>
                        </span>
                    </div>
                    <ol className="flex flex-wrap gap-2">
                        {history.times.map((time) => (
                            <li
                                key={time.practice_session_id}
                                className={`rounded-[12px] px-3 py-2 tabular-nums ${
                                    time.practice_session_id === session.id ? 'bg-highlight text-highlight-foreground' : 'bg-surface-tertiary'
                                }`}
                            >
                                <span className="block text-[11px] font-bold opacity-70">{shortDate(time.date)}</span>
                                <b>{clock(time.score)}</b>
                            </li>
                        ))}
                    </ol>
                    <p className="text-[13px] text-muted">Only times at this Practice Ground compare.</p>
                </section>
            ))}

            {inProgress && (
                <ConfirmDialog
                    trigger="Abandon Practice Session"
                    triggerVariant="danger"
                    className="self-start"
                    heading="Abandon this Practice Session?"
                    keep="Keep Practice Session"
                    onConfirm={(visit) => router.post(`/practice-sessions/${session.id}/abandon`, {}, { preserveScroll: true, ...visit })}
                >
                    Your Practice Session on <ConfirmName>{longDate(session.date)}</ConfirmName> ends now. The scores uploaded so far stay. Anything your phone
                    hasn’t uploaded yet is lost, and the phone can’t carry on with it. This can’t be undone.
                </ConfirmDialog>
            )}

            <CorrectScore session={session} item={correcting} onClose={() => setCorrecting(null)} />
        </div>
    );
}

/** A Game's score as it reads: mm:ss for a timed Game, the number otherwise. */
function formatScore(item: SessionItemData): string {
    if (item.score === null) return '—';
    return item.score_entry === 'timer' ? clock(item.score) : String(item.score);
}

/** Whether a score reached its Level's up target or fell to its down target. */
function verdict(item: SessionItemData): 'up' | 'down' | null {
    if (item.score === null || item.up === null || item.down === null) return null;
    const atOrBeyond = (score: number, target: number) => (item.score_better === 'lower' ? score <= target : score >= target);
    if (atOrBeyond(item.score, item.up)) return 'up';
    if (atOrBeyond(item.down, item.score)) return 'down';
    return null;
}

function Score({ item }: { item: SessionItemData }) {
    if (item.score === null) {
        return <span className="text-[13px] text-muted">Not finished</span>;
    }
    const moved = verdict(item);
    return (
        <span className="inline-flex flex-col items-end whitespace-nowrap">
            <b className="text-[18px] font-extrabold tabular-nums">{formatScore(item)}</b>
            {item.score_entry === 'timer' && item.setbacks !== null && <span className="text-[13px] text-muted">{item.setbacks} back</span>}
            {moved === 'up' && <span className="text-[12px] font-bold text-success">≥ up</span>}
            {moved === 'down' && <span className="text-[12px] font-bold text-danger">≤ down</span>}
        </span>
    );
}

function byMonth(sessions: PracticeSessionSummaryData[]): [string, PracticeSessionSummaryData[]][] {
    const months = new Map<string, PracticeSessionSummaryData[]>();
    for (const session of sessions) {
        const month = new Date(`${session.date}T00:00`).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
        months.set(month, [...(months.get(month) ?? []), session]);
    }
    return [...months];
}

function shortDate(date: string): string {
    return new Date(`${date}T00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}

function longDate(date: string): string {
    return new Date(`${date}T00:00`).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
}
