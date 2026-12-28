/**
 * Minimal database contract shared by Cloudflare D1Database and NodeSqliteD1Adapter.
 * Keeps repository SQL 100% portable across Workers, local Node dev, and tests.
 */
export interface ID1PreparedStatementLike {
  bind(...values: unknown[]): ID1PreparedStatementLike;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<{ results: T[] }>;
  run(): Promise<{ success: boolean }>;
}

export interface ID1DatabaseLike {
  prepare(query: string): ID1PreparedStatementLike;
}
