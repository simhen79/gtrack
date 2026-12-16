import { Alert, Button, FieldError, Form, Input, Label, Separator, TextField } from '@heroui/react';
import { useForm, usePage } from '@inertiajs/react';
import { ContinueWithGoogle } from '../../components/continue-with-google';
import { SignInLayout } from '../../layouts/sign-in';
import type { SharedProps } from '../../types';

export default function Login() {
    const form = useForm({ email: '' });
    const googleError = usePage<SharedProps>().props.errors.google;

    return (
        <SignInLayout title="Sign in to gtrack" description="There's no password. We'll email you a 6-digit code.">
            {googleError && (
                <Alert status="warning">
                    <Alert.Content>
                        <Alert.Title>{googleError}</Alert.Title>
                    </Alert.Content>
                </Alert>
            )}
            <Form
                className="flex flex-col gap-5"
                validationErrors={form.errors}
                onSubmit={(event) => {
                    event.preventDefault();
                    form.post('/login/code');
                }}
            >
                <TextField
                    name="email"
                    type="email"
                    autoComplete="email"
                    autoFocus
                    isRequired
                    value={form.data.email}
                    onChange={(email) => form.setData('email', email)}
                >
                    <Label>Email</Label>
                    <Input placeholder="you@example.com" />
                    <FieldError />
                </TextField>
                <Button type="submit" size="lg" fullWidth isPending={form.processing}>
                    Email me a code
                </Button>
            </Form>
            <div className="flex items-center gap-3 text-sm font-medium text-muted">
                <Separator className="flex-1" />
                or
                <Separator className="flex-1" />
            </div>
            <ContinueWithGoogle href="/auth/google" />
        </SignInLayout>
    );
}
