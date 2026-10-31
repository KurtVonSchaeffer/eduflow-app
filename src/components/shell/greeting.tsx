import { Avatar } from "@/components/ui/avatar";

/** Greeting by South African time; small hours count as evening. */
export function greetingFor(date: Date): "Good morning" | "Good afternoon" | "Good evening" {
  const hour = Number(new Intl.DateTimeFormat("en-ZA", { hour: "numeric", hourCycle: "h23", timeZone: "Africa/Johannesburg" }).format(date));
  if (hour >= 5 && hour < 12) return "Good morning";
  if (hour >= 12 && hour < 17) return "Good afternoon";
  return "Good evening";
}

export function Greeting({ userName, roleLabel }: { userName: string; roleLabel: string }) {
  const first = userName.trim().split(/\s+/)[0] || userName;
  return (
    <div className="flex min-w-0 items-center gap-3">
      <Avatar name={userName} tone="peach" />
      <div className="min-w-0">
        <p className="truncate text-xs font-medium text-ink-muted">{roleLabel}</p>
        <p className="truncate font-headline text-base font-bold text-ink" title={userName}>
          {greetingFor(new Date())}, {first}
        </p>
      </div>
    </div>
  );
}
