import { Children, cloneElement, isValidElement, type ReactElement, type ReactNode } from "react";

type SectionProps = { id?: string; className?: string; children?: ReactNode };

const slug = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** The h2 text of a top-level <section>, if it has one. */
function headingOf(section: ReactElement<SectionProps>): string | null {
  for (const child of Children.toArray(section.props.children)) {
    if (isValidElement<{ children?: ReactNode }>(child) && child.type === "h2" && typeof child.props.children === "string") {
      return child.props.children;
    }
  }
  return null;
}

/** Shared shell for the legal drafts; the notice is required until a legal adviser has reviewed them. */
export function LegalPage({ title, updated, children }: { title: string; updated: string; children: ReactNode }) {
  const toc: Array<{ id: string; label: string }> = [];
  const sections = Children.map(children, (child) => {
    if (!isValidElement<SectionProps>(child) || child.type !== "section") return child;
    const label = headingOf(child);
    if (!label) return child;
    const id = slug(label);
    toc.push({ id, label });
    return cloneElement(child, { id, className: `${child.props.className ?? ""} scroll-mt-28` });
  });

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-16">
      <header className="space-y-4 rounded-hero bg-gradient-to-br from-sky-from to-sky-to p-6 sm:p-10">
        <p className="w-fit rounded-full border border-amber-300 bg-amber-50 px-4 py-2 text-sm font-semibold text-amber-900">
          Draft — to be reviewed by a legal adviser before launch.
        </p>
        <h1 className="font-headline text-4xl font-extrabold tracking-tight text-ink sm:text-5xl">{title}</h1>
        <p className="text-sm text-ink/70">Last updated {updated}</p>
      </header>
      <div className="mt-8 grid gap-8 lg:grid-cols-[14rem_1fr]">
        {toc.length > 0 && (
          <nav aria-label="On this page" className="lg:sticky lg:top-28 lg:self-start">
            <p className="mb-2 text-sm font-semibold text-ink">On this page</p>
            <ol className="flex flex-col gap-1 text-sm">
              {toc.map((t) => (
                <li key={t.id}>
                  <a href={`#${t.id}`} className="block rounded-field px-3 py-2 text-ink-muted hover:bg-surface-muted hover:text-ink">
                    {t.label}
                  </a>
                </li>
              ))}
            </ol>
          </nav>
        )}
        <article className="max-w-[70ch] space-y-8 leading-relaxed text-ink-muted [&_a]:font-semibold [&_a]:text-ink [&_a]:underline [&_a]:underline-offset-2 [&_h2]:font-headline [&_h2]:text-xl [&_h2]:font-bold [&_h2]:text-ink [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-6">
          {sections}
        </article>
      </div>
    </div>
  );
}
