/**
 * PROTOTYPE (#34), not for main. Three variants of the web's past Practice Sessions page,
 * switched with the pink bar, ← →, or ?variant=A|B|C. Sessions are sample data in memory;
 * correcting a score or a Session Note changes only this tab.
 */
import { Head } from '@inertiajs/react';
import { PrototypeSwitcher, useVariant } from '../../components/prototype-switcher';
import type { ShellProps } from '../../layouts/app-shell';
import { useStore } from '../../prototype/practice-sessions/shared';
import { VariantA } from '../../prototype/practice-sessions/variant-a';
import { VariantB } from '../../prototype/practice-sessions/variant-b';
import { VariantC } from '../../prototype/practice-sessions/variant-c';

const VARIANTS = [
    { key: 'A', name: 'List and detail' },
    { key: 'B', name: 'Journal' },
    { key: 'C', name: 'By Game' },
] as const;

export default function PracticeSessionsPrototype() {
    const variant = useVariant(VARIANTS.map((v) => v.key));
    const store = useStore();

    return (
        <>
            <Head title="Practice Sessions" />
            {store.refusal && <p className="mb-4 rounded-[12px] bg-danger-soft p-3 text-danger">{store.refusal}</p>}
            {variant === 'A' && <VariantA store={store} />}
            {variant === 'B' && <VariantB store={store} />}
            {variant === 'C' && <VariantC store={store} />}
            <PrototypeSwitcher
                variants={[...VARIANTS]}
                current={variant}
                state={store.sessions.map(({ id, date, ground, status, note, items }) => ({
                    id,
                    date,
                    ground,
                    status,
                    note,
                    scores: items.flatMap((item) => (item.kind === 'game' ? [`${item.name}: ${item.score ?? '—'}`] : [])),
                }))}
            />
        </>
    );
}

PracticeSessionsPrototype.layout = { title: 'Practice Sessions' } satisfies ShellProps;
