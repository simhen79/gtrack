import { Button, Card, FieldError, NumberField } from '@heroui/react';
import type { LlmCallData, LlmPurpose, LlmUsageGolferData } from '@gtrack/types';
import { Head, router, usePage } from '@inertiajs/react';
import { useState } from 'react';
import { AdminTabs } from '../../components/admin-tabs';
import type { ShellProps } from '../../layouts/app-shell';

type Props = { month: string; golfers: LlmUsageGolferData[]; calls: LlmCallData[] };

const PURPOSE: Record<LlmPurpose, string> = { pick_games: 'Picking Games', write_variations: 'Writing Variations', draft_game: 'Drafting a Game' };

/** "$1.75", or "$0.0536" when it's under a cent. */
const dollars = (value: string) => {
    const amount = Number(value);
    return `$${amount > 0 && amount < 0.01 ? amount.toFixed(4) : amount.toFixed(2)}`;
};

const tokens = (count: number) => count.toLocaleString();

/** "December 2026" */
const monthName = (month: string) => new Date(`${month}-01T00:00`).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });

/** An email that wraps after its @ rather than mid-word on a phone. */
const Email = ({ email }: { email: string }) => {
    const at = email.lastIndexOf('@');
    return at < 0 ? (
        email
    ) : (
        <>
            {email.slice(0, at)}
            <wbr />
            {email.slice(at)}
        </>
    );
};

const ROW = 'bg-surface-secondary [&>td:first-child]:rounded-s-[14px] [&>td:last-child]:rounded-e-[14px]';

/** LLM usage and cost across golfers this month, each golfer's monthly cap, and the latest calls. */
export default function LlmUsage({ month, golfers, calls }: Props) {
    return (
        <div className="flex flex-col gap-4">
            <Head title="LLM usage" />
            <AdminTabs />

            <Card>
                <Card.Header>
                    <Card.Title>Users, {monthName(month)}</Card.Title>
                    <Card.Description>
                        Each user’s spending this month by their own calendar. At their cap, Practice Sessions use the rules-based pick and say “AI limit
                        reached”, and an admin can’t draft Games with the LLM.
                    </Card.Description>
                </Card.Header>
                <Card.Content>
                    <div className="overflow-x-auto">
                        <table className="w-full border-separate border-spacing-y-1.5 text-[14px]">
                            <thead>
                                <tr className="text-left text-[13px] text-muted">
                                    <th className="px-3 font-medium">User</th>
                                    <th className="hidden px-3 text-right font-medium sm:table-cell">Cost</th>
                                    <th className="hidden px-3 text-right font-medium sm:table-cell">Calls</th>
                                    <th className="hidden px-3 text-right font-medium md:table-cell">Tokens in / out</th>
                                    <th className="px-3 font-medium">Monthly cap</th>
                                </tr>
                            </thead>
                            <tbody>
                                {golfers.map((golfer) => (
                                    <tr key={golfer.id} className={`${ROW} align-top`}>
                                        <td className="px-3 py-2">
                                            <span className="block py-2 break-words max-sm:pb-0">
                                                <Email email={golfer.email} />
                                            </span>
                                            <span className="block pb-2 text-[13px] text-muted tabular-nums sm:hidden">
                                                {dollars(golfer.month_cost)} this month
                                            </span>
                                        </td>
                                        <td className="hidden px-3 py-2 text-right sm:table-cell">
                                            <span className="block py-2 font-bold tabular-nums">{dollars(golfer.month_cost)}</span>
                                        </td>
                                        <td className="hidden px-3 py-2 text-right sm:table-cell">
                                            <span className="block py-2 tabular-nums">{golfer.month_calls}</span>
                                        </td>
                                        <td className="hidden px-3 py-2 text-right md:table-cell">
                                            <span className="block py-2 whitespace-nowrap tabular-nums">
                                                {tokens(golfer.month_uncached_input_tokens + golfer.month_cache_read_tokens + golfer.month_cache_write_tokens)}{' '}
                                                / {tokens(golfer.month_output_tokens)}
                                            </span>
                                        </td>
                                        <td className="px-3 py-2">
                                            <CapField golfer={golfer} />
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </Card.Content>
            </Card>

            <Card>
                <Card.Header>
                    <Card.Title>Latest calls</Card.Title>
                    <Card.Description>Every call to the LLM, failed ones included, with what it cost when it was made.</Card.Description>
                </Card.Header>
                <Card.Content>
                    {calls.length === 0 ? (
                        <p className="text-muted">No calls yet.</p>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full border-separate border-spacing-y-1.5 text-[14px]">
                                <thead>
                                    <tr className="text-left text-[13px] text-muted">
                                        <th className="hidden px-3 font-medium sm:table-cell">User</th>
                                        <th className="px-3 font-medium">For</th>
                                        <th className="hidden px-3 text-right font-medium lg:table-cell">Uncached in</th>
                                        <th className="hidden px-3 text-right font-medium lg:table-cell">Cache read / write</th>
                                        <th className="hidden px-3 text-right font-medium sm:table-cell">Out</th>
                                        <th className="px-3 text-right font-medium">Cost</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {calls.map((call, index) => (
                                        <tr key={index} className={ROW}>
                                            <td className="hidden px-3 py-3 break-words sm:table-cell">
                                                <Email email={call.golfer} />
                                            </td>
                                            <td className="px-3 py-3 max-sm:rounded-s-[14px]">
                                                {PURPOSE[call.purpose]}
                                                <span className="block break-words sm:hidden">
                                                    <Email email={call.golfer} />
                                                </span>
                                                <span className="block text-[13px] text-muted">
                                                    {call.model} · {monthName(call.month)}
                                                    {call.failed && <span className="font-bold text-danger"> · Failed</span>}
                                                </span>
                                            </td>
                                            <td className="hidden px-3 py-3 text-right tabular-nums lg:table-cell">{tokens(call.uncached_input_tokens)}</td>
                                            <td className="hidden px-3 py-3 text-right whitespace-nowrap tabular-nums lg:table-cell">
                                                {tokens(call.cache_read_tokens)} / {tokens(call.cache_write_tokens)}
                                            </td>
                                            <td className="hidden px-3 py-3 text-right tabular-nums sm:table-cell">{tokens(call.output_tokens)}</td>
                                            <td className="px-3 py-3 text-right font-bold tabular-nums">{dollars(call.cost)}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </Card.Content>
            </Card>
        </div>
    );
}

LlmUsage.layout = { title: 'LLM usage' } satisfies ShellProps;

/** A golfer's monthly cap in dollars, saved on its own. */
function CapField({ golfer }: { golfer: LlmUsageGolferData }) {
    const { errors } = usePage<{ errors: Record<string, string> }>().props;
    const [cap, setCap] = useState(Number(golfer.cap));
    const [saving, setSaving] = useState(false);
    const [editing, setEditing] = useState(false);
    const changed = cap !== Number(golfer.cap);

    return (
        <div className="flex items-start gap-2">
            <NumberField
                aria-label={`Monthly cap for ${golfer.email}`}
                minValue={0}
                maxValue={1000}
                step={0.01}
                formatOptions={{ style: 'currency', currency: 'USD' }}
                isInvalid={editing && 'llm_monthly_cap' in errors}
                value={cap}
                onChange={(value) => setCap(Number.isNaN(value) ? Number(golfer.cap) : value)}
                className="w-24"
            >
                <NumberField.Group>
                    <NumberField.Input className="text-right tabular-nums" />
                </NumberField.Group>
                <FieldError>{editing ? errors.llm_monthly_cap : undefined}</FieldError>
            </NumberField>
            <Button
                variant="secondary"
                isDisabled={!changed}
                isPending={saving}
                onPress={() => {
                    setEditing(true);
                    router.put(
                        `/admin/llm-usage/${golfer.id}`,
                        { llm_monthly_cap: cap },
                        {
                            preserveScroll: true,
                            onStart: () => setSaving(true),
                            onFinish: () => setSaving(false),
                            onSuccess: () => setEditing(false),
                        },
                    );
                }}
            >
                Save
            </Button>
        </div>
    );
}
