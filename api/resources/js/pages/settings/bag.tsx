import type { BagData } from '@gtrack/types';
import { Card } from '@heroui/react';
import { Head } from '@inertiajs/react';
import { BagForm } from '../../components/bag-form';
import type { ShellProps } from '../../layouts/app-shell';

/** Asked for at first sign-in, after the Handicap Index, and of golfers from before the Bag. */
export default function Bag({ bag }: { bag: BagData }) {
    return (
        <div>
            <Head title="Your Bag" />
            <Card className="w-full max-w-xl gap-5 p-6">
                <Card.Header className="gap-1">
                    <Card.Title className="text-lg font-bold">Which clubs are in your Bag?</Card.Title>
                    <Card.Description>Games played through several clubs use the ones you carry. You can change them in Settings.</Card.Description>
                </Card.Header>
                <Card.Content>
                    <BagForm bag={bag} />
                </Card.Content>
            </Card>
        </div>
    );
}

Bag.layout = { title: 'Bag' } satisfies ShellProps;
