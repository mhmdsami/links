import { createClient } from "@libsql/client/web";
import { drizzle } from "drizzle-orm/libsql";
import type { Env } from "../env";

export function getDb(env: Env) {
  const client = createClient({
    url: env.TURSO_DATABASE_URL,
    authToken: env.TURSO_AUTH_TOKEN,
  });

  return drizzle(client);
}

export type Db = ReturnType<typeof getDb>;
