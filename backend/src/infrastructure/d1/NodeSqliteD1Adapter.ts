import type { DatabaseSync, SQLInputValue } from 'node:sqlite';
import type { ID1DatabaseLike, ID1PreparedStatementLike } from './d1Types.ts';

function toSqlInput(value: unknown): SQLInputValue {
  if (value === null || value === undefined) return null;
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'bigint') {
    return value;
  }
  if (typeof value === 'boolean') return value ? 1 : 0;
  return String(value);
}

/**
 * Node built-in node:sqlite adapter implementing the exact ID1DatabaseLike port.
 * Used for automated tests and zero-account local devServer execution.
 */
export class NodeSqliteD1Adapter implements ID1DatabaseLike {
  private readonly sqlite: DatabaseSync;

  constructor(sqlite: DatabaseSync) {
    this.sqlite = sqlite;
    this.sqlite.exec('PRAGMA foreign_keys = ON;');
  }

  prepare(query: string): ID1PreparedStatementLike {
    const stmt = this.sqlite.prepare(query);
    let boundArgs: SQLInputValue[] = [];

    const wrapper: ID1PreparedStatementLike = {
      bind(...values: unknown[]) {
        boundArgs = values.map(toSqlInput);
        return wrapper;
      },
      async first<T = Record<string, unknown>>() {
        const row = stmt.get(...boundArgs);
        return (row ?? null) as T | null;
      },
      async all<T = Record<string, unknown>>() {
        const rows = stmt.all(...boundArgs);
        return { results: rows as T[] };
      },
      async run() {
        stmt.run(...boundArgs);
        return { success: true };
      },
    };

    return wrapper;
  }
}
