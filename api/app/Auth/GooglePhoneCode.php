<?php

namespace App\Auth;

use App\Models\User;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Str;

/**
 * The one-time code Google sign-in hands back to the phone, good for a minute. Another
 * app can catch the code on its way back, so it only swaps for a token with the
 * verifier whose S256 challenge (RFC 7636) the phone sent when it started.
 */
class GooglePhoneCode
{
    public static function issue(User $user, string $challenge): string
    {
        $code = Str::random(40);
        Cache::put("google-sign-in:{$code}", ['user_id' => $user->id, 'challenge' => $challenge], now()->addMinute());

        return $code;
    }

    /** The user the code signs in, or null when it's expired, used, or the verifier doesn't match. */
    public static function redeem(string $code, string $verifier): ?User
    {
        $issued = Cache::pull("google-sign-in:{$code}");
        $challenge = rtrim(strtr(base64_encode(hash('sha256', $verifier, true)), '+/', '-_'), '=');

        if (! $issued || ! hash_equals($issued['challenge'], $challenge)) {
            return null;
        }

        // Disabled in the minute since the callback counts too.
        return User::whereKey($issued['user_id'])->whereNull('disabled_at')->first();
    }
}
