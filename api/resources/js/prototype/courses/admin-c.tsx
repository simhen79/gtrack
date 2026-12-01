/**
 * PROTOTYPE ONLY (#64), admin variant C: only admins add courses, to a list meant to cover the
 * country. Golfers' requests come first, grouped when they look like one course; below, the list,
 * searched. Old Rounds keep the course as they typed it and never join the list.
 */
import { Button, Card, ComboBox, Input, Label, ListBox, SearchField, TextField } from '@heroui/react';
import { useState } from 'react';
import { matches, normalise, type Course, type CoursesModel } from './model';

export function AdminC({ model }: { model: CoursesModel }) {
    const [search, setSearch] = useState('');
    const [newName, setNewName] = useState('');
    const [newArea, setNewArea] = useState('');
    const listed = model.courses.filter((c) => c.status === 'listed');
    const requests = model.courses.filter((c) => c.status === 'requested');
    // Requests that normalise to the same words are one request from several golfers.
    const byWords = new Map<string, Course[]>();
    requests.forEach((c) => byWords.set(normalise(c.name), [...(byWords.get(normalise(c.name)) ?? []), c]));
    const groups = [...byWords.values()];
    const found = listed.filter((c) => matches(c, search)).sort((a, b) => a.name.localeCompare(b.name));

    return (
        <div className="flex max-w-3xl flex-col gap-4">
            <Card>
                <Card.Header>
                    <Card.Title>Asked for by golfers ({groups.length})</Card.Title>
                    <p className="text-[13px] text-muted">Until you answer, their Rounds keep the name they typed.</p>
                </Card.Header>
                <Card.Content className="flex flex-col gap-2">
                    {groups.length === 0 && <p className="text-[13px] text-muted">No requests.</p>}
                    {groups.map((group) => (
                        <Request key={group[0].id} group={group} listed={listed} model={model} />
                    ))}
                </Card.Content>
            </Card>

            <Card>
                <Card.Header>
                    <Card.Title>Add a course</Card.Title>
                </Card.Header>
                <Card.Content className="grid grid-cols-[1fr_12rem_auto] items-end gap-3">
                    <TextField value={newName} onChange={setNewName}>
                        <Label>Name</Label>
                        <Input />
                    </TextField>
                    <TextField value={newArea} onChange={setNewArea}>
                        <Label>Town or area</Label>
                        <Input />
                    </TextField>
                    <Button
                        variant="secondary"
                        isDisabled={newName.trim() === ''}
                        onPress={() => {
                            model.adminAdd(newName.trim(), newArea.trim());
                            setNewName('');
                            setNewArea('');
                        }}
                    >
                        Add course
                    </Button>
                </Card.Content>
            </Card>

            <SearchField aria-label="Search courses" value={search} onChange={setSearch}>
                <SearchField.Group>
                    <SearchField.SearchIcon />
                    <SearchField.Input placeholder={`Search ${listed.length} courses`} />
                    <SearchField.ClearButton />
                </SearchField.Group>
            </SearchField>
            <Card>
                <Card.Content className="flex flex-col divide-y divide-(--field-border)">
                    {found.map((c) => (
                        <div key={c.id} className="grid grid-cols-[1fr_9rem_auto] items-center gap-3 py-2 text-[14px]">
                            <span className="font-medium">{c.name}</span>
                            <span className="text-muted">{c.area}</span>
                            <span className="text-[12px] text-muted">{c.tees.map((t) => t.name).join(' · ')}</span>
                        </div>
                    ))}
                </Card.Content>
            </Card>
        </div>
    );
}

function Request({ group, listed, model }: { group: Course[]; listed: Course[]; model: CoursesModel }) {
    const [area, setArea] = useState('');
    const [sameAs, setSameAs] = useState<string | null>(null);
    const first = group[0];
    const rounds = group.reduce((n, c) => n + c.rounds, 0);
    const guesses = listed.filter((c) => matches(c, normalise(first.name).split(' ')[0] ?? '')).slice(0, 2);
    const into = (targetId: string) =>
        model.merge(
            group.map((c) => c.id),
            targetId,
        );

    return (
        <div className="flex flex-col gap-3 rounded-[18px] bg-surface-secondary px-4 py-3">
            <div className="flex flex-wrap items-baseline gap-x-3">
                <span className="font-bold">{group.map((c) => `“${c.name}”`).join(', ')}</span>
                <span className="text-[13px] text-muted">
                    asked by {group.map((c) => c.addedBy).join(', ')} · {rounds} Rounds
                </span>
            </div>
            <div className="flex flex-wrap items-end gap-2">
                {guesses.map((g) => (
                    <Button key={g.id} size="sm" variant="secondary" onPress={() => into(g.id)}>
                        It’s {g.name}
                    </Button>
                ))}
                <ComboBox className="w-56" aria-label="Same as" items={listed} selectedKey={sameAs} onSelectionChange={(key) => setSameAs(key as string)}>
                    <ComboBox.InputGroup>
                        <Input placeholder="It’s another course…" />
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
                {sameAs && (
                    <Button size="sm" variant="secondary" onPress={() => into(sameAs)}>
                        Point them there
                    </Button>
                )}
            </div>
            <div className="flex flex-wrap items-end gap-2 border-t border-(--field-border) pt-3">
                <TextField aria-label="Town or area" value={area} onChange={setArea}>
                    <Input placeholder="Town or area" />
                </TextField>
                <Button
                    size="sm"
                    onPress={() => {
                        model.merge(
                            group.map((c) => c.id),
                            first.id,
                        );
                        model.setArea(first.id, area);
                        model.list(first.id);
                    }}
                >
                    Add “{first.name}” to the list
                </Button>
                <span className="text-[12px] text-muted">Rename it first on the list if the spelling is off.</span>
            </div>
        </div>
    );
}
