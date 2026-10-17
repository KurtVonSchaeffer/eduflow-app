import Link from "next/link";
import { listMyClasses } from "@/features/classes/queries";
import { IncidentList } from "@/features/incidents/components/IncidentList";
import { listTeacherIncidents } from "@/features/incidents/queries";
import { getProfile } from "@/lib/auth";
import { primaryButtonClass } from "@/components/ui/form-styles";

export default async function TeacherDashboard() {
  const [profile, classes, incidents, rejected] = await Promise.all([
    getProfile(),
    listMyClasses(),
    listTeacherIncidents("all"),
    listTeacherIncidents("rejected"),
  ]);
  return (
    <div className="max-w-4xl mx-auto px-6 py-8 space-y-8">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-headline font-extrabold text-2xl text-on-surface tracking-tight">
          Good day{profile ? `, ${profile.full_name.split(" ")[0]}` : ""}
        </h1>
        <Link href="/teacher/incidents/new" className={primaryButtonClass}>Log incident</Link>
      </header>
      {rejected.length > 0 && (
        <Link href="/teacher/incidents?status=rejected" className="block rounded-xl border border-red-200 bg-red-50 p-4 text-sm font-semibold text-red-900">
          {rejected.length} {rejected.length === 1 ? "incident needs" : "incidents need"} changes requested by an administrator →
        </Link>
      )}
      <section className="space-y-3">
        <h2 className="font-headline font-bold text-lg text-on-surface">My classes</h2>
        {classes.length === 0 ? (
          <p className="text-sm text-on-surface-variant">You haven&apos;t been assigned to a class yet.</p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {classes.map((c) => (
              <Link key={c.id} href={`/teacher/classes/${c.id}`} className="bg-surface-container-lowest rounded-xl border border-outline-variant/10 p-5 hover:bg-surface-container-low">
                <p className="font-semibold text-on-surface">{c.name}</p>
                <p className="text-xs text-on-surface-variant">{c.studentCount} students</p>
              </Link>
            ))}
          </div>
        )}
      </section>
      <section className="space-y-3">
        <h2 className="font-headline font-bold text-lg text-on-surface">My recent incidents</h2>
        <IncidentList incidents={incidents.slice(0, 5)} hrefBase="/teacher/incidents" emptyText="You haven't logged any incidents yet." />
      </section>
    </div>
  );
}
