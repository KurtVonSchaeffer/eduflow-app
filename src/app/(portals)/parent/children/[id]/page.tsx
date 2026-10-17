import Link from "next/link";
import { notFound } from "next/navigation";
import { getChild, listChildUpdates } from "@/features/guardians/queries";

const TYPE_LABEL: Record<string, string> = {
  behavioural: "Behaviour",
  academic: "Academic",
  health: "Health",
  positive: "Positive",
  other: "Note",
};

export default async function ChildPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const child = await getChild(id); // RLS: only the parent's own children
  if (!child) notFound();
  const updates = await listChildUpdates(child.id);
  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <Link href="/parent/dashboard" className="text-xs font-bold uppercase tracking-wider text-primary hover:underline">← Home</Link>
      <header>
        <h1 className="font-headline font-extrabold text-2xl text-on-surface tracking-tight">{child.firstName} {child.lastName}</h1>
        <p className="text-sm text-on-surface-variant mt-1">
          {child.className ?? "Class not assigned yet"}
          {child.homeroomTeacher ? ` · Homeroom teacher: ${child.homeroomTeacher}` : ""}
        </p>
      </header>
      <section className="space-y-3">
        <h2 className="font-headline font-bold text-lg text-on-surface">Updates from school</h2>
        {updates.length === 0 ? (
          <p className="text-sm text-on-surface-variant">No updates yet.</p>
        ) : (
          <ul className="space-y-3">
            {updates.map((u) => (
              <li key={u.id} className="bg-surface-container-lowest rounded-xl border border-outline-variant/10 p-5 space-y-1">
                <p className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
                  {TYPE_LABEL[u.type] ?? "Note"} · {new Date(u.occurredAt).toLocaleDateString("en-ZA", { dateStyle: "medium" })}
                </p>
                <p className="font-semibold text-on-surface">{u.title}</p>
                <p className="whitespace-pre-wrap text-sm text-on-surface">{u.summary}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
