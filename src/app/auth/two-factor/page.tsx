import { redirect } from "next/navigation";
import { safeNext } from "@/features/auth/schemas";
import { getCaller } from "@/lib/auth";
import { roleHome } from "@/lib/routing";
import { TwoFactorForm } from "./two-factor-form";

export default async function TwoFactorPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safeNext((await searchParams).next) ?? undefined;
  const caller = await getCaller();
  if (!caller) redirect("/auth/login");
  if (!caller.profile || caller.profile.status !== "active") redirect("/auth/login?error=inactive");
  if (!caller.twoFactorPending) redirect(next ?? roleHome(caller.profile.role));
  return <TwoFactorForm enrolled={!!caller.user.factors?.some((f) => f.status === "verified")} next={next} />;
}
