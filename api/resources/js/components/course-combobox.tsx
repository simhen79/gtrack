import type { CourseData } from '@gtrack/types';
import { ComboBox, Description, FieldError, Input, Label, ListBox } from '@heroui/react';
import { useEffect, useState } from 'react';

/** The list covers the whole country, so it's searched on the server, once this many letters are typed. */
export const SEARCH_FROM = 2;

/** Waits for a pause in typing before asking the server. */
const PAUSE_MS = 200;

/** Why a name can't be saved as the Course, as the server says it too. */
export const noCourseMatches = (typed: string) => `No Course matches “${typed.trim()}”. Only an admin adds Courses.`;

/**
 * The Courses whose name or area has a word starting with each word typed, from the server, or
 * none until two letters are typed. `settled` is false while a search is on its way.
 */
function useCourseSearch(typed: string): { found: CourseData[]; settled: boolean } {
    const search = typed.trim();
    const [result, setResult] = useState<{ search: string; found: CourseData[] }>({ search: '', found: [] });

    useEffect(() => {
        if (search.length < SEARCH_FROM) return;
        const controller = new AbortController();
        const timer = window.setTimeout(() => {
            fetch(`/courses?${new URLSearchParams({ search })}`, { headers: { Accept: 'application/json' }, signal: controller.signal })
                .then((response) => (response.ok ? response.json() : []))
                .then((found: CourseData[]) => setResult({ search, found }))
                .catch(() => {});
        }, PAUSE_MS);

        return () => {
            window.clearTimeout(timer);
            controller.abort();
        };
    }, [search]);

    if (search.length < SEARCH_FROM) return { found: [], settled: true };
    return { found: result.search === search ? result.found : [], settled: result.search === search };
}

const teeCount = (course: CourseData) => (course.tees.length === 1 ? '1 Tee' : `${course.tees.length} Tees`);

/**
 * A Course picked from the shared list, searched as it's typed. Only a listed Course can be
 * picked: a name that matches none marks the field invalid, with the reason under it.
 */
export function CourseComboBox(props: {
    /** What's typed in the field. */
    inputValue: string;
    onInputChange: (value: string) => void;
    /** The Course picked, if what's typed is still its name. */
    picked: CourseData | null;
    onPick: (course: CourseData) => void;
    label?: string;
    'aria-label'?: string;
    placeholder?: string;
    isRequired?: boolean;
    /** The server's refusal, which wins over the field's own message. */
    error?: string;
    className?: string;
}) {
    const { found, settled } = useCourseSearch(props.inputValue);
    // Keep the picked Course among the items, so the field shows it as selected.
    const items = props.picked && !found.some((course) => course.id === props.picked!.id) ? [props.picked, ...found] : found;
    const unmatched = props.picked === null && settled && props.inputValue.trim().length >= SEARCH_FROM && found.length === 0;
    const error = props.error ?? (unmatched ? noCourseMatches(props.inputValue) : undefined);

    return (
        <ComboBox
            aria-label={props['aria-label']}
            className={props.className}
            allowsCustomValue
            menuTrigger="input"
            // Open while a search is on its way, or the first search's Courses would arrive with the menu shut.
            allowsEmptyCollection={!settled}
            isRequired={props.isRequired}
            isInvalid={error !== undefined}
            inputValue={props.inputValue}
            onInputChange={props.onInputChange}
            selectedKey={props.picked?.id ?? null}
            onSelectionChange={(key) => {
                const course = items.find((item) => item.id === key);
                if (course) props.onPick(course);
            }}
            items={items}
        >
            {props.label && <Label>{props.label}</Label>}
            {/* No ComboBox.InputGroup: it injects its props into its last child, which must be a ComboBox.Trigger. */}
            <Input placeholder={props.placeholder ?? 'Search Courses'} />
            {/* HeroUI hides a Description while the field is invalid, so the reason goes in FieldError. */}
            {props.picked && error === undefined && <Description>{props.picked.area}</Description>}
            <ComboBox.Popover>
                <ListBox renderEmptyState={() => <p className="px-3 py-2 text-[13px] text-muted">Searching…</p>}>
                    {(course: CourseData) => (
                        <ListBox.Item id={course.id} textValue={course.name}>
                            <div className="flex flex-col">
                                <span className="font-medium">{course.name}</span>
                                <span className="text-[12px] text-muted">
                                    {course.area} · {teeCount(course)}
                                </span>
                            </div>
                        </ListBox.Item>
                    )}
                </ListBox>
            </ComboBox.Popover>
            <FieldError>{error}</FieldError>
        </ComboBox>
    );
}

/** A Tee as its option shows it: "18 holes · Par 72", or only the holes when it has no par. */
export const teeDetail = (tee: { holes: number; par: number | null }) =>
    [`${tee.holes} holes`, tee.par === null ? null : `Par ${tee.par}`].filter(Boolean).join(' · ');
