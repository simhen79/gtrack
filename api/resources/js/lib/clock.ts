/** A timed Game's seconds as mm:ss, such as "22:30". */
export const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

/** "22:30" back to seconds, or null when it isn't mm:ss. */
export function parseClock(value: string): number | null {
    const match = value.trim().match(/^(\d+):([0-5]\d)$/);
    return match ? Number(match[1]) * 60 + Number(match[2]) : null;
}
