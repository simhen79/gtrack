import { TrashBin } from '@gravity-ui/icons';
import type { CourseData, OldSpellingData } from '@gtrack/types';
import {
    Button,
    Card,
    FieldError,
    Form,
    Input,
    Label,
    NumberField,
    Pagination,
    SearchField,
    Sheet,
    Tabs,
    TextField,
    ToggleButton,
    ToggleButtonGroup,
} from '@heroui/react';
import { Head, router, useForm, usePage } from '@inertiajs/react';
import { useEffect, useState } from 'react';
import { AdminTabs } from '../../components/admin-tabs';
import { ConfirmDialog, ConfirmName } from '../../components/confirm-dialog';
import { CourseComboBox } from '../../components/course-combobox';
import type { ShellProps } from '../../layouts/app-shell';
import { useFocusFirstError } from '../../lib/forms';
import { useMediaQuery } from '../../lib/media';
import type { SharedProps } from '../../types';

type Page<T> = { data: T[]; current_page: number; last_page: number; total: number };

type Props = {
    search: string;
    courses: Page<CourseData>;
    spellings: OldSpellingData[];
    /** The flyout is open on a new Course. */
    adding: boolean;
    /** The old spelling a new Course is added for, from "Add a Course" on Old spellings. */
    spelling: string | null;
};

type Tab = 'courses' | 'spellings';

/** A Tee as the flyout edits it: one already on the Course has its id. */
type TeeForm = { id: string | null; name: string; holes: number; par: number | null };

type CourseForm = { name: string; area: string; tees: TeeForm[]; spelling: string | null };

const INDEX = '/admin/courses';

/** Searching and paging keep the page as it was, such as the tab shown. */
const STAY = { preserveScroll: true, preserveState: true, replace: true } as const;

/** Waits for a pause in typing before searching. */
const PAUSE_MS = 250;

/** Selected but not an action: `highlight` lime, per the design-system README's second principle. */
const LIT = 'bg-highlight text-highlight-foreground';

/**
 * HeroUI selects a ToggleButton in accent-soft; the design system selects it on segment, as Round entry's
 * Holes does. Its two halves meet edge to edge inside one field-sized control.
 */
const HOLE = 'h-full w-full min-w-0 rounded-none bg-transparent data-[selected=true]:bg-segment data-[selected=true]:text-segment-foreground';

/** A Tee row: its name, holes, par and the bin. */
const TEE_ROW = 'grid grid-cols-[minmax(0,1fr)_6rem_4.5rem_2.25rem] gap-2';

/**
 * The shared list of Courses golfers pick from, searched and paged, each opening in a flyout; and
 * the course names typed on Rounds from before the list, to map onto a Course.
 */
export default function Courses({ search, courses, spellings, adding, spelling }: Props) {
    const [tab, setTab] = useState<Tab>('courses');
    const [open, setOpen] = useState<CourseData | null>(null);

    return (
        <div className="flex max-w-3xl flex-col gap-4">
            <Head title="Courses" />
            <AdminTabs />

            <Tabs selectedKey={tab} onSelectionChange={(key) => setTab(key as Tab)} className="w-max">
                <Tabs.ListContainer>
                    <Tabs.List aria-label="Courses">
                        <Tabs.Tab id="courses" className="whitespace-nowrap">
                            Courses
                            <Tabs.Indicator />
                        </Tabs.Tab>
                        <Tabs.Tab id="spellings" className="whitespace-nowrap">
                            Old spellings ({spellings.length})
                            <Tabs.Indicator />
                        </Tabs.Tab>
                    </Tabs.List>
                </Tabs.ListContainer>
            </Tabs>

            {tab === 'courses' ? <CourseList search={search} courses={courses} open={open} onOpen={setOpen} /> : <Spellings spellings={spellings} />}

            <CourseSheet
                course={open}
                spelling={spelling}
                isOpen={adding || open !== null}
                onClose={() => {
                    setOpen(null);
                    if (adding) router.get(INDEX, search ? { search } : {}, STAY);
                }}
            />
        </div>
    );
}

Courses.layout = { title: 'Courses', action: { label: 'Add a Course', href: `${INDEX}/create` } } satisfies ShellProps;

function CourseList({
    search,
    courses,
    open,
    onOpen,
}: {
    search: string;
    courses: Page<CourseData>;
    open: CourseData | null;
    onOpen: (course: CourseData) => void;
}) {
    const [typed, setTyped] = useState(search);

    useEffect(() => {
        if (typed.trim() === search) return;
        const timer = window.setTimeout(() => router.get(INDEX, typed.trim() ? { search: typed.trim() } : {}, STAY), PAUSE_MS);
        return () => window.clearTimeout(timer);
    }, [typed, search]);

    const goTo = (page: number) => router.get(INDEX, { ...(search ? { search } : {}), page }, STAY);

    return (
        <>
            <SearchField aria-label="Search Courses" value={typed} onChange={setTyped}>
                <SearchField.Group>
                    <SearchField.SearchIcon />
                    <SearchField.Input placeholder="Search by name or area" />
                    <SearchField.ClearButton />
                </SearchField.Group>
            </SearchField>

            {courses.data.length === 0 ? (
                <p className="rounded-[24px] bg-surface p-6 text-muted">{search ? `No Course matches “${search}”.` : 'No Courses yet.'}</p>
            ) : (
                <Card>
                    <Card.Content className="flex flex-col gap-1.5">
                        {courses.data.map((course) => (
                            <button
                                key={course.id}
                                type="button"
                                onClick={() => onOpen(course)}
                                className={`flex flex-col gap-0.5 rounded-[18px] px-4 py-3 text-left text-[14px] sm:grid sm:grid-cols-[minmax(0,1fr)_10rem_minmax(0,12rem)] sm:items-center sm:gap-3 ${
                                    open?.id === course.id ? LIT : 'bg-surface-secondary hover:bg-surface-tertiary'
                                }`}
                            >
                                <span className="font-bold">{course.name}</span>
                                <span className={open?.id === course.id ? '' : 'text-muted'}>{course.area}</span>
                                <span className={`truncate text-[12px] ${open?.id === course.id ? '' : 'text-muted'}`}>
                                    {course.tees.map((tee) => tee.name).join(' · ') || 'No Tees'}
                                </span>
                            </button>
                        ))}
                    </Card.Content>
                </Card>
            )}

            {courses.last_page > 1 && (
                <Pagination className="justify-between">
                    <Pagination.Summary className="text-[13px] text-muted">
                        Page {courses.current_page} of {courses.last_page} · {courses.total} Courses
                    </Pagination.Summary>
                    <Pagination.Content>
                        <Pagination.Item>
                            <Pagination.Previous isDisabled={courses.current_page === 1} onPress={() => goTo(courses.current_page - 1)}>
                                <Pagination.PreviousIcon />
                                Previous
                            </Pagination.Previous>
                        </Pagination.Item>
                        <Pagination.Item>
                            <Pagination.Next isDisabled={courses.current_page === courses.last_page} onPress={() => goTo(courses.current_page + 1)}>
                                Next
                                <Pagination.NextIcon />
                            </Pagination.Next>
                        </Pagination.Item>
                    </Pagination.Content>
                </Pagination>
            )}
        </>
    );
}

/** Each course name typed on old Rounds, with a guessed Course, a search for another, and Add a Course. */
function Spellings({ spellings }: { spellings: OldSpellingData[] }) {
    const { errors } = usePage<SharedProps>().props;
    // A refusal goes under the row it was for, so remember which that was.
    const [mapping, setMapping] = useState<string | null>(null);
    const map = (spelling: string, courseId: string) => {
        setMapping(spelling);
        router.post(`${INDEX}/spellings`, { spelling, course_id: courseId }, { preserveScroll: true });
    };

    return (
        <Card>
            <Card.Header>
                <Card.Title>Course names from old Rounds</Card.Title>
                <Card.Description>
                    Before Courses were a list, golfers typed the course. Say which Course each spelling is, and its Rounds move onto it.
                </Card.Description>
            </Card.Header>
            <Card.Content className="flex flex-col gap-1.5">
                {spellings.length === 0 && <p className="text-muted">Every old Round is on a Course.</p>}
                {spellings.map((spelling) => (
                    <SpellingRow
                        key={spelling.spelling}
                        spelling={spelling}
                        error={mapping === spelling.spelling ? errors.course_id : undefined}
                        onMap={(courseId) => map(spelling.spelling, courseId)}
                    />
                ))}
            </Card.Content>
        </Card>
    );
}

function SpellingRow({ spelling, error, onMap }: { spelling: OldSpellingData; error?: string; onMap: (courseId: string) => void }) {
    const [typed, setTyped] = useState('');
    const rounds = spelling.rounds === 1 ? '1 Round' : `${spelling.rounds} Rounds`;
    const golfers = spelling.golfers === 1 ? '1 golfer' : `${spelling.golfers} golfers`;

    return (
        <div className="flex flex-wrap items-center gap-3 rounded-[18px] bg-surface-secondary px-4 py-3">
            <div className="flex min-w-40 grow flex-col">
                <span className="font-bold">“{spelling.spelling}”</span>
                <span className="text-[12px] text-muted">
                    {rounds} · {golfers}
                </span>
            </div>
            {spelling.guess && (
                <Button size="sm" variant="secondary" onPress={() => onMap(spelling.guess!.id)}>
                    → {spelling.guess.name}
                </Button>
            )}
            <CourseComboBox
                className="w-56"
                aria-label={`Course for ${spelling.spelling}`}
                placeholder={spelling.guess ? 'Another Course…' : 'Pick a Course…'}
                inputValue={typed}
                onInputChange={setTyped}
                picked={null}
                onPick={(course) => onMap(course.id)}
                error={error}
            />
            <Button
                size="sm"
                variant="ghost"
                onPress={() => router.get(`${INDEX}/create`, { spelling: spelling.spelling }, { preserveScroll: true, preserveState: true })}
            >
                Add a Course
            </Button>
        </div>
    );
}

/** From the right at tablet width and up, as Round entry's advanced stats are; from the bottom on a phone. */
function CourseSheet({ course, spelling, isOpen, onClose }: { course: CourseData | null; spelling: string | null; isOpen: boolean; onClose: () => void }) {
    const right = useMediaQuery('(min-width: 48rem)');

    return (
        <Sheet isOpen={isOpen} onOpenChange={(stillOpen) => !stillOpen && onClose()} placement={right ? 'right' : 'bottom'}>
            <Sheet.Backdrop variant="transparent">
                <Sheet.Content className={right ? 'w-full max-w-[520px]' : 'max-h-[90vh]'}>
                    {/* Square on the edge it slides in from, so it reads as attached to the screen. */}
                    <Sheet.Dialog aria-label={course?.name ?? 'Add a Course'} className={right ? 'rounded-r-none' : 'rounded-b-none'}>
                        {isOpen && <Editor key={course?.id ?? 'new'} course={course} spelling={course ? null : spelling} onDone={onClose} />}
                    </Sheet.Dialog>
                </Sheet.Content>
            </Sheet.Backdrop>
        </Sheet>
    );
}

const newTee = (holes = 18): TeeForm => ({ id: null, name: '', holes, par: null });

/** Save is never disabled: a refused save marks each field that needs fixing and moves to the first. */
function Editor({ course, spelling, onDone }: { course: CourseData | null; spelling: string | null; onDone: () => void }) {
    const form = useForm<CourseForm>({
        name: course?.name ?? spelling ?? '',
        area: course?.area ?? '',
        tees: course?.tees.map((tee) => ({ ...tee })) ?? [newTee()],
        spelling,
    });
    const errors = form.errors as Partial<Record<string, string>>;
    const onError = useFocusFirstError();

    const setTee = (index: number, change: Partial<TeeForm>) =>
        form.setData((data) => ({ ...data, tees: data.tees.map((tee, other) => (other === index ? { ...tee, ...change } : tee)) }));

    const save = () => {
        const visit = { preserveScroll: true, preserveState: true, onError, onSuccess: onDone };
        if (course) {
            form.put(`${INDEX}/${course.id}`, visit);
        } else {
            form.post(INDEX, visit);
        }
    };

    return (
        <Form
            validationBehavior="aria"
            className="contents"
            onSubmit={(event) => {
                event.preventDefault();
                save();
            }}
        >
            <Sheet.Header>
                <Sheet.Heading className="text-[20px] font-extrabold">{course ? course.name : 'Add a Course'}</Sheet.Heading>
                {spelling && <p className="text-[13px] text-muted">Rounds typed as “{spelling}” move onto it when it’s added.</p>}
            </Sheet.Header>
            <Sheet.Body className="flex flex-col gap-4 overflow-y-auto">
                <TextField isRequired autoFocus={!course} isInvalid={'name' in errors} value={form.data.name} onChange={(value) => form.setData('name', value)}>
                    <Label>Name</Label>
                    <Input />
                    <FieldError>{errors.name}</FieldError>
                </TextField>
                <TextField isRequired isInvalid={'area' in errors} value={form.data.area} onChange={(value) => form.setData('area', value)}>
                    <Label>Town or area</Label>
                    <Input />
                    <FieldError>{errors.area}</FieldError>
                </TextField>

                <div className="flex flex-col gap-2" data-has-error={errors.tees ? true : undefined}>
                    <div className={`${TEE_ROW} text-sm font-medium`}>
                        <span>Tees</span>
                        <span>Holes</span>
                        <span>Par</span>
                        <span />
                    </div>
                    {form.data.tees.map((tee, index) => (
                        <div key={tee.id ?? `new-${index}`} className={`${TEE_ROW} items-start`}>
                            <TextField
                                aria-label="Tee"
                                isInvalid={`tees.${index}.name` in errors}
                                value={tee.name}
                                onChange={(value) => setTee(index, { name: value })}
                            >
                                <Input placeholder="Blue" />
                                <FieldError>{errors[`tees.${index}.name`]}</FieldError>
                            </TextField>
                            <div className="flex flex-col gap-1">
                                <ToggleButtonGroup
                                    aria-label={`Holes from ${tee.name || 'this Tee'}`}
                                    data-has-error={`tees.${index}.holes` in errors ? true : undefined}
                                    selectionMode="single"
                                    disallowEmptySelection
                                    className="grid h-9 w-full grid-cols-2 overflow-hidden rounded-[12px] border border-(--field-border) bg-(--field-background)"
                                    selectedKeys={[String(tee.holes)]}
                                    onSelectionChange={(keys) => setTee(index, { holes: Number([...keys][0]) })}
                                >
                                    <ToggleButton id="9" className={HOLE}>
                                        9
                                    </ToggleButton>
                                    <ToggleButton id="18" className={HOLE}>
                                        18
                                    </ToggleButton>
                                </ToggleButtonGroup>
                                {errors[`tees.${index}.holes`] && <p className="text-sm text-danger">{errors[`tees.${index}.holes`]}</p>}
                            </div>
                            <NumberField
                                aria-label={`Par from ${tee.name || 'this Tee'}`}
                                isInvalid={`tees.${index}.par` in errors}
                                formatOptions={{ maximumFractionDigits: 0, useGrouping: false }}
                                value={tee.par ?? Number.NaN}
                                onChange={(par) => setTee(index, { par: Number.isNaN(par) ? null : par })}
                            >
                                <NumberField.Group>
                                    <NumberField.Input className="tabular-nums" />
                                </NumberField.Group>
                                <FieldError>{errors[`tees.${index}.par`]}</FieldError>
                            </NumberField>
                            <Button
                                isIconOnly
                                size="sm"
                                variant="ghost"
                                aria-label={`Remove ${tee.name || 'this Tee'}`}
                                onPress={() => form.setData((data) => ({ ...data, tees: data.tees.filter((_, other) => other !== index) }))}
                            >
                                <TrashBin className="size-4" />
                            </Button>
                        </div>
                    ))}
                    {errors.tees && <p className="text-sm text-danger">{errors.tees}</p>}
                    <Button
                        size="sm"
                        variant="tertiary"
                        className="self-start"
                        onPress={() => form.setData((data) => ({ ...data, tees: [...data.tees, newTee(data.tees.at(-1)?.holes)] }))}
                    >
                        + Add a Tee
                    </Button>
                    <p className="text-[13px] text-muted">Par is optional. Changing a Tee doesn’t change the holes or par of Rounds already played from it.</p>
                </div>
            </Sheet.Body>
            <Sheet.Footer className="flex flex-col items-stretch gap-2">
                <div className="flex gap-2">
                    <Button variant="secondary" onPress={onDone}>
                        Cancel
                    </Button>
                    <Button type="submit" className="grow" isPending={form.processing}>
                        {course ? 'Save Course' : 'Add Course'}
                    </Button>
                </div>
                {course && <DeleteCourse course={course} onDeleted={onDone} />}
            </Sheet.Footer>
        </Form>
    );
}

/** Refused while a Round uses the Course: the server says how many, under the button. */
function DeleteCourse({ course, onDeleted }: { course: CourseData; onDeleted: () => void }) {
    const [error, setError] = useState<string | null>(null);

    return (
        <div className="flex flex-col gap-1">
            <ConfirmDialog
                trigger="Delete Course"
                className="w-full"
                heading="Delete this Course?"
                keep="Keep Course"
                onConfirm={(visit) =>
                    router.delete(`${INDEX}/${course.id}`, {
                        ...visit,
                        preserveScroll: true,
                        preserveState: true,
                        onError: (errors) => setError(errors.course ?? null),
                        onSuccess: onDeleted,
                    })
                }
            >
                <ConfirmName>{course.name}</ConfirmName> and its Tees leave the list, so golfers can’t pick it any more. Only a Course no Round uses can be
                deleted. This can’t be undone.
            </ConfirmDialog>
            {error && <p className="text-sm text-danger">{error}</p>}
        </div>
    );
}
