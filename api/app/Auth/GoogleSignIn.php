<?php

namespace App\Auth;

use App\Models\User;
use Illuminate\Validation\ValidationException;
use Laravel\Socialite\Contracts\User as GoogleAccount;

/**
 * Finds the user a Google account signs in, for web and phone alike: the user it's
 * linked to, or else the user whose email is its verified email, which links it.
 * It never creates a user.
 */
class GoogleSignIn
{
    public const NO_MATCH = 'That Google account can\'t sign you in yet. Sign in with your email code, then link it in Settings.';

    public const DISABLED = 'This login is disabled. Ask an admin to enable it.';

    public function __invoke(GoogleAccount $google): User
    {
        $user = User::where('google_id', $google->getId())->first();

        if (! $user && filter_var($google->getRaw()['email_verified'] ?? false, FILTER_VALIDATE_BOOLEAN)) {
            $user = User::where('email', strtolower(trim((string) $google->getEmail())))->first();
        }

        if (! $user) {
            throw ValidationException::withMessages(['google' => self::NO_MATCH]);
        }
        if ($user->disabled_at) {
            throw ValidationException::withMessages(['google' => self::DISABLED]);
        }

        // A user who linked a different Google account in Settings keeps that link.
        $user->google_id ??= $google->getId();
        $user->forceFill(['last_signed_in_at' => now()])->save();

        return $user;
    }
}
