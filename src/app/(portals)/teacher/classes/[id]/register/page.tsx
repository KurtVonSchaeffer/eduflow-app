import { notFound } from "next/navigation";
import { RegisterView } from "@/features/attendance/components/RegisterView";
import { canEditRegister, registerDate, sastToday } from "@/features/attendance/logic";
import { getRegister } from "@/features/attendance/queries";
import { requireRole } from "@/lib/auth";

export default async function TeacherRegisterPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const profile = await requireRole("teacher");
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const today = sastToday(new Date());
  const date = registerDate(query.date, today);
  const register = await getRegister(id, date, profile.id); // RLS: classes this teacher teaches or heads
  if (!register) notFound();

  const canEdit = register.teachesClass && canEditRegister("teacher", date, today, register.archived);
  const readOnlyNote = register.archived
    ? "This class is archived. Its registers can't be changed."
    : !register.teachesClass
      ? "You can see this register because you head this grade. Only the class teacher can take it."
      : date !== today
        ? "You can only change today's register. Ask the school office to correct an earlier day."
        : undefined;

  return (
    <RegisterView
      register={register}
      date={date}
      today={today}
      canEdit={canEdit}
      action={`/teacher/classes/${id}/register`}
      backHref={`/teacher/classes/${id}`}
      readOnlyNote={readOnlyNote}
    />
  );
}
