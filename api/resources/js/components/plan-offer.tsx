import type { PlanOfferData } from '@gtrack/types';
import { Button, Modal } from '@heroui/react';
import { router } from '@inertiajs/react';
import { useState } from 'react';
import { weekday } from './week-strip';

/** "Thursday, Saturday and Sunday" */
const dayList = (dates: string[]) => new Intl.ListFormat(undefined, { type: 'conjunction' }).format(dates.map((date) => weekday(date, 'long')));

/**
 * After saving a Round, practice follows it: plan the week from it, or rebuild the current
 * Weekly Plan's unplayed sessions. A refused second plan offers the rebuild too, with `refusal`
 * as its reason. A rebuild names the days it changes.
 */
export function PlanOfferModal({ offer, refusal, onDismiss }: { offer: PlanOfferData | null; refusal?: string; onDismiss: () => void }) {
    const [pending, setPending] = useState(false);
    const rebuild = offer?.kind === 'rebuild';
    const nothingToRebuild = rebuild && offer.dates.length === 0;

    return (
        <Modal>
            <Modal.Backdrop isOpen={offer !== null} onOpenChange={(open) => !open && onDismiss()}>
                {/* Centred, so the "Round saved" toast at the foot of a phone screen never covers it. */}
                <Modal.Container placement="center">
                    <Modal.Dialog className="sm:max-w-[460px]">
                        <Modal.Header>
                            <Modal.Heading>
                                {refusal ? 'You already have a Weekly Plan' : rebuild ? 'Rebuild your Weekly Plan?' : 'Plan the week?'}
                            </Modal.Heading>
                        </Modal.Header>
                        <Modal.Body className="flex flex-col gap-3 text-muted">
                            {refusal && <p>{refusal}</p>}
                            {!rebuild && (
                                <p>Practice follows your latest Round. Plan your visits for the next 7 days, shared out by SG Category, weakest first.</p>
                            )}
                            {rebuild && !nothingToRebuild && (
                                <p>
                                    {refusal ? 'Rebuilding' : 'Rebuilding from your latest Round'} changes {dayList(offer.dates)}. Played and lapsed days stay
                                    as they are.
                                </p>
                            )}
                            {nothingToRebuild && <p>Your Weekly Plan has no unplayed sessions left to rebuild.</p>}
                        </Modal.Body>
                        <Modal.Footer>
                            <Button variant="ghost" onPress={onDismiss}>
                                Not now
                            </Button>
                            {!rebuild && (
                                <Button
                                    onPress={() => {
                                        onDismiss();
                                        router.visit('/practice');
                                    }}
                                >
                                    Plan the week
                                </Button>
                            )}
                            {rebuild && !nothingToRebuild && (
                                <Button
                                    isPending={pending}
                                    onPress={() =>
                                        router.post(
                                            '/practice/weekly-plan/rebuild',
                                            {},
                                            { onStart: () => setPending(true), onFinish: () => setPending(false), onSuccess: onDismiss },
                                        )
                                    }
                                >
                                    Rebuild unplayed sessions
                                </Button>
                            )}
                        </Modal.Footer>
                    </Modal.Dialog>
                </Modal.Container>
            </Modal.Backdrop>
        </Modal>
    );
}
