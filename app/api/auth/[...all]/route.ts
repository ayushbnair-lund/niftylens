import { getAuth } from "@/lib/auth";

// Everything to do with signing in: /api/auth/...
// The library offers many more actions. Only the ones this site uses are open.
const ALLOWED = new Set(["sign-up/email", "sign-in/username", "sign-out", "get-session", "delete-user"]);

async function handle(request: Request) {
  const action = new URL(request.url).pathname.replace("/api/auth/", "");
  if (!ALLOWED.has(action)) return Response.json({ message: "Not found" }, { status: 404 });
  return getAuth().handler(request);
}

export { handle as GET, handle as POST };
