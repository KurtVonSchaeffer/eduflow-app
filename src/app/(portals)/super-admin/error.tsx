"use client";

import Link from "next/link";

export default function PortalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="max-w-xl mx-auto px-6 py-16 text-center space-y-4">
      <h1 className="font-headline text-2xl font-extrabold text-on-surface">Something went wrong.</h1>
      <p className="text-sm text-on-surface-variant">Please try again. If it keeps happening, contact your school office.</p>
      <div className="flex justify-center gap-6">
        <button onClick={reset} className="text-xs font-bold uppercase tracking-wider text-primary hover:underline">Try again</button>
        <Link href="/super-admin/dashboard" className="text-xs font-bold uppercase tracking-wider text-primary hover:underline">Back to dashboard</Link>
      </div>
    </div>
  );
}
