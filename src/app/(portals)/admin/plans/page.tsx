import { PlansPage } from "@/features/plans/components/PlansPage";

export default function AdminPlansPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return <PlansPage portal="admin" searchParams={searchParams} />;
}
