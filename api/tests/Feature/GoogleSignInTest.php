<?php

use App\Models\User;
use Laravel\Socialite\Facades\Socialite;
use Laravel\Socialite\Two\InvalidStateException;
use Laravel\Socialite\Two\User as GoogleUser;

/** The Google account the next callback returns, as Google's userinfo describes it. */
function googleAccount(string $email, bool $verified = true, string $id = '1093847561029384756'): void
{
    Socialite::fake('google', (new GoogleUser)
        ->setRaw(['sub' => $id, 'email' => $email, 'email_verified' => $verified])
        ->map(['id' => $id, 'email' => $email]));
}

it('signs an invited user in with a Google account of the same verified email, and links it', function () {
    $golfer = golfer();
    googleAccount($golfer->email);

    $this->get('/auth/google')->assertRedirect();
    $this->get('/auth/google/callback')->assertRedirect('/');

    $this->assertAuthenticatedAs($golfer);
    $this->get('/settings')->assertInertia(fn ($page) => $page->where('googleLinked', true));
});

it('takes an invited user\'s first Google sign-in on to their fallback Handicap Index', function () {
    $invited = newGolfer();
    googleAccount($invited->email);

    $this->get('/auth/google/callback')->assertRedirect('/');
    $this->get('/')->assertRedirect('/settings/handicap');
    $this->assertAuthenticatedAs($invited);
});

it('refuses a Google account whose email matches no user or isn\'t verified, and creates no user', function (bool $invited, bool $verified) {
    $golfer = golfer();
    googleAccount($invited ? $golfer->email : 'stranger@example.com', $verified);

    $this->get('/auth/google/callback')
        ->assertRedirect('/login')
        ->assertSessionHasErrors(['google' => 'That Google account can\'t sign you in yet. Sign in with your email code, then link it in Settings.']);

    $this->assertGuest();
    expect(User::count())->toBe(1);
    $this->actingAs($golfer)->get('/settings')->assertInertia(fn ($page) => $page->where('googleLinked', false));
})->with([
    'no user has the email' => [false, true],
    'the email isn\'t verified' => [true, false],
]);

it('links Google in Settings, so later Google sign-ins work for that golfer', function () {
    $golfer = golfer();
    googleAccount('weekend.golfer@gmail.com', id: '2093847561029384756');

    $this->actingAs($golfer)->get('/settings/google')->assertRedirect();
    $this->followingRedirects()->get('/settings/google/callback')->assertInertia(fn ($page) => $page
        ->component('settings/index')
        ->where('googleLinked', true)
        ->hasFlash('toast', ['status' => 'success', 'title' => 'Google linked', 'description' => 'weekend.golfer@gmail.com']));

    $this->post('/logout');
    forgetBrowserState();
    $this->get('/auth/google/callback')->assertRedirect('/');
    $this->assertAuthenticatedAs($golfer);
});

it('won\'t link a Google account that another login has linked', function () {
    $other = golfer();
    $other->forceFill(['google_id' => '2093847561029384756'])->save();
    $golfer = golfer();
    googleAccount('weekend.golfer@gmail.com', id: '2093847561029384756');

    $this->actingAs($golfer)->get('/settings/google/callback')
        ->assertRedirect('/settings')
        ->assertSessionHasErrors(['google' => 'That Google account is linked to another login.']);

    $this->get('/settings')->assertInertia(fn ($page) => $page->where('googleLinked', false));
});

it('refuses a disabled user, by email or by a linked Google account', function (bool $linked) {
    $golfer = golfer();
    $golfer->forceFill(['disabled_at' => now(), 'google_id' => $linked ? '1093847561029384756' : null])->save();
    googleAccount($linked ? 'weekend.golfer@gmail.com' : $golfer->email);

    $this->get('/auth/google/callback')
        ->assertRedirect('/login')
        ->assertSessionHasErrors(['google' => 'This login is disabled. Ask an admin to enable it.']);

    $this->assertGuest();
    expect($golfer->fresh()->google_id)->toBe($linked ? '1093847561029384756' : null);
})->with(['by email' => false, 'by a linked Google account' => true]);

it('sends the golfer back to sign in when they cancel at Google', function () {
    Socialite::fake('google', fn () => throw new InvalidStateException);

    $this->get('/auth/google/callback?error=access_denied')
        ->assertRedirect('/login')
        ->assertSessionHasErrors(['google' => 'Google sign-in didn\'t finish. Try again, or use your email code.']);

    $this->assertGuest();
});

it('tells a golfer who cancels linking at Google to try again, without sending them to their email code', function () {
    Socialite::fake('google', fn () => throw new InvalidStateException);

    $this->actingAs(golfer())->get('/settings/google/callback?error=access_denied')
        ->assertRedirect('/settings')
        ->assertSessionHasErrors(['google' => 'Linking Google didn\'t finish. Try again.']);
});

// RFC 7636's worked example: the phone keeps the verifier and sends Google sign-in its challenge.
const PHONE_VERIFIER = 'dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk';
const PHONE_CHALLENGE = 'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM';

/** Runs Google sign-in as the phone's sign-in browser does and returns where it hands back to the app. */
function googleOnPhone(): string
{
    test()->get('/auth/google?'.http_build_query(['return_to' => 'gtrack://google-sign-in', 'code_challenge' => PHONE_CHALLENGE]))->assertRedirect();

    return test()->get('/auth/google/callback')->assertRedirect()->headers->get('Location');
}

it('gives the phone a Sanctum token through the same rules', function () {
    $golfer = golfer();
    googleAccount($golfer->email);

    $handedBack = googleOnPhone();
    expect($handedBack)->toStartWith('gtrack://google-sign-in?code=');
    parse_str(parse_url($handedBack, PHP_URL_QUERY), $query);
    $this->assertGuest();

    forgetBrowserState();
    $token = $this->postJson('/api/login/google', ['code' => $query['code'], 'code_verifier' => PHONE_VERIFIER, 'device_name' => 'iPhone'])->assertOk()->json('token');

    fromPhone($token)->getJson('/api/me')->assertOk()->assertJsonPath('email', $golfer->email);
    expect($golfer->fresh()->google_id)->toBe('1093847561029384756');
});

it('accepts the phone\'s code once, for a minute', function (int $seconds, int $uses, bool $works) {
    $golfer = golfer();
    googleAccount($golfer->email);
    parse_str(parse_url(googleOnPhone(), PHP_URL_QUERY), $query);

    for ($used = 1; $used < $uses; $used++) {
        $this->postJson('/api/login/google', ['code' => $query['code'], 'code_verifier' => PHONE_VERIFIER, 'device_name' => 'iPhone']);
    }
    $this->travel($seconds)->seconds();
    $response = $this->postJson('/api/login/google', ['code' => $query['code'], 'code_verifier' => PHONE_VERIFIER, 'device_name' => 'iPhone']);

    $works ? $response->assertOk() : $response->assertJsonValidationErrors(['code' => 'That Google sign-in has expired. Try Continue with Google again.']);
})->with([
    'used once, at once' => [0, 1, true],
    'used twice' => [0, 2, false],
    'after 2 minutes' => [120, 1, false],
]);

it('hands the phone the refusal for a mismatched or disabled user, and creates no user or token', function (bool $disabled) {
    $golfer = golfer();
    $golfer->forceFill(['disabled_at' => $disabled ? now() : null])->save();
    googleAccount($disabled ? $golfer->email : 'stranger@example.com');

    $message = $disabled ? 'This login is disabled. Ask an admin to enable it.' : 'That Google account can\'t sign you in yet. Sign in with your email code, then link it in Settings.';
    expect(googleOnPhone())->toBe('gtrack://google-sign-in?error='.rawurlencode($message));
    expect(User::count())->toBe(1)->and($golfer->tokens()->count())->toBe(0);
})->with(['no user has the email' => false, 'a disabled user' => true]);

it('swaps the phone\'s code only for the app that started the sign-in', function () {
    $golfer = golfer();
    googleAccount($golfer->email);
    parse_str(parse_url(googleOnPhone(), PHP_URL_QUERY), $query);

    // Another app that caught the code has no verifier, or the wrong one.
    $this->postJson('/api/login/google', ['code' => $query['code'], 'device_name' => 'Pixel'])->assertJsonValidationErrors('code_verifier');
    $this->postJson('/api/login/google', ['code' => $query['code'], 'code_verifier' => str_repeat('x', 43), 'device_name' => 'Pixel'])
        ->assertJsonValidationErrors(['code' => 'That Google sign-in has expired. Try Continue with Google again.']);
    expect($golfer->tokens()->count())->toBe(0);
});

it('won\'t start the phone\'s sign-in without a challenge', function () {
    $this->get('/auth/google?return_to='.urlencode('gtrack://google-sign-in'))->assertSessionHasErrors('code_challenge');
});

/** The query string of the Google URL a response redirects to. */
function googleQuery($response): array
{
    parse_str(parse_url($response->headers->get('Location'), PHP_URL_QUERY), $query);

    return $query;
}

it('lets the golfer choose which Google account to use, signing in or linking', function () {
    expect(googleQuery($this->get('/auth/google')))->toHaveKey('prompt', 'select_account');

    $this->actingAs(golfer());
    expect(googleQuery($this->get('/settings/google')))->toHaveKey('prompt', 'select_account');
});

it('hands back only to the app', function () {
    $this->get('/auth/google?return_to='.urlencode('https://evil.example/steal'))->assertSessionHasErrors('return_to');
});
