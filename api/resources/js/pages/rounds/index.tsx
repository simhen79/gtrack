import { Link } from '@heroui/react';
import type { RoundSummaryData, SgBandData } from '@gtrack/types';
import { Head, usePage } from '@inertiajs/react';
import { useEffect, useState } from 'react';
import { PlanOfferModal } from '../../components/plan-offer';
import { RoundDetail, shortDate } from '../../components/round-detail';
import { SgValue } from '../../components/sg-value';
import type { ShellProps } from '../../layouts/app-shell';
import { useMediaQuery } from '../../lib/media';
import { displaySg } from '../../lib/strokes-gained';

/** From here the list sits beside the selected Round's detail. */
const WIDE = '(min-width: 64rem)';

/** Saving a Round offers to plan the week from it, or to rebuild the Weekly Plan. */
function RoundSavedOffer() {
    const { flash } = usePage();
    const [offer, setOffer] = useState(flash.plan_offer ?? null);
    useEffect(() => setOffer(flash.plan_offer ?? null), [flash.plan_offer]);

    return <PlanOfferModal offer={offer} onDismiss={() => setOffer(null)} />;
}

/**
 * The golfer's Rounds, newest first and grouped by month. At desktop width, the list
 * sits beside the selected Round; narrower, a Round opens on its own page.
 */
export default function Rounds({ rounds, sg_bands }: { rounds: RoundSummaryData[]; sg_bands: SgBandData[] }) {
    const wide = useMediaQuery(WIDE);
    const [selectedId, setSelectedId] = useState(rounds[0]?.id);
    const selected = rounds.find((round) => round.id === selectedId) ?? rounds[0];

    if (rounds.length === 0) {
        return (
            <>
                <Head title="Rounds" />
                <p className="text-muted">No Rounds yet. Enter your first to see where you lose strokes.</p>
            </>
        );
    }

    const list = byMonth(rounds).map(([month, monthRounds]) => (
        <section key={month} className="flex flex-col gap-1">
            <h2 className="sticky top-0 z-10 bg-surface px-4 pt-3 pb-1 text-[11px] font-extrabold tracking-widest text-muted uppercase">{month}</h2>
            <ul className="flex flex-col gap-1">
                {monthRounds.map((round) => (
                    <li key={round.id}>
                        {wide ? (
                            <button
                                type="button"
                                aria-current={round.id === selected.id}
                                onClick={() => setSelectedId(round.id)}
                                className={`flex w-full items-center justify-between gap-3 rounded-[16px] px-4 py-3 text-left ${
                                    round.id === selected.id ? 'bg-segment text-segment-foreground' : 'hover:bg-surface-secondary'
                                }`}
                            >
                                <RoundLine round={round} selected={round.id === selected.id} />
                            </button>
                        ) : (
                            <Link
                                href={`/rounds/${round.id}`}
                                className="flex w-full items-center justify-between gap-3 rounded-[16px] px-4 py-3 text-foreground no-underline hover:bg-surface-secondary hover:no-underline"
                            >
                                <RoundLine round={round} />
                            </Link>
                        )}
                    </li>
                ))}
            </ul>
        </section>
    ));

    return (
        <>
            <Head title="Rounds" />
            <RoundSavedOffer />
            {wide ? (
                <div className="grid h-[calc(100vh-140px)] grid-cols-[360px_1fr] gap-4">
                    {/* The list scrolls inside the card's padding, so nothing shows above a sticky month or past the rounded corners. */}
                    <div className="flex min-h-0 rounded-[24px] bg-surface p-3">
                        <div className="flex flex-1 flex-col gap-2 overflow-y-auto">{list}</div>
                    </div>
                    <div className="overflow-y-auto rounded-[24px] bg-surface p-7">
                        <RoundDetail round={selected} sgBands={sg_bands} />
                    </div>
                </div>
            ) : (
                <div className="flex max-w-md flex-col gap-2 rounded-[24px] bg-surface p-3">{list}</div>
            )}
        </>
    );
}

Rounds.layout = { title: 'Rounds' } satisfies ShellProps;

function RoundLine({ round, selected = false }: { round: RoundSummaryData; selected?: boolean }) {
    return (
        <>
            <span>
                <span className="block font-bold">{round.course_name}</span>
                <span className="text-[13px] opacity-70">
                    {shortDate(round.played_on)} · {round.holes} holes · {round.score} · vs {round.baseline}
                </span>
            </span>
            {/* Mint and coral are too faint on segment, so the selected Round's total takes its text colour. */}
            {selected ? (
                <span className="text-[16px] font-extrabold tabular-nums">{displaySg(round.sg_total)}</span>
            ) : (
                <SgValue value={round.sg_total} className="text-[16px]" />
            )}
        </>
    );
}

function byMonth(rounds: RoundSummaryData[]): [string, RoundSummaryData[]][] {
    const months = new Map<string, RoundSummaryData[]>();
    for (const round of rounds) {
        const month = new Date(`${round.played_on}T00:00`).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
        months.set(month, [...(months.get(month) ?? []), round]);
    }
    return [...months];
}
