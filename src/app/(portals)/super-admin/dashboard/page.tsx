import { PageHeader } from "@/components/ui/page-header";
import { CreateSchoolForm } from "@/features/schools/components/CreateSchoolForm";
import { SchoolList } from "@/features/schools/components/SchoolList";
import { listSchools } from "@/features/schools/queries";

export default async function SuperAdminDashboard({ searchParams }: { searchParams: Promise<{ name?: string }> }) {
  const { name } = await searchParams;
  const schools = await listSchools();
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Schools" subtitle="Create schools and invite each school's first administrator." />
      <CreateSchoolForm defaultName={name?.slice(0, 120)} />
      <SchoolList schools={schools} />
    </div>
  );
}
