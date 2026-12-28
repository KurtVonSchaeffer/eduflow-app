import { PlansPage } from "@/features/plans/components/PlansPage";

export default function TeacherPlansPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return <PlansPage portal="teacher" searchParams={searchParams} />;
}
