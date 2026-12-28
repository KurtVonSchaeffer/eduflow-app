import Link from "next/link";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Checkbox, Field, Input, Select } from "@/components/ui/field";
import { PageHeader } from "@/components/ui/page-header";
import { sastToday } from "@/features/attendance/logic";
import { GRADE_OPTIONS } from "@/features/classes/grade";
import { listPlans, PLANS_SHOWN } from "@/features/plans/queries";
import { parsePlanFilters, TERMS, termLabel, type PlanFilters } from "@/features/plans/rules";
import { requireRole } from "@/lib/auth";
import { AddPlan } from "./AddPlan";
import { PlanList } from "./PlanList";

type PlansPageProps = { portal: "teacher" | "admin"; searchParams: Promise<Record<string, string | string[] | undefined>> };

/** Learning plans, the same for teachers and admins. */
export async function PlansPage({ portal, searchParams }: PlansPageProps) {
  const [me, params] = await Promise.all([requireRole(portal), searchParams]);
  const filters = parsePlanFilters(params);
  const { plans, total } = await listPlans(filters, me.id);
  const filtered = filters.mine || filters.q !== "" || [filters.grade, filters.term, filters.year].some((v) => v !== null);
  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Learning plans"
        subtitle="Keep your plans in one place, share them with colleagues and use them again next year."
        actions={<AddPlan year={Number(sastToday(new Date()).slice(0, 4))} />}
      />
      {(plans.length > 0 || filtered) && <PlanFilterForm filters={filters} clearHref={filtered ? `/${portal}/plans` : null} />}
      {total > PLANS_SHOWN && <p className="text-sm text-ink-muted">{`Showing the newest ${PLANS_SHOWN} of ${total}. Search to find older ones.`}</p>}
      {plans.length > 0 ? (
        <PlanList plans={plans} myId={me.id} removeAny={portal === "admin"} />
      ) : (
        <EmptyState
          illustration="folder"
          title={filtered ? "No plans match" : "No learning plans yet"}
          body={filtered ? "Try another word or clear the filters." : "Add your first plan, or wait for a colleague to share one."}
        />
      )}
    </div>
  );
}

function PlanFilterForm({ filters, clearHref }: { filters: PlanFilters; clearHref: string | null }) {
  return (
    <form role="search" className="flex flex-wrap items-end gap-3">
      <Field label="Search" className="min-w-0 flex-1 basis-56">
        <Input name="q" type="search" maxLength={100} defaultValue={filters.q} placeholder="Name or subject" />
      </Field>
      <Field label="Grade">
        <Select name="grade" defaultValue={filters.grade ?? ""}>
          <option value="">All grades</option>
          {GRADE_OPTIONS.map((g) => <option key={g.value} value={g.value}>{g.label}</option>)}
        </Select>
      </Field>
      <Field label="Term">
        <Select name="term" defaultValue={filters.term ?? ""}>
          <option value="">All terms</option>
          {TERMS.map((t) => <option key={t} value={t}>{termLabel(t)}</option>)}
        </Select>
      </Field>
      <Field label="Year" className="w-28">
        <Input name="year" type="number" inputMode="numeric" defaultValue={filters.year ?? ""} placeholder="All" />
      </Field>
      <Checkbox name="mine" value="1" defaultChecked={filters.mine} label="Only mine" />
      <Button type="submit" variant="soft">Show</Button>
      {clearHref && <Button asChild variant="ghost"><Link href={clearHref}>Clear</Link></Button>}
    </form>
  );
}
