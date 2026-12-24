import type { GenerationData, PracticeSessionData, SgCategory } from '@gtrack/types';
import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import type { api } from './api';
import { Invalid, Offline, SignedOut } from './api';

/** The Generation still running when the app last closed, so reopening finds its result. */
const PENDING_KEY = 'gtrack.pending-generation';

/** How often the phone asks whether a Generation is done. */
export const POLL_MS = 2500;

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export const pendingGeneration = () => SecureStore.getItemAsync(PENDING_KEY).catch(() => null);
const forget = () => SecureStore.deleteItemAsync(PENDING_KEY).catch(() => undefined);

/**
 * Polls a Generation every few seconds until it's done, and returns its Practice Session. A
 * failed one throws its reason. A dropped connection throws too, and the Generation is kept,
 * so reopening Practise now can carry on waiting for it.
 */
export async function awaitGeneration(
  call: typeof api,
  generation: GenerationData,
): Promise<PracticeSessionData> {
  let current = generation;
  await SecureStore.setItemAsync(PENDING_KEY, current.id).catch(() => undefined);
  while (current.status === 'pending' || current.status === 'running') {
    await wait(POLL_MS);
    current = await call<GenerationData>(`/generations/${current.id}`);
  }
  await forget();
  if (current.status === 'failed' || current.practice_session === null) {
    throw new Invalid({
      generation: [current.error ?? 'The Practice Session couldn’t be generated. Try again.'],
    });
  }
  return current.practice_session;
}

/**
 * Asks for an Unplanned Session and waits for the Generation. The request id lets the server
 * return the same Generation if the request is sent twice.
 */
export async function generateSession(
  call: typeof api,
  setup: {
    practice_ground_id: string;
    minutes: number;
    facility_ids: string[];
    ball_cap: number | null;
    sg_categories: SgCategory[];
  },
): Promise<PracticeSessionData> {
  const generation = await call<GenerationData>('/unplanned-sessions', {
    method: 'POST',
    body: { ...setup, request_id: Crypto.randomUUID() },
  });
  return awaitGeneration(call, generation);
}

/** The result of a Generation left running when the app closed, or null when there's none. */
export async function resumeGeneration(call: typeof api): Promise<PracticeSessionData | null> {
  const id = await pendingGeneration();
  if (id === null) return null;
  try {
    return await awaitGeneration(call, await call<GenerationData>(`/generations/${id}`));
  } catch (error) {
    // Offline or signed out: keep it to wait for later. Failed or gone: generate afresh instead.
    if (error instanceof Offline || error instanceof SignedOut) throw error;
    await forget();
    return null;
  }
}
