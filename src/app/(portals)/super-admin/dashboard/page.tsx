import { CreateSchoolForm } from "@/features/schools/components/CreateSchoolForm";
import { SchoolList } from "@/features/schools/components/SchoolList";
import { listSchools } from "@/features/schools/queries";

export default async function SuperAdminDashboard({ searchParams }: { searchParams: Promise<{ name?: string }> }) {
  const { name } = await searchParams;
  const schools = await listSchools();
  return (
    <div className="max-w-5xl mx-auto px-6 py-10 space-y-8">
      <header>
        <h1 className="font-headline font-extrabold text-2xl text-on-surface tracking-tight">Schools</h1>
        <p className="text-sm text-on-surface-variant mt-1">Create schools and invite each school&apos;s first administrator.</p>
      </header>
      <CreateSchoolForm defaultName={name?.slice(0, 120)} />
      <SchoolList schools={schools} />
    </div>
  );
}
