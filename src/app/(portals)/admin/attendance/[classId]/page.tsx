import { notFound } from "next/navigation";
import { RegisterView } from "@/features/attendance/components/RegisterView";
import { canEditRegister, registerDate, sastToday } from "@/features/attendance/logic";
import { getRegister } from "@/features/attendance/queries";
import { requireRole } from "@/lib/auth";

export default async function AdminRegisterPage({
  params,
  searchParams,
}: {
  params: Promise<{ classId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const profile = await requireRole("admin");
  const [{ classId }, query] = await Promise.all([params, searchParams]);
  const today = sastToday(new Date());
  const date = registerDate(query.date, today);
  const register = await getRegister(classId, date, profile.id);
  if (!register) notFound();

  return (
    <RegisterView
      register={register}
      date={date}
      today={today}
      canEdit={canEditRegister("admin", date, today, register.archived)}
      action={`/admin/attendance/${classId}`}
      backHref={`/admin/attendance?date=${date}`}
      readOnlyNote={register.archived ? "This class is archived. Its registers can't be changed." : undefined}
    />
  );
}
