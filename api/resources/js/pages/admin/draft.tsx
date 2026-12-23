import { SG_CATEGORIES } from '@gtrack/design';
import {
    Alert,
    Button,
    buttonVariants,
    Card,
    Checkbox,
    CheckboxGroup,
    FieldError,
    Form,
    Label,
    Link,
    ListBox,
    Select,
    Spinner,
    TextArea,
    TextField,
} from '@heroui/react';
import type { DistanceGroupData, DraftGenerationData, FacilityData, SgCategory } from '@gtrack/types';
import { Head, router, useForm } from '@inertiajs/react';
import { useEffect } from 'react';
import { AdminTabs } from '../../components/admin-tabs';
import { SgCategoryBadge, sgCategoryKey } from '../../components/sg-category';
import type { ShellProps } from '../../layouts/app-shell';
import { useFocusFirstError } from '../../lib/forms';

type Props = {
    /** Off at the admin's monthly cap, or while the LLM is switched off. */
    llm_drafting: boolean;
    /** LLM drafting is off because this month's spending reached the admin's cap. */
    ai_limit_reached: boolean;
    generation: DraftGenerationData | null;
    facilities: FacilityData[];
    category_facilities: Record<SgCategory, string[]>;
    distance_groups: DistanceGroupData[];
};

type DraftForm = {
    request_id: string;
    sg_category: SgCategory;
    facility_ids: string[];
    distance_group_id: string | null;
    idea: string;
};

const CATEGORIES: SgCategory[] = ['off_the_tee', 'approach', 'short_game', 'putting'];
const ANY_GROUP = 'any';
const POLL_MS = 2500;

/**
 * Asks the LLM for a Draft of a new Game. While the Generation runs it polls; the server opens
 * the finished Draft on the review screen, or the page says why there's none.
 */
export default function Draft({ llm_drafting, ai_limit_reached, generation, facilities, category_facilities, distance_groups }: Props) {
    const form = useForm<DraftForm>({
        request_id: '',
        sg_category: 'approach',
        facility_ids: [],
        distance_group_id: null,
        idea: '',
    });
    const onError = useFocusFirstError();
    // Refused at the cap or with the LLM off: not a field of the form.
    const llmError = (form.errors as Partial<Record<string, string>>).llm;
    const running = generation?.status === 'pending' || generation?.status === 'running';

    useEffect(() => {
        if (!running) {
            return;
        }
        const timer = setInterval(() => router.reload({ only: ['generation'] }), POLL_MS);
        return () => clearInterval(timer);
    }, [running]);

    const offered = facilities.filter((facility) => category_facilities[form.data.sg_category].includes(facility.key));
    const groups = distance_groups.filter((group) => group.sg_category === form.data.sg_category);

    const pickCategory = (category: SgCategory) => {
        // Facilities the new SG Category can't be played at go; distance groups belong to one SG Category.
        form.setData((data) => ({
            ...data,
            sg_category: category,
            facility_ids: data.facility_ids.filter((id) =>
                facilities.some((facility) => facility.id === id && category_facilities[category].includes(facility.key)),
            ),
            distance_group_id: null,
        }));
        form.clearErrors();
    };

    const request = () => {
        // A new request id per request, so a repeat of this one finds its Generation.
        form.transform((data) => ({ ...data, request_id: crypto.randomUUID(), idea: data.idea || null }));
        form.post('/admin/drafts', { onError });
    };

    return (
        <div className="flex flex-col gap-4">
            <Head title="Draft a Game" />
            <AdminTabs />

            <Form
                validationBehavior="aria"
                className="flex flex-col gap-4"
                onSubmit={(event) => {
                    event.preventDefault();
                    request();
                }}
            >
                <div className="sticky top-0 z-20 -mt-2 bg-(--background) pt-2 md:-mt-4 md:pt-4">
                    <div className="flex flex-wrap gap-2 rounded-[24px] bg-surface p-3 [box-shadow:var(--overlay-shadow)]">
                        <Button type="submit" size="lg" className="flex-1 sm:flex-none" isDisabled={!llm_drafting || running} isPending={form.processing}>
                            Draft a Game
                        </Button>
                        <Link
                            href="/admin/games/create"
                            className={buttonVariants({ variant: 'secondary', size: 'lg', className: 'no-underline hover:no-underline' })}
                        >
                            Write a Game by hand
                        </Link>
                        <Link
                            href="/admin/catalogue"
                            className={buttonVariants({ variant: 'tertiary', size: 'lg', className: 'no-underline hover:no-underline' })}
                        >
                            Cancel
                        </Link>
                    </div>
                </div>

                {!llm_drafting && (
                    <Alert status="default">
                        <Alert.Indicator />
                        <Alert.Content>
                            <Alert.Title>{ai_limit_reached ? 'AI limit reached' : 'LLM switched off'}</Alert.Title>
                            <Alert.Description className="text-[13px] text-muted">
                                {ai_limit_reached
                                    ? 'This month’s AI drafting is used up, so the LLM can’t write a Draft.'
                                    : 'The LLM is switched off on this server, so it can’t write a Draft.'}{' '}
                                You can still write a Game by hand.
                            </Alert.Description>
                        </Alert.Content>
                    </Alert>
                )}

                {running && (
                    <Card>
                        <Card.Content className="flex flex-row items-center gap-4" role="status">
                            <Spinner size="md" />
                            <div className="flex flex-col">
                                <span className="font-bold">Drafting a Game</span>
                                <span className="text-[13px] text-muted">
                                    The LLM is writing the Draft and the publish check is running. It opens for review when it’s done, in up to two minutes.
                                </span>
                            </div>
                        </Card.Content>
                    </Card>
                )}

                {generation?.status === 'failed' && (
                    <Alert status="danger">
                        <Alert.Indicator />
                        <Alert.Content>
                            <Alert.Title>No Draft this time</Alert.Title>
                            <Alert.Description>{generation.error}</Alert.Description>
                        </Alert.Content>
                    </Alert>
                )}

                {llmError && (
                    <Alert status="warning">
                        <Alert.Indicator />
                        <Alert.Content>
                            <Alert.Description>{llmError}</Alert.Description>
                        </Alert.Content>
                    </Alert>
                )}

                <Card>
                    <Card.Content className="flex flex-col gap-5">
                        <Select
                            isRequired
                            isDisabled={!llm_drafting}
                            isInvalid={'sg_category' in form.errors}
                            value={form.data.sg_category}
                            onChange={(key) => key !== null && pickCategory(key as SgCategory)}
                        >
                            <Label>SG Category</Label>
                            <Select.Trigger>
                                <Select.Value />
                                <Select.Indicator />
                            </Select.Trigger>
                            <Select.Popover>
                                <ListBox>
                                    {CATEGORIES.map((category) => (
                                        <ListBox.Item
                                            key={category}
                                            id={category}
                                            textValue={SG_CATEGORIES.find(({ key }) => key === sgCategoryKey(category))!.name}
                                        >
                                            <SgCategoryBadge category={sgCategoryKey(category)} long />
                                        </ListBox.Item>
                                    ))}
                                </ListBox>
                            </Select.Popover>
                            <FieldError>{form.errors.sg_category}</FieldError>
                        </Select>

                        <CheckboxGroup
                            isRequired
                            isDisabled={!llm_drafting}
                            isInvalid={'facility_ids' in form.errors}
                            value={form.data.facility_ids}
                            onChange={(ids) => {
                                form.setData('facility_ids', ids);
                                form.clearErrors('facility_ids');
                            }}
                        >
                            <Label>Facilities</Label>
                            {offered.map((facility) => (
                                <Checkbox key={facility.id} value={facility.id}>
                                    <Checkbox.Content>
                                        <Checkbox.Control>
                                            <Checkbox.Indicator />
                                        </Checkbox.Control>
                                        <Label>{facility.name}</Label>
                                    </Checkbox.Content>
                                </Checkbox>
                            ))}
                            <FieldError>{form.errors.facility_ids}</FieldError>
                        </CheckboxGroup>

                        {groups.length > 0 && (
                            <Select
                                isDisabled={!llm_drafting}
                                isInvalid={'distance_group_id' in form.errors}
                                value={form.data.distance_group_id ?? ANY_GROUP}
                                onChange={(key) => key !== null && form.setData('distance_group_id', key === ANY_GROUP ? null : String(key))}
                            >
                                <Label>Distance group (optional)</Label>
                                <Select.Trigger>
                                    <Select.Value />
                                    <Select.Indicator />
                                </Select.Trigger>
                                <Select.Popover>
                                    <ListBox>
                                        <ListBox.Item id={ANY_GROUP} textValue="Any distance group">
                                            Any distance group
                                        </ListBox.Item>
                                        {groups.map((group) => (
                                            <ListBox.Item key={group.id} id={group.id} textValue={group.label}>
                                                {group.label}
                                            </ListBox.Item>
                                        ))}
                                    </ListBox>
                                </Select.Popover>
                                <FieldError>{form.errors.distance_group_id}</FieldError>
                            </Select>
                        )}

                        <TextField
                            isDisabled={!llm_drafting}
                            isInvalid={'idea' in form.errors}
                            value={form.data.idea}
                            onChange={(value) => form.setData('idea', value)}
                        >
                            <Label>Idea (optional)</Label>
                            <TextArea rows={3} placeholder="Such as: alternate between two flags each ball." />
                            <FieldError>{form.errors.idea}</FieldError>
                        </TextField>
                    </Card.Content>
                </Card>
            </Form>
        </div>
    );
}

Draft.layout = { title: 'Draft a Game' } satisfies ShellProps;
