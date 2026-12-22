import { buttonVariants, Card, Link } from '@heroui/react';
import type { InProgressSessionData } from '@gtrack/types';
import { Head } from '@inertiajs/react';
import type { ShellProps } from '../layouts/app-shell';

export default function Home({ in_progress }: { in_progress: InProgressSessionData | null }) {
    return (
        <div className="flex flex-col gap-4">
            <Head title="Home" />
            {in_progress && (
                <Card className="max-w-sm">
                    <Card.Header>
                        <Card.Title>Practice Session in progress</Card.Title>
                        <Card.Description>
                            {new Date(`${in_progress.date}T00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'long' })} at{' '}
                            {in_progress.practice_ground_name}, on your phone.
                        </Card.Description>
                    </Card.Header>
                    <Card.Footer>
                        <Link
                            href={`/practice-sessions/${in_progress.id}`}
                            className={buttonVariants({ variant: 'secondary', className: 'no-underline hover:no-underline' })}
                        >
                            See Practice Session
                        </Link>
                    </Card.Footer>
                </Card>
            )}
            <Card className="max-w-sm">
                <Card.Header>
                    <Card.Title>gtrack</Card.Title>
                    <Card.Description>Golf practice, coming soon.</Card.Description>
                </Card.Header>
            </Card>
        </div>
    );
}

Home.layout = { title: 'Home' } satisfies ShellProps;
