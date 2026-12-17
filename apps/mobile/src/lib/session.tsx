import type { MeData } from '@gtrack/types';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import * as Crypto from 'expo-crypto';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { Platform } from 'react-native';
import { api, clearToken, getToken, setToken, SignedOut, webUrl } from './api';
import { googleReturnUrl } from './google-return-url';

type Session = {
  /** undefined while the stored token is being checked */
  me: MeData | null | undefined;
  /** Calls the API as the signed-in golfer, returning to sign-in on a 401. */
  call: typeof api;
  /** Checks the token is still accepted and refreshes who is signed in. */
  refresh: () => Promise<void>;
  sendCode: (email: string) => Promise<void>;
  signIn: (email: string, code: string) => Promise<void>;
  /** Throws Google's refusal as an Error; resolves signed out when the golfer closes the browser. */
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
};

const SessionContext = createContext<Session | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [me, setMe] = useState<MeData | null | undefined>(undefined);

  const loadMe = useCallback(async () => {
    try {
      setMe(await api<MeData>('/me'));
    } catch (error) {
      if (!(error instanceof SignedOut)) throw error;
      setMe(null);
    }
  }, []);

  useEffect(() => {
    getToken().then((token) => (token ? loadMe() : setMe(null)));
  }, [loadMe]);

  const call = useCallback(async <T,>(path: string, init?: Parameters<typeof api>[1]) => {
    try {
      return await api<T>(path, init);
    } catch (error) {
      if (error instanceof SignedOut) setMe(null);
      throw error;
    }
  }, []) as typeof api;

  const sendCode = useCallback(async (email: string) => {
    await api('/login/code', { method: 'POST', body: { email } });
  }, []);

  const signIn = useCallback(
    async (email: string, code: string) => {
      const { token } = await api<{ token: string }>('/login', {
        method: 'POST',
        body: { email, code, device_name: `${Platform.OS} phone` },
      });
      await setToken(token);
      await loadMe();
    },
    [loadMe],
  );

  // The web's Google sign-in runs in the phone's sign-in browser and hands back a
  // one-time code, which is swapped for a token: the token never appears in a URL.
  // The code is bound to a verifier only this app holds (RFC 7636), so another app
  // that catches it on its way back can't swap it.
  const signInWithGoogle = useCallback(async () => {
    const returnTo = googleReturnUrl();
    const verifier = `${Crypto.randomUUID()}-${Crypto.randomUUID()}`;
    const challenge = (
      await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, verifier, {
        encoding: Crypto.CryptoEncoding.BASE64,
      })
    )
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');
    const result = await WebBrowser.openAuthSessionAsync(
      webUrl(`/auth/google?return_to=${encodeURIComponent(returnTo)}&code_challenge=${challenge}`),
      returnTo,
    );
    if (result.type !== 'success') return;

    const { queryParams } = Linking.parse(result.url);
    if (typeof queryParams?.error === 'string') throw new Error(queryParams.error);

    const { token } = await api<{ token: string }>('/login/google', {
      method: 'POST',
      body: {
        code: queryParams?.code,
        code_verifier: verifier,
        device_name: `${Platform.OS} phone`,
      },
    });
    await setToken(token);
    await loadMe();
  }, [loadMe]);

  const signOut = useCallback(async () => {
    try {
      await api('/logout', { method: 'POST' });
    } catch (error) {
      if (!(error instanceof SignedOut)) throw error;
    }
    await clearToken();
    setMe(null);
  }, []);

  return (
    <SessionContext.Provider
      value={{ me, call, refresh: loadMe, sendCode, signIn, signInWithGoogle, signOut }}
    >
      {children}
    </SessionContext.Provider>
  );
}

export function useSession(): Session {
  const session = useContext(SessionContext);
  if (!session) throw new Error('useSession needs a SessionProvider');
  return session;
}
