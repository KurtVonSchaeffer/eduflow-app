import { safeNext } from "@/features/auth/schemas";
import { LoginForm } from "./login-form";

const NOTICES: Record<string, string> = {
  inactive: "Your account is not active. Contact your school administrator.",
  link: "That link is invalid or has expired. Please request a new one.",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const { next, error } = await searchParams;
  return <LoginForm next={safeNext(next) ?? undefined} notice={error ? NOTICES[error] : undefined} />;
}
