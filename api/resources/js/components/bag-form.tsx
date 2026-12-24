import type { BagData, ClubData } from '@gtrack/types';
import { Button, Checkbox, CheckboxGroup, FieldError, Fieldset, Form, Label } from '@heroui/react';
import { useForm } from '@inertiajs/react';
import { useFocusFirstError } from '../lib/forms';

const GROUPS: { key: ClubData['group']; name: string }[] = [
    { key: 'woods', name: 'Woods' },
    { key: 'hybrids', name: 'Hybrids' },
    { key: 'irons', name: 'Irons' },
    { key: 'wedges', name: 'Wedges' },
];

/**
 * The standard list of clubs, grouped as woods, hybrids, irons and wedges, with the golfer's Bag ticked.
 * Used at first sign-in and in Settings.
 */
export function BagForm({ bag }: { bag: BagData }) {
    const form = useForm({ clubs: bag.clubs as string[] });
    const onError = useFocusFirstError();
    // A refused save names the list as a whole, or one club in it.
    const error = Object.entries(form.errors).find(([key]) => key === 'clubs' || key.startsWith('clubs.'))?.[1];

    return (
        <Form
            className="flex flex-col gap-5"
            onSubmit={(event) => {
                event.preventDefault();
                form.put('/settings/bag', { preserveScroll: true, onError });
            }}
        >
            <CheckboxGroup
                aria-label="Bag"
                isInvalid={error !== undefined}
                value={form.data.clubs}
                onChange={(clubs) => {
                    form.setData('clubs', clubs);
                    form.clearErrors();
                }}
                className="flex flex-col gap-4 [&_[data-slot=checkbox]]:mt-0"
            >
                <div className="grid gap-4 sm:grid-cols-2" data-has-error={error ? true : undefined}>
                    {GROUPS.map((group) => (
                        <Fieldset key={group.key} className="flex flex-col gap-1">
                            <Fieldset.Legend className="mb-1 text-[13px] font-bold text-muted">{group.name}</Fieldset.Legend>
                            {bag.options
                                .filter((option) => option.group === group.key)
                                .map((option) => (
                                    <Checkbox key={option.club} value={option.club} className="min-h-11 justify-center">
                                        <Checkbox.Content>
                                            <Checkbox.Control>
                                                <Checkbox.Indicator />
                                            </Checkbox.Control>
                                            <Label>{option.label}</Label>
                                        </Checkbox.Content>
                                    </Checkbox>
                                ))}
                        </Fieldset>
                    ))}
                </div>
                <FieldError>{error}</FieldError>
            </CheckboxGroup>
            <Button type="submit" size="lg" className="self-start" isPending={form.processing}>
                Save Bag
            </Button>
        </Form>
    );
}
