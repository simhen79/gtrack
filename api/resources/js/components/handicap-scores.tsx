import type { ScoreBetter } from '@gtrack/types';

/** The handicaps an imported note lists its scores by, highest first, as its rows read. */
const HANDICAPS = ['25+', '20–24', '15–19', '10–14', '5–9', 'Under 5', 'Pro'];

const NOTE = /Scores by handicap \([^)]*\): ([^.]*)\./;

type LevelScores = { level: number | null; scores: number[] };

/**
 * An imported Game's source note, with its "Scores by handicap" line taken out: a list per
 * Level, or a single one without. A note in any other shape comes back whole, with no scores.
 */
export function splitHandicapScores(note: string | null): { levels: LevelScores[]; rest: string } {
    const match = note?.match(NOTE);
    if (!note || !match) return { levels: [], rest: note ?? '' };

    const levels = match[1].split(';').map((part) => {
        const [, level, scores] = part.trim().match(/^(?:level (\d+): )?(.*)$/)!;
        return { level: level ? Number(level) : null, scores: scores.split(',').map(Number) };
    });
    const readable = levels.every((entry) => entry.scores.length === HANDICAPS.length && entry.scores.every(Number.isFinite));

    return readable ? { levels, rest: note.replace(NOTE, '').trim() } : { levels: [], rest: note };
}

/** A score per handicap, down, and Level, across, so it fits the narrow detail pane. Each cell is shaded by how good its score is within the Game. */
export function HandicapScores({ levels, better }: { levels: LevelScores[]; better: ScoreBetter }) {
    const all = levels.flatMap((entry) => entry.scores);
    const [min, max] = [Math.min(...all), Math.max(...all)];
    const shade = (score: number) => {
        const share = max === min ? 0 : (score - min) / (max - min);
        return Math.round((better === 'higher' ? share : 1 - share) * 22);
    };

    return (
        <div>
            <p className="text-[13px] font-bold text-muted">Scores by handicap</p>
            <table className="mt-1 w-full max-w-md border-separate border-spacing-0.5 text-[14px] tabular-nums">
                <thead>
                    <tr className="text-right text-[13px] text-muted">
                        <th scope="col" className="pr-2 text-left font-medium">
                            Handicap
                        </th>
                        {levels.map((entry) => (
                            <th key={entry.level ?? 'all'} scope="col" className="px-2 font-medium whitespace-nowrap">
                                {entry.level ? (
                                    <>
                                        <span className="sr-only">Level </span>
                                        <span aria-hidden>L</span>
                                        {entry.level}
                                    </>
                                ) : (
                                    'Score'
                                )}
                            </th>
                        ))}
                    </tr>
                </thead>
                <tbody>
                    {HANDICAPS.map((handicap, index) => (
                        <tr key={handicap}>
                            <th scope="row" className="py-1 pr-2 text-left font-medium whitespace-nowrap">
                                {handicap}
                            </th>
                            {levels.map((entry) => (
                                <td
                                    key={entry.level ?? 'all'}
                                    className="rounded-[6px] px-2 py-1 text-right font-bold"
                                    style={{ background: `color-mix(in srgb, var(--foreground) ${shade(entry.scores[index])}%, var(--surface-secondary))` }}
                                >
                                    {entry.scores[index]}
                                </td>
                            ))}
                        </tr>
                    ))}
                </tbody>
            </table>
            <p className="mt-1 text-[13px] text-muted">{better === 'higher' ? 'Higher' : 'Lower'} is better. A stronger shade is a better score.</p>
        </div>
    );
}
