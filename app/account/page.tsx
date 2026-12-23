import type { Metadata } from "next";
import { AccountForm } from "@/components/AccountForm";

export const metadata: Metadata = { title: "Sign in | NiftyLens" };

// Sign in or create an account ("/account").
export default function AccountPage() {
  return (
    <>
      <h1 className="text-3xl font-semibold">Sign in</h1>
      <p className="mt-3 text-muted">
        An account keeps every note you ask for, so you can read it again later. You don&apos;t
        need one to use NiftyLens.
      </p>
      <AccountForm />
    </>
  );
}
