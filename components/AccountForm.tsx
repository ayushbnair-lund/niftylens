"use client"; // a form that talks to /api/auth

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { authClient } from "@/lib/auth-client";

const field =
  "mt-1 w-full border border-line bg-transparent px-4 py-3 focus:border-accent focus:outline-none";
const quietButton = "border border-line px-4 py-2 text-sm hover:border-accent disabled:opacity-50";

function problem(error: { status?: number; message?: string }) {
  if (error.status === 429) return "Too many tries. Please wait and try again.";
  return error.message || "Something went wrong. Please try again.";
}

// Sign in, or create an account.
export function AccountForm() {
  const router = useRouter();
  const [isNew, setIsNew] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const username = String(form.get("username")).trim();
    const password = String(form.get("password"));
    setBusy(true);
    setError("");
    const result = isNew
      ? // The server ignores this email and never stores a real one (see lib/auth.ts).
        await authClient.signUp.email({ username, password, name: username, email: "none@users.invalid" })
      : await authClient.signIn.username({ username, password });
    setBusy(false);
    if (result.error) return setError(problem(result.error));
    router.push("/notes");
    router.refresh(); // so the menu shows "My notes"
  }

  return (
    <form onSubmit={submit} className="mt-8 max-w-sm space-y-4">
      <label className="block text-sm">
        Username
        <input name="username" required minLength={3} maxLength={30} pattern="[A-Za-z0-9_.]+"
          title="Letters, numbers, dots and underscores" autoComplete="username" autoCapitalize="none"
          className={field} />
      </label>
      <label className="block text-sm">
        Password
        <input name="password" type="password" required minLength={isNew ? 10 : 1} maxLength={128}
          autoComplete={isNew ? "new-password" : "current-password"} className={field} />
      </label>
      {isNew && (
        <p className="text-xs text-muted">
          At least 10 characters. We don&apos;t ask for an email, so a forgotten password can&apos;t be
          reset. Please don&apos;t use your real name or a password from another site.
        </p>
      )}
      {error && (
        <p role="alert" className="border border-accent px-4 py-3 text-sm">
          {error}
        </p>
      )}
      <button type="submit" disabled={busy}
        className="w-full bg-accent px-6 py-3 font-semibold text-black disabled:opacity-50">
        {busy ? "Working..." : isNew ? "Create account" : "Sign in"}
      </button>
      <button type="button" className="text-sm text-muted underline hover:text-foreground"
        onClick={() => {
          setIsNew(!isNew);
          setError("");
        }}>
        {isNew ? "I already have an account" : "Create an account"}
      </button>
    </form>
  );
}

// Sign out, or delete the account and everything saved in it.
export function AccountButtons() {
  const router = useRouter();
  const [deleting, setDeleting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  function leave() {
    router.push("/");
    router.refresh();
  }

  async function remove(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    const password = String(new FormData(event.currentTarget).get("password"));
    const result = await authClient.deleteUser({ password });
    setBusy(false);
    if (result.error) return setError(problem(result.error));
    leave();
  }

  return (
    <section className="mt-12 border-t border-line pt-6">
      <div className="flex gap-3">
        <button type="button" className={quietButton} onClick={() => authClient.signOut().then(leave)}>
          Sign out
        </button>
        {!deleting && (
          <button type="button" className={quietButton} onClick={() => setDeleting(true)}>
            Delete my account
          </button>
        )}
      </div>
      {deleting && (
        <form onSubmit={remove} className="mt-4 max-w-sm space-y-3">
          <label className="block text-sm">
            Type your password to delete your account and its list of notes for good
            <input name="password" type="password" required autoComplete="current-password" className={field} />
          </label>
          {error && <p role="alert" className="text-sm text-accent">{error}</p>}
          <button type="submit" disabled={busy} className={quietButton}>
            Delete for good
          </button>
        </form>
      )}
    </section>
  );
}
