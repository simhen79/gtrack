/**
 * PROTOTYPE ONLY (#64), admin variant B: courses hold tees. Golfers add courses, which wait in
 * "To check" until an admin fixes their name and tees or says they're a course already listed.
 * The old Rounds' spellings wait in "Old spellings" for an admin to map each onto a course.
 */
import { Button, Card, ComboBox, Input, Label, ListBox, NumberField, Tabs, TextField } from '@heroui/react';
import { useState } from 'react';
import { normalise, teeLabel, type Course, type CoursesModel, type Tee } from './model';

type Tab = 'check' | 'all' | 'spellings';

export function AdminB({ model }: { model: CoursesModel }) {
    const toCheck = model.courses.filter((c) => c.status === 'unchecked');
    const unmapped = model.spellings.filter((s) => s.courseId === null);
    const [tab, setTab] = useState<Tab>(toCheck.length > 0 ? 'check' : 'all');
    const [openId, setOpenId] = useState<string | null>(toCheck[0]?.id ?? null);
    const shown = tab === 'check' ? toCheck : [...model.courses].sort((a, b) => a.name.localeCompare(b.name));
    const open = model.courses.find((c) => c.id === openId) ?? null;

    return (
        <div className="flex flex-col gap-4">
            <Tabs selectedKey={tab} onSelectionChange={(key) => setTab(key as Tab)} className="w-max">
                <Tabs.ListContainer>
                    <Tabs.List aria-label="Courses">
                        <Tabs.Tab id="check" className="whitespace-nowrap">
                            To check ({toCheck.length})
                            <Tabs.Indicator />
                        </Tabs.Tab>
                        <Tabs.Tab id="all" className="whitespace-nowrap">
                            All courses ({model.courses.length})
                            <Tabs.Indicator />
                        </Tabs.Tab>
                        <Tabs.Tab id="spellings" className="whitespace-nowrap">
                            Old spellings ({unmapped.length})
                            <Tabs.Indicator />
                        </Tabs.Tab>
                    </Tabs.List>
                </Tabs.ListContainer>
            </Tabs>

            {tab === 'spellings' ? (
                <Spellings model={model} />
            ) : (
                <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
                    <Card>
                        <Card.Content className="flex flex-col gap-1">
                            {shown.length === 0 && <p className="text-[13px] text-muted">Nothing to check.</p>}
                            {shown.map((c) => (
                                <button
                                    key={c.id}
                                    type="button"
                                    onClick={() => setOpenId(c.id)}
                                    className={`flex flex-col rounded-[12px] px-3 py-2 text-left ${c.id === openId ? 'bg-highlight text-highlight-foreground' : 'hover:bg-surface-secondary'}`}
                                >
                                    <span className="font-bold">{c.name}</span>
                                    <span className="text-[12px] opacity-70">
                                        {[
                                            c.area || 'No area',
                                            `${c.tees.length} tees`,
                                            `${c.rounds} Rounds`,
                                            c.status === 'unchecked' ? `added by ${c.addedBy}` : null,
                                        ]
                                            .filter(Boolean)
                                            .join(' · ')}
                                    </span>
                                </button>
                            ))}
                        </Card.Content>
                    </Card>
                    {open ? (
                        <Editor key={open.id} course={open} model={model} onGone={() => setOpenId(null)} />
                    ) : (
                        <Card>
                            <Card.Content className="text-muted">Pick a course.</Card.Content>
                        </Card>
                    )}
                </div>
            )}
        </div>
    );
}

export function Editor({ course, model, onGone }: { course: Course; model: CoursesModel; onGone: () => void }) {
    const [name, setName] = useState(course.name);
    const [area, setArea] = useState(course.area);
    const [tees, setTees] = useState<Tee[]>(course.tees);
    const [sameAs, setSameAs] = useState<string | null>(null);
    const others = model.courses.filter((c) => c.id !== course.id && c.status === 'listed');
    const guess = others.find((c) => normalise(c.name).split(' ')[0] === normalise(course.name).split(' ')[0]);
    const setTee = (i: number, change: Partial<Tee>) => setTees(tees.map((tee, j) => (i === j ? { ...tee, ...change } : tee)));
    const save = (check: boolean) => {
        if (name !== course.name) model.rename(course.id, name);
        model.setArea(course.id, area);
        model.setTees(course.id, tees);
        if (check) model.list(course.id);
    };

    return (
        <Card>
            <Card.Header>
                <Card.Title>{course.name}</Card.Title>
                <p className="text-[13px] text-muted">
                    {course.rounds} Rounds by {course.golfers} golfers{course.aliases.length ? ` · also found as ${course.aliases.join(', ')}` : ''}
                </p>
            </Card.Header>
            <Card.Content className="flex flex-col gap-4">
                {course.status === 'unchecked' && guess && (
                    <div className="flex items-center gap-3 rounded-[18px] bg-surface-secondary px-4 py-3 text-[14px]">
                        <span className="grow">
                            Is this <b>{guess.name}</b>?
                        </span>
                        <Button
                            size="sm"
                            variant="secondary"
                            onPress={() => {
                                model.merge([course.id], guess.id);
                                onGone();
                            }}
                        >
                            Yes, merge into it
                        </Button>
                    </div>
                )}
                <div className="grid grid-cols-2 gap-3">
                    <TextField value={name} onChange={setName}>
                        <Label>Name</Label>
                        <Input />
                    </TextField>
                    <TextField value={area} onChange={setArea}>
                        <Label>Town or area</Label>
                        <Input />
                    </TextField>
                </div>
                <div className="flex flex-col gap-2">
                    <p className="text-[13px] font-bold">Tees</p>
                    {tees.map((tee, i) => (
                        <div key={i} className="grid grid-cols-[1fr_5rem_5rem_auto] items-end gap-2">
                            <TextField aria-label="Tee" value={tee.name} onChange={(value) => setTee(i, { name: value })}>
                                <Input />
                            </TextField>
                            <NumberField aria-label="Holes" value={tee.holes} onChange={(value) => setTee(i, { holes: value === 9 ? 9 : 18 })}>
                                <NumberField.Group>
                                    <NumberField.Input />
                                </NumberField.Group>
                            </NumberField>
                            <NumberField aria-label="Par" value={tee.par} onChange={(value) => setTee(i, { par: value })}>
                                <NumberField.Group>
                                    <NumberField.Input />
                                </NumberField.Group>
                            </NumberField>
                            <Button size="sm" variant="ghost" onPress={() => setTees(tees.filter((_, j) => j !== i))}>
                                Remove
                            </Button>
                        </div>
                    ))}
                    <p className="text-[12px] text-muted">Holes, then Par. {tees.map(teeLabel).join(' / ')}</p>
                    <Button size="sm" variant="tertiary" className="self-start" onPress={() => setTees([...tees, { name: '', holes: 18, par: 72 }])}>
                        + Add a tee
                    </Button>
                </div>
                <div className="flex flex-wrap items-end gap-2 border-t border-(--field-border) pt-4">
                    {course.status === 'unchecked' ? (
                        <Button onPress={() => save(true)}>Save and mark checked</Button>
                    ) : (
                        <Button onPress={() => save(false)}>Save course</Button>
                    )}
                    <ComboBox
                        className="ml-auto w-64"
                        aria-label="Same as"
                        items={others}
                        selectedKey={sameAs}
                        onSelectionChange={(key) => setSameAs(key as string)}
                    >
                        <ComboBox.InputGroup>
                            <Input placeholder="Same as another course…" />
                            <ComboBox.Trigger />
                        </ComboBox.InputGroup>
                        <ComboBox.Popover>
                            <ListBox>
                                {(c: Course) => (
                                    <ListBox.Item id={c.id} textValue={c.name}>
                                        {c.name}
                                    </ListBox.Item>
                                )}
                            </ListBox>
                        </ComboBox.Popover>
                    </ComboBox>
                    <Button
                        variant="secondary"
                        isDisabled={sameAs === null}
                        onPress={() => {
                            model.merge([course.id], sameAs!);
                            onGone();
                        }}
                    >
                        Merge
                    </Button>
                </div>
            </Card.Content>
        </Card>
    );
}

/** Each course_name the old Rounds were typed with, mapped by hand onto a course. */
export function Spellings({ model }: { model: CoursesModel }) {
    const listed = model.courses.filter((c) => c.status === 'listed');

    return (
        <Card className="max-w-3xl">
            <Card.Header>
                <Card.Title>Spellings from old Rounds</Card.Title>
                <p className="text-[13px] text-muted">
                    Before courses were a list, golfers typed the course. Say which course each spelling is, and its Rounds move onto it.
                </p>
            </Card.Header>
            <Card.Content className="flex flex-col divide-y divide-(--field-border)">
                {model.spellings.map((s) => {
                    const mapped = model.courses.find((c) => c.id === s.courseId);
                    const guess = listed.find((c) => normalise(c.name).split(' ')[0] === normalise(s.text).split(' ')[0]);
                    return (
                        <div key={s.text} className="flex flex-wrap items-center gap-3 py-2.5">
                            <div className="flex min-w-48 grow flex-col">
                                <span className="font-medium">“{s.text}”</span>
                                <span className="text-[12px] text-muted">
                                    {s.rounds} Rounds · {s.golfers} golfers
                                </span>
                            </div>
                            {mapped ? (
                                <span className="text-[13px] font-bold text-success">→ {mapped.name}</span>
                            ) : (
                                <>
                                    {guess && (
                                        <Button size="sm" variant="secondary" onPress={() => model.mapSpelling(s.text, guess.id)}>
                                            → {guess.name}
                                        </Button>
                                    )}
                                    <ComboBox
                                        className="w-56"
                                        aria-label={`Course for ${s.text}`}
                                        items={listed}
                                        onSelectionChange={(key) => key && model.mapSpelling(s.text, key as string)}
                                    >
                                        <ComboBox.InputGroup>
                                            <Input placeholder={guess ? 'Another course…' : 'Pick a course…'} />
                                            <ComboBox.Trigger />
                                        </ComboBox.InputGroup>
                                        <ComboBox.Popover>
                                            <ListBox>
                                                {(c: Course) => (
                                                    <ListBox.Item id={c.id} textValue={c.name}>
                                                        {c.name}
                                                    </ListBox.Item>
                                                )}
                                            </ListBox>
                                        </ComboBox.Popover>
                                    </ComboBox>
                                    <Button size="sm" variant="ghost" onPress={() => model.mapSpelling(s.text, model.adminAdd(s.text, '').id)}>
                                        New course
                                    </Button>
                                </>
                            )}
                        </div>
                    );
                })}
            </Card.Content>
        </Card>
    );
}
