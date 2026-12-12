import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-dvh items-center justify-center p-6">
      <div className="w-full max-w-sm rounded-lg border border-border bg-card p-8 text-center shadow-card">
        <p className="eyebrow">404</p>
        <h1 className="mt-3 text-base font-medium">Page not found</h1>
        <Link href="/" className="mt-6 inline-block text-[13px] text-muted-foreground underline underline-offset-4 hover:text-foreground">
          Back to links
        </Link>
      </div>
    </main>
  );
}
