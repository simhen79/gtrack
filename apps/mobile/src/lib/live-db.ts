import { openDatabaseAsync } from 'expo-sqlite';
import { api } from './api';
import { openLiveStore, type LiveStore, type Snapshot } from './live-store';

let store: Promise<LiveStore> | null = null;

/**
 * The app's one live-session store, on the phone's SQLite. Uploads go straight to the API
 * rather than through the session's `call`, so a 401 mid-session leaves the golfer scoring:
 * the store keeps everything, Session Notes too, and tries again later.
 */
export function liveStore(): Promise<LiveStore> {
  store ??= openDatabaseAsync('live-session.db').then((db) =>
    openLiveStore(
      db,
      (id: string, body: Snapshot) =>
        api<{ status: string }>(`/practice-sessions/${id}/snapshot`, { method: 'PUT', body }),
      (id: string, note: string) =>
        api(`/practice-sessions/${id}/note`, { method: 'PUT', body: { session_note: note } }),
    ),
  );
  return store;
}
