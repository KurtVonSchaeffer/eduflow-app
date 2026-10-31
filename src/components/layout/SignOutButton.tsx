import { signOut } from "@/features/auth/actions";

export function SignOutButton({ className = "" }: { className?: string }) {
  return (
    <form action={signOut}>
      <button type="submit" className={`text-xs font-bold uppercase tracking-wider text-on-surface-variant hover:text-primary ${className}`}>
        Sign out
      </button>
    </form>
  );
}
