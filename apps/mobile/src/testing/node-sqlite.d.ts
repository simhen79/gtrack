/** The part of Node's built-in SQLite the live-session tests use: Jest runs in Node, not on a phone. */
declare module 'node:sqlite' {
  type Value = string | number | null;
  export class DatabaseSync {
    constructor(path: string);
    exec(sql: string): void;
    prepare(sql: string): {
      run(...params: Value[]): unknown;
      all(...params: Value[]): Record<string, Value>[];
    };
  }
}
