import { Plus, TrashBin } from '@gravity-ui/icons';
import type {
    FacilityData,
    PlanOfferData,
    PracticeGroundData,
    PracticePageData,
    SessionItemData,
    SessionSkipData,
    SgCategory,
    WeeklyPlanData,
    WeekShareData,
    WeekSplitData,
} from '@gtrack/types';
import { SG_CATEGORIES } from '@gtrack/design';
import { Alert, Button, buttonVariants, Label, Link, ListBox, NumberField, Select, ToggleButton, ToggleButtonGroup } from '@heroui/react';
import { Head, router, usePage } from '@inertiajs/react';
import { useEffect, useMemo, useState } from 'react';
import { LevelMeter } from '../../components/level-meter';
import { PlanOfferModal } from '../../components/plan-offer';
import { SgCategoryBadge, sgCategoryKey } from '../../components/sg-category';
import { SplitBar } from '../../components/split-bar';
import { longDate, WeekStrip, type StripDay } from '../../components/week-strip';
import type { ShellProps } from '../../layouts/app-shell';
import type { SharedProps } from '../../types';

/** In their fixed order. */
const CATEGORIES: SgCategory[] = ['off_the_tee', 'approach', 'short_game', 'putting'];

const LIT = 'bg-highlight text-highlight-foreground';
const SELECTED_SEGMENT = 'data-[selected=true]:bg-segment data-[selected=true]:text-segment-foreground';

const categoryName = (category: SgCategory) => SG_CATEGORIES.find(({ key }) => key === sgCategoryKey(category))!.name;

/**
 * Practice on the web: the Weekly Plan as a strip of seven days with one open, and beside it how
 * the week's time is shared across the SG Categories. Planning uses the same strip, each day's
 * visit edited under it. Sessions are started on the phone.
 */
export default function Practice({ page }: { page: PracticePageData }) {
    const { url, props } = usePage<SharedProps>();
    const creating = page.weekly_plan === null || new URLSearchParams(url.split('?')[1]).has('new');

    return (
        <div className="flex flex-col gap-4">
            <Head title="Practice" />
            {page.weekly_plan && !creating ? (
                <PlanView plan={page.weekly_plan} today={page.today} />
            ) : (
                <CreateView page={page} refusal={props.errors.weekly_plan} />
            )}
        </div>
    );
}

function PlanView({ plan, today }: { plan: WeeklyPlanData; today: string }) {
    const [open, setOpen] = useState(plan.days.some((day) => day.date === today) ? today : plan.starts_on);
    const day = plan.days.find((candidate) => candidate.date === open)!;
    const session = day.session;
    const playable = day.state === 'planned';
    const strip: StripDay[] = plan.days.map(({ date, state, session }) => ({ date, state, minutes: session?.minutes ?? null }));

    return (
        <>
            <p className="text-muted">
                Weekly Plan · {longDate(plan.starts_on)} to {longDate(plan.ends_on)}
            </p>
            <WeekStrip days={strip} today={today} open={open} onOpen={setOpen} />
            <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
                <section className="flex min-w-0 flex-col gap-4 rounded-[24px] bg-surface p-6">
                    <div>
                        <p className="text-[13px] text-muted">{longDate(open)}</p>
                        <h2 className="text-[22px] font-extrabold">{session ? session.practice_ground_name : 'Rest day'}</h2>
                    </div>
                    {!session && <p className="text-muted">Nothing planned. An Unplanned Session on your phone leaves the plan as it is.</p>}
                    {session && (
                        <>
                            <p className="text-[13px] text-muted">
                                {session.minutes} min
                                {session.picked_sg_categories && ` · picked ${session.picked_sg_categories.map(categoryName).join(' and ')}`}
                            </p>
                            <SplitBar split={session.categories} />
                            {day.state === 'lapsed' && (
                                <Alert status="default">
                                    <Alert.Indicator />
                                    <Alert.Content>
                                        <Alert.Title>This Practice Session lapsed</Alert.Title>
                                        <Alert.Description>Nothing carries over to the rest of the week.</Alert.Description>
                                    </Alert.Content>
                                </Alert>
                            )}
                            {(day.state === 'completed' || day.state === 'abandoned' || day.state === 'in_progress') && (
                                <Link
                                    href={`/practice-sessions/${session.id}`}
                                    className={buttonVariants({ variant: 'secondary', className: 'self-start no-underline hover:no-underline' })}
                                >
                                    See Practice Session
                                </Link>
                            )}
                            <ol className={`flex flex-col gap-2 ${day.state === 'lapsed' ? 'opacity-50' : ''}`}>
                                {session.items.map((item) => (
                                    <PlannedItem key={item.id} item={item} levelNote={playable ? 'Set when you start' : undefined} />
                                ))}
                            </ol>
                            {playable && (
                                <p className="text-[13px] text-muted">
                                    {open === today ? 'Start it on your phone at the Practice Ground.' : 'Start it on your phone on the day.'}
                                </p>
                            )}
                        </>
                    )}
                </section>
                <WeekTotals shares={plan.shares} skips={plan.skips} />
            </div>
        </>
    );
}

/** A planned Session Item. A Game's Level shows its Level today; the real one is set when the session starts. */
function PlannedItem({ item, levelNote }: { item: SessionItemData; levelNote?: string }) {
    if (item.kind === 'warm_up') {
        return (
            <li className="flex items-center justify-between rounded-[18px] bg-surface-secondary px-4 py-3 text-muted">
                <span>Warm-up</span>
                <span className="tabular-nums">{item.minutes} min</span>
            </li>
        );
    }
    return (
        <li className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-[18px] bg-surface-secondary px-4 py-3">
            {item.sg_category && <SgCategoryBadge category={sgCategoryKey(item.sg_category)} />}
            <span className="min-w-0 flex-1 basis-48">
                <span className="block truncate font-bold">{item.name}</span>
                <span className="text-[13px] text-muted">
                    {item.kind === 'drill' ? 'Drill' : 'Game'} · {item.facility_name} · {item.minutes} min
                </span>
                {item.focus && <span className="block text-[13px] text-muted">{item.focus}</span>}
            </span>
            {item.kind === 'game' &&
                (item.level !== null ? (
                    <span className="flex flex-col items-end gap-0.5">
                        <LevelMeter level={item.level} />
                        {levelNote && <span className="text-[11px] text-muted">{levelNote}</span>}
                    </span>
                ) : (
                    <span className="text-[13px] text-muted">No Levels</span>
                ))}
        </li>
    );
}

/**
 * The week's minutes for each SG Category against its share, weakest first, with the picked visits' minutes
 * apart. A skip is noted only for an SG Category that gets no time at all this week.
 */
function WeekTotals({ shares, skips, empty = 'Every visit has picked SG Categories.' }: { shares: WeekShareData[]; skips: SessionSkipData[]; empty?: string }) {
    const practised = (category: SgCategory) => shares.some((share) => share.sg_category === category && share.minutes + share.picked > 0);

    return (
        <aside className="flex flex-col gap-3 self-start rounded-[24px] bg-surface p-6">
            <h3 className="text-[13px] font-bold text-muted">This week, weakest first</h3>
            {shares.length === 0 && <p className="text-[13px] text-muted">{empty}</p>}
            {shares.map(({ sg_category, target, minutes, picked }) => (
                <div key={sg_category} className="flex items-center justify-between gap-3">
                    <SgCategoryBadge category={sgCategoryKey(sg_category)} long />
                    <span className="flex flex-col items-end tabular-nums">
                        {(target > 0 || minutes > 0) && (
                            <span>
                                <b className="text-[16px] font-extrabold">{minutes}</b>
                                <span className="text-muted">{target > 0 ? ` / ${target} min` : ' min'}</span>
                            </span>
                        )}
                        {picked > 0 && (
                            <span className="text-[12px] text-muted">
                                {target > 0 || minutes > 0 ? '+ ' : ''}
                                {picked} min picked
                            </span>
                        )}
                    </span>
                </div>
            ))}
            <p className="text-[12px] text-muted">Shared out 50/25/15/10 by SG Category rank. Minutes on picked SG Categories are counted apart.</p>
            {skips
                .filter((skip) => !practised(skip.sg_category))
                .map((skip) => (
                    <p key={skip.sg_category} className="rounded-[18px] border border-border p-3 text-[12px] text-muted">
                        {categoryName(skip.sg_category)} skipped: {skip.reason}.
                    </p>
                ))}
        </aside>
    );
}

type VisitDraft = { date: string; practice_ground_id: string; minutes: number; facility_ids: string[]; sg_categories: SgCategory[] };

/** The next 7 days from today. */
const weekFrom = (today: string) =>
    Array.from({ length: 7 }, (_, day) => {
        const date = new Date(`${today}T00:00`);
        date.setDate(date.getDate() + day);
        return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    });

function readCookie(name: string): string {
    return decodeURIComponent(document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`))?.[1] ?? '');
}

/** The server's split for the visits as they stand, refreshed as they change, with any field it refuses. */
function usePreview(visits: VisitDraft[]) {
    const [preview, setPreview] = useState<WeekSplitData | null>(null);
    const [errors, setErrors] = useState<Record<string, string>>({});
    const body = JSON.stringify({ visits });

    useEffect(() => {
        if (visits.length === 0) {
            setPreview(null);
            setErrors({});
            return;
        }
        const controller = new AbortController();
        const timer = setTimeout(() => {
            fetch('/practice/weekly-plans/preview', {
                method: 'POST',
                body,
                signal: controller.signal,
                headers: { Accept: 'application/json', 'Content-Type': 'application/json', 'X-XSRF-TOKEN': readCookie('XSRF-TOKEN') },
            })
                .then(async (response) => {
                    const json = await response.json();
                    if (response.ok) {
                        setPreview(json);
                        setErrors({});
                    } else if (response.status === 422) {
                        setErrors(Object.fromEntries(Object.entries(json.errors as Record<string, string[]>).map(([key, messages]) => [key, messages[0]])));
                    }
                })
                .catch(() => {});
        }, 250);
        return () => {
            clearTimeout(timer);
            controller.abort();
        };
    }, [body]);

    return { preview, errors };
}

function CreateView({ page, refusal }: { page: PracticePageData; refusal?: string }) {
    const days = weekFrom(page.today);
    const [open, setOpen] = useState(page.today);
    const [draft, setDraft] = useState<VisitDraft[]>([]);
    const [submitted, setSubmitted] = useState<Record<string, string>>({});
    const [pending, setPending] = useState(false);
    const [offerDismissed, setOfferDismissed] = useState(false);
    const { preview, errors: previewErrors } = usePreview(draft);
    const index = draft.findIndex((visit) => visit.date === open);
    const visit = draft[index];
    const errors = { ...previewErrors, ...submitted };
    const errorsFor = (at: number) =>
        Object.fromEntries(
            Object.entries(errors)
                .filter(([key]) => key.startsWith(`visits.${at}.`))
                .map(([key, message]) => [key.split('.')[2], message]),
        );
    const strip: StripDay[] = days.map((date) => {
        const planned = draft.find((candidate) => candidate.date === date);
        return { date, state: planned ? 'planned' : 'rest', minutes: planned?.minutes ?? null };
    });
    const rebuildOffer: PlanOfferData | null = useMemo(
        () =>
            refusal && page.weekly_plan && !offerDismissed
                ? { kind: 'rebuild', dates: page.weekly_plan.days.filter((day) => day.state === 'planned' && day.date >= page.today).map((day) => day.date) }
                : null,
        [refusal, page, offerDismissed],
    );

    const setVisit = (date: string, next: VisitDraft | null) => {
        setSubmitted({});
        setDraft((visits) => [...visits.filter((existing) => existing.date !== date), ...(next ? [next] : [])].sort((a, b) => a.date.localeCompare(b.date)));
    };
    const ground = (id: string) => page.practice_grounds.find((candidate) => candidate.id === id)!;
    const newVisit = (date: string): VisitDraft => {
        const first = page.practice_grounds[0];
        return { date, practice_ground_id: first.id, minutes: 60, facility_ids: first.facility_ids, sg_categories: [] };
    };
    const create = () =>
        router.post(
            '/practice/weekly-plans',
            { visits: draft },
            {
                onStart: () => setPending(true),
                onFinish: () => setPending(false),
                onError: (failed) => {
                    setSubmitted(failed);
                    setOfferDismissed(false);
                },
            },
        );

    if (page.practice_grounds.length === 0) {
        return (
            <Alert status="warning">
                <Alert.Indicator />
                <Alert.Content>
                    <Alert.Title>Add a Practice Ground first</Alert.Title>
                    <Alert.Description>Each planned visit is at one of your Practice Grounds, with the Facilities it has.</Alert.Description>
                    <Link
                        href="/practice-grounds/create"
                        className={buttonVariants({ size: 'sm', variant: 'secondary', className: 'mt-2 self-start no-underline hover:no-underline' })}
                    >
                        Add a Practice Ground
                    </Link>
                </Alert.Content>
            </Alert>
        );
    }

    return (
        <>
            <div className="flex flex-wrap items-center justify-between gap-4">
                <p className="text-muted">
                    Plan the next 7 days · {draft.length} {draft.length === 1 ? 'visit' : 'visits'}, {draft.reduce((sum, planned) => sum + planned.minutes, 0)}{' '}
                    min
                </p>
                <Button isDisabled={draft.length === 0} isPending={pending} onPress={create}>
                    Create Weekly Plan
                </Button>
            </div>
            <WeekStrip days={strip} today={page.today} open={open} onOpen={setOpen} />
            <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
                <section className="flex min-w-0 flex-col gap-5 rounded-[24px] bg-surface p-6">
                    <h2 className="text-[22px] font-extrabold">{longDate(open)}</h2>
                    {visit ? (
                        <>
                            <VisitFields
                                visit={visit}
                                grounds={page.practice_grounds}
                                facilities={page.facilities}
                                unavailable={preview?.unavailable[index] ?? []}
                                errors={errorsFor(index)}
                                onChange={(next) => setVisit(open, next)}
                                ground={ground(visit.practice_ground_id)}
                            />
                            <div className="flex flex-col gap-2">
                                <span className="text-[13px] font-bold text-muted">This visit gets</span>
                                {preview?.visits[index] ? <SplitBar split={preview.visits[index]} /> : <span className="text-muted">Working it out…</span>}
                            </div>
                            <Button variant="danger-soft" className="self-start" onPress={() => setVisit(open, null)}>
                                <TrashBin className="size-4" />
                                Remove visit
                            </Button>
                        </>
                    ) : (
                        <div className="flex flex-col items-start gap-3">
                            <p className="text-muted">No visit planned: a Rest day.</p>
                            <Button variant="secondary" onPress={() => setVisit(open, newVisit(open))}>
                                <Plus className="size-4" />
                                Add a visit
                            </Button>
                        </div>
                    )}
                </section>
                <WeekTotals
                    shares={preview?.shares ?? []}
                    empty={draft.length === 0 ? 'Add a visit to see how the week is shared out.' : preview ? undefined : 'Working it out…'}
                    skips={preview?.skips ?? []}
                />
            </div>
            <PlanOfferModal offer={rebuildOffer} refusal={refusal} onDismiss={() => setOfferDismissed(true)} />
        </>
    );
}

/** A planned visit's setup: Practice Ground, minutes, the Facilities on hand and, optionally, one or two picked SG Categories. */
function VisitFields({
    visit,
    ground,
    grounds,
    facilities,
    unavailable,
    errors,
    onChange,
}: {
    visit: VisitDraft;
    ground: PracticeGroundData;
    grounds: PracticeGroundData[];
    facilities: FacilityData[];
    unavailable: { sg_category: SgCategory; reason: string }[];
    errors: Record<string, string>;
    onChange: (visit: VisitDraft) => void;
}) {
    const reason = (category: SgCategory) => unavailable.find((skip) => skip.sg_category === category)?.reason;

    return (
        <div className="grid gap-5 md:grid-cols-2">
            <Select
                value={visit.practice_ground_id}
                isInvalid={'practice_ground_id' in errors}
                onChange={(key) => {
                    if (key === null) return;
                    const next = grounds.find((candidate) => candidate.id === key)!;
                    onChange({ ...visit, practice_ground_id: next.id, facility_ids: next.facility_ids, sg_categories: [] });
                }}
            >
                <Label>Practice Ground</Label>
                <Select.Trigger>
                    <Select.Value />
                    <Select.Indicator />
                </Select.Trigger>
                <Select.Popover>
                    <ListBox>
                        {grounds.map((option) => (
                            <ListBox.Item key={option.id} id={option.id} textValue={option.name}>
                                {option.name}
                            </ListBox.Item>
                        ))}
                    </ListBox>
                </Select.Popover>
                {errors.practice_ground_id && <span className="text-[13px] text-danger">{errors.practice_ground_id}</span>}
            </Select>
            <NumberField
                step={5}
                minValue={20}
                maxValue={120}
                value={visit.minutes}
                isInvalid={'minutes' in errors}
                onChange={(minutes) => !Number.isNaN(minutes) && onChange({ ...visit, minutes })}
            >
                <Label>Minutes</Label>
                <NumberField.Group>
                    <NumberField.DecrementButton />
                    <NumberField.Input className="tabular-nums" />
                    <NumberField.IncrementButton />
                </NumberField.Group>
                {errors.minutes && <span className="text-[13px] text-danger">{errors.minutes}</span>}
            </NumberField>
            <div className="flex flex-col gap-2">
                <span className="text-sm font-medium">Facilities on this visit</span>
                <div className="flex flex-wrap gap-2">
                    {facilities
                        .filter((facility) => ground.facility_ids.includes(facility.id))
                        .map((facility) => {
                            const on = visit.facility_ids.includes(facility.id);
                            return (
                                <button
                                    key={facility.id}
                                    type="button"
                                    aria-pressed={on}
                                    onClick={() =>
                                        onChange({
                                            ...visit,
                                            facility_ids: on ? visit.facility_ids.filter((id) => id !== facility.id) : [...visit.facility_ids, facility.id],
                                        })
                                    }
                                    className={`h-11 rounded-[12px] px-4 font-bold ${on ? LIT : 'bg-surface-secondary text-muted'}`}
                                >
                                    {facility.name}
                                </button>
                            );
                        })}
                </div>
                {errors.facility_ids && <span className="text-[13px] text-danger">{errors.facility_ids}</span>}
            </div>
            <div className="flex flex-col gap-2">
                <span className="text-sm font-medium">SG Categories</span>
                <ToggleButtonGroup
                    aria-label="SG Categories"
                    selectionMode="multiple"
                    className="w-max max-w-full flex-wrap rounded-[14px] bg-surface-secondary p-1"
                    selectedKeys={visit.sg_categories}
                    onSelectionChange={(keys) => {
                        const picked = CATEGORIES.filter((category) => [...keys].includes(category));
                        // Two at most: a third pick replaces the earlier ones.
                        const added = picked.filter((category) => !visit.sg_categories.includes(category));
                        onChange({ ...visit, sg_categories: picked.length > 2 ? [visit.sg_categories[1], ...added] : picked });
                    }}
                >
                    {CATEGORIES.map((category) => (
                        <ToggleButton
                            key={category}
                            id={category}
                            isDisabled={reason(category) !== undefined && !visit.sg_categories.includes(category)}
                            className={SELECTED_SEGMENT}
                        >
                            {SG_CATEGORIES.find(({ key }) => key === sgCategoryKey(category))!.code}
                        </ToggleButton>
                    ))}
                </ToggleButtonGroup>
                <span className="text-[13px] text-muted">
                    {visit.sg_categories.length === 0
                        ? 'Automatic: this visit takes its share of the week.'
                        : visit.sg_categories.length === 1
                          ? `All the time after the warm-up on ${categoryName(visit.sg_categories[0])}.`
                          : 'Split 2:1 towards the weaker.'}
                </span>
                {unavailable.map((skip) => (
                    <span key={skip.sg_category} className="text-[13px] text-muted">
                        {categoryName(skip.sg_category)}: {skip.reason}.
                    </span>
                ))}
                {errors.sg_categories && <span className="text-[13px] text-danger">{errors.sg_categories}</span>}
            </div>
        </div>
    );
}

Practice.layout = { title: 'Practice', action: { label: 'New Weekly Plan', href: '/practice?new' } } satisfies ShellProps;
