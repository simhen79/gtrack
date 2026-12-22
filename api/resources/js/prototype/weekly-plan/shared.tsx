/**
 * PROTOTYPE (#35), not for main. The in-memory store every variant drives, and the small pieces
 * they share (a split bar, a Session Item row, a visit's fields). Layout stays in the variants.
 */
import { ArrowsRotateRight } from '@gravity-ui/icons';
import { Button, Checkbox, CheckboxGroup, Label, ListBox, NumberField, Select, ToggleButton, ToggleButtonGroup } from '@heroui/react';
import { useState } from 'react';
import { LevelMeter } from '../../components/level-meter';
import { SgCategoryBadge, type SgCategoryKey } from '../../components/sg-category';
import {
    addDays,
    ALLOWS,
    CATEGORY_NAME,
    FACILITY_NAME,
    facilityList,
    generate,
    GROUNDS,
    groundOf,
    rebuild,
    RANK,
    sampleActivePlan,
    sampleDraft,
    swapFor,
    TODAY,
    type Facility,
    type Item,
    type Plan,
    type Split,
    type Visit,
} from './data';

export type Scenario = 'none' | 'active';
export type Offer = null | 'plan' | 'rebuild';

export function useStore() {
    const [scenario, setScenarioState] = useState<Scenario>('active');
    const [plan, setPlan] = useState<Plan | null>(sampleActivePlan);
    const [draft, setDraft] = useState<Visit[]>(sampleDraft);
    const [offer, setOffer] = useState<Offer>(null);
    const [refusal, setRefusal] = useState<string | null>(null);

    const overlaps = (current: Plan | null) => current !== null && addDays(current.start, 6) >= TODAY;

    return {
        scenario,
        plan,
        draft,
        offer,
        refusal,
        setScenario(next: Scenario) {
            setScenarioState(next);
            setPlan(next === 'active' ? sampleActivePlan() : null);
            setDraft(sampleDraft());
            setOffer(null);
            setRefusal(null);
        },
        /** Stands in for Save Round on the Round page. */
        saveRound() {
            setOffer(overlaps(plan) ? 'rebuild' : 'plan');
        },
        dismissOffer() {
            setOffer(null);
            setRefusal(null);
        },
        acceptRebuild() {
            if (plan) setPlan(rebuild(plan, TODAY));
            setOffer(null);
            setRefusal(null);
        },
        setVisit(date: string, visit: Visit | null) {
            setDraft((visits) => {
                const others = visits.filter((existing) => existing.date !== date);
                return visit ? [...others, visit].sort((a, b) => a.date.localeCompare(b.date)) : others;
            });
        },
        /** Refused while a plan covers any of the next 7 days; a rebuild is offered instead. */
        createPlan() {
            if (overlaps(plan)) {
                setRefusal(`Your Weekly Plan runs until ${addDays(plan!.start, 6)}, so a new one would overlap it. Rebuild its unplayed sessions instead?`);
                setOffer('rebuild');
                return false;
            }
            setPlan(generate(TODAY, draft, RANK));
            setScenarioState('active');
            setOffer(null);
            return true;
        },
        swap(sessionId: string, itemId: string) {
            setPlan(
                (current) =>
                    current && {
                        ...current,
                        sessions: current.sessions.map((session) => {
                            if (session.id !== sessionId) return session;
                            const taken = session.items.flatMap((item) => (item.kind === 'game' ? [item.name] : []));
                            return {
                                ...session,
                                items: session.items.map((item) =>
                                    item.id === itemId && item.kind === 'game' ? (swapFor(item, session.facilities, taken) ?? item) : item,
                                ),
                            };
                        }),
                    },
            );
        },
        start(sessionId: string) {
            setPlan(
                (current) =>
                    current && {
                        ...current,
                        sessions: current.sessions.map((session) => (session.id === sessionId ? { ...session, status: 'in_progress' } : session)),
                    },
            );
        },
    };
}

export type Store = ReturnType<typeof useStore>;

export const SELECTED_SEGMENT = 'data-[selected=true]:bg-segment data-[selected=true]:text-segment-foreground';

export const CAT_BG: Record<SgCategoryKey, string> = { ott: 'bg-cat-ott', app: 'bg-cat-app', shg: 'bg-cat-shg', put: 'bg-cat-put' };

/** The SG Category split as one bar, each part labelled with its code and minutes. */
export function SplitBar({ split, className = 'h-9' }: { split: Split[]; className?: string }) {
    const total = split.reduce((sum, part) => sum + part.minutes, 0);
    return (
        <div className={`flex gap-1 overflow-hidden rounded-[10px] ${className}`}>
            {split.map(({ category, minutes }) => (
                <div
                    key={category}
                    style={{ flexGrow: minutes / total }}
                    className={`flex min-w-0 items-center justify-between gap-2 rounded-[6px] px-2.5 text-[12px] font-extrabold text-cat-foreground ${CAT_BG[category]}`}
                >
                    <span>{category.toUpperCase()}</span>
                    <span className="tabular-nums">{minutes}m</span>
                </div>
            ))}
        </div>
    );
}

/** One Session Item. A Game's Level is today's Proficiency; `levelNote` says when it's set. */
export function ItemRow({ item, onSwap, levelNote }: { item: Item; onSwap?: () => void; levelNote?: string }) {
    if (item.kind === 'warmup') {
        return (
            <div className="flex items-center justify-between rounded-[18px] bg-surface-secondary px-4 py-3 text-muted">
                <span>Warm-up</span>
                <span className="tabular-nums">{item.minutes} min</span>
            </div>
        );
    }
    return (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-[18px] bg-surface-secondary px-4 py-3">
            <SgCategoryBadge category={item.category} />
            <span className="min-w-[14rem] flex-1">
                <span className="block font-bold">{item.name}</span>
                <span className="text-[13px] text-muted">
                    {item.kind === 'drill' ? 'Drill' : 'Game'} · {FACILITY_NAME[item.facility]} · {item.minutes} min
                </span>
            </span>
            {item.kind === 'game' &&
                (item.level ? (
                    <span className="flex flex-col items-end gap-0.5">
                        <LevelMeter level={item.level} />
                        {levelNote && <span className="text-[11px] text-muted">{levelNote}</span>}
                    </span>
                ) : (
                    <span className="text-[13px] text-muted">No Levels</span>
                ))}
            {onSwap && item.kind === 'game' && (
                <Button size="sm" variant="tertiary" onPress={onSwap}>
                    <ArrowsRotateRight className="size-4" />
                    Swap
                </Button>
            )}
        </div>
    );
}

/** A planned visit's setup: Practice Ground, minutes, Facilities and an optional SG Category pick. */
export function VisitFields({ visit, onChange, compact = false }: { visit: Visit; onChange: (visit: Visit) => void; compact?: boolean }) {
    const ground = groundOf(visit.ground);
    const reason = (category: SgCategoryKey) =>
        ALLOWS[category].some((facility) => visit.facilities.includes(facility)) ? null : `Needs ${facilityList(ALLOWS[category])}`;

    return (
        <div className={compact ? 'flex flex-col gap-4' : 'grid gap-5 md:grid-cols-2'}>
            <Select
                value={visit.ground}
                onChange={(key) => {
                    if (key === null) return;
                    const next = groundOf(String(key));
                    onChange({ ...visit, ground: next.id, facilities: next.facilities, picked: [] });
                }}
            >
                <Label>Practice Ground</Label>
                <Select.Trigger>
                    <Select.Value />
                    <Select.Indicator />
                </Select.Trigger>
                <Select.Popover>
                    <ListBox>
                        {GROUNDS.map((option) => (
                            <ListBox.Item key={option.id} id={option.id} textValue={option.name}>
                                {option.name}
                            </ListBox.Item>
                        ))}
                    </ListBox>
                </Select.Popover>
            </Select>
            <NumberField
                step={5}
                minValue={15}
                maxValue={240}
                value={visit.minutes}
                onChange={(minutes) => !Number.isNaN(minutes) && onChange({ ...visit, minutes })}
            >
                <Label>Minutes</Label>
                <NumberField.Group>
                    <NumberField.Input className="tabular-nums" />
                </NumberField.Group>
            </NumberField>
            <CheckboxGroup
                value={visit.facilities}
                onChange={(facilities) =>
                    onChange({
                        ...visit,
                        facilities: facilities as Facility[],
                        picked: visit.picked.filter((category) => ALLOWS[category].some((f) => facilities.includes(f))),
                    })
                }
                className="flex flex-col gap-2"
            >
                <Label>Facilities on this visit</Label>
                {ground.facilities.map((facility) => (
                    <Checkbox key={facility} value={facility}>
                        <Checkbox.Content>
                            <Checkbox.Control>
                                <Checkbox.Indicator />
                            </Checkbox.Control>
                            <Label>{FACILITY_NAME[facility]}</Label>
                        </Checkbox.Content>
                    </Checkbox>
                ))}
            </CheckboxGroup>
            <div className="flex flex-col gap-2">
                <span className="text-sm font-medium">SG Categories</span>
                <ToggleButtonGroup
                    aria-label="SG Categories"
                    selectionMode="multiple"
                    className="flex-wrap rounded-[14px] bg-surface-secondary p-1"
                    selectedKeys={visit.picked}
                    onSelectionChange={(keys) => {
                        const picked = [...keys] as SgCategoryKey[];
                        // Two at most: a third pick replaces the oldest.
                        onChange({ ...visit, picked: picked.length > 2 ? picked.slice(-2) : picked });
                    }}
                >
                    {(['ott', 'app', 'shg', 'put'] as const).map((category) => (
                        <ToggleButton key={category} id={category} isDisabled={reason(category) !== null} className={SELECTED_SEGMENT}>
                            {category.toUpperCase()}
                        </ToggleButton>
                    ))}
                </ToggleButtonGroup>
                <span className="text-[13px] text-muted">
                    {visit.picked.length === 0
                        ? 'Automatic: this visit takes its share of the week.'
                        : visit.picked.length === 1
                          ? `All ${visit.minutes - 5} min on ${CATEGORY_NAME[visit.picked[0]]}.`
                          : 'Split 2:1 towards the weaker.'}
                    {(['ott', 'app', 'shg', 'put'] as const)
                        .filter((category) => reason(category))
                        .map((category) => ` ${category.toUpperCase()}: ${reason(category)}.`)
                        .join('')}
                </span>
            </div>
        </div>
    );
}

export const newVisit = (date: string): Visit => ({ date, ground: 'riverside', minutes: 60, facilities: groundOf('riverside').facilities, picked: [] });

export const minutesOf = (visits: Visit[]) => visits.reduce((sum, visit) => sum + visit.minutes, 0);
