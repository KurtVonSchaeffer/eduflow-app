import { Screenshot } from "./Screenshot";

export function RoleCard({ title, body, shot, alt }: { title: string; body: string; shot: string; alt: string }) {
  return (
    <article className="space-y-4">
      <Screenshot src={shot} alt={alt} />
      <h3 className="font-headline text-xl font-bold text-on-surface">{title}</h3>
      <p className="text-on-surface-variant leading-relaxed">{body}</p>
    </article>
  );
}
