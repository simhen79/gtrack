import { Button, FieldError, Input, Label, Modal, TextField } from '@heroui/react';
import type { PracticeSessionData, SessionItemData } from '@gtrack/types';
import { router } from '@inertiajs/react';
import { useState } from 'react';
import { clock, parseClock } from '../lib/clock';
import { ConfirmName } from './confirm-dialog';

/** The Modal to correct one finished Game's score: mm:ss and setbacks for a timed Game, the number otherwise. */
export function CorrectScore({ session, item, onClose }: { session: PracticeSessionData; item: SessionItemData | null; onClose: () => void }) {
    return (
        <Modal>
            <Modal.Backdrop isOpen={item !== null} onOpenChange={(open) => !open && onClose()}>
                <Modal.Container>
                    <Modal.Dialog className="sm:max-w-[420px]">
                        {item && <ScoreForm key={item.id} session={session} item={item} onClose={onClose} />}
                    </Modal.Dialog>
                </Modal.Container>
            </Modal.Backdrop>
        </Modal>
    );
}

function ScoreForm({ session, item, onClose }: { session: PracticeSessionData; item: SessionItemData; onClose: () => void }) {
    const timed = item.score_entry === 'timer';
    const [value, setValue] = useState(item.score === null ? '' : timed ? clock(item.score) : String(item.score));
    const [setbacks, setSetbacks] = useState(item.setbacks === null ? '' : String(item.setbacks));
    const [errors, setErrors] = useState<Record<string, string>>({});
    const [saving, setSaving] = useState(false);
    const score = timed ? parseClock(value) : /^-?\d+$/.test(value.trim()) ? Number(value) : null;
    const date = new Date(`${session.date}T00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });

    const save = () =>
        router.put(
            `/practice-sessions/${session.id}/items/${item.id}/score`,
            { score, setbacks: timed && setbacks.trim() !== '' ? Number(setbacks) : null },
            {
                preserveScroll: true,
                onStart: () => setSaving(true),
                onFinish: () => setSaving(false),
                onSuccess: onClose,
                onError: setErrors,
            },
        );

    return (
        <form
            className="contents"
            onSubmit={(event) => {
                event.preventDefault();
                if (score !== null) save();
            }}
        >
            <Modal.Header>
                <Modal.Heading>Correct this score</Modal.Heading>
            </Modal.Header>
            <Modal.Body className="flex flex-col gap-4">
                <p className="text-muted">
                    <ConfirmName>{item.name}</ConfirmName> on {date}
                    {item.level !== null && `, Level ${item.level}`}, v{item.version}.
                </p>
                <TextField value={value} onChange={setValue} isInvalid={'score' in errors} validationBehavior="aria" autoFocus>
                    <Label>{timed ? 'Time (mm:ss)' : item.balls ? `Score (of ${item.balls} balls)` : 'Score'}</Label>
                    <Input inputMode={timed || item.score_entry === 'pad' ? 'text' : 'numeric'} className="text-[20px] font-extrabold tabular-nums" />
                    <FieldError>{errors.score}</FieldError>
                </TextField>
                {timed && (
                    <TextField value={setbacks} onChange={setSetbacks} isInvalid={'setbacks' in errors} validationBehavior="aria">
                        <Label>Setbacks</Label>
                        <Input inputMode="numeric" className="tabular-nums" />
                        <FieldError>{errors.setbacks}</FieldError>
                    </TextField>
                )}
            </Modal.Body>
            <Modal.Footer>
                <Button slot="close" variant="tertiary">
                    Cancel
                </Button>
                <Button type="submit" isDisabled={score === null} isPending={saving}>
                    Save score
                </Button>
            </Modal.Footer>
        </form>
    );
}
