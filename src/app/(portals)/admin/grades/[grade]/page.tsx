import { notFound } from "next/navigation";
import { IconButton } from "@/components/ui/icon-button";
import { ArrowLeft } from "lucide-react";
import { parseGrade } from "@/features/classes/grade";
import { GradeDashboardView } from "@/features/grade-views/components/GradeDashboardView";
import { getGradeDashboard } from "@/features/grade-views/queries";

export default async function AdminGradePage({ params }: { params: Promise<{ grade: string }> }) {
  const parsed = parseGrade((await params).grade);
  if (!parsed.ok || parsed.grade === null) notFound();
  const dashboard = await getGradeDashboard(parsed.grade);
  return (
    <div className="flex flex-col gap-4">
      <IconButton href="/admin/grades" label="All grades" icon={ArrowLeft} />
      <GradeDashboardView
        dashboard={dashboard}
        eyebrow="Grade overview"
        classHref={(id) => `/admin/classes/${id}`}
        incidentHrefBase="/admin/incidents"
      />
    </div>
  );
}
