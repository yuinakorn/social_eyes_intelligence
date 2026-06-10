import { Pool, type QueryResultRow } from "pg";

declare global {
  // eslint-disable-next-line no-var
  var __socialEyesPool: Pool | undefined;
}

function getDatabaseUrl() {
  return (
    process.env.DATABASE_URL ??
    "postgresql://social_user:social_password@localhost:5433/social_listening"
  );
}

export const pool =
  global.__socialEyesPool ??
  new Pool({
    connectionString: getDatabaseUrl(),
  });

if (process.env.NODE_ENV !== "production") {
  global.__socialEyesPool = pool;
}

export async function sql<T extends QueryResultRow>(
  query: string,
  params: Array<string | number | boolean | null | Date> = [],
) {
  return pool.query<T>(query, params);
}
