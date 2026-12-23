import Link from "next/link";

// Shown for any address that doesn't exist.
export default function NotFound() {
  return (
    <>
      <h1 className="text-3xl font-semibold tracking-tight">There&apos;s no page here</h1>
      <p className="mt-3 text-muted">
        The address may be mistyped.{" "}
        <Link href="/" className="text-accent underline">
          See the companies you can research
        </Link>
      </p>
    </>
  );
}
