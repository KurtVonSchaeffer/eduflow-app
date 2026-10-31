import Link from "next/link";
import { StudentForm } from "@/features/roster/components/StudentForm";
import { listClassOptions } from "@/features/roster/queries";

export default async function NewStudentPage() {
  const classes = await listClassOptions();
  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <Link href="/admin/students" className="text-xs font-bold uppercase tracking-wider text-primary hover:underline">← Students</Link>
      <h1 className="font-headline font-extrabold text-2xl text-on-surface tracking-tight">Add student</h1>
      <StudentForm classes={classes} />
    </div>
  );
}
