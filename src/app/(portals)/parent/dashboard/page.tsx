import Link from "next/link";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { ChildCard } from "@/features/guardians/components/ChildCard";
import { listMyChildren } from "@/features/guardians/queries";

export default async function ParentDashboard() {
  const children = await listMyChildren();
  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="font-headline text-2xl font-bold text-ink sm:text-3xl">Your children</h1>
        <p className="mt-1 text-sm text-ink-muted">Updates from school about your children.</p>
      </header>
      {children.length === 0 ? (
        <EmptyState
          illustration="star"
          title="No children linked yet"
          body="Use the link code from your child's school to see their updates."
          action={
            <Button asChild>
              <Link href="/parent/add-child">Add a child</Link>
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {children.map((c) => <ChildCard key={c.id} child={c} />)}
        </div>
      )}
    </div>
  );
}
