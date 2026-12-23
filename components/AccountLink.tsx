import Link from "next/link";
import { getUser } from "@/lib/auth";

// The right end of the menu: "Sign in", or "My notes" once signed in.
export async function AccountLink() {
  const user = await getUser().catch(() => null); // the site must work without accounts
  return (
    <Link href={user ? "/notes" : "/account"} className="whitespace-nowrap text-muted hover:text-foreground">
      {user ? "My notes" : "Sign in"}
    </Link>
  );
}
