/**
 * PROTOTYPE (#35). B: form, then week. Creating the plan is a form page: a row per day with a
 * Switch, the visit's fields inline, and the live 50/25/15/10 split beside it. The made plan is a
 * slim pill strip over the open day's Session Items, with the week's split always in view. A
 * lapsed day keeps its place, struck through. Saving a Round offers the plan as an Alert.
 */
import { Alert, Button, Label, Switch } from '@heroui/react';
import { useState } from 'react';
import { SgCategoryBadge } from '../../components/sg-category';
import { CATEGORY_NAME, dayName, dayNumber, dayState, groundOf, longDate, shortDate, splitWeek, targets, TODAY, weekOf, type Split } from './data';
import { CAT_BG, ItemRow, minutesOf, newVisit, SplitBar, VisitFields, type Store } from './shared';
import { sum } from './variant-a';

export function VariantB({ store }: { store: Store }) {
    const [creating, setCreating] = useState(false);
    const form = creating || !store.plan;

    return (
        <div className="flex flex-col gap-4">
            <OfferAlert store={store} onPlan={() => setCreating(true)} />
            {form ? (
                <PlanForm store={store} onCancel={store.plan ? () => setCreating(false) : undefined} onCreated={() => setCreating(false)} />
            ) : (
                <Week store={store} />
            )}
        </div>
    );
}

function OfferAlert({ store, onPlan }: { store: Store; onPlan: () => void }) {
    if (!store.offer) return null;
    const unplayed = store.plan?.sessions.filter((session) => session.status === 'planned' && session.date >= TODAY) ?? [];
    return (
        <Alert status="default" className="items-center">
            <Alert.Content>
                <Alert.Title>
                    {store.refusal ??
                        (store.offer === 'plan'
                            ? 'Round saved. Plan the next 7 days from it?'
                            : `Round saved. ${CATEGORY_NAME.put} is now your weakest. Rebuild the rest of this week?`)}
                </Alert.Title>
                {store.offer === 'rebuild' && (
                    <Alert.Description>
                        New Session Items for {unplayed.map((session) => dayName(session.date, 'long')).join(', ')}. Played and lapsed days don't change.
                    </Alert.Description>
                )}
            </Alert.Content>
            <div className="flex shrink-0 gap-2">
                <Button size="sm" variant="tertiary" onPress={store.dismissOffer}>
                    Not now
                </Button>
                <Button
                    size="sm"
                    variant="primary"
                    onPress={() => {
                        if (store.offer === 'plan') {
                            store.dismissOffer();
                            onPlan();
                        } else store.acceptRebuild();
                    }}
                >
                    {store.offer === 'plan' ? 'Plan the week' : 'Rebuild'}
                </Button>
            </div>
        </Alert>
    );
}

function PlanForm({ store, onCancel, onCreated }: { store: Store; onCancel?: () => void; onCreated: () => void }) {
    const days = weekOf(TODAY);
    const { splits, notes } = splitWeek(store.draft);
    const target = targets(store.draft);
    const planned = sum(splits.flat());

    return (
        <>
            <div className="sticky top-0 z-20 flex items-center justify-between gap-3 rounded-[18px] bg-surface px-4 py-3">
                <span className="text-muted">
                    {shortDate(days[0])} to {shortDate(days[6])} · <b className="text-foreground tabular-nums">{minutesOf(store.draft)}</b> min over{' '}
                    {store.draft.length} visits
                </span>
                <span className="flex gap-2">
                    {onCancel && (
                        <Button variant="tertiary" onPress={onCancel}>
                            Cancel
                        </Button>
                    )}
                    <Button variant="primary" isDisabled={!store.draft.length} onPress={() => store.createPlan() && onCreated()}>
                        Create Weekly Plan
                    </Button>
                </span>
            </div>
            <div className="grid items-start gap-4 lg:grid-cols-[1fr_340px]">
                <div className="flex flex-col gap-2">
                    {days.map((date) => {
                        const index = store.draft.findIndex((visit) => visit.date === date);
                        const visit = store.draft[index];
                        return (
                            <section key={date} className="flex flex-col gap-4 rounded-[24px] bg-surface p-5">
                                <div className="flex items-center justify-between gap-3">
                                    <span>
                                        <b className="text-[18px]">{date === TODAY ? 'Today' : dayName(date, 'long')}</b>
                                        <span className="text-muted"> {shortDate(date)}</span>
                                    </span>
                                    {visit && splits[index]?.length > 0 && <SplitBar split={splits[index]} className="h-7 w-56" />}
                                    <Switch isSelected={!!visit} onChange={(on) => store.setVisit(date, on ? newVisit(date) : null)}>
                                        <Switch.Control>
                                            <Switch.Thumb />
                                        </Switch.Control>
                                        <Label className="sr-only">Practising on {dayName(date, 'long')}</Label>
                                    </Switch>
                                </div>
                                {visit && <VisitFields visit={visit} onChange={(next) => store.setVisit(date, next)} />}
                            </section>
                        );
                    })}
                </div>
                <aside className="sticky top-20 flex flex-col gap-4 rounded-[24px] bg-surface p-6">
                    <h3 className="text-[13px] font-bold text-muted">How the week splits</h3>
                    {target.map(({ category, minutes }, index) => (
                        <Meter
                            key={category}
                            category={category}
                            share={[50, 25, 15, 10][index]}
                            planned={planned.find((part) => part.category === category)?.minutes ?? 0}
                            target={minutes}
                        />
                    ))}
                    {notes.map((note) => (
                        <Alert key={note} status="warning">
                            <Alert.Content>
                                <Alert.Description>{note}</Alert.Description>
                            </Alert.Content>
                        </Alert>
                    ))}
                </aside>
            </div>
        </>
    );
}

function Meter({ category, share, planned, target }: { category: Split['category']; share: number; planned: number; target: number }) {
    const width = target ? Math.min(100, (planned / target) * 100) : 0;
    return (
        <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between">
                <SgCategoryBadge category={category} long />
                <span className="text-[13px] tabular-nums">
                    <b>{planned}</b>
                    <span className="text-muted">
                        {' '}
                        / {target} min · {share}%
                    </span>
                </span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-surface-tertiary">
                <div className={`h-full rounded-full ${CAT_BG[category]}`} style={{ width: `${width}%` }} />
            </div>
        </div>
    );
}

function Week({ store }: { store: Store }) {
    const plan = store.plan!;
    const days = weekOf(plan.start);
    const [open, setOpen] = useState(days.includes(TODAY) ? TODAY : days[0]);
    const session = plan.sessions.find((candidate) => candidate.date === open);
    const state = dayState(session, open);
    const live = plan.sessions.filter((candidate) => dayState(candidate, candidate.date) !== 'lapsed');
    const planned = sum(live.flatMap((candidate) => candidate.split));

    return (
        <>
            {store.refusal && !store.offer && <Alert status="warning">{store.refusal}</Alert>}
            <div className="flex flex-wrap items-center gap-2">
                {days.map((date) => {
                    const day = plan.sessions.find((candidate) => candidate.date === date);
                    const dayStatus = dayState(day, date);
                    const selected = date === open;
                    return (
                        <button
                            key={date}
                            type="button"
                            onClick={() => setOpen(date)}
                            className={`flex items-center gap-2 rounded-full px-4 py-2 text-[14px] font-bold ${selected ? 'bg-highlight text-highlight-foreground' : day ? 'bg-surface' : 'text-muted'}`}
                        >
                            {dayName(date)} {dayNumber(date)}
                            {dayStatus === 'lapsed' && <span className="text-[12px] line-through opacity-70">{day!.minutes}m</span>}
                            {(dayStatus === 'planned' || dayStatus === 'today') && <span className="text-[12px] opacity-70">{day!.minutes}m</span>}
                            {dayStatus === 'completed' && <span className="text-[12px] opacity-70">✓</span>}
                        </button>
                    );
                })}
                <Button variant="secondary" className="ms-auto" onPress={() => store.createPlan()}>
                    New Weekly Plan
                </Button>
            </div>
            <div className="grid items-start gap-4 lg:grid-cols-[1fr_340px]">
                <section className="flex flex-col gap-4 rounded-[24px] bg-surface p-6">
                    <div className="flex items-start justify-between gap-3">
                        <div>
                            <p className="text-[13px] text-muted">{longDate(open)}</p>
                            <h2 className="text-[22px] font-extrabold">{session ? `${groundOf(session.ground).name} · ${session.minutes} min` : 'Rest'}</h2>
                        </div>
                        {state === 'lapsed' && <span className="rounded-[6px] bg-surface-tertiary px-2 py-1 text-[12px] font-bold text-muted">Lapsed</span>}
                        {state === 'completed' && <span className="rounded-[6px] bg-success-soft px-2 py-1 text-[12px] font-bold text-success">Played</span>}
                    </div>
                    {session && <SplitBar split={session.split} />}
                    {state === 'lapsed' && <p className="text-muted">Missed. It lapses, and nothing moves to another day.</p>}
                    {session && state !== 'lapsed' && (
                        <div className="flex flex-col gap-2">
                            {session.items.map((item) => (
                                <ItemRow
                                    key={item.id}
                                    item={item}
                                    onSwap={state === 'today' || state === 'planned' ? () => store.swap(session.id, item.id) : undefined}
                                />
                            ))}
                            {(state === 'today' || state === 'planned') && (
                                <p className="text-[13px] text-muted">Levels shown are today's. Each Game's Level is set again when the session starts.</p>
                            )}
                        </div>
                    )}
                </section>
                <aside className="flex flex-col gap-4 rounded-[24px] bg-surface p-6">
                    <h3 className="text-[13px] font-bold text-muted">The week so far</h3>
                    {targets(plan.sessions, plan.rank).map(({ category, minutes }, index) => (
                        <Meter
                            key={category}
                            category={category}
                            share={[50, 25, 15, 10][index]}
                            planned={planned.find((part) => part.category === category)?.minutes ?? 0}
                            target={minutes}
                        />
                    ))}
                    <p className="text-[12px] text-muted">Lapsed days drop out of the totals.</p>
                </aside>
            </div>
        </>
    );
}
