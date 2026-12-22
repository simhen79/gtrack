import { DatabaseSync } from 'node:sqlite';
import type { Db } from '@/lib/live-store';

/**
 * An in-memory SQLite database behind the same calls the phone makes to expo-sqlite. Opening a
 * second store on the same database is the app reopening after being killed.
 */
export function memoryDb(): Db {
  const db = new DatabaseSync(':memory:');
  return {
    execAsync: async (source) => db.exec(source),
    runAsync: async (source, params) => db.prepare(source).run(...params),
    getAllAsync: async <T>(source: string, params: (string | number | null)[]) =>
      db.prepare(source).all(...params) as T[],
    withTransactionAsync: async (task) => {
      db.exec('BEGIN');
      try {
        await task();
        db.exec('COMMIT');
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
    },
  };
}
