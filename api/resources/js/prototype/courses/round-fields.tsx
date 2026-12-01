/**
 * PROTOTYPE ONLY (#64). Round entry's Course and Tees fields, one pair per variant, mounted in place
 * of the real ones on /rounds/create?variant=A|B|C. The Round still saves the course's name as its
 * course_name, so saving works against the real server.
 */
import {
    Button,
    ComboBox,
    Description,
    FieldError,
    Input,
    Label,
    ListBox,
    NumberField,
    Sheet,
    TextField,
    ToggleButton,
    ToggleButtonGroup,
} from '@heroui/react';
import type { CourseData } from '@gtrack/types';
import { useState } from 'react';
import { useMediaQuery } from '../../lib/media';
import { matches, teeLabel, useCourses, type Course, type CoursesModel, type Tee, type Variant } from './model';

/** The slice of Round entry's form these fields read and write. */
export type CourseForm = {
    data: { course_name: string; tees: string; holes: 9 | 18; par: string };
    setData: (key: string, value: unknown) => void;
    errors: Partial<Record<string, string>>;
    courses: CourseData[];
};

const ADD = '__add';
const OTHER_TEES = '__other';

type Item = { id: string; name: string; detail?: string; add?: boolean };

export function PrototypeCourseField({ form, variant }: { form: CourseForm; variant: Variant }) {
    const model = useCourses(variant, form.courses);
    const [adding, setAdding] = useState<string | null>(null);
    const typed = form.data.course_name;
    const picked = model.find(typed);
    const exact = model.pickable.some((c) => c.name.toLowerCase() === typed.trim().toLowerCase());

    const pick = (c: Course) => {
        form.setData('course_name', c.name);
        // B and C: a course with one tee fills it in.
        if (variant !== 'A' && c.tees.length === 1) fillTee(form, c.tees[0]);
    };

    // C searches a long list, so nothing shows until two letters are typed.
    const big = variant === 'C' || variant === 'D';
    const searching = !big || typed.trim().length >= 2;
    const found = searching ? model.pickable.filter((c) => matches(c, typed)).sort((a, b) => b.rounds - a.rounds) : [];
    const items: Item[] = found.slice(0, 8).map((c) => ({
        id: c.id,
        name: c.name,
        detail:
            variant === 'A'
                ? `${c.rounds} Rounds`
                : [c.area, c.tees.length ? `${c.tees.length} tees` : null, c.status !== 'listed' ? 'not checked yet' : null].filter(Boolean).join(' · '),
    }));
    if ((variant === 'A' || variant === 'B') && typed.trim() !== '' && !exact) {
        items.push({ id: ADD, name: typed.trim(), add: true, detail: variant === 'A' ? 'Everyone can pick it from then on' : 'With its tees, holes and par' });
    }

    const description = (() => {
        if (picked?.addedBy === 'you' && picked.status === 'listed') return 'You added this course. Everyone can pick it now.';
        if (picked?.status === 'unchecked') return 'Added by a golfer. An admin will check it.';
        if (picked?.status === 'requested') return `Asked for. This Round keeps “${picked.name}” until an admin adds the course or says which one it is.`;
        if (variant === 'D' && typed.trim() !== '' && !exact && !picked)
            return found.length === 0 ? `No course matches “${typed.trim()}”. Only an admin adds courses.` : 'Pick a course from the list.';
        if (big && !searching) return `Type to search ${model.pickable.filter((c) => c.status === 'listed').length} courses.`;
        if (variant === 'A' && found.length > 0 && !exact && typed.trim() !== '') return 'Check the list first: everyone picks from it.';
        return null;
    })();

    return (
        <div className="flex flex-col gap-2">
            <ComboBox
                name="course_name"
                allowsCustomValue
                allowsEmptyCollection={!big}
                menuTrigger={big ? 'input' : 'focus'}
                isRequired
                isInvalid={'course_name' in form.errors || (variant === 'D' && typed.trim().length >= 2 && !exact)}
                inputValue={typed}
                onInputChange={(value) => form.setData('course_name', value)}
                items={items}
                onSelectionChange={(key) => {
                    if (key === ADD) {
                        if (variant === 'A') pick(model.add(typed));
                        else setAdding(typed.trim());
                        return;
                    }
                    const c = model.courses.find((x) => x.id === key);
                    if (c) pick(c);
                }}
            >
                <Label>Course</Label>
                <ComboBox.InputGroup>
                    <Input placeholder={big ? 'Search courses' : undefined} />
                    <ComboBox.Trigger />
                </ComboBox.InputGroup>
                {description && <Description>{description}</Description>}
                <ComboBox.Popover>
                    <ListBox>
                        {(item: Item) => (
                            <ListBox.Item id={item.id} textValue={item.name}>
                                <div className="flex flex-col">
                                    <span className={item.add ? 'font-bold text-accent' : 'font-medium'}>
                                        {item.add ? `+ Add “${item.name}” as a new course` : item.name}
                                    </span>
                                    {item.detail && <span className="text-[12px] text-muted">{item.detail}</span>}
                                </div>
                            </ListBox.Item>
                        )}
                    </ListBox>
                </ComboBox.Popover>
                <FieldError>{form.errors.course_name ?? (variant === 'D' ? description : null)}</FieldError>
            </ComboBox>

            {variant === 'C' && searching && !exact && (
                <div className="flex flex-wrap items-center gap-2 rounded-[12px] bg-surface-secondary px-3 py-2 text-[13px]">
                    <span className="text-muted">{found.length === 0 ? `No course matches “${typed.trim()}”.` : 'Not the one?'}</span>
                    <Button size="sm" variant="secondary" onPress={() => pick(model.add(typed))}>
                        Ask for “{typed.trim()}” to be added
                    </Button>
                </div>
            )}

            {adding !== null && (
                <AddCourseSheet
                    initialName={adding}
                    onClose={() => setAdding(null)}
                    onSave={(name, area, tees) => {
                        const c = model.add(name, tees, area);
                        form.setData('course_name', c.name);
                        if (tees[0]) fillTee(form, tees[0]);
                        setAdding(null);
                    }}
                />
            )}
        </div>
    );
}

function fillTee(form: CourseForm, tee: Tee) {
    form.setData('tees', tee.name);
    form.setData('holes', tee.holes);
    form.setData('par', String(tee.par));
}

/** A: Round entry's Tees field as it is today, so null. B and C: the picked course's tees, which fill Holes and Par. */
export function PrototypeTeesField({ form, variant }: { form: CourseForm; variant: Variant }) {
    const model = useCourses(variant, form.courses);
    const [addingTee, setAddingTee] = useState(false);
    const c = model.find(form.data.course_name);

    if (variant === 'A') return null;

    // A course not on the list (or asked for in C) has no tees to offer: type them.
    if (!c || (variant === 'C' && c.status === 'requested')) {
        return (
            <TextField value={form.data.tees} onChange={(value) => form.setData('tees', value)}>
                <Label>Tees (optional)</Label>
                <Input />
                <Description>{c ? 'Typed until the course is on the list.' : 'Pick the course first to choose its tees.'}</Description>
            </TextField>
        );
    }

    const items: Item[] = c.tees.map((tee) => ({ id: tee.name, name: tee.name, detail: `${tee.holes} holes · Par ${tee.par}` }));
    if (variant === 'B') items.push({ id: OTHER_TEES, name: 'Other tees', add: true });

    return (
        <>
            <ComboBox
                key={c.id}
                aria-label="Tees"
                items={items}
                selectedKey={c.tees.some((tee) => tee.name === form.data.tees) ? form.data.tees : null}
                onSelectionChange={(key) => {
                    if (key === OTHER_TEES) return setAddingTee(true);
                    const tee = c.tees.find((x) => x.name === key);
                    if (tee) fillTee(form, tee);
                }}
            >
                <Label>Tees (optional)</Label>
                <ComboBox.InputGroup>
                    <Input />
                    <ComboBox.Trigger />
                </ComboBox.InputGroup>
                <Description>Fills in Holes and Par.</Description>
                <ComboBox.Popover>
                    <ListBox>
                        {(item: Item) => (
                            <ListBox.Item id={item.id} textValue={item.name}>
                                <div className="flex flex-col">
                                    <span className={item.add ? 'font-bold text-accent' : 'font-medium'}>{item.add ? '+ Other tees' : item.name}</span>
                                    {item.detail && <span className="text-[12px] text-muted">{item.detail}</span>}
                                </div>
                            </ListBox.Item>
                        )}
                    </ListBox>
                </ComboBox.Popover>
            </ComboBox>
            {addingTee && (
                <AddCourseSheet
                    teeOnly={c}
                    initialName={c.name}
                    onClose={() => setAddingTee(false)}
                    onSave={(_name, _area, tees) => {
                        tees.forEach((tee) => model.addTee(c.id, tee));
                        if (tees[0]) fillTee(form, tees[0]);
                        setAddingTee(false);
                    }}
                />
            )}
        </>
    );
}

/** B: a golfer adds a course with its tees (or, with `teeOnly`, tees to a course) without leaving Round entry. */
function AddCourseSheet(props: { initialName: string; teeOnly?: Course; onClose: () => void; onSave: (name: string, area: string, tees: Tee[]) => void }) {
    const tablet = useMediaQuery('(min-width: 48rem)');
    const [name, setName] = useState(props.initialName);
    const [area, setArea] = useState('');
    const [tees, setTees] = useState<Tee[]>([{ name: '', holes: 18, par: 72 }]);
    const setTee = (i: number, change: Partial<Tee>) => setTees(tees.map((tee, j) => (i === j ? { ...tee, ...change } : tee)));

    return (
        <Sheet isOpen onOpenChange={(open) => !open && props.onClose()} placement={tablet ? 'right' : 'bottom'}>
            <Sheet.Backdrop variant="transparent">
                <Sheet.Content className={tablet ? 'w-full max-w-[520px]' : 'max-h-[90vh]'}>
                    <Sheet.Dialog aria-label="Add a course" className={tablet ? 'rounded-r-none' : 'rounded-b-none'}>
                        <Sheet.Header>
                            <Sheet.Heading className="text-[20px] font-extrabold">
                                {props.teeOnly ? `Add tees to ${props.teeOnly.name}` : 'Add a course'}
                            </Sheet.Heading>
                            <p className="text-[13px] text-muted">Everyone can pick it straight away. An admin checks it later.</p>
                        </Sheet.Header>
                        <Sheet.Body className="flex flex-col gap-4 overflow-y-auto">
                            {!props.teeOnly && (
                                <>
                                    <TextField value={name} onChange={setName} isRequired>
                                        <Label>Course name</Label>
                                        <Input />
                                    </TextField>
                                    <TextField value={area} onChange={setArea}>
                                        <Label>Town or area</Label>
                                        <Input />
                                    </TextField>
                                </>
                            )}
                            <p className="text-[13px] font-bold">Tees</p>
                            {tees.map((tee, i) => (
                                <div key={i} className="grid grid-cols-[1fr_auto_6rem] items-end gap-2">
                                    <TextField value={tee.name} onChange={(value) => setTee(i, { name: value })} aria-label="Tee name">
                                        <Label>Name</Label>
                                        <Input placeholder="Blue" />
                                    </TextField>
                                    <ToggleButtonGroup
                                        aria-label="Holes"
                                        selectionMode="single"
                                        disallowEmptySelection
                                        className="w-max rounded-full bg-surface-secondary p-1"
                                        selectedKeys={[String(tee.holes)]}
                                        onSelectionChange={(keys) => setTee(i, { holes: Number([...keys][0]) as 9 | 18 })}
                                    >
                                        <ToggleButton id="9" className="data-[selected=true]:bg-segment data-[selected=true]:text-segment-foreground">
                                            9
                                        </ToggleButton>
                                        <ToggleButton id="18" className="data-[selected=true]:bg-segment data-[selected=true]:text-segment-foreground">
                                            18
                                        </ToggleButton>
                                    </ToggleButtonGroup>
                                    <NumberField value={tee.par} onChange={(value) => setTee(i, { par: value })}>
                                        <Label>Par</Label>
                                        <NumberField.Group>
                                            <NumberField.Input className="tabular-nums" />
                                        </NumberField.Group>
                                    </NumberField>
                                </div>
                            ))}
                            <Button size="sm" variant="tertiary" className="self-start" onPress={() => setTees([...tees, { name: '', holes: 18, par: 72 }])}>
                                + Another tee
                            </Button>
                        </Sheet.Body>
                        <Sheet.Footer className="flex gap-2">
                            <Button variant="secondary" onPress={props.onClose}>
                                Cancel
                            </Button>
                            <Button
                                className="grow"
                                isDisabled={name.trim() === '' || tees.some((tee) => tee.name.trim() === '')}
                                onPress={() =>
                                    props.onSave(
                                        name.trim(),
                                        area.trim(),
                                        tees.map((tee) => ({ ...tee, name: tee.name.trim() })),
                                    )
                                }
                            >
                                {props.teeOnly ? 'Add tees' : 'Add course'}
                            </Button>
                        </Sheet.Footer>
                    </Sheet.Dialog>
                </Sheet.Content>
            </Sheet.Backdrop>
        </Sheet>
    );
}

/** Lists the variants, for the switcher. */
export const VARIANTS = [
    { key: 'A', name: 'Golfers add, name only' },
    { key: 'B', name: 'Courses with tees, admin checks' },
    { key: 'C', name: 'Admin’s list, golfers ask' },
    { key: 'D', name: 'Decided: admin only, pick from list' },
] as const satisfies readonly { key: Variant; name: string }[];

export type { CoursesModel };
