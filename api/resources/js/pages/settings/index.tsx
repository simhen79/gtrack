import type { BagData, BaselineData } from '@gtrack/types';
import { Alert, Card, Chip, Description, FieldError, Label, ListBox, Select } from '@heroui/react';
import { Head, router, usePage } from '@inertiajs/react';
import { BagForm } from '../../components/bag-form';
import { ConfirmDialog } from '../../components/confirm-dialog';
import { ContinueWithGoogle } from '../../components/continue-with-google';
import type { ShellProps } from '../../layouts/app-shell';
import type { SharedProps } from '../../types';

type Props = {
    googleLinked: boolean;
    /** The pickable Baselines, in list order. */
    baselines: BaselineData[];
    /** The golfer's own default, which may since have been retired. */
    default_baseline: BaselineData | null;
    bag: BagData;
};

export default function Settings({ googleLinked, baselines, default_baseline, bag }: Props) {
    return (
        <div className="flex flex-col gap-4">
            <Head title="Settings" />
            <DefaultBaseline baselines={baselines} value={default_baseline} />
            <Bag bag={bag} />
            <LinkGoogle linked={googleLinked} />
            <DeleteAccount />
        </div>
    );
}

/**
 * Round entry pre-selects it, and the ranking and Trends follow it. Picking one saves it. A retired
 * default stays theirs, shown as retired, until they pick another.
 */
function DefaultBaseline({ baselines, value }: { baselines: BaselineData[]; value: BaselineData | null }) {
    const error = usePage<SharedProps>().props.errors.baseline_id;
    // A retired default isn't on the list to pick, so it's shown, unpickable, at the end.
    const options = value?.retired ? [...baselines, value] : baselines;

    return (
        <Card className="w-full max-w-sm">
            <Card.Header>
                <Card.Title>Default Baseline</Card.Title>
                <Card.Description>
                    Who your Strokes Gained is measured against. Round entry picks it for you, and your trends and practice follow it.
                </Card.Description>
            </Card.Header>
            <Card.Content className="flex flex-col gap-3">
                <Select
                    isInvalid={error !== undefined}
                    placeholder="Pick a Baseline"
                    value={value?.id ?? null}
                    disabledKeys={value?.retired ? [value.id] : []}
                    onChange={(key) =>
                        key !== null && key !== value?.id && router.put('/settings/baseline', { baseline_id: String(key) }, { preserveScroll: true })
                    }
                >
                    <Label>Baseline</Label>
                    <Select.Trigger>
                        <Select.Value />
                        <Select.Indicator />
                    </Select.Trigger>
                    <Select.Popover>
                        <ListBox>
                            {options.map((baseline) => (
                                <ListBox.Item key={baseline.id} id={baseline.id} textValue={baseline.name}>
                                    {baseline.retired ? `${baseline.name} (retired)` : baseline.name}
                                </ListBox.Item>
                            ))}
                        </ListBox>
                    </Select.Popover>
                    {!value && <Description>Without one, Round entry picks the list default.</Description>}
                    <FieldError>{error}</FieldError>
                </Select>
                {value?.retired && (
                    <div className="flex items-center gap-2 text-[13px] text-muted">
                        <Chip size="sm" color="warning">
                            Retired
                        </Chip>
                        <span>{value.name} can’t be picked for new Rounds. Pick another Baseline.</span>
                    </div>
                )}
            </Card.Content>
        </Card>
    );
}

/** The clubs the golfer carries, as asked for at first sign-in. */
function Bag({ bag }: { bag: BagData }) {
    return (
        <Card className="w-full max-w-sm">
            <Card.Header>
                <Card.Title>Bag</Card.Title>
                <Card.Description>The clubs you carry. Games played through several clubs use these.</Card.Description>
            </Card.Header>
            <Card.Content>
                <BagForm bag={bag} />
            </Card.Content>
        </Card>
    );
}

/** Once linked, Continue with Google signs this golfer in whatever the Google account's email. */
function LinkGoogle({ linked }: { linked: boolean }) {
    const error = usePage<SharedProps>().props.errors.google;

    return (
        <Card className="w-full max-w-sm">
            <Card.Header>
                <Card.Title>Google</Card.Title>
                <Card.Description>
                    {linked ? 'Google is linked. You can sign in with Continue with Google.' : 'Link Google to sign in with Continue with Google.'}
                </Card.Description>
            </Card.Header>
            <Card.Content className="flex flex-col gap-4">
                {error && (
                    <Alert status="warning">
                        <Alert.Content>
                            <Alert.Title>{error}</Alert.Title>
                        </Alert.Content>
                    </Alert>
                )}
                <ContinueWithGoogle href="/settings/google">{linked ? 'Link a different Google account' : 'Link Google'}</ContinueWithGoogle>
            </Card.Content>
        </Card>
    );
}

/** The confirm posts `confirm`, which the server requires, so nothing is deleted without it. */
function DeleteAccount() {
    const { errors } = usePage<SharedProps>().props;
    const error = errors.account ?? errors.confirm;

    return (
        <Card className="w-full max-w-sm">
            <Card.Header>
                <Card.Title>Delete my account</Card.Title>
                <Card.Description>Permanently delete your account and everything in it, on the web and the phone.</Card.Description>
            </Card.Header>
            <Card.Content className="flex flex-col gap-4">
                {error && (
                    <Alert status="danger">
                        <Alert.Content>
                            <Alert.Title>{error}</Alert.Title>
                        </Alert.Content>
                    </Alert>
                )}
                <ConfirmDialog
                    trigger="Delete my account"
                    triggerVariant="danger"
                    className="self-start"
                    heading="Delete your account?"
                    keep="Keep my account"
                    onConfirm={(visit) => router.delete('/settings/account', { data: { confirm: true }, ...visit })}
                >
                    This deletes every Round you've entered, your settings and your account, and signs you out on the web and the phone. It can't be undone.
                </ConfirmDialog>
            </Card.Content>
        </Card>
    );
}

Settings.layout = { title: 'Settings' } satisfies ShellProps;
