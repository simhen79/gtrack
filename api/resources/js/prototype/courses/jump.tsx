/**
 * PROTOTYPE ONLY (#64). A link above the variant switcher between Round entry and Admin › Courses,
 * keeping `?variant=`. An Inertia visit, not a reload, so the in-memory course list survives.
 */
import { router } from '@inertiajs/react';

export function PrototypeJump({ to, label }: { to: string; label: string }) {
    if (!import.meta.env.DEV) return null;

    const go = () => {
        const variant = new URLSearchParams(window.location.search).get('variant') ?? 'A';
        router.visit(`${to}?variant=${variant}`);
    };

    return (
        <button
            type="button"
            onClick={go}
            className="fixed bottom-38 left-1/2 z-[9999] -translate-x-1/2 rounded-full bg-fuchsia-600 px-4 py-1.5 text-[12px] font-bold text-white shadow-2xl md:bottom-16 md:left-[272px] md:translate-x-0"
        >
            → {label} (same variant)
        </button>
    );
}
