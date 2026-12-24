import { Alert, Label, ProgressBar } from '@heroui/react';
import type { PracticeSessionData, SessionItemData } from '@gtrack/types';
import { Head, router, usePage } from '@inertiajs/react';
import { ConfirmDialog, ConfirmName } from '../../components/confirm-dialog';
import { SgCategoryBadge, sgCategoryKey } from '../../components/sg-category';
import type { ShellProps } from '../../layouts/app-shell';

const KIND: Record<SessionItemData['kind'], string> = { warm_up: 'Warm-up', drill: 'Drill', game: 'Game' };

const ENDED: Partial<Record<PracticeSessionData['status'], string>> = { completed: 'Completed', abandoned: 'Abandoned' };

/** "22:30" */
const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

/**
 * A Practice Session as far as the phone has uploaded it, read-only. While it's in progress the
 * golfer can abandon it here, for a lost phone, so it doesn't block a new one. A Planned one shows
 * what it holds, to start on the phone.
 */
export default function PracticeSession({ practice_session: session }: { practice_session: PracticeSessionData }) {
    const { errors } = usePage<{ errors: Record<string, string> }>().props;
    const inProgress = session.status === 'in_progress';
    const planned = session.status === 'planned';
    const games = session.items.filter((item) => item.kind === 'game');
    const scored = games.filter((item) => item.score !== null).length;
    const date = new Date(`${session.date}T00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });

    return (
        <div className="flex max-w-2xl flex-col gap-4">
            <Head title="Practice Session" />
            <p className="text-muted">
                {date} at {session.practice_ground_name} · {session.minutes} minutes
            </p>

            {session.ai_limit_reached && (
                <Alert status="default">
                    <Alert.Indicator />
                    <Alert.Content>
                        <Alert.Title>AI limit reached</Alert.Title>
                        <Alert.Description>
                            This month’s AI picks were used up, so this Practice Session’s Games were chosen from your SG Category rankings.
                        </Alert.Description>
                    </Alert.Content>
                </Alert>
            )}
            {inProgress && (
                <Alert status="warning">
                    <Alert.Indicator />
                    <Alert.Content>
                        <Alert.Title>In progress on your phone</Alert.Title>
                        <Alert.Description>
                            You’re seeing what your phone has uploaded so far. Scores show here as each Game is finished and your phone is online.
                        </Alert.Description>
                    </Alert.Content>
                </Alert>
            )}
            {planned && (
                <Alert status="default">
                    <Alert.Indicator />
                    <Alert.Content>
                        <Alert.Title>Planned</Alert.Title>
                        <Alert.Description>Start it on your phone at the Practice Ground. Its scores show here as you play.</Alert.Description>
                    </Alert.Content>
                </Alert>
            )}
            {ENDED[session.status] && <p className="font-bold">{ENDED[session.status]}</p>}
            {errors.practice_session && (
                <Alert status="danger">
                    <Alert.Indicator />
                    <Alert.Content>
                        <Alert.Title>{errors.practice_session}</Alert.Title>
                    </Alert.Content>
                </Alert>
            )}

            <section className="flex flex-col gap-4 rounded-[24px] bg-surface p-6">
                {!planned && (
                    <ProgressBar value={scored} maxValue={Math.max(games.length, 1)} aria-label="Games scored">
                        <Label className="text-[13px] font-bold">Games scored</Label>
                        <ProgressBar.Output className="text-[13px] font-bold tabular-nums">
                            {scored} of {games.length}
                        </ProgressBar.Output>
                        <ProgressBar.Track>
                            <ProgressBar.Fill />
                        </ProgressBar.Track>
                    </ProgressBar>
                )}

                <ol className="flex flex-col gap-2">
                    {session.items.map((item) => (
                        <li key={item.id} className="flex items-center gap-3 rounded-[18px] bg-surface-secondary px-4 py-3">
                            {item.sg_category && <SgCategoryBadge category={sgCategoryKey(item.sg_category)} />}
                            <span className="flex min-w-0 flex-1 flex-col">
                                <span className="truncate font-bold">{item.name}</span>
                                <span className="text-[13px] text-muted">
                                    {KIND[item.kind]}
                                    {item.level !== null && ` · Level ${item.level}`} · {item.facility_name}
                                </span>
                            </span>
                            <Result item={item} />
                        </li>
                    ))}
                </ol>
            </section>

            {inProgress && (
                <ConfirmDialog
                    trigger="Abandon Practice Session"
                    triggerVariant="danger"
                    className="self-start"
                    heading="Abandon this Practice Session?"
                    keep="Keep Practice Session"
                    onConfirm={(visit) => router.post(`/practice-sessions/${session.id}/abandon`, {}, { preserveScroll: true, ...visit })}
                >
                    Your Practice Session on <ConfirmName>{date}</ConfirmName> ends now. The {scored === 1 ? 'score' : 'scores'} uploaded so far stay. Anything
                    your phone hasn’t uploaded yet is lost, and the phone can’t carry on with it. This can’t be undone.
                </ConfirmDialog>
            )}
        </div>
    );
}

/** A Game's score as uploaded, or how far it got. */
function Result({ item }: { item: SessionItemData }) {
    if (item.kind !== 'game') {
        return <span className="text-[13px] text-muted">{item.started_at ? 'Started' : 'Not started'}</span>;
    }
    if (item.score === null) {
        return <span className="text-[13px] text-muted">{item.started_at ? 'Unfinished' : 'Not played'}</span>;
    }
    return <span className="text-[20px] font-extrabold tabular-nums">{item.score_entry === 'timer' ? clock(item.score) : item.score}</span>;
}

PracticeSession.layout = { title: 'Practice Session' } satisfies ShellProps;
