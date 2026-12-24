import { ArrowDown, ArrowUp } from '@gravity-ui/icons';
import type { AdminBaselineData } from '@gtrack/types';
import { Button, Card, Chip, FieldError, Form, Input, Label, Sheet, TextField } from '@heroui/react';
import { Head, router, useForm } from '@inertiajs/react';
import { useState } from 'react';
import { AdminTabs } from '../../components/admin-tabs';
import { ConfirmDialog, ConfirmName } from '../../components/confirm-dialog';
import type { ShellProps } from '../../layouts/app-shell';
import { useFocusFirstError } from '../../lib/forms';
import { useMediaQuery } from '../../lib/media';

type Props = {
    baselines: AdminBaselineData[];
    /** The flyout is open on a new Baseline. */
    adding: boolean;
};

const INDEX = '/admin/baselines';

/** Changes keep the page as it was, such as the flyout open on the Baseline. */
const STAY = { preserveScroll: true, preserveState: true } as const;

/** Selected but not an action: `highlight` lime, per the design-system README's second principle. */
const LIT = 'bg-highlight text-highlight-foreground';

const roundsUsing = (rounds: number) => (rounds === 1 ? '1 Round' : `${rounds} Rounds`);

/**
 * The one list of Baselines every golfer picks from, in the order they see it, each opening in a
 * flyout to rename, make the list default, retire or delete.
 */
export default function Baselines({ baselines, adding }: Props) {
    const [openId, setOpenId] = useState<string | null>(null);
    // Read from the props, so the flyout shows a Baseline as it is after each change.
    const open = baselines.find((baseline) => baseline.id === openId) ?? null;

    return (
        <div className="flex max-w-3xl flex-col gap-4">
            <Head title="Baselines" />
            <AdminTabs />

            <Card>
                <Card.Header>
                    <Card.Description>
                        Golfers pick a Baseline for each Round from this list, in this order. A retired Baseline can’t be picked for a new Round; Rounds on it
                        keep it.
                    </Card.Description>
                </Card.Header>
                <Card.Content className="flex flex-col gap-1.5">
                    {baselines.map((baseline, index) => (
                        <BaselineRow
                            key={baseline.id}
                            baseline={baseline}
                            isOpen={open?.id === baseline.id}
                            isFirst={index === 0}
                            isLast={index === baselines.length - 1}
                            onOpen={() => setOpenId(baseline.id)}
                        />
                    ))}
                </Card.Content>
            </Card>

            <BaselineSheet
                baseline={open}
                isOpen={adding || open !== null}
                onClose={() => {
                    setOpenId(null);
                    if (adding) router.get(INDEX, {}, { ...STAY, replace: true });
                }}
            />
        </div>
    );
}

Baselines.layout = { title: 'Baselines', action: { label: 'Add a Baseline', href: `${INDEX}/create` } } satisfies ShellProps;

function BaselineRow({
    baseline,
    isOpen,
    isFirst,
    isLast,
    onOpen,
}: {
    baseline: AdminBaselineData;
    isOpen: boolean;
    isFirst: boolean;
    isLast: boolean;
    onOpen: () => void;
}) {
    const move = (direction: 'up' | 'down') => router.post(`${INDEX}/${baseline.id}/move`, { direction }, STAY);

    return (
        <div className={`flex items-center gap-2 rounded-[18px] pr-2 ${isOpen ? LIT : 'bg-surface-secondary hover:bg-surface-tertiary'}`}>
            <button type="button" onClick={onOpen} className="flex min-w-0 grow items-center gap-3 px-4 py-3 text-left text-[14px]">
                <span className={`truncate font-bold ${baseline.retired && !isOpen ? 'text-muted' : ''}`}>{baseline.name}</span>
                {baseline.is_default && (
                    <Chip size="sm" color="success">
                        List default
                    </Chip>
                )}
                {baseline.retired && <Chip size="sm">Retired</Chip>}
                <span className={`ml-auto shrink-0 text-[12px] tabular-nums ${isOpen ? '' : 'text-muted'}`}>{roundsUsing(baseline.rounds)}</span>
            </button>
            <Button isIconOnly size="sm" variant="ghost" aria-label={`Move ${baseline.name} up`} isDisabled={isFirst} onPress={() => move('up')}>
                <ArrowUp className="size-4" />
            </Button>
            <Button isIconOnly size="sm" variant="ghost" aria-label={`Move ${baseline.name} down`} isDisabled={isLast} onPress={() => move('down')}>
                <ArrowDown className="size-4" />
            </Button>
        </div>
    );
}

/** From the right at tablet width and up, as Admin › Courses' flyout is; from the bottom on a phone. */
function BaselineSheet({ baseline, isOpen, onClose }: { baseline: AdminBaselineData | null; isOpen: boolean; onClose: () => void }) {
    const right = useMediaQuery('(min-width: 48rem)');

    return (
        <Sheet isOpen={isOpen} onOpenChange={(stillOpen) => !stillOpen && onClose()} placement={right ? 'right' : 'bottom'}>
            <Sheet.Backdrop variant="transparent">
                <Sheet.Content className={right ? 'w-full max-w-[520px]' : 'max-h-[90vh]'}>
                    {/* Square on the edge it slides in from, so it reads as attached to the screen. */}
                    <Sheet.Dialog aria-label={baseline?.name ?? 'Add a Baseline'} className={right ? 'rounded-r-none' : 'rounded-b-none'}>
                        {isOpen && <Editor key={baseline?.id ?? 'new'} baseline={baseline} onDone={onClose} />}
                    </Sheet.Dialog>
                </Sheet.Content>
            </Sheet.Backdrop>
        </Sheet>
    );
}

/** Save is never disabled: a refused save marks the name and moves to it. */
function Editor({ baseline, onDone }: { baseline: AdminBaselineData | null; onDone: () => void }) {
    const form = useForm({ name: baseline?.name ?? '' });
    const onError = useFocusFirstError();
    const [error, setError] = useState<string | null>(null);
    // Retiring, deleting and making the list default refuse under the flyout's footer.
    const act = { ...STAY, onError: (errors: Record<string, string>) => setError(errors.baseline ?? null) };

    const save = () => {
        const visit = { ...STAY, onError, onSuccess: baseline ? undefined : onDone };
        if (baseline) {
            form.put(`${INDEX}/${baseline.id}`, visit);
        } else {
            form.post(INDEX, visit);
        }
    };

    return (
        <Form
            validationBehavior="aria"
            className="contents"
            onSubmit={(event) => {
                event.preventDefault();
                save();
            }}
        >
            <Sheet.Header>
                <Sheet.Heading className="text-[20px] font-extrabold">{baseline ? baseline.name : 'Add a Baseline'}</Sheet.Heading>
                {baseline && (
                    <p className="text-[13px] text-muted">
                        {roundsUsing(baseline.rounds)} across golfers{baseline.retired ? ' · Retired' : ''}
                        {baseline.is_default ? ' · List default' : ''}
                    </p>
                )}
            </Sheet.Header>
            <Sheet.Body className="flex flex-col gap-4 overflow-y-auto">
                <TextField
                    isRequired
                    autoFocus={!baseline}
                    isInvalid={'name' in form.errors}
                    value={form.data.name}
                    onChange={(value) => form.setData('name', value)}
                >
                    <Label>Name</Label>
                    <Input placeholder="e.g. Plus 2" />
                    <FieldError>{form.errors.name}</FieldError>
                </TextField>
                <p className="text-[13px] text-muted">
                    {baseline
                        ? 'Renaming keeps every Round on it, so golfers’ trends follow the new name.'
                        : 'It goes at the end of the list. Move it up from there.'}
                </p>
                {baseline && !baseline.retired && !baseline.is_default && (
                    <div className="flex flex-col gap-1">
                        <Button variant="secondary" className="self-start" onPress={() => router.post(`${INDEX}/${baseline.id}/default`, {}, act)}>
                            Make list default
                        </Button>
                        <p className="text-[13px] text-muted">Pre-selected at Round entry for golfers with no default of their own.</p>
                    </div>
                )}
            </Sheet.Body>
            <Sheet.Footer className="flex flex-col items-stretch gap-2">
                <div className="flex gap-2">
                    <Button variant="secondary" onPress={onDone}>
                        Cancel
                    </Button>
                    <Button type="submit" className="grow" isPending={form.processing}>
                        {baseline ? 'Save Baseline' : 'Add Baseline'}
                    </Button>
                </div>
                {baseline && (
                    <div className="flex gap-2">
                        {!baseline.retired && (
                            <ConfirmDialog
                                trigger="Retire Baseline"
                                className="grow"
                                heading="Retire this Baseline?"
                                keep="Keep Baseline"
                                onConfirm={(visit) => router.post(`${INDEX}/${baseline.id}/retire`, {}, { ...act, ...visit })}
                            >
                                Golfers can’t pick <ConfirmName>{baseline.name}</ConfirmName> for a new Round or as their default any more. Rounds on it keep
                                it, and trends still show it.
                                {baseline.is_default && ' It stops being the list default.'} This can’t be undone.
                            </ConfirmDialog>
                        )}
                        <ConfirmDialog
                            trigger="Delete Baseline"
                            className="grow"
                            heading="Delete this Baseline?"
                            keep="Keep Baseline"
                            onConfirm={(visit) => router.delete(`${INDEX}/${baseline.id}`, { ...act, ...visit, onSuccess: onDone })}
                        >
                            <ConfirmName>{baseline.name}</ConfirmName> leaves the list. Only a Baseline no Round uses can be deleted; golfers who had it as
                            their default are left without one. This can’t be undone.
                        </ConfirmDialog>
                    </div>
                )}
                {error && <p className="text-sm text-danger">{error}</p>}
            </Sheet.Footer>
        </Form>
    );
}
