/**
 * PROTOTYPE (#35), not for main. A copy of the web prototype's data.ts. Sample Practice Grounds, Catalogue Games and a simplified Weekly
 * Plan generator held in memory. The generator follows the spec closely enough to judge the
 * screens: 50/25/15/10 across the week by rank, at most two SG Categories a session, only what a
 * visit's Facilities allow, 5-minute steps, picked SG Categories split 2:1 towards the weaker.
 * Names are from database/catalogue/v1.yaml.
 */
export type SgCategoryKey = 'ott' | 'app' | 'shg' | 'put';

export type Facility = 'range_bay' | 'chipping_area' | 'practice_bunker' | 'putting_green';

export const FACILITY_NAME: Record<Facility, string> = {
  range_bay: 'Range Bay',
  chipping_area: 'Chipping Area',
  practice_bunker: 'Practice Bunker',
  putting_green: 'Putting Green',
};

/** Facilities by SG Category, from the spec. */
export const ALLOWS: Record<SgCategoryKey, Facility[]> = {
  ott: ['range_bay'],
  app: ['range_bay'],
  shg: ['chipping_area', 'practice_bunker', 'range_bay'],
  put: ['putting_green'],
};

export type Ground = { id: string; name: string; facilities: Facility[] };

export const GROUNDS: Ground[] = [
  {
    id: 'riverside',
    name: 'Riverside Club',
    facilities: ['range_bay', 'chipping_area', 'practice_bunker', 'putting_green'],
  },
  { id: 'northgate', name: 'Northgate Range', facilities: ['range_bay'] },
  { id: 'parkgreen', name: 'Park Short Course', facilities: ['chipping_area', 'putting_green'] },
];

export const groundOf = (id: string) => GROUNDS.find((ground) => ground.id === id)!;

/** Weakest first, from the last 5 Rounds. A new Round re-ranks to RANK_AFTER_ROUND. */
export const RANK: SgCategoryKey[] = ['app', 'shg', 'put', 'ott'];
export const RANK_AFTER_ROUND: SgCategoryKey[] = ['put', 'app', 'shg', 'ott'];
export const SHARES = [50, 25, 15, 10];

type GameDef = { name: string; facility: Facility; minutes: number; level: number | null };

const GAMES: Record<SgCategoryKey, GameDef[]> = {
  app: [
    { name: 'Flag Zone 50-100', facility: 'range_bay', minutes: 10, level: 3 },
    { name: 'Club Change 18', facility: 'range_bay', minutes: 15, level: 2 },
    { name: 'Flag Knockout', facility: 'range_bay', minutes: 10, level: 4 },
    { name: 'Club Climb', facility: 'range_bay', minutes: 10, level: 2 },
    { name: 'Flag Zone 100-150', facility: 'range_bay', minutes: 10, level: 3 },
  ],
  ott: [
    { name: 'Fairway Count', facility: 'range_bay', minutes: 10, level: 3 },
    { name: 'Danger Side', facility: 'range_bay', minutes: 10, level: 2 },
    { name: 'Five-Ball Fairway', facility: 'range_bay', minutes: 10, level: 1 },
  ],
  shg: [
    { name: 'Nine-Spot Up-and-Down', facility: 'chipping_area', minutes: 15, level: 2 },
    { name: 'Tee Rings', facility: 'chipping_area', minutes: 10, level: 3 },
    { name: 'Bunker Rings', facility: 'practice_bunker', minutes: 10, level: 1 },
    { name: 'Club-Length Chips', facility: 'range_bay', minutes: 10, level: 2 },
    { name: 'Five-Chip Circles', facility: 'chipping_area', minutes: 10, level: 4 },
  ],
  put: [
    { name: 'Short Clock', facility: 'putting_green', minutes: 10, level: 2 },
    { name: 'Seven Stations', facility: 'putting_green', minutes: 10, level: 3 },
    { name: 'Return Putt 18', facility: 'putting_green', minutes: 15, level: null },
    { name: 'Past but Not Far', facility: 'putting_green', minutes: 10, level: 1 },
  ],
};

const DRILLS: Record<SgCategoryKey, { name: string; facility: Facility }[]> = {
  app: [
    { name: 'Wedge Calibration', facility: 'range_bay' },
    { name: 'Random Club', facility: 'range_bay' },
  ],
  ott: [{ name: 'Three-Tee Line', facility: 'range_bay' }],
  shg: [
    { name: 'Headcover Behind the Ball', facility: 'chipping_area' },
    { name: 'Line in the Sand', facility: 'practice_bunker' },
  ],
  put: [
    { name: 'Gate', facility: 'putting_green' },
    { name: 'Distance Ladder', facility: 'putting_green' },
  ],
};

export type Item =
  | { id: string; kind: 'warmup'; minutes: number }
  | {
      id: string;
      kind: 'drill';
      category: SgCategoryKey;
      name: string;
      facility: Facility;
      minutes: number;
    }
  | {
      id: string;
      kind: 'game';
      category: SgCategoryKey;
      name: string;
      facility: Facility;
      minutes: number;
      level: number | null;
    };

export type Visit = {
  /** ISO date. */
  date: string;
  ground: string;
  minutes: number;
  facilities: Facility[];
  /** Empty means automatic. */
  picked: SgCategoryKey[];
};

export type Split = { category: SgCategoryKey; minutes: number };

export type SessionStatus = 'planned' | 'in_progress' | 'completed';

export type PlannedSession = Visit & {
  id: string;
  status: SessionStatus;
  split: Split[];
  items: Item[];
  rebuilt?: boolean;
};

export type Plan = {
  start: string;
  sessions: PlannedSession[];
  notes: string[];
  rank: SgCategoryKey[];
};

export const WARM_UP = 5;
const round5 = (n: number) => Math.round(n / 5) * 5;
const allowed = (category: SgCategoryKey, facilities: Facility[]) =>
  ALLOWS[category].some((facility) => facilities.includes(facility));

/** The week's target minutes per SG Category, over the visits left to automatic. */
export function targets(visits: Visit[], rank = RANK): Split[] {
  const total = visits
    .filter((visit) => visit.picked.length === 0)
    .reduce((sum, visit) => sum + visit.minutes - WARM_UP, 0);
  return rank.map((category, index) => ({
    category,
    minutes: round5((total * SHARES[index]) / 100),
  }));
}

/** Shares each visit's minutes out by SG Category. Notes say where a share couldn't go. */
export function splitWeek(visits: Visit[], rank = RANK): { splits: Split[][]; notes: string[] } {
  const notes: string[] = [];
  const free = visits.map((visit) => (visit.picked.length ? 0 : visit.minutes - WARM_UP));
  const splits: Split[][] = visits.map((visit) => pickedSplit(visit, rank));
  let carry = 0;

  // The SG Category with the fewest visits that allow it goes first, so it isn't crowded out.
  const eligible = (category: SgCategoryKey) =>
    visits.filter((visit) => !visit.picked.length && allowed(category, visit.facilities)).length;
  const order = targets(visits, rank).sort(
    (a, b) =>
      eligible(a.category) - eligible(b.category) ||
      rank.indexOf(a.category) - rank.indexOf(b.category),
  );

  order.forEach(({ category, minutes }) => {
    let need = minutes + carry;
    carry = 0;
    visits.forEach((visit, index) => {
      if (
        need <= 0 ||
        free[index] <= 0 ||
        splits[index].length >= 2 ||
        !allowed(category, visit.facilities)
      )
        return;
      const take = Math.min(free[index], need);
      splits[index].push({ category, minutes: take });
      free[index] -= take;
      need -= take;
    });
    if (need > 0) {
      carry = need;
      notes.push(
        eligible(category)
          ? `${need} min of ${CATEGORY_NAME[category]} didn't fit: its visits already cover two SG Categories.`
          : `${need} min of ${CATEGORY_NAME[category]} had no visit with ${facilityList(ALLOWS[category])}, so it moved to the next SG Category.`,
      );
    }
  });

  // Minutes no SG Category could take go to the visit's first one.
  visits.forEach((visit, index) => {
    if (free[index] > 0 && splits[index].length) splits[index][0].minutes += free[index];
    if (free[index] > 0 && !splits[index].length) {
      const category = rank.find((key) => allowed(key, visit.facilities));
      if (category) splits[index].push({ category, minutes: free[index] });
    }
  });

  return { splits, notes };
}

function pickedSplit(visit: Visit, rank: SgCategoryKey[]): Split[] {
  const free = visit.minutes - WARM_UP;
  if (visit.picked.length === 1) return [{ category: visit.picked[0], minutes: free }];
  if (visit.picked.length === 2) {
    const [weaker, stronger] = [...visit.picked].sort((a, b) => rank.indexOf(a) - rank.indexOf(b));
    const first = round5((free * 2) / 3);
    return [
      { category: weaker, minutes: first },
      { category: stronger, minutes: free - first },
    ];
  }
  return [];
}

let nextId = 0;
const id = (prefix: string) => `${prefix}-${++nextId}`;

/** Fills a session's split with a warm-up, then about ⅓ Drill and ⅔ Games per SG Category. */
export function itemsFor(split: Split[], facilities: Facility[], offset = 0): Item[] {
  const items: Item[] = [{ id: id('item'), kind: 'warmup', minutes: WARM_UP }];
  split.forEach(({ category, minutes }) => {
    let left = minutes;
    const drill = DRILLS[category].find((candidate) => facilities.includes(candidate.facility));
    if (drill && minutes >= 20) {
      const drillMinutes = round5(minutes / 3);
      items.push({ id: id('item'), kind: 'drill', category, ...drill, minutes: drillMinutes });
      left -= drillMinutes;
    }
    const games = GAMES[category].filter((game) => facilities.includes(game.facility));
    for (let index = 0; left > 0 && games.length; index++) {
      const game = games[(index + offset) % games.length];
      const take = Math.min(left, game.minutes);
      items.push({
        id: id('item'),
        kind: 'game',
        category,
        name: game.name,
        facility: game.facility,
        level: game.level,
        minutes: take,
      });
      left -= take;
    }
  });
  return items;
}

/** Another Game in the same SG Category and Facilities, for Swap. */
export function swapFor(
  item: Extract<Item, { kind: 'game' }>,
  facilities: Facility[],
  taken: string[],
): Item | null {
  const options = GAMES[item.category].filter(
    (game) => facilities.includes(game.facility) && !taken.includes(game.name),
  );
  if (!options.length) return null;
  const game = options[0];
  return { ...item, id: id('item'), name: game.name, facility: game.facility, level: game.level };
}

export function generate(start: string, visits: Visit[], rank = RANK): Plan {
  const sorted = [...visits].sort((a, b) => a.date.localeCompare(b.date));
  const { splits, notes } = splitWeek(sorted, rank);
  return {
    start,
    rank,
    notes,
    sessions: sorted.map((visit, index) => ({
      ...visit,
      id: id('session'),
      status: 'planned',
      split: splits[index],
      items: itemsFor(splits[index], visit.facilities, index),
    })),
  };
}

/** Only unplayed sessions get new Session Items; played and lapsed ones stay as they were. */
export function rebuild(plan: Plan, today: string, rank = RANK_AFTER_ROUND): Plan {
  const fresh = generate(plan.start, plan.sessions, rank);
  return {
    ...plan,
    rank,
    notes: fresh.notes,
    sessions: plan.sessions.map((session, index) =>
      session.status === 'planned' && session.date >= today
        ? {
            ...session,
            split: fresh.sessions[index].split,
            items: itemsFor(fresh.sessions[index].split, session.facilities, index + 2),
            rebuilt: true,
          }
        : { ...session, rebuilt: false },
    ),
  };
}

export const CATEGORY_NAME: Record<SgCategoryKey, string> = {
  ott: 'Off the Tee',
  app: 'Approach',
  shg: 'Short Game',
  put: 'Putting',
};

export const facilityList = (facilities: Facility[]) => {
  const names = facilities.map((facility) => FACILITY_NAME[facility]);
  return names.length > 1
    ? `${names.slice(0, -1).join(', ')} or ${names.at(-1)}`
    : (names[0] ?? 'no Facility');
};

/** Today, fixed so the sample week always shows played, lapsed and coming days. */
export const TODAY = '2026-12-22';

export function addDays(iso: string, days: number) {
  const date = new Date(`${iso}T12:00:00`);
  date.setDate(date.getDate() + days);
  return date.toISOString().slice(0, 10);
}

export const weekOf = (start: string) =>
  [0, 1, 2, 3, 4, 5, 6].map((offset) => addDays(start, offset));

export const dayName = (iso: string, style: 'short' | 'long' = 'short') =>
  new Date(`${iso}T12:00:00`).toLocaleDateString('en-GB', { weekday: style });
export const dayNumber = (iso: string) => new Date(`${iso}T12:00:00`).getDate();
export const longDate = (iso: string) =>
  new Date(`${iso}T12:00:00`).toLocaleDateString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
export const shortDate = (iso: string) =>
  new Date(`${iso}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

export type DayState = 'rest' | 'planned' | 'today' | 'completed' | 'in_progress' | 'lapsed';

export function dayState(session: PlannedSession | undefined, date: string): DayState {
  if (!session) return 'rest';
  if (session.status !== 'planned') return session.status;
  if (date < TODAY) return 'lapsed';
  return date === TODAY ? 'today' : 'planned';
}

/** A plan that started on Saturday: Saturday played, Sunday lapsed, today and two more to come. */
export function sampleActivePlan(): Plan {
  const start = addDays(TODAY, -3);
  const plan = generate(start, [
    {
      date: addDays(TODAY, -3),
      ground: 'riverside',
      minutes: 60,
      facilities: groundOf('riverside').facilities,
      picked: [],
    },
    {
      date: addDays(TODAY, -2),
      ground: 'northgate',
      minutes: 45,
      facilities: ['range_bay'],
      picked: [],
    },
    {
      date: TODAY,
      ground: 'riverside',
      minutes: 90,
      facilities: groundOf('riverside').facilities,
      picked: [],
    },
    {
      date: addDays(TODAY, 2),
      ground: 'parkgreen',
      minutes: 45,
      facilities: groundOf('parkgreen').facilities,
      picked: ['put'],
    },
    {
      date: addDays(TODAY, 3),
      ground: 'northgate',
      minutes: 60,
      facilities: ['range_bay'],
      picked: [],
    },
  ]);
  plan.sessions[0].status = 'completed';
  return plan;
}

/** What a new plan starts from: the last plan's visit pattern, from today. */
export function sampleDraft(): Visit[] {
  return [
    {
      date: TODAY,
      ground: 'riverside',
      minutes: 90,
      facilities: groundOf('riverside').facilities,
      picked: [],
    },
    {
      date: addDays(TODAY, 2),
      ground: 'northgate',
      minutes: 45,
      facilities: ['range_bay'],
      picked: [],
    },
    {
      date: addDays(TODAY, 4),
      ground: 'parkgreen',
      minutes: 45,
      facilities: groundOf('parkgreen').facilities,
      picked: [],
    },
    {
      date: addDays(TODAY, 5),
      ground: 'riverside',
      minutes: 60,
      facilities: groundOf('riverside').facilities,
      picked: [],
    },
  ];
}
