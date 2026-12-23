import Link from "next/link";

// Shown for any address that doesn't exist.
export default function NotFound() {
  return (
    <main id="main" className="mx-auto max-w-3xl px-5 py-24">
      <h1 className="text-4xl">There&apos;s no page here</h1>
      <p className="mt-3 text-muted">
        The address may be mistyped.{" "}
        <Link href="/app/companies" className="text-accent underline underline-offset-4">
          See the companies you can research
        </Link>
      </p>
      <p className="mt-16 text-xs text-faint">Educational project. Not investment advice.</p>
    </main>
  );
}
