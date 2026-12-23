import { createHmac } from "node:crypto";
import { Pool } from "@neondatabase/serverless";
import { betterAuth } from "better-auth";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { username } from "better-auth/plugins";
import { headers } from "next/headers";
import { getDb } from "@/lib/db";

// Accounts: a username and a password, nothing else. We never ask for an email
// address, so there is no way to reset a forgotten password. The Better Auth
// library does the risky parts: scrambling passwords and managing sign-ins.

// Two more secrets, made from the database password so there is no extra key to
// look after. Nobody can work backwards from them.
function secret(purpose: string) {
  const password = decodeURIComponent(new URL(process.env.DATABASE_URL ?? "").password);
  return createHmac("sha256", password).update(purpose).digest("hex");
}

// Counts sign-in and sign-up attempts per visitor. Adding one and checking the
// limit happen in a single database step, so many tries at once can't slip past.
async function countAttempt(key: string, rule: { window: number; max: number }) {
  const visitor = createHmac("sha256", secret("attempts")).update(key).digest("hex");
  const [row] = await getDb()`
    insert into sign_in_attempts as a (visitor, tries, resets_at)
    values (${visitor}, 1, now() + ${`${rule.window} seconds`}::interval)
    on conflict (visitor) do update set
      tries = case when a.resets_at < now() then 1 else a.tries + 1 end,
      resets_at = case when a.resets_at < now() then excluded.resets_at else a.resets_at end
    returning tries, ceil(extract(epoch from resets_at - now()))::int as wait`;
  return { allowed: row.tries <= rule.max, retryAfter: row.wait as number };
}

function createAuth() {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 3, idleTimeoutMillis: 5000 });
  pool.on("error", (error: Error) => console.error("Accounts database:", error.message));

  return betterAuth({
    appName: "NiftyLens",
    // The addresses this site runs on. Vercel fills in its own.
    baseURL: {
      allowedHosts: [
        "localhost:*",
        process.env.VERCEL_PROJECT_PRODUCTION_URL,
        process.env.VERCEL_BRANCH_URL,
        process.env.VERCEL_URL,
      ].filter((host) => host !== undefined),
    },
    secret: secret("accounts"),
    database: pool,
    user: { modelName: "users", deleteUser: { enabled: true } },
    session: { modelName: "sessions", expiresIn: 60 * 60 * 24 * 30 },
    account: { modelName: "accounts" },
    verification: { modelName: "verifications" },
    emailAndPassword: { enabled: true, minPasswordLength: 10, maxPasswordLength: 128 },
    plugins: [username({ minUsernameLength: 3, maxUsernameLength: 30 })],
    rateLimit: {
      enabled: true,
      customStorage: { consume: countAttempt },
      customRules: {
        "/sign-in/username": { window: 60, max: 5 },
        "/sign-up/email": { window: 3600, max: 5 },
        "/delete-user": { window: 60, max: 5 },
        "/get-session": false,
      },
    },
    hooks: {
      // Always ask for the password before deleting an account. The library skips it
      // for anyone who signed in within the last day.
      //
      // It also insists on an email, so make one that can't exist from the
      // username. Whatever the browser sent as an email or name is thrown away.
      before: createAuthMiddleware(async (context) => {
        if (context.path === "/delete-user" && !context.body?.password) {
          throw new APIError("BAD_REQUEST", { message: "Please type your password." });
        }
        if (context.path !== "/sign-up/email") return;
        const name = String(context.body?.username ?? "");
        return {
          context: {
            ...context,
            body: { username: name, name, password: context.body?.password, email: `${name.toLowerCase()}@users.invalid` },
          },
        };
      }),
    },
    databaseHooks: {
      // Don't keep the visitor's address or browser details.
      session: { create: { before: async (session) => ({ data: { ...session, ipAddress: "", userAgent: "" } }) } },
    },
    telemetry: { enabled: false },
  });
}

// Made on first use, because the database address isn't there while building.
let auth: ReturnType<typeof createAuth> | undefined;
export function getAuth() {
  return (auth ??= createAuth());
}

// Who is signed in, or null.
export async function getUser() {
  const session = await getAuth().api.getSession({ headers: await headers() });
  return session ? { id: session.user.id, name: session.user.name } : null;
}
