import Link from "next/link";

export default function NotFound() {
  return (
    <div className="max-w-xl mx-auto px-6 py-16 text-center space-y-4">
      <h1 className="font-headline text-2xl font-extrabold text-on-surface">This page could not be found.</h1>
      <p className="text-sm text-on-surface-variant">It may have been removed, or you may not have access to it.</p>
      <Link href="/super-admin/dashboard" className="inline-block text-xs font-bold uppercase tracking-wider text-primary hover:underline">Back to dashboard</Link>
    </div>
  );
}
