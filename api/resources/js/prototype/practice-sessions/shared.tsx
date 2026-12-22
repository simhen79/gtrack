/**
 * PROTOTYPE (#34), not for main. The in-memory store and the small pieces every variant uses:
 * score formatting, the status chip, the score editor Modal and the Session Note box.
 * Saving refuses an in_progress session, as the server will.
 */
import { Button, Chip, Input, Label, Modal, TextArea, TextField } from '@heroui/react';
import { useState } from 'react';
import { ConfirmDialog, ConfirmName } from '../../components/confirm-dialog';
import { RETURN_PUTT, SESSIONS, type GameItem, type Session, type Status } from './data';

export const NOTE_LIMIT = 2000;

export type Store = {
    sessions: Session[];
    /** A message when the last save was refused, as the server's 422 would say. */
    refusal: string | null;
    saveScore: (sessionId: string, itemId: string, score: number | null, setbacks?: number | null) => void;
    saveNote: (sessionId: string, note: string) => void;
};

export function useStore(): Store {
    const [sessions, setSessions] = useState(SESSIONS);
    const [refusal, setRefusal] = useState<string | null>(null);

    const update = (sessionId: string, change: (session: Session) => Session) => {
        const session = sessions.find((s) => s.id === sessionId)!;
        if (session.status === 'in_progress') {
            setRefusal('Refused: this Practice Session is still in progress on the phone.');
            return;
        }
        setRefusal(null);
        setSessions((all) => all.map((s) => (s.id === sessionId ? change(s) : s)));
    };

    return {
        sessions,
        refusal,
        saveScore: (sessionId, itemId, score, setbacks) =>
            update(sessionId, (session) => ({
                ...session,
                items: session.items.map((item) =>
                    item.id === itemId && item.kind === 'game' ? { ...item, score, setbacks: score === null ? null : (setbacks ?? item.setbacks) } : item,
                ),
            })),
        saveNote: (sessionId, note) => update(sessionId, (session) => ({ ...session, note: note.trim() === '' ? null : note.slice(0, NOTE_LIMIT) })),
    };
}

export const isLocked = (session: Session) => session.status === 'in_progress';

export function longDate(date: string) {
    return new Date(`${date}T00:00`).toLocaleDateString('en-ZA', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
}

export function shortDate(date: string) {
    return new Date(`${date}T00:00`).toLocaleDateString('en-ZA', { day: 'numeric', month: 'short' });
}

export function monthOf(date: string) {
    return new Date(`${date}T00:00`).toLocaleDateString('en-ZA', { month: 'long', year: 'numeric' });
}

export function mmss(seconds: number) {
    return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

/** A Game's score as it reads: mm:ss for a timed Game, the number otherwise. */
export function formatScore(item: GameItem) {
    if (item.score === null) return '—';
    return item.entry === 'timer' ? mmss(item.score) : String(item.score);
}

/** Whether the score reached the Level's up target or fell to its down target. */
export function verdict(item: GameItem): 'up' | 'down' | null {
    if (item.score === null || item.up === null || item.down === null) return null;
    const beats = (a: number, b: number) => (item.better === 'higher' ? a >= b : a <= b);
    if (beats(item.score, item.up)) return 'up';
    if (beats(item.down, item.score)) return 'down';
    return null;
}

const STATUS: Record<Status, { label: string; color: 'success' | 'danger' | 'warning' }> = {
    completed: { label: 'Completed', color: 'success' },
    abandoned: { label: 'Ended early', color: 'danger' },
    in_progress: { label: 'In progress', color: 'warning' },
};

/** `onSegment` for a selected row: the soft colours are too faint on segment, so it takes the row's text colour. */
export function StatusChip({ status, onSegment = false }: { status: Status; onSegment?: boolean }) {
    if (onSegment) {
        return (
            <Chip size="sm" className="bg-segment-foreground/15 text-segment-foreground">
                {STATUS[status].label}
            </Chip>
        );
    }
    return (
        <Chip size="sm" variant="soft" color={STATUS[status].color}>
            {STATUS[status].label}
        </Chip>
    );
}

export function VersionChip({ version }: { version: number }) {
    return (
        <Chip size="sm" variant="secondary" className="tabular-nums">
            v{version}
        </Chip>
    );
}

export const games = (session: Session) => session.items.filter((item): item is GameItem => item.kind === 'game');

/** Return Putt 18's times per Practice Ground, oldest first, with the best. */
export function returnPuttByGround(sessions: Session[]) {
    const byGround = new Map<string, { date: string; sessionId: string; seconds: number; setbacks: number | null }[]>();
    for (const session of [...sessions].reverse()) {
        for (const item of games(session)) {
            if (item.name !== RETURN_PUTT || item.score === null) continue;
            byGround.set(session.ground, [
                ...(byGround.get(session.ground) ?? []),
                { date: session.date, sessionId: session.id, seconds: item.score, setbacks: item.setbacks },
            ]);
        }
    }
    return [...byGround].map(([ground, times]) => ({ ground, times, best: Math.min(...times.map((time) => time.seconds)) }));
}

/** The Modal to correct or delete one Game's score. Deleting confirms first, as every delete does. */
export function ScoreModal({ session, item, onClose, store }: { session: Session; item: GameItem | null; onClose: () => void; store: Store }) {
    return (
        <Modal>
            <Modal.Backdrop isOpen={item !== null} onOpenChange={(open) => !open && onClose()}>
                <Modal.Container>
                    <Modal.Dialog className="sm:max-w-[420px]">
                        {item && <ScoreForm key={item.id} session={session} item={item} onClose={onClose} store={store} />}
                    </Modal.Dialog>
                </Modal.Container>
            </Modal.Backdrop>
        </Modal>
    );
}

function ScoreForm({ session, item, onClose, store }: { session: Session; item: GameItem; onClose: () => void; store: Store }) {
    const timer = item.entry === 'timer';
    const [value, setValue] = useState(item.score === null ? '' : timer ? mmss(item.score) : String(item.score));
    const [setbacks, setSetbacks] = useState(String(item.setbacks ?? ''));
    const parsed = timer ? parseTime(value) : value.trim() === '' ? null : Number(value);
    const valid = parsed !== null && Number.isFinite(parsed) && parsed >= 0;

    return (
        <>
            <Modal.Header>
                <Modal.Heading>Correct this score</Modal.Heading>
            </Modal.Header>
            <Modal.Body className="flex flex-col gap-4">
                <p className="text-muted">
                    <ConfirmName>{item.name}</ConfirmName> on {longDate(session.date)}
                    {item.level ? `, Level ${item.level}` : ''}, v{item.version}.
                </p>
                <TextField value={value} onChange={setValue} autoFocus>
                    <Label>{timer ? 'Time (mm:ss)' : item.balls ? `Score (of ${item.balls} balls)` : 'Score'}</Label>
                    <Input inputMode={timer ? 'text' : 'numeric'} className="text-[20px] font-extrabold tabular-nums" />
                </TextField>
                {timer && (
                    <TextField value={setbacks} onChange={setSetbacks}>
                        <Label>Setbacks</Label>
                        <Input inputMode="numeric" />
                    </TextField>
                )}
            </Modal.Body>
            <Modal.Footer className="justify-between">
                {item.score !== null ? (
                    <ConfirmDialog
                        trigger="Delete score"
                        heading="Delete this score?"
                        keep="Keep score"
                        onConfirm={() => {
                            store.saveScore(session.id, item.id, null);
                            onClose();
                        }}
                    >
                        <ConfirmName>{formatScore(item)}</ConfirmName> for {item.name} goes. The Game still counts as played, and the Practice Session stays.
                        This can’t be undone.
                    </ConfirmDialog>
                ) : (
                    <span />
                )}
                <div className="flex gap-2">
                    <Button slot="close" variant="tertiary">
                        Cancel
                    </Button>
                    <Button
                        isDisabled={!valid}
                        onPress={() => {
                            store.saveScore(session.id, item.id, parsed, timer && setbacks !== '' ? Number(setbacks) : null);
                            onClose();
                        }}
                    >
                        Save score
                    </Button>
                </div>
            </Modal.Footer>
        </>
    );
}

function parseTime(value: string): number | null {
    const match = value.trim().match(/^(\d+):([0-5]\d)$/);
    return match ? Number(match[1]) * 60 + Number(match[2]) : null;
}

/** The Session Note box: shows the note, edits it in place, and saving an empty one clears it. Not shown for an in_progress session. */
export function NoteBox({ session, store, compact = false }: { session: Session; store: Store; compact?: boolean }) {
    const [editing, setEditing] = useState(false);
    const [draft, setDraft] = useState(session.note ?? '');

    if (isLocked(session)) return null;

    if (!editing) {
        return session.note ? (
            <div className="flex flex-col gap-2">
                <p className={`whitespace-pre-wrap ${compact ? 'text-[14px]' : 'text-[15px]'}`}>{session.note}</p>
                <Button
                    size="sm"
                    variant="ghost"
                    className="self-start"
                    onPress={() => {
                        setDraft(session.note ?? '');
                        setEditing(true);
                    }}
                >
                    Edit Session Note
                </Button>
            </div>
        ) : (
            <Button size="sm" variant="secondary" className="self-start" onPress={() => setEditing(true)}>
                Add a Session Note
            </Button>
        );
    }

    return (
        <div className="flex flex-col gap-2">
            <TextField value={draft} onChange={(value) => setDraft(value.slice(0, NOTE_LIMIT))} aria-label="Session Note" autoFocus>
                <TextArea rows={compact ? 3 : 5} placeholder="What worked, and the feels that worked" />
            </TextField>
            <div className="flex items-center justify-between gap-2">
                <span className="text-[13px] text-muted tabular-nums">
                    {draft.length} / {NOTE_LIMIT}
                </span>
                <div className="flex gap-2">
                    <Button size="sm" variant="tertiary" onPress={() => setEditing(false)}>
                        Cancel
                    </Button>
                    <Button
                        size="sm"
                        onPress={() => {
                            store.saveNote(session.id, draft);
                            setEditing(false);
                        }}
                    >
                        {draft.trim() === '' && session.note ? 'Clear Session Note' : 'Save Session Note'}
                    </Button>
                </div>
            </div>
        </div>
    );
}

/** Shown on an in_progress session in place of editing. */
export function LockedNotice() {
    return (
        <p className="rounded-[18px] bg-surface-secondary p-4 text-[14px] text-muted">
            This Practice Session is still in progress on the phone. Scores lock until it ends, and the Session Note opens then.
        </p>
    );
}

export function groupBy<T>(items: T[], key: (item: T) => string): [string, T[]][] {
    const groups = new Map<string, T[]>();
    for (const item of items) groups.set(key(item), [...(groups.get(key(item)) ?? []), item]);
    return [...groups];
}
