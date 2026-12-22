/**
 * PROTOTYPE (#35), not for main. Three variants of the web's Weekly Plan page at /practice,
 * switched with the pink bar, ← →, or ?variant=A|B|C. The pink scenario bar at the top right
 * starts with no plan or a plan already mid-week, and fakes Save Round to show the offer.
 * Everything is sample data in memory.
 */
import { Head } from '@inertiajs/react';
import { PrototypeSwitcher, useVariant } from '../../components/prototype-switcher';
import type { ShellProps } from '../../layouts/app-shell';
import { useStore, type Store } from '../../prototype/weekly-plan/shared';
import { VariantA } from '../../prototype/weekly-plan/variant-a';
import { VariantB } from '../../prototype/weekly-plan/variant-b';
import { VariantC } from '../../prototype/weekly-plan/variant-c';

const VARIANTS = [
    { key: 'A', name: 'Strip and day' },
    { key: 'B', name: 'Form, then week' },
    { key: 'C', name: 'Board' },
] as const;

export default function WeeklyPlanPrototype() {
    const variant = useVariant(VARIANTS.map((v) => v.key));
    const store = useStore();

    return (
        <>
            <Head title="Practice" />
            <ScenarioBar store={store} />
            {variant === 'A' && <VariantA store={store} />}
            {variant === 'B' && <VariantB store={store} />}
            {variant === 'C' && <VariantC store={store} />}
            <PrototypeSwitcher
                variants={[...VARIANTS]}
                current={variant}
                state={{
                    scenario: store.scenario,
                    offer: store.offer,
                    refusal: store.refusal,
                    plan: store.plan && {
                        start: store.plan.start,
                        rank: store.plan.rank,
                        notes: store.plan.notes,
                        sessions: store.plan.sessions.map((session) => ({
                            date: session.date,
                            ground: session.ground,
                            minutes: session.minutes,
                            status: session.status,
                            picked: session.picked,
                            split: session.split.map((part) => `${part.category} ${part.minutes}`).join(', '),
                            rebuilt: session.rebuilt,
                        })),
                    },
                    draft: store.draft.map((visit) => `${visit.date} ${visit.ground} ${visit.minutes}m ${visit.picked.join('+') || 'auto'}`),
                }}
            />
        </>
    );
}

function ScenarioBar({ store }: { store: Store }) {
    if (!import.meta.env.DEV) return null;
    const pill = (on: boolean) => `rounded-full px-3 py-1 ${on ? 'bg-fuchsia-500 text-white' : 'hover:bg-white/20'}`;
    return (
        <div className="fixed top-3 right-3 z-[9999] flex items-center gap-1 rounded-full bg-black px-2 py-1.5 text-[12px] font-bold text-white shadow-2xl ring-2 ring-fuchsia-500">
            <span className="px-2 text-fuchsia-300">PROTOTYPE</span>
            <button type="button" className={pill(store.scenario === 'none')} onClick={() => store.setScenario('none')}>
                No plan
            </button>
            <button type="button" className={pill(store.scenario === 'active')} onClick={() => store.setScenario('active')}>
                Mid-week plan
            </button>
            <button type="button" className={pill(false)} onClick={store.saveRound}>
                Save a Round
            </button>
        </div>
    );
}

WeeklyPlanPrototype.layout = { title: 'Practice' } satisfies ShellProps;
