import type { RoundSummaryData, SgBandData } from '@gtrack/types';
import { Head } from '@inertiajs/react';
import { RoundDetail } from '../../components/round-detail';
import type { ShellProps } from '../../layouts/app-shell';

/** A Round on its own page: what Home's recent Rounds and the Rounds list at phone width open. */
export default function RoundShow({ round, sg_bands }: { round: RoundSummaryData; sg_bands: SgBandData[] }) {
    return (
        <>
            <Head title={round.course_name} />
            <div className="rounded-[24px] bg-surface p-6 lg:p-7">
                <RoundDetail round={round} sgBands={sg_bands} />
            </div>
        </>
    );
}

RoundShow.layout = { title: 'Round' } satisfies ShellProps;
