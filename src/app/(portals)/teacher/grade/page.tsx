import { EmptyState } from "@/components/ui/empty-state";
import { GradeDashboardView } from "@/features/grade-views/components/GradeDashboardView";
import { getGradeDashboard, listMyHeadedGrades } from "@/features/grade-views/queries";

export default async function TeacherGradePage() {
  const grades = await listMyHeadedGrades();
  if (grades.length === 0) {
    return (
      <div className="flex flex-col gap-6">
        <h1 className="font-headline text-2xl font-extrabold text-ink">My grade</h1>
        <EmptyState
          illustration="folder"
          title="You are not a grade head"
          body="Grade heads can see every class in their grade here. Ask your school office if you should be one."
        />
      </div>
    );
  }

  const dashboards = await Promise.all(grades.map((g) => getGradeDashboard(g)));
  return (
    <div className="flex flex-col gap-10">
      {dashboards.map((d, index) => (
        <GradeDashboardView
          key={d.grade}
          dashboard={d}
          index={index}
          eyebrow="My grade"
          classHref={(id) => `/teacher/classes/${id}`}
          incidentHrefBase="/teacher/incidents"
        />
      ))}
    </div>
  );
}
