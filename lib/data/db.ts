import { neon } from "@neondatabase/serverless";

// Opens a connection to the Neon Postgres database.
// The address is a secret, so it comes from an environment variable and is
// never written in the code.
export function getDb() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error("DATABASE_URL is not set. Add it to .env.local (see README).");
  }
  return neon(url);
}
