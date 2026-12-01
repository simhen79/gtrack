/**
 * PROTOTYPE ONLY (#64), admin variant A: golfers add courses by name, so the list fills with
 * spellings. One list, likely duplicates flagged on top, tick and merge. Old Rounds were moved
 * onto a course per spelling, so they show up here as duplicates too.
 */
import { Pencil } from '@gravity-ui/icons';
import { Button, Card, Checkbox, Chip, Input, Label, Radio, RadioGroup, SearchField, Sheet, TextField } from '@heroui/react';
import { useState } from 'react';
import { likelyDuplicates, matches, type Course, type CoursesModel } from './model';

export function AdminA({ model }: { model: CoursesModel }) {
    const [search, setSearch] = useState('');
    const [ticked, setTicked] = useState<string[]>([]);
    const [merging, setMerging] = useState<Course[] | null>(null);
    const [renaming, setRenaming] = useState<string | null>(null);
    const groups = likelyDuplicates(model.courses);
    const listed = model.courses.filter((c) => matches(c, search)).sort((a, b) => a.name.localeCompare(b.name));

    return (
        <div className="flex max-w-3xl flex-col gap-4">
            {groups.length > 0 && (
                <Card>
                    <Card.Header>
                        <Card.Title>Looks like the same course</Card.Title>
                        <p className="text-[13px] text-muted">Golfers typed these differently. Merge them so their Rounds count as one course.</p>
                    </Card.Header>
                    <Card.Content className="flex flex-col gap-2">
                        {groups.map((group) => (
                            <div key={group[0].id} className="flex items-center gap-3 rounded-[18px] bg-surface-secondary px-4 py-3">
                                <div className="flex min-w-0 grow flex-wrap gap-x-3 gap-y-1 text-[14px]">
                                    {group.map((c) => (
                                        <span key={c.id}>
                                            <b>{c.name}</b> <span className="text-muted">{c.rounds}</span>
                                        </span>
                                    ))}
                                </div>
                                <Button size="sm" variant="secondary" onPress={() => setMerging(group)}>
                                    Merge…
                                </Button>
                            </div>
                        ))}
                    </Card.Content>
                </Card>
            )}

            <div className="flex items-center gap-3">
                <SearchField aria-label="Search courses" value={search} onChange={setSearch} className="grow">
                    <SearchField.Group>
                        <SearchField.SearchIcon />
                        <SearchField.Input placeholder={`Search ${model.courses.length} courses`} />
                        <SearchField.ClearButton />
                    </SearchField.Group>
                </SearchField>
                <Button variant="secondary" isDisabled={ticked.length < 2} onPress={() => setMerging(model.courses.filter((c) => ticked.includes(c.id)))}>
                    Merge {ticked.length > 1 ? ticked.length : ''} courses
                </Button>
            </div>

            <Card>
                <Card.Content className="flex flex-col divide-y divide-(--field-border)">
                    {listed.map((c) => (
                        <div key={c.id} className="flex items-center gap-3 py-2.5">
                            <Checkbox
                                aria-label={`Tick ${c.name}`}
                                isSelected={ticked.includes(c.id)}
                                onChange={(on) => setTicked(on ? [...ticked, c.id] : ticked.filter((x) => x !== c.id))}
                            >
                                <Checkbox.Control>
                                    <Checkbox.Indicator />
                                </Checkbox.Control>
                            </Checkbox>
                            <div className="flex min-w-0 grow flex-col">
                                {renaming === c.id ? (
                                    <TextField
                                        aria-label="Course name"
                                        defaultValue={c.name}
                                        autoFocus
                                        onBlur={(e) => {
                                            const value = (e.target as HTMLInputElement).value.trim();
                                            if (value && value !== c.name) model.rename(c.id, value);
                                            setRenaming(null);
                                        }}
                                        onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
                                    >
                                        <Input />
                                    </TextField>
                                ) : (
                                    <span className="font-medium">{c.name}</span>
                                )}
                                {c.aliases.length > 0 && <span className="text-[12px] text-muted">Also found as {c.aliases.join(', ')}</span>}
                            </div>
                            {c.addedBy && <Chip size="sm">Added by {c.addedBy}</Chip>}
                            <span className="w-28 shrink-0 text-right text-[13px] text-muted tabular-nums">
                                {c.rounds} Rounds · {c.golfers} golfers
                            </span>
                            <Button isIconOnly size="sm" variant="ghost" aria-label={`Rename ${c.name}`} onPress={() => setRenaming(c.id)}>
                                <Pencil className="size-4" />
                            </Button>
                        </div>
                    ))}
                </Card.Content>
            </Card>

            {merging && (
                <MergeSheet
                    courses={merging}
                    onClose={() => setMerging(null)}
                    onMerge={(keepId, name) => {
                        model.merge(
                            merging.map((c) => c.id),
                            keepId,
                        );
                        if (name !== model.courses.find((c) => c.id === keepId)?.name) model.rename(keepId, name);
                        setTicked([]);
                        setMerging(null);
                    }}
                />
            )}
        </div>
    );
}

function MergeSheet({ courses, onClose, onMerge }: { courses: Course[]; onClose: () => void; onMerge: (keepId: string, name: string) => void }) {
    const biggest = [...courses].sort((a, b) => b.rounds - a.rounds)[0];
    const [keep, setKeep] = useState(biggest.id);
    const [name, setName] = useState(biggest.name);
    const rounds = courses.reduce((n, c) => n + c.rounds, 0);

    return (
        <Sheet isOpen onOpenChange={(open) => !open && onClose()} placement="right">
            <Sheet.Backdrop variant="transparent">
                <Sheet.Content className="w-full max-w-[520px]">
                    <Sheet.Dialog aria-label="Merge courses" className="rounded-r-none">
                        <Sheet.Header>
                            <Sheet.Heading className="text-[20px] font-extrabold">Merge {courses.length} courses</Sheet.Heading>
                            <p className="text-[13px] text-muted">
                                All {rounds} Rounds move to one course. The other names still find it when a golfer types them. This can’t be undone.
                            </p>
                        </Sheet.Header>
                        <Sheet.Body className="flex flex-col gap-4">
                            <RadioGroup
                                value={keep}
                                onChange={(value) => {
                                    setKeep(value);
                                    setName(courses.find((c) => c.id === value)!.name);
                                }}
                            >
                                <Label>Keep</Label>
                                {courses.map((c) => (
                                    <Radio key={c.id} value={c.id}>
                                        <Radio.Control>
                                            <Radio.Indicator />
                                        </Radio.Control>
                                        <Radio.Content>
                                            <Label>
                                                {c.name} <span className="text-muted">· {c.rounds} Rounds</span>
                                            </Label>
                                        </Radio.Content>
                                    </Radio>
                                ))}
                            </RadioGroup>
                            <TextField value={name} onChange={setName}>
                                <Label>Name it</Label>
                                <Input />
                            </TextField>
                        </Sheet.Body>
                        <Sheet.Footer className="flex gap-2">
                            <Button variant="secondary" onPress={onClose}>
                                Cancel
                            </Button>
                            <Button className="grow" isDisabled={name.trim() === ''} onPress={() => onMerge(keep, name.trim())}>
                                Merge into “{name.trim()}”
                            </Button>
                        </Sheet.Footer>
                    </Sheet.Dialog>
                </Sheet.Content>
            </Sheet.Backdrop>
        </Sheet>
    );
}
