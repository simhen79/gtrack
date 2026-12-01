/**
 * PROTOTYPE ONLY (#64). The shared course list, held in memory in this module so Round entry and
 * the Admin › Courses page see the same list while you click between them (Inertia visits keep
 * the module alive; a full reload resets it). Each variant answers #64's open questions differently,
 * so each has its own seed and rules:
 *
 * - A: a course is only a name. Any golfer adds one from Round entry. Every course_name of the old
 *   Rounds became a course of its own, so an admin merges spellings afterwards.
 * - B: a course holds its tees, each with holes and par. Golfers add, an admin checks what they
 *   added. Old Rounds' spellings wait for an admin to map each to a course.
 * - C: only an admin adds courses, to a long list searched as you type. A golfer asks for a missing
 *   course; an admin adds it or says which course it is. Old Rounds keep their free text.
 *
 * - D (decided after A–C): only an admin adds courses, so a golfer must pick a listed one. Courses
 *   hold tees, the list covers the country and is searched, and an admin maps old spellings.
 *
 * Nothing persists. Lives on the prototype/64-courses branch, never main.
 */
import type { CourseData } from '@gtrack/types';
import { useSyncExternalStore } from 'react';

export type Variant = 'A' | 'B' | 'C' | 'D';

export type Tee = { name: string; holes: 9 | 18; par: number };

export type Course = {
    id: string;
    name: string;
    /** Town or area, so two courses of a name can be told apart (B and C). */
    area: string;
    tees: Tee[];
    /** listed: on the list. unchecked: a golfer added it (B), not yet checked. requested: a golfer asked for it (C). */
    status: 'listed' | 'unchecked' | 'requested';
    addedBy: string | null;
    rounds: number;
    golfers: number;
    /** Other spellings merged into this one, which still find it. */
    aliases: string[];
};

/** A course_name from the old Rounds not yet on a course (B). */
export type Spelling = { text: string; rounds: number; golfers: number; courseId: string | null };

type State = Record<Variant, { courses: Course[]; spellings: Spelling[] }>;

let nextId = 1;
const id = () => `c${nextId++}`;

const course = (name: string, area: string, tees: Tee[] = [], extra: Partial<Course> = {}): Course => ({
    id: id(),
    name,
    area,
    tees,
    status: 'listed',
    addedBy: null,
    rounds: 0,
    golfers: 0,
    aliases: [],
    ...extra,
});

const t = (name: string, par = 72, holes: 9 | 18 = 18): Tee => ({ name, holes, par });

/** How golfers really typed courses into the old free-text field, with made-up counts. */
const MESSY: { text: string; rounds: number; golfers: number }[] = [
    { text: 'Royal Johannesburg & Kensington - East', rounds: 14, golfers: 6 },
    { text: 'Royal Joburg East', rounds: 5, golfers: 2 },
    { text: 'RJK East', rounds: 3, golfers: 1 },
    { text: 'Glendower', rounds: 9, golfers: 4 },
    { text: 'Glendower GC', rounds: 2, golfers: 1 },
    { text: 'Houghton Golf Club', rounds: 11, golfers: 5 },
    { text: 'houghton', rounds: 1, golfers: 1 },
    { text: 'Pearl Valley', rounds: 2, golfers: 2 },
    { text: 'Pearl Valley Jack Nicklaus', rounds: 1, golfers: 1 },
    { text: 'Killarney', rounds: 6, golfers: 3 },
];

/** The signed-in golfer's own course names, added to the messy ones so you meet your own Rounds. */
function withYours(played: CourseData[]) {
    const known = new Set(MESSY.map((m) => m.text.toLowerCase()));
    return [...MESSY, ...played.filter((c) => !known.has(c.name.toLowerCase())).map((c) => ({ text: c.name, rounds: 1, golfers: 1 }))];
}

/** The tidy list B and C start from. C's is long, as if it covered every course in the country. */
const TIDY = () => [
    course('Royal Johannesburg & Kensington: East', 'Johannesburg', [t('Black', 72), t('Blue', 72), t('White', 72), t('Red', 73)]),
    course('Royal Johannesburg & Kensington: West', 'Johannesburg', [t('Blue', 71), t('White', 71), t('Red', 72)]),
    course('Glendower Golf Club', 'Edenvale', [t('Black', 72), t('Blue', 72), t('White', 72), t('Red', 72)]),
    course('Houghton Golf Club', 'Johannesburg', [t('Championship', 72), t('Club', 72), t('Ladies', 72)]),
    course('Killarney Golf Club', 'Johannesburg', [t('Blue', 72), t('White', 72), t('Red', 72)]),
    course('Pearl Valley', 'Paarl', [t('Black', 72), t('Gold', 72), t('Blue', 72), t('White', 72)]),
    course('Parkview Golf Club', 'Johannesburg', [t('Blue', 72), t('White', 72)]),
    course('Pecanwood', 'Hartbeespoort', [t('Black', 72), t('Blue', 72), t('White', 72)]),
];

const MORE: [string, string][] = [
    ['Arabella', 'Kleinmond'],
    ['Atlantic Beach', 'Melkbosstrand'],
    ['Benoni Country Club', 'Benoni'],
    ['Blair Atholl', 'Lanseria'],
    ['Bryanston Country Club', 'Sandton'],
    ['Champagne Sports Resort', 'Drakensberg'],
    ['Dainfern', 'Fourways'],
    ['Durban Country Club', 'Durban'],
    ['East London Golf Club', 'East London'],
    ['Erinvale', 'Somerset West'],
    ['Fancourt: The Links', 'George'],
    ['Fancourt: Montagu', 'George'],
    ['Fancourt: Outeniqua', 'George'],
    ['George Golf Club', 'George'],
    ['Gary Player Country Club', 'Sun City'],
    ['Leopard Creek', 'Malelane'],
    ['Humewood', 'Gqeberha'],
    ['Jackal Creek', 'Northriding'],
    ['Kyalami Country Club', 'Midrand'],
    ['Leopard Rock', 'Lydenburg'],
    ['Milnerton', 'Cape Town'],
    ['Modderfontein', 'Modderfontein'],
    ['Mount Edgecombe: Course 1', 'Durban'],
    ['Mount Edgecombe: Course 2', 'Durban'],
    ['Pinnacle Point', 'Mossel Bay'],
    ['Randpark: Firethorn', 'Randburg'],
    ['Randpark: Bushwillow', 'Randburg'],
    ['Royal Cape', 'Cape Town'],
    ['Royal Durban', 'Durban'],
    ['Serengeti', 'Kempton Park'],
    ['Simola', 'Knysna'],
    ['St Francis Links', 'St Francis Bay'],
    ['Steenberg', 'Cape Town'],
    ['Sun City: Lost City', 'Sun City'],
    ['Wanderers Golf Club', 'Johannesburg'],
    ['Westlake', 'Cape Town'],
    ['Woodhill', 'Pretoria'],
    ['Zimbali', 'Ballito'],
    ['Copperleaf', 'Centurion'],
    ['Silver Lakes', 'Pretoria'],
    ['Wild Coast Sun', 'Port Edward'],
    ['Wingate Park', 'Pretoria'],
];

function seed(played: CourseData[]): State {
    const messy = withYours(played);
    const tidyB = TIDY();
    const tidyC = [...TIDY(), ...MORE.map(([name, area]) => course(name, area, [t('Blue'), t('White'), t('Red', 73)]))];
    // In B a golfer has already added one course, which an admin hasn't checked.
    tidyB.push(course('Glendower GC', '', [t('Blue', 72)], { status: 'unchecked', addedBy: 'sam@example.com', rounds: 1, golfers: 1 }));
    // In C two golfers asked for the same course in different words.
    tidyC.push(course('Soweto Country Club', '', [], { status: 'requested', addedBy: 'lindi@example.com', rounds: 2, golfers: 1 }));
    tidyC.push(course('soweto cc', '', [], { status: 'requested', addedBy: 'pieter@example.com', rounds: 1, golfers: 1 }));

    return {
        A: { courses: messy.map((m) => course(m.text, '', [], { rounds: m.rounds, golfers: m.golfers })), spellings: [] },
        B: { courses: tidyB, spellings: messy.map((m) => ({ ...m, courseId: null })) },
        C: { courses: tidyC, spellings: [] },
        // D, decided: only admins add courses (no requests), the whole country, old spellings mapped by an admin.
        D: { courses: tidyC.filter((c) => c.status === 'listed').map((c) => ({ ...c })), spellings: messy.map((m) => ({ ...m, courseId: null })) },
    };
}

let state: State | null = null;
const listeners = new Set<() => void>();
const subscribe = (fn: () => void) => (listeners.add(fn), () => listeners.delete(fn));

function set(variant: Variant, change: (s: State[Variant]) => State[Variant]) {
    state = { ...state!, [variant]: change(state![variant]) };
    listeners.forEach((fn) => fn());
}

const YOU = 'you';

/** The list for one variant, and what golfers and admins can do to it. */
export function useCourses(variant: Variant, played: CourseData[] = []) {
    if (state === null) state = seed(played);
    const all = useSyncExternalStore(subscribe, () => state!);
    const { courses, spellings } = all[variant];
    const update = (courseId: string, change: (c: Course) => Course) =>
        set(variant, (s) => ({ ...s, courses: s.courses.map((c) => (c.id === courseId ? change(c) : c)) }));

    return {
        variant,
        courses,
        /** What a golfer can pick from: in C, not other golfers' requests. */
        pickable: courses.filter((c) => c.status !== 'requested' || c.addedBy === YOU),
        spellings,
        all,
        find: (name: string) => courses.find((c) => c.name === name) ?? null,

        /** A golfer adds a course from Round entry (A, B) or asks for one (C). */
        add(name: string, tees: Tee[] = [], area = '') {
            const status = variant === 'A' ? 'listed' : variant === 'B' ? 'unchecked' : 'requested';
            const added = course(name.trim(), area, tees, { status, addedBy: YOU });
            set(variant, (s) => ({ ...s, courses: [...s.courses, added] }));
            return added;
        },
        addTee: (courseId: string, tee: Tee) => update(courseId, (c) => ({ ...c, tees: [...c.tees, tee] })),

        // Admin.
        rename: (courseId: string, name: string) => update(courseId, (c) => ({ ...c, name, aliases: c.name === name ? c.aliases : [...c.aliases, c.name] })),
        setArea: (courseId: string, area: string) => update(courseId, (c) => ({ ...c, area })),
        setTees: (courseId: string, tees: Tee[]) => update(courseId, (c) => ({ ...c, tees })),
        list: (courseId: string) => update(courseId, (c) => ({ ...c, status: 'listed' })),
        adminAdd(name: string, area: string) {
            const added = course(name, area, [t('White')]);
            set(variant, (s) => ({ ...s, courses: [...s.courses, added] }));
            return added;
        },
        /** Moves the Rounds of `fromIds` onto `intoId` and keeps their names as other spellings. */
        merge(fromIds: string[], intoId: string) {
            set(variant, (s) => {
                const from = s.courses.filter((c) => fromIds.includes(c.id) && c.id !== intoId);
                const courses = s.courses
                    .filter((c) => !from.includes(c))
                    .map((c) =>
                        c.id === intoId
                            ? {
                                  ...c,
                                  rounds: c.rounds + from.reduce((n, f) => n + f.rounds, 0),
                                  golfers: c.golfers + from.reduce((n, f) => n + f.golfers, 0),
                                  aliases: [...c.aliases, ...from.flatMap((f) => [f.name, ...f.aliases])],
                                  tees: [...c.tees, ...from.flatMap((f) => f.tees).filter((tee) => !c.tees.some((own) => own.name === tee.name))],
                              }
                            : c,
                    );
                return { ...s, courses };
            });
        },
        remove: (courseId: string) => set(variant, (s) => ({ ...s, courses: s.courses.filter((c) => c.id !== courseId) })),
        /** B: puts every Round with this old spelling onto a course. */
        mapSpelling(text: string, courseId: string) {
            set(variant, (s) => {
                const spelling = s.spellings.find((sp) => sp.text === text)!;
                return {
                    spellings: s.spellings.map((sp) => (sp.text === text ? { ...sp, courseId } : sp)),
                    courses: s.courses.map((c) =>
                        c.id === courseId
                            ? {
                                  ...c,
                                  rounds: c.rounds + spelling.rounds,
                                  golfers: c.golfers + spelling.golfers,
                                  aliases: c.name === text ? c.aliases : [...c.aliases, text],
                              }
                            : c,
                    ),
                };
            });
        },
    };
}

export type CoursesModel = ReturnType<typeof useCourses>;

/** Lower case, without punctuation or the words every course shares, so spellings compare. */
export function normalise(name: string): string {
    return name
        .toLowerCase()
        .replace(/&/g, ' and ')
        .replace(/[^a-z0-9 ]/g, ' ')
        .replace(/\b(golf|club|gc|country|cc|the|and|course|estate)\b/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

/** Every typed word starts a word of the course's name, area or another spelling. */
export function matches(c: Course, typed: string): boolean {
    const words = normalise(typed).split(' ').filter(Boolean);
    if (words.length === 0) return true;
    const haystack = normalise([c.name, c.area, ...c.aliases].join(' ')).split(' ');
    return words.every((w) => haystack.some((h) => h.startsWith(w)));
}

/** Groups of courses whose first word matches, which may be one course spelt differently (A). */
export function likelyDuplicates(courses: Course[]): Course[][] {
    const groups = new Map<string, Course[]>();
    for (const c of courses) {
        const key = normalise(c.name).split(' ')[0] ?? '';
        if (key === '') continue;
        groups.set(key, [...(groups.get(key) ?? []), c]);
    }
    return [...groups.values()].filter((g) => g.length > 1);
}

export const teeLabel = (tee: Tee) => `${tee.name} · ${tee.holes} holes · Par ${tee.par}`;
