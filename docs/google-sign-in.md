# Google sign-in: setting up the OAuth client

Continue with Google needs one free Google Cloud OAuth client of the **Web application** type. The phone uses the same client: its sign-in browser goes through the web's Google pages and hands a one-time code back to the app, so there is no iOS or Android client to make.

Setting it up is done by a person, once per environment. Nothing here is checked by CI.

## Checklist

- [ ] In the [Google Cloud console](https://console.cloud.google.com/), create a project for gtrack, or pick the existing one.
- [ ] **Google Auth Platform › Branding:** app name "gtrack", a support email, and the app's home page and privacy policy links once they exist.
- [ ] **Audience:** External. While it's in Testing, only the Google accounts listed as test users can sign in, so either add each invited golfer's Google account there or publish the app. gtrack asks only for `openid`, `email` and `profile`, which need no Google verification.
- [ ] **Data access:** the scopes `openid`, `.../auth/userinfo.email` and `.../auth/userinfo.profile`, nothing else.
- [ ] **Clients › Create client:** type Web application, named after the environment (for example "gtrack production").
- [ ] Add both **authorised redirect URIs** for each environment, where `APP_URL` is that environment's `APP_URL`:
  - `APP_URL/auth/google/callback` (sign-in, on the web and the phone)
  - `APP_URL/settings/google/callback` (Link Google in Settings)
- [ ] Put the client's id and secret in that environment's `api/.env` as `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`, then run `php artisan config:cache` on the server. Keep the secret out of the repo, tickets and chat.
- [ ] To try the phone's Google sign-in under Expo Go, set `GOOGLE_PHONE_RETURN_URLS=gtrack://,exp://` in your local `api/.env`. A development build uses `gtrack://`, the default. Leave production at the default.
- [ ] Check it: sign in with Google as an invited user on the web, then on the phone. Then try a Google account that matches no invite: it should be refused with "sign in with your email code, then link it in Settings", and no user should appear in Admin › Users.

## Rules the app applies

- A Google account signs in the user it's linked to. Failing that, it signs in the user whose email is the Google account's **verified** email, and links itself to them.
- Anything else is refused. Google sign-in never creates a user.
- A disabled login is refused.
- The phone's one-time code lasts a minute, works once, and swaps for a token only with the verifier whose challenge the phone sent when it started (PKCE, RFC 7636), so another app that catches the code can't use it.
- Settings › Google links whichever Google account the signed-in golfer picks, whatever its email, unless another login has already linked it.

## Out of scope

Apple sign-in. App Store rule 4.8 requires it alongside Google before any App Store release.
