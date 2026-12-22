import type { MeData } from '@gtrack/types';
import * as SecureStore from 'expo-secure-store';
import { api, Offline, SignedOut } from './api';

const ME_KEY = 'gtrack.me';

/**
 * Who is signed in, asked of the server and remembered on the phone. With no connection the
 * phone opens as the golfer it last saw, so a Practice Session in progress can carry on
 * offline; with nobody seen yet it opens at sign-in, keeping the token for when it's back.
 */
export async function whoIsSignedIn(): Promise<MeData | null> {
  try {
    const me = await api<MeData>('/me');
    await SecureStore.setItemAsync(ME_KEY, JSON.stringify(me));
    return me;
  } catch (error) {
    if (error instanceof SignedOut) {
      await forgetMe();
      return null;
    }
    if (error instanceof Offline) {
      const seen = await SecureStore.getItemAsync(ME_KEY);
      return seen ? (JSON.parse(seen) as MeData) : null;
    }
    throw error;
  }
}

/** Forgets the golfer remembered for opening offline, as on signing out. */
export const forgetMe = () => SecureStore.deleteItemAsync(ME_KEY);
