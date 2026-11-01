import Link from "next/link";
import { notFound } from "next/navigation";
import { EmptyState } from "@/components/ui/empty-state";
import { ClassRoster } from "@/features/classes/components/ClassRoster";
import { DemoRequestTable } from "@/features/demo-requests/components/DemoRequestTable";
import { ChildCard } from "@/features/guardians/components/ChildCard";
import { IncidentList } from "@/features/incidents/components/IncidentList";
import { StudentTable } from "@/features/roster/components/StudentTable";
import { demo, empty, one, worst, type Fixture } from "./fixtures";

export const metadata = { title: "Break UI", robots: { index: false } };

const STATES: Record<string, { label: string; data: Fixture }> = {
  demo: { label: "Demo data", data: demo },
  worst: { label: "Worst case", data: worst },
  empty: { label: "Empty", data: empty },
  one: { label: "One", data: one },
};

/** Dev-only: the list components rendered with demo vs worst-case data (break-ui). */
export default async function BreakPage({ searchParams }: { searchParams: Promise<{ data?: string }> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const key = (await searchParams).data ?? "worst";
  const { data } = STATES[key] ?? STATES.worst;
  const whenById = Object.fromEntries(data.demo.map((r) => [r.id, "30 Oct 2026, 11:15"]));
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-10 px-4 py-8 pb-32">
      <section className="flex flex-col gap-3"><h2 className="font-bold">Teacher class roster</h2><ClassRoster students={data.roster} /></section>
      <section className="flex flex-col gap-3"><h2 className="font-bold">Incident list</h2><IncidentList incidents={data.incidents} hrefBase="/admin/incidents" emptyText="No incidents awaiting review." /></section>
      <section className="flex flex-col gap-3"><h2 className="font-bold">Admin student table</h2><StudentTable students={data.students} empty={<EmptyState illustration="folder" title="No learners yet" />} /></section>
      <section className="flex flex-col gap-3"><h2 className="font-bold">Parent child cards</h2>{data.children.map((c, i) => <ChildCard key={c.id} child={c} index={i} />)}</section>
      <section className="flex flex-col gap-3"><h2 className="font-bold">Demo requests</h2><DemoRequestTable requests={data.demo} whenById={whenById} /></section>
      <nav aria-label="Data" className="fixed bottom-4 left-1/2 z-50 flex -translate-x-1/2 gap-1 rounded-full bg-neutral-200 p-1 font-sans text-xs">
        {Object.entries(STATES).map(([k, s]) => (
          <Link key={k} href={`?data=${k}`} className={`rounded-full px-3 py-1.5 ${k === key ? "bg-white shadow" : ""}`}>{s.label}</Link>
        ))}
      </nav>
    </div>
  );
}
