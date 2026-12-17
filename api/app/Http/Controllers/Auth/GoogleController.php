<?php

namespace App\Http\Controllers\Auth;

use App\Auth\GooglePhoneCode;
use App\Auth\GoogleSignIn;
use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Laravel\Socialite\Contracts\User as GoogleAccount;
use Laravel\Socialite\Facades\Socialite;
use Symfony\Component\HttpFoundation\RedirectResponse as SymfonyRedirectResponse;
use Throwable;

/**
 * Continue with Google on the web sign-in page and in the phone's sign-in browser,
 * and Link Google in Settings.
 */
class GoogleController extends Controller
{
    public const NOT_FINISHED = 'Google sign-in didn\'t finish. Try again, or use your email code.';

    public const LINK_NOT_FINISHED = 'Linking Google didn\'t finish. Try again.';

    /**
     * The phone sends `return_to`, its own URL: the callback then hands the result back
     * there instead of signing the browser in. It sends `code_challenge` with it, which
     * the code it gets back is bound to.
     */
    public function redirect(Request $request): SymfonyRedirectResponse
    {
        $input = $request->validate(['return_to' => ['nullable', 'string', function ($attribute, $value, $fail) {
            if (! Str::startsWith($value, config('services.google.phone_return_urls'))) {
                $fail('Google sign-in can only hand back to the gtrack app.');
            }
        }], 'code_challenge' => ['required_with:return_to', 'string', 'size:43']]);

        if (isset($input['return_to'])) {
            $request->session()->put('google.return_to', $input['return_to']);
            $request->session()->put('google.code_challenge', $input['code_challenge']);
        } else {
            $request->session()->forget(['google.return_to', 'google.code_challenge']);
        }

        // Always show Google's account chooser: otherwise a browser signed in to one
        // Google account signs straight back in with it, and the golfer can't switch.
        return Socialite::driver('google')->with(['prompt' => 'select_account'])->redirect();
    }

    public function callback(Request $request, GoogleSignIn $googleSignIn): RedirectResponse
    {
        $returnTo = $request->session()->pull('google.return_to');
        $challenge = $request->session()->pull('google.code_challenge');

        try {
            $user = $googleSignIn($this->googleAccount(self::NOT_FINISHED));
        } catch (ValidationException $e) {
            return $returnTo
                ? redirect()->away($returnTo.'?'.http_build_query(['error' => $e->getMessage()], encoding_type: PHP_QUERY_RFC3986))
                : to_route('login')->withErrors($e->errors());
        }

        if ($returnTo) {
            // A one-time code, not the token: the token never appears in a URL.
            return redirect()->away($returnTo.'?'.http_build_query(['code' => GooglePhoneCode::issue($user, $challenge)]));
        }

        Auth::login($user);
        $request->session()->regenerate();

        return redirect()->intended('/');
    }

    public function link(): SymfonyRedirectResponse
    {
        return Socialite::driver('google')->redirectUrl(url('/settings/google/callback'))->with(['prompt' => 'select_account'])->redirect();
    }

    /** Links whichever Google account the golfer picks, whatever its email: being signed in is the proof. */
    public function linkCallback(Request $request): RedirectResponse
    {
        try {
            $google = $this->googleAccount(self::LINK_NOT_FINISHED, url('/settings/google/callback'));
        } catch (ValidationException $e) {
            return to_route('settings')->withErrors($e->errors());
        }

        if (User::where('google_id', $google->getId())->whereKeyNot($request->user()->id)->exists()) {
            return to_route('settings')->withErrors(['google' => 'That Google account is linked to another login.']);
        }

        $request->user()->forceFill(['google_id' => $google->getId()])->save();
        $this->toast('Google linked', $google->getEmail());

        return to_route('settings');
    }

    /** The account Google sends back, or a message when the golfer cancelled or the state didn't match. */
    private function googleAccount(string $notFinished, ?string $redirectUrl = null): GoogleAccount
    {
        $driver = Socialite::driver('google');

        try {
            return ($redirectUrl ? $driver->redirectUrl($redirectUrl) : $driver)->user();
        } catch (Throwable) {
            throw ValidationException::withMessages(['google' => $notFinished]);
        }
    }
}
