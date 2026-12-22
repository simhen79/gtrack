/**
 * PROTOTYPE (#35). C: board. The strip is seven tall columns that carry the plan itself: each
 * shows its Practice Ground and its SG Category split as stacked blocks, so the week reads at a
 * glance. The open day is a walking-order list grouped by Facility. Visits are edited in a side
 * panel. Saving a Round turns the board into a before-and-after preview of the rebuild.
 */
import { Plus, Xmark } from '@gravity-ui/icons';
import { Alert, Button } from '@heroui/react';
import { useState } from 'react';
import { SgCategoryBadge } from '../../components/sg-category';
import {
    dayName,
    dayNumber,
    dayState,
    FACILITY_NAME,
    groundOf,
    longDate,
    rebuild,
    splitWeek,
    TODAY,
    weekOf,
    type DayState,
    type Facility,
    type Item,
    type PlannedSession,
    type Split,
} from './data';
import { CAT_BG, ItemRow, minutesOf, newVisit, VisitFields, type Store } from './shared';

export function VariantC({ store }: { store: Store }) {
    if (store.offer === 'rebuild' && store.plan) return <RebuildPreview store={store} />;
    return store.plan ? <Board store={store} /> : <CreateBoard store={store} />;
}

function Stack({ split, minutes, faded = false }: { split: Split[]; minutes: number; faded?: boolean }) {
    return (
        <div className={`flex min-h-0 flex-1 flex-col gap-1 ${faded ? 'opacity-35' : ''}`}>
            <div className="flex h-5 items-center justify-center rounded-[6px] bg-surface-secondary text-[10px] font-bold text-muted">WARM-UP</div>
            {split.map(({ category, minutes: part }) => (
                <div
                    key={category}
                    style={{ flexGrow: part / minutes }}
                    className={`flex min-h-7 items-center justify-between rounded-[8px] px-2 text-[11px] font-extrabold text-cat-foreground ${CAT_BG[category]}`}
                >
                    <span>{category.toUpperCase()}</span>
                    <span className="tabular-nums">{part}</span>
                </div>
            ))}
        </div>
    );
}

function Column({
    date,
    state,
    ground,
    minutes,
    split,
    selected,
    onPress,
    badge,
}: {
    date: string;
    state: DayState | 'draft';
    ground?: string;
    minutes?: number;
    split?: Split[];
    selected: boolean;
    onPress: () => void;
    badge?: string;
}) {
    const lapsed = state === 'lapsed';
    return (
        <button
            type="button"
            onClick={onPress}
            className={`flex h-[300px] flex-col gap-2 rounded-[18px] p-2.5 text-left ${selected ? 'bg-surface ring-2 ring-highlight' : 'bg-surface'} ${lapsed ? 'bg-[repeating-linear-gradient(135deg,transparent_0_8px,var(--color-surface-secondary)_8px_16px)]' : ''}`}
        >
            <div className="flex items-baseline justify-between">
                <span className={`text-[13px] font-bold ${date === TODAY ? 'text-highlight' : 'text-muted'}`}>{date === TODAY ? 'Today' : dayName(date)}</span>
                <span className="text-[22px] font-extrabold tabular-nums">{dayNumber(date)}</span>
            </div>
            {ground ? (
                <>
                    <span className="truncate text-[12px] font-bold">{groundOf(ground).name}</span>
                    <span className="text-[12px] text-muted tabular-nums">{minutes} min</span>
                    <Stack split={split ?? []} minutes={(minutes ?? 5) - 5} faded={lapsed || state === 'completed'} />
                    <span className="text-[11px] font-bold text-muted">
                        {badge ??
                            {
                                lapsed: 'Lapsed · nothing carried',
                                completed: 'Played',
                                in_progress: 'Playing',
                                today: 'Today',
                                planned: 'Planned',
                                draft: 'Visit',
                                rest: '',
                            }[state]}
                    </span>
                </>
            ) : (
                <span className="m-auto text-[13px] text-muted">{state === 'draft' ? '+ Add a visit' : 'Rest'}</span>
            )}
        </button>
    );
}

function Board({ store }: { store: Store }) {
    const plan = store.plan!;
    const days = weekOf(plan.start);
    const [open, setOpen] = useState(days.includes(TODAY) ? TODAY : days[0]);
    const session = plan.sessions.find((candidate) => candidate.date === open);
    const state = dayState(session, open);

    return (
        <div className="flex flex-col gap-4">
            {store.offer === 'plan' && <PlanOffer store={store} />}
            {store.refusal && !store.offer && <Alert status="warning">{store.refusal}</Alert>}
            <div className="flex justify-end">
                <Button variant="secondary" onPress={() => store.createPlan()}>
                    <Plus className="size-4" />
                    New Weekly Plan
                </Button>
            </div>
            <div className="grid grid-cols-7 gap-2">
                {days.map((date) => {
                    const day = plan.sessions.find((candidate) => candidate.date === date);
                    return (
                        <Column
                            key={date}
                            date={date}
                            state={dayState(day, date)}
                            ground={day?.ground}
                            minutes={day?.minutes}
                            split={day?.split}
                            selected={date === open}
                            onPress={() => setOpen(date)}
                        />
                    );
                })}
            </div>
            <section className="rounded-[24px] bg-surface p-6">
                <p className="text-[13px] text-muted">{longDate(open)}</p>
                {session ? (
                    <WalkingOrder session={session} interactive={state === 'today' || state === 'planned'} store={store} muted={state === 'lapsed'} />
                ) : (
                    <h2 className="text-[22px] font-extrabold">Rest</h2>
                )}
            </section>
        </div>
    );
}

/** Session Items grouped by Facility, in the order the golfer walks them. */
function WalkingOrder({ session, interactive, store, muted }: { session: PlannedSession; interactive: boolean; store: Store; muted: boolean }) {
    const groups = new Map<Facility | 'warmup', Item[]>();
    session.items.forEach((item) => {
        const key = item.kind === 'warmup' ? 'warmup' : item.facility;
        groups.set(key, [...(groups.get(key) ?? []), item]);
    });
    return (
        <div className={`flex flex-col gap-5 ${muted ? 'opacity-50' : ''}`}>
            <h2 className="text-[22px] font-extrabold">
                {groundOf(session.ground).name} · {session.minutes} min
            </h2>
            {muted && <p>This session lapsed. Nothing carries over.</p>}
            <div className="grid gap-4 xl:grid-cols-2">
                {[...groups].map(([facility, items], index) => (
                    <div key={facility} className="flex flex-col gap-2">
                        <h3 className="text-[11px] font-extrabold tracking-widest text-muted uppercase">
                            {index + 1}. {facility === 'warmup' ? 'Warm-up' : FACILITY_NAME[facility]}
                        </h3>
                        {items.map((item) => (
                            <ItemRow
                                key={item.id}
                                item={item}
                                onSwap={interactive ? () => store.swap(session.id, item.id) : undefined}
                                levelNote={interactive ? 'Today; set at start' : undefined}
                            />
                        ))}
                    </div>
                ))}
            </div>
        </div>
    );
}

function CreateBoard({ store }: { store: Store }) {
    const days = weekOf(TODAY);
    const [editing, setEditing] = useState<string | null>(null);
    const { splits, notes } = splitWeek(store.draft);
    const visit = store.draft.find((candidate) => candidate.date === editing);

    return (
        <div className="flex flex-col gap-4">
            <div className="flex items-center justify-between gap-3">
                <p className="text-muted">
                    Tap a day to plan a visit · {store.draft.length} visits, {minutesOf(store.draft)} min
                </p>
                <Button variant="primary" isDisabled={!store.draft.length} onPress={() => store.createPlan()}>
                    Create Weekly Plan
                </Button>
            </div>
            <div className={`grid gap-4 ${editing ? 'xl:grid-cols-[1fr_380px]' : ''}`}>
                <div className="grid grid-cols-7 gap-2 self-start">
                    {days.map((date) => {
                        const index = store.draft.findIndex((candidate) => candidate.date === date);
                        const day = store.draft[index];
                        return (
                            <Column
                                key={date}
                                date={date}
                                state="draft"
                                ground={day?.ground}
                                minutes={day?.minutes}
                                split={splits[index]}
                                badge={day?.picked.length ? `Picked ${day.picked.map((category) => category.toUpperCase()).join('+')}` : 'Automatic'}
                                selected={date === editing}
                                onPress={() => {
                                    if (!day) store.setVisit(date, newVisit(date));
                                    setEditing(date);
                                }}
                            />
                        );
                    })}
                    {notes.map((note) => (
                        <p key={note} className="col-span-7 text-[13px] text-warning">
                            {note}
                        </p>
                    ))}
                </div>
                {editing && visit && (
                    <aside className="flex flex-col gap-5 self-start rounded-[24px] bg-surface p-6">
                        <div className="flex items-center justify-between">
                            <h2 className="text-[20px] font-extrabold">{longDate(editing)}</h2>
                            <Button isIconOnly size="sm" variant="tertiary" aria-label="Close" onPress={() => setEditing(null)}>
                                <Xmark className="size-4" />
                            </Button>
                        </div>
                        <VisitFields compact visit={visit} onChange={(next) => store.setVisit(editing, next)} />
                        <Button
                            variant="danger-soft"
                            onPress={() => {
                                store.setVisit(editing, null);
                                setEditing(null);
                            }}
                        >
                            Remove visit
                        </Button>
                    </aside>
                )}
            </div>
        </div>
    );
}

function PlanOffer({ store }: { store: Store }) {
    return (
        <Alert status="default" className="items-center">
            <Alert.Content>
                <Alert.Title>Round saved. Plan the next 7 days from it?</Alert.Title>
            </Alert.Content>
            <Button size="sm" variant="tertiary" onPress={store.dismissOffer}>
                Not now
            </Button>
            <Button size="sm" variant="primary" onPress={() => store.setScenario('none')}>
                Plan the week
            </Button>
        </Alert>
    );
}

/** The whole board as it would be after the rebuild, with each changed day's old split faded beside it. */
function RebuildPreview({ store }: { store: Store }) {
    const plan = store.plan!;
    const [after] = useState(() => rebuild(plan, TODAY));
    const days = weekOf(plan.start);

    return (
        <div className="flex flex-col gap-4">
            <div className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-3 rounded-[18px] bg-surface px-5 py-4">
                <div>
                    <p className="font-bold">
                        {store.refusal ? 'A Weekly Plan already covers this week.' : 'Round saved. Putting is now your weakest SG Category.'}
                    </p>
                    <p className="text-[13px] text-muted">This is the plan rebuilt from it. Only days not yet played change.</p>
                </div>
                <span className="flex gap-2">
                    <Button variant="tertiary" onPress={store.dismissOffer}>
                        Keep this plan
                    </Button>
                    <Button variant="primary" onPress={store.acceptRebuild}>
                        Rebuild unplayed sessions
                    </Button>
                </span>
            </div>
            <div className="grid grid-cols-7 gap-2">
                {days.map((date) => {
                    const before = plan.sessions.find((candidate) => candidate.date === date);
                    const next = after.sessions.find((candidate) => candidate.date === date);
                    if (!before || !next) return <Column key={date} date={date} state="rest" selected={false} onPress={() => {}} />;
                    const changes = next.rebuilt;
                    return (
                        <div key={date} className={`flex flex-col gap-2 rounded-[18px] bg-surface p-2.5 ${changes ? 'ring-2 ring-highlight' : 'opacity-60'}`}>
                            <div className="flex items-baseline justify-between">
                                <span className="text-[13px] font-bold text-muted">{dayName(date)}</span>
                                <span className="text-[22px] font-extrabold">{dayNumber(date)}</span>
                            </div>
                            <span className="text-[11px] font-bold text-muted">
                                {changes
                                    ? 'Changes'
                                    : { completed: 'Played: stays', lapsed: 'Lapsed: stays' }[dayState(before, date) as 'completed' | 'lapsed']}
                            </span>
                            <div className="flex h-[200px] gap-1.5">
                                {changes && <Stack split={before.split} minutes={before.minutes - 5} faded />}
                                <Stack split={next.split} minutes={next.minutes - 5} />
                            </div>
                            {changes && (
                                <div className="flex flex-wrap gap-1">
                                    {next.split.map(({ category }) => (
                                        <SgCategoryBadge key={category} category={category} />
                                    ))}
                                </div>
                            )}
                        </div>
                    );
                })}
            </div>
        </div>
    );
}
