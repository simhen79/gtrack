import { Button, FieldError, TextArea, TextField } from '@heroui/react';
import type { PracticeSessionData } from '@gtrack/types';
import { router, usePage } from '@inertiajs/react';
import { useState } from 'react';

export const SESSION_NOTE_LIMIT = 2000;

/**
 * A Practice Session's Session Note, once it's over: the note with Edit Session Note, or Add a
 * Session Note when there's none. Edits in place; saving it empty clears it.
 */
export function SessionNote({ session }: { session: PracticeSessionData }) {
    const { errors } = usePage<{ errors: Record<string, string> }>().props;
    const [editing, setEditing] = useState(false);
    const [draft, setDraft] = useState(session.session_note ?? '');
    const [saving, setSaving] = useState(false);
    const clearing = draft.trim() === '' && session.session_note !== null;

    const save = () =>
        router.put(
            `/practice-sessions/${session.id}/note`,
            { session_note: draft },
            {
                preserveScroll: true,
                onStart: () => setSaving(true),
                onFinish: () => setSaving(false),
                onSuccess: () => setEditing(false),
            },
        );

    return (
        <section className="flex flex-col gap-3 rounded-[18px] bg-surface-secondary p-5">
            <h3 className="text-[13px] font-bold text-muted">Session Note</h3>
            {!editing && session.session_note !== null && (
                <>
                    <p className="text-[15px] whitespace-pre-wrap">{session.session_note}</p>
                    <Button
                        size="sm"
                        variant="ghost"
                        className="self-start"
                        onPress={() => {
                            setDraft(session.session_note ?? '');
                            setEditing(true);
                        }}
                    >
                        Edit Session Note
                    </Button>
                </>
            )}
            {!editing && session.session_note === null && (
                <Button size="sm" variant="secondary" className="self-start" onPress={() => setEditing(true)}>
                    Add a Session Note
                </Button>
            )}
            {editing && (
                <>
                    <TextField value={draft} onChange={setDraft} aria-label="Session Note" isInvalid={'session_note' in errors} autoFocus>
                        <TextArea rows={5} maxLength={SESSION_NOTE_LIMIT} placeholder="What worked, and the feels that worked" />
                        <FieldError>{errors.session_note}</FieldError>
                    </TextField>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[13px] text-muted tabular-nums">
                            {draft.length} / {SESSION_NOTE_LIMIT.toLocaleString('en-ZA')}
                        </span>
                        <div className="flex gap-2">
                            <Button size="sm" variant="tertiary" onPress={() => setEditing(false)}>
                                Cancel
                            </Button>
                            <Button size="sm" isPending={saving} onPress={save}>
                                {clearing ? 'Clear Session Note' : 'Save Session Note'}
                            </Button>
                        </div>
                    </div>
                </>
            )}
        </section>
    );
}
