// PROTOTYPE (#29 Unplanned Session) — throwaway. Branch prototype/29-unplanned-session only.
// A stub of the server's Generation so the screens have something real-looking to show.
// It follows the spec's rules roughly; the real allocator lives on the server, not here.

export type Cat = 'OTT' | 'APP' | 'SHG' | 'PUT';
export type FacilityKey = 'range_bay' | 'chipping_area' | 'putting_green' | 'practice_bunker';

export const FACILITIES: FacilityKey[] = [
  'range_bay',
  'chipping_area',
  'putting_green',
  'practice_bunker',
];
export const FACILITY_NAME: Record<FacilityKey, string> = {
  range_bay: 'Range bay',
  chipping_area: 'Chipping area',
  putting_green: 'Putting green',
  practice_bunker: 'Practice bunker',
};
export const FACILITY_SHORT: Record<FacilityKey, string> = {
  range_bay: 'Range',
  chipping_area: 'Chipping',
  putting_green: 'Putting',
  practice_bunker: 'Bunker',
};

export const CATS: Cat[] = ['OTT', 'APP', 'SHG', 'PUT'];
export const CAT_NAME: Record<Cat, string> = {
  OTT: 'Off the Tee',
  APP: 'Approach',
  SHG: 'Short Game',
  PUT: 'Putting',
};
export const CAT_BG: Record<Cat, string> = {
  OTT: 'bg-cat-ott',
  APP: 'bg-cat-app',
  SHG: 'bg-cat-shg',
  PUT: 'bg-cat-put',
};
/** The spec's Facilities by SG Category. */
const CAT_FACILITIES: Record<Cat, FacilityKey[]> = {
  OTT: ['range_bay'],
  APP: ['range_bay'],
  SHG: ['chipping_area', 'practice_bunker', 'range_bay'],
  PUT: ['putting_green'],
};
/** Seconds per ball. */
const PACE: Record<FacilityKey, number> = {
  range_bay: 40,
  chipping_area: 75,
  putting_green: 30,
  practice_bunker: 60,
};

/** Sample average of the last 5 Rounds. Approach is weakest, then Short Game. */
export const SG: Record<Cat, number> = { APP: -2.1, SHG: -1.2, PUT: -0.4, OTT: 0.3 };
export const HANDICAP = 12.0;
export const WARM_UP = 5;

export type Ground = { id: string; name: string; facilities: FacilityKey[] };

/** Used when the signed-in golfer has no Practice Grounds yet. */
export const SAMPLE_GROUNDS: Ground[] = [
  { id: 'home', name: 'Home club', facilities: [...FACILITIES] },
  { id: 'city', name: 'City range', facilities: ['range_bay'] },
  { id: 'park', name: 'Short-game park', facilities: ['chipping_area', 'putting_green'] },
];

type Entry = {
  name: string;
  cat: Cat;
  kind: 'game' | 'drill';
  facility: FacilityKey;
  balls: number;
  /** Days since last played; null if never. */
  daysAgo: number | null;
  level?: number;
  focus?: string;
};

// Names from the Catalogue v1; play history and Levels are made up.
const CATALOGUE: Entry[] = [
  {
    name: 'Flag Zone 150+',
    cat: 'APP',
    kind: 'game',
    facility: 'range_bay',
    balls: 10,
    daysAgo: 21,
    level: 2,
    focus: 'Picked for your 150 m+ Approach',
  },
  {
    name: 'Flag Zone 100-150',
    cat: 'APP',
    kind: 'game',
    facility: 'range_bay',
    balls: 10,
    daysAgo: 9,
    level: 3,
  },
  {
    name: 'Club Change 18',
    cat: 'APP',
    kind: 'game',
    facility: 'range_bay',
    balls: 18,
    daysAgo: null,
  },
  {
    name: 'Flag Knockout',
    cat: 'APP',
    kind: 'game',
    facility: 'range_bay',
    balls: 12,
    daysAgo: 14,
    level: 3,
  },
  {
    name: 'Call the Side',
    cat: 'APP',
    kind: 'game',
    facility: 'range_bay',
    balls: 10,
    daysAgo: 3,
    level: 4,
  },
  {
    name: 'Landmark Line',
    cat: 'APP',
    kind: 'game',
    facility: 'range_bay',
    balls: 8,
    daysAgo: 30,
    level: 2,
  },
  {
    name: 'Short Middle Long',
    cat: 'APP',
    kind: 'drill',
    facility: 'range_bay',
    balls: 15,
    daysAgo: 10,
  },
  {
    name: 'Wedge Calibration',
    cat: 'APP',
    kind: 'drill',
    facility: 'range_bay',
    balls: 15,
    daysAgo: 25,
  },
  {
    name: 'Fairway Count',
    cat: 'OTT',
    kind: 'game',
    facility: 'range_bay',
    balls: 10,
    daysAgo: 7,
    level: 3,
  },
  {
    name: 'Danger Side',
    cat: 'OTT',
    kind: 'game',
    facility: 'range_bay',
    balls: 10,
    daysAgo: null,
    focus: 'Worded for your right miss',
  },
  {
    name: 'Five-Ball Fairway',
    cat: 'OTT',
    kind: 'game',
    facility: 'range_bay',
    balls: 5,
    daysAgo: 18,
    level: 2,
  },
  {
    name: 'Three-Tee Line',
    cat: 'OTT',
    kind: 'drill',
    facility: 'range_bay',
    balls: 12,
    daysAgo: 12,
  },
  {
    name: 'Nine-Spot Up-and-Down',
    cat: 'SHG',
    kind: 'game',
    facility: 'chipping_area',
    balls: 9,
    daysAgo: 16,
    level: 2,
  },
  {
    name: 'Up-and-Down Ten',
    cat: 'SHG',
    kind: 'game',
    facility: 'chipping_area',
    balls: 10,
    daysAgo: 5,
    level: 3,
  },
  {
    name: 'Tee Rings',
    cat: 'SHG',
    kind: 'game',
    facility: 'chipping_area',
    balls: 12,
    daysAgo: null,
  },
  {
    name: 'Five-Chip Circles',
    cat: 'SHG',
    kind: 'game',
    facility: 'chipping_area',
    balls: 5,
    daysAgo: 40,
    level: 1,
  },
  {
    name: 'Bunker Rings',
    cat: 'SHG',
    kind: 'game',
    facility: 'practice_bunker',
    balls: 8,
    daysAgo: 28,
    level: 2,
  },
  {
    name: 'Alignment-Stick Y',
    cat: 'SHG',
    kind: 'drill',
    facility: 'chipping_area',
    balls: 10,
    daysAgo: 8,
  },
  {
    name: 'Line in the Sand',
    cat: 'SHG',
    kind: 'drill',
    facility: 'practice_bunker',
    balls: 10,
    daysAgo: 20,
  },
  {
    name: 'Short Clock',
    cat: 'PUT',
    kind: 'game',
    facility: 'putting_green',
    balls: 18,
    daysAgo: 11,
    level: 3,
  },
  {
    name: 'Seven Stations',
    cat: 'PUT',
    kind: 'game',
    facility: 'putting_green',
    balls: 7,
    daysAgo: null,
  },
  {
    name: 'Spiral Stations',
    cat: 'PUT',
    kind: 'game',
    facility: 'putting_green',
    balls: 15,
    daysAgo: 6,
    level: 2,
  },
  {
    name: 'Pars or Better',
    cat: 'PUT',
    kind: 'game',
    facility: 'putting_green',
    balls: 10,
    daysAgo: 19,
    level: 3,
  },
  { name: 'Gate', cat: 'PUT', kind: 'drill', facility: 'putting_green', balls: 10, daysAgo: 4 },
  {
    name: 'Distance Ladder',
    cat: 'PUT',
    kind: 'drill',
    facility: 'putting_green',
    balls: 10,
    daysAgo: 15,
  },
];

export type Setup = {
  groundId: string;
  minutes: number;
  facilities: FacilityKey[];
  /** Range balls; null is no cap. */
  ballCap: number | null;
};

export type Block = { cat: Cat; minutes: number; drillMinutes: number };
export type Skip = { cat: Cat; reason: string };

export type Split = {
  blocks: Block[];
  skipped: Skip[];
  /** Set when the ball cap trimmed the range bay time. */
  capNote: string | null;
};

const fits = (entry: Entry, facilities: FacilityKey[]) => facilities.includes(entry.facility);
const ranked = () => [...CATS].sort((a, b) => SG[a] - SG[b]);
const gameMinutes = (entry: Entry) =>
  Math.max(2, Math.ceil((entry.balls * PACE[entry.facility]) / 60));

/** The live split: which SG Categories, how many minutes each. Cheap enough to run on every change. */
export function split(setup: Setup): Split {
  const usable = (cat: Cat) =>
    CATALOGUE.some(
      (entry) => entry.cat === cat && entry.kind === 'game' && fits(entry, setup.facilities),
    );
  const order = ranked();
  const picked = order.filter(usable).slice(0, 2);
  const last = picked.length ? order.indexOf(picked[picked.length - 1]) : order.length - 1;
  const skipped = order
    .slice(0, last + 1)
    .filter((cat) => !usable(cat))
    .map((cat) => ({
      cat,
      reason: `No ${CAT_FACILITIES[cat]
        .filter((f) => f !== 'range_bay' || cat !== 'SHG')
        .map((f) => FACILITY_NAME[f].toLowerCase())
        .join(' or ')} today`,
    }));

  const budget = Math.max(0, setup.minutes - WARM_UP);
  const shares =
    picked.length === 2
      ? [Math.round((budget * 2) / 3), budget - Math.round((budget * 2) / 3)]
      : [budget];
  let capNote: string | null = null;
  const blocks = picked.map((cat, i) => {
    let minutes = shares[i];
    const onRange = !setup.facilities.some(
      (f) => f !== 'range_bay' && CAT_FACILITIES[cat].includes(f),
    );
    if (setup.ballCap !== null && onRange) {
      const capped = Math.floor((setup.ballCap * PACE.range_bay) / 60);
      if (capped < minutes) {
        capNote = `${setup.ballCap} balls cap the range bay at ${capped} min`;
        minutes = capped;
      }
    }
    return { cat, minutes, drillMinutes: minutes >= 15 ? Math.round(minutes / 3) : 0 };
  });
  return { blocks, skipped, capNote };
}

export type Item = {
  key: string;
  kind: 'warmup' | 'drill' | 'game';
  name: string;
  cat: Cat | null;
  facility: FacilityKey;
  minutes: number;
  balls: number | null;
  level: number | null;
  /** Set for a Game the golfer has never played. */
  startingLevel: boolean;
  focus: string | null;
};

export type Plan = Split & { setup: Setup; items: Item[] };

let keys = 0;
const toItem = (entry: Entry, minutes?: number): Item => ({
  key: `${entry.name}-${keys++}`,
  kind: entry.kind,
  name: entry.name,
  cat: entry.cat,
  facility: entry.facility,
  minutes: minutes ?? gameMinutes(entry),
  balls: entry.facility === 'range_bay' ? entry.balls : null,
  level: entry.kind === 'game' ? (entry.level ?? 2) : null,
  startingLevel: entry.kind === 'game' && entry.daysAgo === null,
  focus: entry.focus ?? null,
});

/** Least recently played first; never played counts as least recent. `seed` rotates for Regenerate. */
const candidates = (cat: Cat, kind: Entry['kind'], facilities: FacilityKey[], seed: number) => {
  const list = CATALOGUE.filter(
    (e) => e.cat === cat && e.kind === kind && fits(e, facilities),
  ).sort((a, b) => (b.daysAgo ?? 999) - (a.daysAgo ?? 999));
  const shift = list.length ? seed % list.length : 0;
  return [...list.slice(shift), ...list.slice(0, shift)];
};

export function generate(setup: Setup, seed = 0): Plan {
  const s = split(setup);
  const byCat: Item[][] = s.blocks.map((block) => {
    const games: Item[] = [];
    const pool = candidates(block.cat, 'game', setup.facilities, seed);
    let left = block.minutes - block.drillMinutes;
    for (const game of pool) {
      const m = gameMinutes(game);
      if (m > left + 2) continue;
      games.push(toItem(game));
      left -= m;
      if (left < 3) break;
    }
    // Nothing fits: take the shortest Game rather than leave the block empty.
    if (!games.length && pool.length)
      games.push(toItem([...pool].sort((x, y) => gameMinutes(x) - gameMinutes(y))[0]));
    // The Drill goes where the block's first Game is, so the golfer doesn't walk between them.
    const drill =
      block.drillMinutes > 0 &&
      candidates(block.cat, 'drill', setup.facilities, seed).find(
        (d) => d.facility === games[0]?.facility,
      );
    return drill ? [toItem(drill, block.drillMinutes), ...games] : games;
  });

  // Group by Facility, the weakest SG Category's Facility first; weakest first within each.
  const flat = byCat.flat();
  const facilityOrder = [...new Set(flat.map((i) => i.facility))];
  const items = facilityOrder.flatMap((f) => flat.filter((i) => i.facility === f));
  const warmUp: Item = {
    key: `warmup-${keys++}`,
    kind: 'warmup',
    name: 'Warm-up',
    cat: null,
    facility: items[0]?.facility ?? 'range_bay',
    minutes: WARM_UP,
    balls: null,
    level: null,
    startingLevel: false,
    focus: null,
  };
  return { ...s, setup, items: [warmUp, ...items] };
}

/** Other picks for a Session Item: same SG Category and kind, fits today, not already in the session. */
export function alternatives(plan: Plan, item: Item): Item[] {
  if (!item.cat) return [];
  const taken = new Set(plan.items.map((i) => i.name));
  return CATALOGUE.filter(
    (e) =>
      e.cat === item.cat &&
      e.kind === item.kind &&
      fits(e, plan.setup.facilities) &&
      !taken.has(e.name),
  ).map((e) => toItem(e, item.kind === 'drill' ? item.minutes : undefined));
}

export function swap(plan: Plan, key: string, next: Item): Plan {
  return { ...plan, items: plan.items.map((i) => (i.key === key ? next : i)) };
}

export const usedMinutes = (plan: Plan) => plan.items.reduce((sum, i) => sum + i.minutes, 0);
export const rangeBalls = (plan: Plan) => plan.items.reduce((sum, i) => sum + (i.balls ?? 0), 0);

/** Stands in for the Generation call: slow, and it fails when the prototype is set offline. */
export function fakeGenerate(setup: Setup, seed: number, online: boolean): Promise<Plan> {
  return new Promise((resolve, reject) =>
    setTimeout(() => (online ? resolve(generate(setup, seed)) : reject(new Error('offline'))), 700),
  );
}
