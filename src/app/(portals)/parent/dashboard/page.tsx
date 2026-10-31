import Link from "next/link";
import { ChildCard } from "@/features/guardians/components/ChildCard";
import { listMyChildren } from "@/features/guardians/queries";
import { getProfile } from "@/lib/auth";

export default async function ParentDashboard() {
  const [children, profile] = await Promise.all([listMyChildren(), getProfile()]);
  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <header>
        <h1 className="font-headline font-extrabold text-2xl text-on-surface tracking-tight">
          Welcome{profile ? `, ${profile.full_name.split(" ")[0]}` : ""}
        </h1>
        <p className="text-sm text-on-surface-variant mt-1">Updates from school about your children.</p>
      </header>
      {children.length === 0 ? (
        <p className="text-sm text-on-surface-variant">
          No children linked yet. <Link href="/parent/add-child" className="font-semibold text-primary hover:underline">Add a child</Link> with the code from the school.
        </p>
      ) : (
        <div className="grid gap-4">
          {children.map((c) => <ChildCard key={c.id} child={c} />)}
        </div>
      )}
    </div>
  );
}
