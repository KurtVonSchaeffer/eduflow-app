import { listLinkedChildren } from "@/features/guardians/queries";
import { AddChildForm } from "./add-child-form";

export default async function AddChildPage() {
  const children = await listLinkedChildren();
  return (
    <div className="max-w-xl mx-auto px-6 py-10 space-y-8">
      <header>
        <h1 className="font-headline font-extrabold text-2xl text-on-surface tracking-tight">Your children</h1>
        <p className="text-sm text-on-surface-variant mt-1">
          Link another child with the code from the school&apos;s letter.
        </p>
      </header>

      <section className="bg-surface-container-lowest rounded-xl border border-outline-variant/10 p-6">
        {children.length === 0 ? (
          <p className="text-sm text-on-surface-variant">No children linked yet.</p>
        ) : (
          <ul className="divide-y divide-outline-variant/10">
            {children.map((c) => (
              <li key={c.id} className="py-3 font-medium text-on-surface">
                {c.firstName} {c.lastName}
              </li>
            ))}
          </ul>
        )}
      </section>

      <AddChildForm />
    </div>
  );
}
