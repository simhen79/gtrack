/**
 * PROTOTYPE ONLY (#64), admin variant D, the decided one: only an admin maintains courses, so
 * there is nothing golfers added to check, and no merging. Two tabs: the whole country's list,
 * searched, each course opening its name, area and tees in a flyout (from the right on desktop,
 * from the bottom on a phone); and B's old spellings, mapped onto courses by hand.
 */
import { TrashBin } from '@gravity-ui/icons';
import { Button, Card, FieldError, Input, Label, NumberField, SearchField, Sheet, Tabs, TextField } from '@heroui/react';
import { useState } from 'react';
import { useMediaQuery } from '../../lib/media';
import { Spellings } from './admin-b';
import { matches, type Course, type CoursesModel, type Tee } from './model';

type Tab = 'courses' | 'spellings';

/** The course open in the flyout: one on the list, or a new one not yet saved. */
type Open = { course: Course } | { course: null };

export function AdminD({ model }: { model: CoursesModel }) {
    const unmapped = model.spellings.filter((s) => s.courseId === null);
    const [tab, setTab] = useState<Tab>('courses');
    const [search, setSearch] = useState('');
    const [open, setOpen] = useState<Open | null>(null);
    const found = model.courses.filter((c) => matches(c, search)).sort((a, b) => a.name.localeCompare(b.name));

    return (
        <div className="flex max-w-3xl flex-col gap-4">
            <div className="flex items-center gap-3">
                <Tabs selectedKey={tab} onSelectionChange={(key) => setTab(key as Tab)} className="w-max">
                    <Tabs.ListContainer>
                        <Tabs.List aria-label="Courses">
                            <Tabs.Tab id="courses" className="whitespace-nowrap">
                                Courses ({model.courses.length})
                                <Tabs.Indicator />
                            </Tabs.Tab>
                            <Tabs.Tab id="spellings" className="whitespace-nowrap">
                                Old spellings ({unmapped.length})
                                <Tabs.Indicator />
                            </Tabs.Tab>
                        </Tabs.List>
                    </Tabs.ListContainer>
                </Tabs>
                {/* The page's create action, top right, as the design system asks. */}
                <Button variant="secondary" className="ml-auto" onPress={() => setOpen({ course: null })}>
                    + Add a course
                </Button>
            </div>

            {tab === 'spellings' ? (
                <Spellings model={model} />
            ) : (
                <>
                    <SearchField aria-label="Search courses" value={search} onChange={setSearch}>
                        <SearchField.Group>
                            <SearchField.SearchIcon />
                            <SearchField.Input placeholder={`Search ${model.courses.length} courses`} />
                            <SearchField.ClearButton />
                        </SearchField.Group>
                    </SearchField>
                    <Card>
                        <Card.Content className="flex flex-col divide-y divide-(--field-border)">
                            {found.map((c) => (
                                <button
                                    key={c.id}
                                    type="button"
                                    onClick={() => setOpen({ course: c })}
                                    className={`flex flex-col gap-0.5 rounded-[12px] px-3 py-2.5 text-left text-[14px] sm:grid sm:grid-cols-[1fr_9rem_auto] sm:items-center sm:gap-3 ${
                                        open?.course?.id === c.id ? 'bg-highlight text-highlight-foreground' : 'hover:bg-surface-secondary'
                                    }`}
                                >
                                    <span className="font-bold">{c.name}</span>
                                    <span className="opacity-70">{c.area || 'No area'}</span>
                                    <span className="text-[12px] opacity-70">{c.tees.map((t) => t.name).join(' · ') || 'No tees'}</span>
                                </button>
                            ))}
                        </Card.Content>
                    </Card>
                </>
            )}

            {open && <CourseFlyout key={open.course?.id ?? 'new'} course={open.course} model={model} onClose={() => setOpen(null)} />}
        </div>
    );
}

function CourseFlyout({ course, model, onClose }: { course: Course | null; model: CoursesModel; onClose: () => void }) {
    const wide = useMediaQuery('(min-width: 48rem)');
    const [name, setName] = useState(course?.name ?? '');
    const [area, setArea] = useState(course?.area ?? '');
    const [tees, setTees] = useState<Tee[]>(course?.tees ?? [{ name: '', holes: 18, par: 72 }]);
    const setTee = (i: number, change: Partial<Tee>) => setTees(tees.map((tee, j) => (i === j ? { ...tee, ...change } : tee)));
    // A refused save marks each field that needs fixing, as the design system asks; Save is never disabled.
    const [tried, setTried] = useState(false);
    const nameError = tried && name.trim() === '' ? 'Give the course a name.' : null;
    const teeError = (tee: Tee) => (tried && tee.name.trim() === '' ? 'Name this tee.' : null);
    const teesError = tried && tees.length === 0 ? 'Add at least one tee.' : null;

    const save = () => {
        setTried(true);
        if (name.trim() === '' || tees.length === 0 || tees.some((tee) => tee.name.trim() === '')) return;
        const id = course?.id ?? model.adminAdd(name.trim(), area.trim()).id;
        if (course && name.trim() !== course.name) model.rename(id, name.trim());
        model.setArea(id, area.trim());
        model.setTees(
            id,
            tees.map((tee) => ({ ...tee, name: tee.name.trim() })),
        );
        onClose();
    };

    return (
        <Sheet isOpen onOpenChange={(isOpen) => !isOpen && onClose()} placement={wide ? 'right' : 'bottom'}>
            <Sheet.Backdrop variant="transparent">
                <Sheet.Content className={wide ? 'w-full max-w-[520px]' : 'max-h-[90vh]'}>
                    <Sheet.Dialog aria-label={course ? course.name : 'Add a course'} className={wide ? 'rounded-r-none' : 'rounded-b-none'}>
                        <Sheet.Header>
                            <Sheet.Heading className="text-[20px] font-extrabold">{course ? course.name : 'Add a course'}</Sheet.Heading>
                            {course && (
                                <p className="text-[13px] text-muted">
                                    {course.rounds} Rounds by {course.golfers} golfers
                                    {course.aliases.length ? ` · also found as ${course.aliases.join(', ')}` : ''}
                                </p>
                            )}
                        </Sheet.Header>
                        <Sheet.Body className="flex flex-col gap-4 overflow-y-auto">
                            <TextField value={name} onChange={setName} isRequired autoFocus={!course} isInvalid={nameError !== null}>
                                <Label>Name</Label>
                                <Input />
                                <FieldError>{nameError}</FieldError>
                            </TextField>
                            <TextField value={area} onChange={setArea}>
                                <Label>Town or area</Label>
                                <Input />
                            </TextField>
                            <div className="flex flex-col gap-2">
                                <div className="grid grid-cols-[minmax(0,1fr)_4rem_4rem_2.25rem] gap-2 text-[13px] font-bold">
                                    <span>Tees</span>
                                    <span>Holes</span>
                                    <span>Par</span>
                                    <span />
                                </div>
                                {tees.map((tee, i) => (
                                    <div key={i} className="grid grid-cols-[minmax(0,1fr)_4rem_4rem_2.25rem] items-start gap-2">
                                        <TextField
                                            aria-label="Tee"
                                            value={tee.name}
                                            onChange={(value) => setTee(i, { name: value })}
                                            isInvalid={teeError(tee) !== null}
                                        >
                                            <Input placeholder="Blue" />
                                            <FieldError>{teeError(tee)}</FieldError>
                                        </TextField>
                                        <NumberField aria-label="Holes" value={tee.holes} onChange={(value) => setTee(i, { holes: value === 9 ? 9 : 18 })}>
                                            <NumberField.Group>
                                                <NumberField.Input className="tabular-nums" />
                                            </NumberField.Group>
                                        </NumberField>
                                        <NumberField aria-label="Par" value={tee.par} onChange={(value) => setTee(i, { par: value })}>
                                            <NumberField.Group>
                                                <NumberField.Input className="tabular-nums" />
                                            </NumberField.Group>
                                        </NumberField>
                                        <Button
                                            isIconOnly
                                            size="sm"
                                            variant="ghost"
                                            aria-label={`Remove ${tee.name || 'this tee'}`}
                                            onPress={() => setTees(tees.filter((_, j) => j !== i))}
                                        >
                                            <TrashBin className="size-4" />
                                        </Button>
                                    </div>
                                ))}
                                {teesError && <p className="text-[13px] text-danger">{teesError}</p>}
                                <Button
                                    size="sm"
                                    variant="tertiary"
                                    className="self-start"
                                    onPress={() => setTees([...tees, { name: '', holes: 18, par: 72 }])}
                                >
                                    + Add a tee
                                </Button>
                            </div>
                        </Sheet.Body>
                        <Sheet.Footer className="flex gap-2">
                            <Button variant="secondary" onPress={onClose}>
                                Cancel
                            </Button>
                            <Button className="grow" onPress={save}>
                                {course ? 'Save course' : 'Add course'}
                            </Button>
                        </Sheet.Footer>
                    </Sheet.Dialog>
                </Sheet.Content>
            </Sheet.Backdrop>
        </Sheet>
    );
}
