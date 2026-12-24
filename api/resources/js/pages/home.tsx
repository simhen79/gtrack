import { buttonVariants, Card, Link } from '@heroui/react';
import { parseSG } from '@gtrack/design';
import type { LosingBandData, PracticeSessionData, RecentRoundData, SgTotalTrendData, SgTrendData, TrendRoundData, WeeklyPlanData } from '@gtrack/types';
import { Head, router } from '@inertiajs/react';
import type { ReactNode } from 'react';
import { shortDate } from '../components/round-detail';
import { SgCategoryBadge, sgCategoryKey } from '../components/sg-category';
import { SgValue } from '../components/sg-value';
import { SplitBar } from '../components/split-bar';
import { domainOf, sharedDomain, TrendChart } from '../components/trend-chart';
import { longDate, WeekStrip } from '../components/week-strip';
import type { ShellProps } from '../layouts/app-shell';

type Props = {
    /** The Baseline Trends opens on, or null with no Rounds. */
    baseline: string | null;
    trend_rounds: TrendRoundData[];
    categories: SgTrendData[];
    total: SgTotalTrendData;
    weekly_plan: WeeklyPlanData | null;
    today: string;
    next_session: PracticeSessionData | null;
    recent_rounds: RecentRoundData[];
    losing_bands: LosingBandData[];
};

const LINK_BUTTON = 'no-underline hover:no-underline';

/**
 * Home, a bento grid: Strokes Gained over the last 5 Rounds, then this week's Weekly Plan and the
 * next Practice Session, then recent Rounds and the distance bands where the golfer loses strokes.
 */
export default function Home({ baseline, trend_rounds, categories, total, weekly_plan, today, next_session, recent_rounds, losing_bands }: Props) {
    return (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <Head title="Home" />
            {trend_rounds.length === 0 ? (
                <Panel title="Strokes Gained" className="lg:col-span-12">
                    <p className="text-muted">No Rounds yet. Enter a Round to see where you stand in each SG Category.</p>
                    <Link href="/rounds/create" className={buttonVariants({ variant: 'secondary', className: `mt-4 ${LINK_BUTTON}` })}>
                        Enter a Round
                    </Link>
                </Panel>
            ) : (
                <SgCards baseline={baseline!} rounds={trend_rounds} categories={categories} total={total} />
            )}

            <WeekCard plan={weekly_plan} today={today} />
            <NextSessionCard session={next_session} plan={weekly_plan} today={today} />

            <RecentRounds rounds={recent_rounds} />
            <LosingBands bands={losing_bands} categories={categories} hasRounds={trend_rounds.length > 0} />
        </div>
    );
}

Home.layout = { title: 'Home' } satisfies ShellProps;

/** A card whose header says what it is, with an optional link on the right. */
function Panel({ title, action, className, children }: { title: string; action?: ReactNode; className: string; children: ReactNode }) {
    return (
        <Card className={className}>
            <Card.Header className="flex flex-row items-center justify-between gap-3">
                <Card.Title>{title}</Card.Title>
                {action}
            </Card.Header>
            <Card.Content>{children}</Card.Content>
        </Card>
    );
}

function TextLink({ href, children }: { href: string; children: ReactNode }) {
    return (
        <Link href={href} className="text-[13px] font-bold">
            {children}
        </Link>
    );
}

/** Row one: total Strokes Gained, then a card per SG Category, each with the same values as Trends' Last 5, and each opening Trends. */
function SgCards({ baseline, rounds, categories, total }: { baseline: string; rounds: TrendRoundData[]; categories: SgTrendData[]; total: SgTotalTrendData }) {
    const domain = sharedDomain(categories);
    const totals = total.values.map((value) => parseSG(value) ?? 0);
    const totalDomain = domainOf(totals);

    return (
        <>
            <TrendsLink className="lg:col-span-4">
                <Card.Header>
                    <Card.Title>Strokes Gained, last {rounds.length === 1 ? 'Round' : `${rounds.length} Rounds`}</Card.Title>
                </Card.Header>
                <Card.Content>
                    <SgValue value={total.recent} className="text-[48px] leading-none" />
                    <p className="mt-2 text-[13px] text-muted">Per 18 holes, vs {baseline}</p>
                    <div className="mt-3">
                        <TrendChart trend={total} rounds={rounds} domain={totalDomain} height={48} />
                    </div>
                </Card.Content>
            </TrendsLink>
            {categories.map((trend) => {
                const key = sgCategoryKey(trend.category);
                return (
                    <TrendsLink key={key} className="lg:col-span-2">
                        <Card.Header>
                            <SgCategoryBadge category={key} />
                        </Card.Header>
                        {/* Below lg the cards stack, so the sparkline sits beside the value to keep each card short. */}
                        <Card.Content className="flex flex-row items-end gap-4 lg:block">
                            <div className="shrink-0">
                                <p className="text-[13px] text-muted">Last {rounds.length}</p>
                                <SgValue value={trend.recent} className="text-[32px] leading-tight" />
                            </div>
                            <div className="min-w-0 flex-1 lg:mt-3">
                                <TrendChart category={key} trend={trend} rounds={rounds} domain={domain} height={48} />
                            </div>
                        </Card.Content>
                    </TrendsLink>
                );
            })}
        </>
    );
}

/** A whole card that opens Trends. */
function TrendsLink({ className, children }: { className: string; children: ReactNode }) {
    return (
        <Link href="/trends" className={`${className} block h-full w-full rounded-[24px] text-foreground no-underline hover:no-underline`}>
            <Card className="h-full transition-colors hover:bg-surface-secondary">{children}</Card>
        </Link>
    );
}

/** Row two, first: this week's Weekly Plan as the Practice page shows it, or an offer to plan one. */
function WeekCard({ plan, today }: { plan: WeeklyPlanData | null; today: string }) {
    if (!plan) {
        return (
            <Panel title="This week" className="lg:col-span-8">
                <p className="text-muted">No Weekly Plan yet. Plan which days you'll practise, and gtrack shares the time by where you lose strokes.</p>
                <Link href="/practice" className={buttonVariants({ variant: 'secondary', className: `mt-4 ${LINK_BUTTON}` })}>
                    Plan your week
                </Link>
            </Panel>
        );
    }

    const open = plan.days.some((day) => day.date === today) ? today : plan.starts_on;

    return (
        <Panel title="This week" action={<TextLink href="/practice">See Weekly Plan</TextLink>} className="lg:col-span-8">
            <WeekStrip
                days={plan.days.map(({ date, state, session }) => ({ date, state, minutes: session?.minutes ?? null }))}
                today={today}
                open={open}
                onOpen={() => router.visit('/practice')}
            />
        </Panel>
    );
}

/** Row two, second: the Practice Session In Progress, or the next Planned one. Both are played on the phone. */
function NextSessionCard({ session, plan, today }: { session: PracticeSessionData | null; plan: WeeklyPlanData | null; today: string }) {
    const className = 'lg:col-span-4';

    if (!session) {
        return (
            <Panel title="Next Practice Session" className={className}>
                {plan ? (
                    <>
                        <p className="text-muted">Nothing left this week.</p>
                        <Link href="/practice" className={buttonVariants({ variant: 'secondary', className: `mt-4 ${LINK_BUTTON}` })}>
                            See Weekly Plan
                        </Link>
                    </>
                ) : (
                    <>
                        <p className="text-muted">Plan your week to get Practice Sessions built around where you lose strokes.</p>
                        <Link href="/practice" className={buttonVariants({ variant: 'secondary', className: `mt-4 ${LINK_BUTTON}` })}>
                            Plan your week
                        </Link>
                    </>
                )}
            </Panel>
        );
    }

    const inProgress = session.status === 'in_progress';

    return (
        <Panel title={inProgress ? 'Practice Session in progress' : 'Next Practice Session'} className={className}>
            <div className="flex flex-col gap-3">
                <div>
                    <p className="text-[13px] text-muted">{session.date === today ? 'Today' : longDate(session.date)}</p>
                    <p className="text-[18px] font-bold">{session.practice_ground_name}</p>
                    <p className="text-[13px] text-muted tabular-nums">{session.minutes} min</p>
                </div>
                {session.categories.length > 0 && <SplitBar split={session.categories} />}
                <p className="text-[13px] text-muted">
                    {inProgress
                        ? 'Continue it on your phone.'
                        : session.date === today
                          ? 'Start it on your phone at the Practice Ground.'
                          : 'Start it on your phone on the day.'}
                </p>
                <Link href={`/practice-sessions/${session.id}`} className={buttonVariants({ variant: 'secondary', className: `self-start ${LINK_BUTTON}` })}>
                    See Practice Session
                </Link>
            </div>
        </Panel>
    );
}

/** Row three, first: the 5 most recent Rounds on any Baseline, each opening its own page. */
function RecentRounds({ rounds }: { rounds: RecentRoundData[] }) {
    return (
        <Panel title="Recent Rounds" action={rounds.length > 0 && <TextLink href="/rounds">All Rounds</TextLink>} className="lg:col-span-7">
            {rounds.length === 0 ? (
                <p className="text-muted">No Rounds yet. Your last 5 will show here.</p>
            ) : (
                <ul className="flex flex-col gap-1.5">
                    {rounds.map((round) => (
                        <li key={round.id}>
                            <Link
                                href={`/rounds/${round.id}`}
                                className="flex w-full items-center justify-between gap-3 rounded-[18px] bg-surface-secondary px-4 py-3 text-foreground no-underline hover:bg-surface-tertiary hover:no-underline"
                            >
                                <span className="min-w-0">
                                    <span className="block truncate font-bold">{round.course_name}</span>
                                    <span className="text-[13px] text-muted tabular-nums">
                                        {shortDate(round.played_on)} · Score {round.score}
                                        {round.holes !== 18 && ` · ${round.holes} holes`}
                                    </span>
                                </span>
                                <SgValue value={round.sg_total} className="text-[16px]" />
                            </Link>
                        </li>
                    ))}
                </ul>
            )}
        </Panel>
    );
}

/** Row three, second: the Approach and Putting distance bands losing the most strokes over the last 20 Rounds, worst first. */
function LosingBands({ bands, categories, hasRounds }: { bands: LosingBandData[]; categories: SgTrendData[]; hasRounds: boolean }) {
    const worst = Math.max(...bands.map(({ band }) => Math.abs(parseSG(band.value!) ?? 0)), 0.01);
    const anyBands = categories.some((trend) => trend.bands.some((band) => band.value !== null));

    return (
        <Panel title="Where you lose strokes" className="lg:col-span-5">
            {bands.length === 0 ? (
                <p className="text-muted">
                    {!hasRounds
                        ? 'No Rounds on your Baseline yet. Distance bands you enter with a Round show here.'
                        : anyBands
                          ? 'No distance band is losing strokes over your last 20 Rounds.'
                          : 'Enter Approach and Putting distance bands with a Round to see where you lose strokes.'}
                </p>
            ) : (
                <>
                    <p className="mb-3 text-[13px] text-muted">By distance band, last 20 Rounds, per 18 holes, worst first</p>
                    <ul className="flex flex-col gap-3">
                        {bands.map(({ sg_category, band }) => {
                            const value = parseSG(band.value!) ?? 0;
                            return (
                                <li key={band.id} className="flex items-center gap-3">
                                    <span className="flex w-32 shrink-0 items-center gap-2 text-[13px] font-bold whitespace-nowrap">
                                        <SgCategoryBadge category={sgCategoryKey(sg_category)} />
                                        {band.label}
                                    </span>
                                    <span className="h-2 flex-1 rounded-full bg-surface-tertiary">
                                        <span className="block h-2 rounded-full bg-sg-negative" style={{ width: `${(Math.abs(value) / worst) * 100}%` }} />
                                    </span>
                                    <SgValue value={band.value} className="w-14 text-right text-[14px]" />
                                </li>
                            );
                        })}
                    </ul>
                </>
            )}
        </Panel>
    );
}
