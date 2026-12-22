/**
 * PROTOTYPE (#35). A: strip and day, core-flows Layout C as drawn. The WeekStrip on top, one day
 * open below it; the same strip builds the plan, each day's visit edited in place. A lapsed day
 * looks like a Rest day, as the WeekStrip spec says. Saving a Round offers the plan in a Modal.
 */
import { Plus, TrashBin } from '@gravity-ui/icons';
import { Alert, Button, Modal } from '@heroui/react';
import { useState } from 'react';
import { SgCategoryBadge } from '../../components/sg-category';
import {
    CATEGORY_NAME,
    dayName,
    dayNumber,
    dayState,
    FACILITY_NAME,
    groundOf,
    longDate,
    shortDate,
    splitWeek,
    targets,
    TODAY,
    weekOf,
    type DayState,
    type Split,
    type Visit,
} from './data';
import { ItemRow, minutesOf, newVisit, SplitBar, VisitFields, type Store } from './shared';

export function VariantA({ store }: { store: Store }) {
    return (
        <div className="flex flex-col gap-4">
            {store.plan ? <PlanView store={store} /> : <CreateView store={store} />}
            <OfferModal store={store} />
        </div>
    );
}

function Tile({
    date,
    state,
    minutes,
    selected,
    onPress,
}: {
    date: string;
    state: DayState | 'draft';
    minutes: number | null;
    selected: boolean;
    onPress: () => void;
}) {
    const filled = state === 'planned' || state === 'today' || state === 'completed' || state === 'in_progress' || state === 'draft';
    const look = selected ? 'bg-highlight text-highlight-foreground' : filled ? 'bg-surface-tertiary' : 'border border-border';
    const foot = {
        rest: 'Rest',
        lapsed: 'Lapsed',
        planned: `${minutes} min`,
        today: `${minutes} min`,
        draft: `${minutes} min`,
        completed: 'Played',
        in_progress: 'Playing',
    }[state];
    return (
        <button type="button" onClick={onPress} className={`flex h-[86px] flex-col items-center justify-center gap-0.5 rounded-[18px] ${look}`}>
            <span className="text-[12px] font-bold opacity-75">{date === TODAY ? 'Today' : dayName(date)}</span>
            <span className="text-[26px] leading-none font-extrabold tabular-nums">{dayNumber(date)}</span>
            <span className={`text-[12px] font-bold ${state === 'lapsed' || state === 'rest' ? 'opacity-60' : ''}`}>{foot}</span>
        </button>
    );
}

function PlanView({ store }: { store: Store }) {
    const plan = store.plan!;
    const days = weekOf(plan.start);
    const [open, setOpen] = useState(days.includes(TODAY) ? TODAY : days[0]);
    const session = plan.sessions.find((candidate) => candidate.date === open);
    const state = dayState(session, open);
    const totals = sum(plan.sessions.filter((candidate) => dayState(candidate, candidate.date) !== 'lapsed').flatMap((candidate) => candidate.split));

    return (
        <>
            <div className="flex items-center justify-between">
                <p className="text-muted">
                    Weekly Plan · {shortDate(days[0])} to {shortDate(days[6])}
                </p>
                <Button variant="secondary" onPress={() => store.createPlan()}>
                    <Plus className="size-4" />
                    New Weekly Plan
                </Button>
            </div>
            {store.refusal && !store.offer && <Alert status="warning">{store.refusal}</Alert>}
            <div className="grid grid-cols-7 gap-2 rounded-[24px] bg-surface p-3">
                {days.map((date) => {
                    const day = plan.sessions.find((candidate) => candidate.date === date);
                    return (
                        <Tile
                            key={date}
                            date={date}
                            state={dayState(day, date)}
                            minutes={day?.minutes ?? null}
                            selected={date === open}
                            onPress={() => setOpen(date)}
                        />
                    );
                })}
            </div>
            <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
                <section className="flex flex-col gap-4 rounded-[24px] bg-surface p-6">
                    <div>
                        <p className="text-[13px] text-muted">{longDate(open)}</p>
                        <h2 className="text-[22px] font-extrabold">{session ? groundOf(session.ground).name : 'Rest day'}</h2>
                    </div>
                    {!session && <p className="text-muted">Nothing planned. An Unplanned Session on the phone leaves the plan as it is.</p>}
                    {session && (
                        <>
                            <p className="text-[13px] text-muted">
                                {session.minutes} min · {session.facilities.map((facility) => FACILITY_NAME[facility]).join(', ')}
                                {session.picked.length > 0 && ` · picked ${session.picked.map((category) => category.toUpperCase()).join(' and ')}`}
                            </p>
                            <SplitBar split={session.split} />
                            {state === 'lapsed' && (
                                <p className="rounded-[18px] bg-surface-secondary p-4 text-muted">
                                    This session lapsed. Nothing carries over to the rest of the week.
                                </p>
                            )}
                            {state === 'completed' && <p className="text-muted">Played. Its scores are in Practice Sessions.</p>}
                            <div className={`flex flex-col gap-2 ${state === 'lapsed' ? 'opacity-50' : ''}`}>
                                {session.items.map((item) => (
                                    <ItemRow
                                        key={item.id}
                                        item={item}
                                        onSwap={state === 'today' || state === 'planned' ? () => store.swap(session.id, item.id) : undefined}
                                        levelNote={state === 'today' || state === 'planned' ? 'Set when you start' : undefined}
                                    />
                                ))}
                            </div>
                            {(state === 'today' || state === 'planned') && (
                                <p className="text-[13px] text-muted">Start it on your phone at the Practice Ground.</p>
                            )}
                        </>
                    )}
                </section>
                <WeekTotals totals={totals} target={targets(plan.sessions, plan.rank)} notes={plan.notes} />
            </div>
        </>
    );
}

function CreateView({ store }: { store: Store }) {
    const days = weekOf(TODAY);
    const [open, setOpen] = useState(TODAY);
    const visit = store.draft.find((candidate) => candidate.date === open);
    const { splits, notes } = splitWeek(store.draft);
    const splitOf = (date: string) => splits[store.draft.findIndex((candidate) => candidate.date === date)];

    return (
        <>
            <div className="flex items-center justify-between gap-4">
                <p className="text-muted">
                    Plan the next 7 days · {store.draft.length} visits, {minutesOf(store.draft)} min
                </p>
                <Button variant="primary" isDisabled={store.draft.length === 0} onPress={() => store.createPlan()}>
                    Create Weekly Plan
                </Button>
            </div>
            <div className="grid grid-cols-7 gap-2 rounded-[24px] bg-surface p-3">
                {days.map((date) => {
                    const day = store.draft.find((candidate) => candidate.date === date);
                    return (
                        <Tile
                            key={date}
                            date={date}
                            state={day ? 'draft' : 'rest'}
                            minutes={day?.minutes ?? null}
                            selected={date === open}
                            onPress={() => setOpen(date)}
                        />
                    );
                })}
            </div>
            <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
                <section className="flex flex-col gap-5 rounded-[24px] bg-surface p-6">
                    <h2 className="text-[22px] font-extrabold">{longDate(open)}</h2>
                    {visit ? (
                        <>
                            <VisitFields visit={visit} onChange={(next: Visit) => store.setVisit(open, next)} />
                            <div className="flex flex-col gap-2">
                                <span className="text-[13px] font-bold text-muted">This visit gets</span>
                                {splitOf(open)?.length ? <SplitBar split={splitOf(open)} /> : <span className="text-muted">Nothing: no SG Category fits.</span>}
                            </div>
                            <Button variant="danger-soft" className="self-start" onPress={() => store.setVisit(open, null)}>
                                <TrashBin className="size-4" />
                                Remove visit
                            </Button>
                        </>
                    ) : (
                        <div className="flex flex-col items-start gap-3">
                            <p className="text-muted">No visit planned.</p>
                            <Button variant="secondary" onPress={() => store.setVisit(open, newVisit(open))}>
                                <Plus className="size-4" />
                                Add a visit
                            </Button>
                        </div>
                    )}
                </section>
                <WeekTotals totals={sum(splits.flat())} target={targets(store.draft)} notes={notes} />
            </div>
        </>
    );
}

function WeekTotals({ totals, target, notes }: { totals: Split[]; target: Split[]; notes: string[] }) {
    return (
        <aside className="flex flex-col gap-3 self-start rounded-[24px] bg-surface p-6">
            <h3 className="text-[13px] font-bold text-muted">This week</h3>
            {target.map(({ category, minutes }) => (
                <div key={category} className="flex items-center justify-between gap-3">
                    <SgCategoryBadge category={category} long />
                    <span className="tabular-nums">
                        <b className="text-[16px] font-extrabold">{totals.find((part) => part.category === category)?.minutes ?? 0}</b>
                        <span className="text-muted"> / {minutes} min</span>
                    </span>
                </div>
            ))}
            <p className="text-[12px] text-muted">Shared out 50/25/15/10, weakest first. Picked visits sit outside the shares.</p>
            {notes.map((note) => (
                <p key={note} className="text-[12px] text-warning">
                    {note}
                </p>
            ))}
        </aside>
    );
}

function OfferModal({ store }: { store: Store }) {
    const unplayed = store.plan?.sessions.filter((session) => session.status === 'planned' && session.date >= TODAY) ?? [];
    return (
        <Modal>
            <Modal.Backdrop isOpen={store.offer !== null} onOpenChange={(open) => !open && store.dismissOffer()}>
                <Modal.Container>
                    <Modal.Dialog className="sm:max-w-[460px]">
                        <Modal.Header>
                            <Modal.Heading>{store.refusal ? 'You already have a Weekly Plan' : 'Round saved'}</Modal.Heading>
                        </Modal.Header>
                        <Modal.Body className="flex flex-col gap-3">
                            {store.offer === 'plan' && <p>Your weakest SG Category is now {CATEGORY_NAME.put}. Plan the next 7 days from this Round?</p>}
                            {store.offer === 'rebuild' && (
                                <>
                                    <p>
                                        {store.refusal ?? `Your weakest SG Category is now ${CATEGORY_NAME.put}. Rebuild the rest of this week's plan from it?`}
                                    </p>
                                    <p className="text-[13px] text-muted">
                                        Rebuilds {unplayed.map((session) => `${dayName(session.date, 'long')}`).join(', ')}. Played and lapsed days stay as they
                                        are.
                                    </p>
                                </>
                            )}
                        </Modal.Body>
                        <Modal.Footer>
                            <Button variant="tertiary" onPress={store.dismissOffer}>
                                Not now
                            </Button>
                            {store.offer === 'plan' ? (
                                <Button variant="primary" onPress={() => store.setScenario('none')}>
                                    Plan the week
                                </Button>
                            ) : (
                                <Button variant="primary" onPress={store.acceptRebuild}>
                                    Rebuild unplayed sessions
                                </Button>
                            )}
                        </Modal.Footer>
                    </Modal.Dialog>
                </Modal.Container>
            </Modal.Backdrop>
        </Modal>
    );
}

export function sum(parts: Split[]): Split[] {
    const totals = new Map<Split['category'], number>();
    parts.forEach(({ category, minutes }) => totals.set(category, (totals.get(category) ?? 0) + minutes));
    return [...totals].map(([category, minutes]) => ({ category, minutes }));
}
