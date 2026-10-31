import React from "react";

/** Shared shell for the legal drafts; the notice is required until a legal adviser has reviewed them. */
export function LegalPage({ title, updated, children }: { title: string; updated: string; children: React.ReactNode }) {
  return (
    <article className="max-w-3xl mx-auto px-6 py-16 space-y-8 text-on-surface-variant leading-relaxed [&_h2]:font-headline [&_h2]:text-xl [&_h2]:font-bold [&_h2]:text-on-surface [&_ul]:list-disc [&_ul]:pl-6 [&_ul]:space-y-1">
      <p className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm font-semibold text-amber-900">
        Draft — to be reviewed by a legal adviser before launch.
      </p>
      <header className="space-y-2">
        <h1 className="font-headline text-4xl font-extrabold tracking-tight text-on-surface">{title}</h1>
        <p className="text-sm">Last updated {updated}</p>
      </header>
      {children}
    </article>
  );
}
