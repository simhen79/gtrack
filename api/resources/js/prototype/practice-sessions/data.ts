/**
 * PROTOTYPE (#34), not for main. Sample Practice Sessions held in memory, so every case the
 * ticket names shows up: completed and abandoned sessions, one in_progress, an unfinished Game,
 * a Game played at two versions, Variations, Drills, and Return Putt 18 at two Practice Grounds.
 * Game names, scoring and Level targets are from database/catalogue/v1.yaml.
 */
import type { SgCategoryKey } from '../../components/sg-category';

export type Status = 'completed' | 'abandoned' | 'in_progress';

export type Item =
    | { id: string; kind: 'warmup'; minutes: number }
    | { id: string; kind: 'drill'; category: SgCategoryKey; name: string; facility: string; minutes: number }
    | {
          id: string;
          kind: 'game';
          category: SgCategoryKey;
          name: string;
          facility: string;
          minutes: number;
          version: number;
          /** Null for Return Putt 18, which has no Levels. */
          level: number | null;
          up: number | null;
          down: number | null;
          variation: string | null;
          better: 'higher' | 'lower';
          entry: 'counter' | 'pad' | 'timer';
          balls: number | null;
          /** Null when the Game wasn't finished: it counts as played but saves no score. */
          score: number | null;
          setbacks: number | null;
      };

export type GameItem = Extract<Item, { kind: 'game' }>;

export type Session = {
    id: string;
    date: string;
    ground: string;
    status: Status;
    minutes: number;
    note: string | null;
    items: Item[];
};

export const RETURN_PUTT = 'Return Putt 18';

type GameDef = Omit<GameItem, 'id' | 'kind' | 'minutes' | 'level' | 'version' | 'variation' | 'score' | 'setbacks' | 'up' | 'down'> & {
    targets: Record<number, [up: number, down: number]>;
};

const GAMES: Record<string, GameDef> = {
    flag50: { name: 'Flag Zone 50-100', category: 'app', facility: 'Range Bay', better: 'higher', entry: 'counter', balls: 10, targets: t(5, 3) },
    clubChange: { name: 'Club Change 18', category: 'app', facility: 'Range Bay', better: 'higher', entry: 'counter', balls: 18, targets: t(10, 6) },
    fairway: { name: 'Fairway Count', category: 'ott', facility: 'Range Bay', better: 'higher', entry: 'counter', balls: 10, targets: t(6, 3) },
    dangerSide: { name: 'Danger Side', category: 'ott', facility: 'Range Bay', better: 'higher', entry: 'pad', balls: 10, targets: t(5, 1) },
    nineSpot: { name: 'Nine-Spot Up-and-Down', category: 'shg', facility: 'Chipping Area', better: 'lower', entry: 'counter', balls: 9, targets: t(22, 27) },
    teeRings: { name: 'Tee Rings', category: 'shg', facility: 'Chipping Area', better: 'higher', entry: 'pad', balls: 12, targets: t(18, 10) },
    bunker: { name: 'Bunker Rings', category: 'shg', facility: 'Practice Bunker', better: 'higher', entry: 'pad', balls: 8, targets: t(8, 4) },
    shortClock: { name: 'Short Clock', category: 'put', facility: 'Putting Green', better: 'higher', entry: 'counter', balls: 18, targets: t(14, 10) },
    sevenStations: { name: 'Seven Stations', category: 'put', facility: 'Putting Green', better: 'higher', entry: 'counter', balls: 7, targets: t(5, 3) },
    returnPutt: { name: RETURN_PUTT, category: 'put', facility: 'Putting Green', better: 'lower', entry: 'timer', balls: null, targets: {} },
};

function t(up: number, down: number): Record<number, [number, number]> {
    return Object.fromEntries([1, 2, 3, 4, 5].map((level) => [level, [up, down]]));
}

let next = 0;
const id = () => `item-${++next}`;

function game(
    key: keyof typeof GAMES,
    {
        level = null,
        version = 1,
        variation = null,
        score,
        setbacks = null,
        minutes = 12,
    }: { level?: number | null; version?: number; variation?: string | null; score: number | null; setbacks?: number | null; minutes?: number },
): Item {
    const { targets, ...def } = GAMES[key];
    const [up, down] = level ? targets[level] : [null, null];
    return { id: id(), kind: 'game', ...def, minutes, level, version, variation, up, down, score, setbacks };
}

const warmup = (minutes = 10): Item => ({ id: id(), kind: 'warmup', minutes });
const drill = (category: SgCategoryKey, name: string, facility: string, minutes = 10): Item => ({ id: id(), kind: 'drill', category, name, facility, minutes });

const RIVERSIDE = 'Riverside Club';
const NORTHGATE = 'Northgate Range';

export const PRACTICE_GROUNDS = [RIVERSIDE, NORTHGATE];

export const SESSIONS: Session[] = [
    {
        id: 's9',
        date: '2026-12-22',
        ground: RIVERSIDE,
        status: 'in_progress',
        minutes: 90,
        note: null,
        items: [
            warmup(),
            game('fairway', { level: 3, score: 6, minutes: 15 }),
            game('flag50', { level: 4, variation: 'Back-left flag, into the wind', score: null }),
            drill('put', 'Gate', 'Putting Green'),
            game('shortClock', { level: 2, score: null }),
        ],
    },
    {
        id: 's8',
        date: '2026-12-19',
        ground: NORTHGATE,
        status: 'completed',
        minutes: 120,
        note: 'Return Putt felt quick: reading the second putt while walking to the ball. Wedges came off the face high; ball back an inch fixed it by the last few.',
        items: [
            warmup(),
            game('flag50', { level: 4, variation: 'Short-sided pin, carry the bunker', score: 6 }),
            game('clubChange', { level: 3, version: 2, score: 11, minutes: 18 }),
            drill('app', 'Wedge Calibration', 'Range Bay'),
            game('returnPutt', { score: 1298, setbacks: 3, minutes: 25 }),
            game('sevenStations', { level: 3, score: 4 }),
        ],
    },
    {
        id: 's7',
        date: '2026-12-15',
        ground: RIVERSIDE,
        status: 'abandoned',
        minutes: 90,
        note: 'Rain came in after the bunker. Bunker Rings at Level 2 is too easy now.',
        items: [warmup(), game('bunker', { level: 2, score: 9 }), game('nineSpot', { level: 3, score: null }), game('dangerSide', { level: 2, score: null })],
    },
    {
        id: 's6',
        date: '2026-12-11',
        ground: RIVERSIDE,
        status: 'completed',
        minutes: 120,
        note: null,
        items: [
            warmup(),
            game('fairway', { level: 3, variation: 'Tight fairway, OB right', score: 5, minutes: 15 }),
            game('dangerSide', { level: 2, score: 6 }),
            game('returnPutt', { score: 1421, setbacks: 6, minutes: 25 }),
            game('teeRings', { level: 3, score: 17 }),
        ],
    },
    {
        id: 's5',
        date: '2026-12-06',
        ground: NORTHGATE,
        status: 'completed',
        minutes: 90,
        note: 'Club Change 18 v2 reads better than v1: changing club after every ball instead of every three.',
        items: [
            warmup(),
            game('clubChange', { level: 3, version: 2, score: 9, minutes: 18 }),
            game('flag50', { level: 3, score: 7 }),
            game('returnPutt', { score: 1355, setbacks: 4, minutes: 25 }),
        ],
    },
    {
        id: 's4',
        date: '2026-11-29',
        ground: RIVERSIDE,
        status: 'completed',
        minutes: 90,
        note: null,
        items: [
            warmup(),
            game('nineSpot', { level: 3, variation: 'Downhill lies only', score: 24 }),
            drill('shg', 'Headcover Behind the Ball', 'Chipping Area'),
            game('returnPutt', { score: 1502, setbacks: 8, minutes: 25 }),
        ],
    },
    {
        id: 's3',
        date: '2026-11-22',
        ground: NORTHGATE,
        status: 'completed',
        minutes: 90,
        note: 'First Return Putt here. Greens are slower than Riverside, so the times won’t compare.',
        items: [
            warmup(),
            game('clubChange', { level: 3, version: 1, score: 10, minutes: 18 }),
            game('flag50', { level: 3, score: 5 }),
            game('returnPutt', { score: 1440, setbacks: 5, minutes: 25 }),
        ],
    },
    {
        id: 's2',
        date: '2026-11-15',
        ground: RIVERSIDE,
        status: 'abandoned',
        minutes: 60,
        note: null,
        items: [warmup(), game('fairway', { level: 2, score: 7, minutes: 15 }), game('teeRings', { level: 3, score: null })],
    },
    {
        id: 's1',
        date: '2026-11-08',
        ground: RIVERSIDE,
        status: 'completed',
        minutes: 120,
        note: 'Baseline day. Everything at the Starting Levels.',
        items: [
            warmup(),
            game('fairway', { level: 2, score: 6, minutes: 15 }),
            game('flag50', { level: 3, score: 6 }),
            game('nineSpot', { level: 3, score: 26 }),
            game('returnPutt', { score: 1563, setbacks: 9, minutes: 25 }),
        ],
    },
];
