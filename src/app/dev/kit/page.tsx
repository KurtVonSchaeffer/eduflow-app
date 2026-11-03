import { Bell, CalendarDays, ClipboardList, LogOut, Plus } from "lucide-react";
import { notFound } from "next/navigation";
import { Avatar, AvatarStack } from "@/components/ui/avatar";
import { BottomNav } from "@/components/ui/bottom-nav";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Chip } from "@/components/ui/chip";
import { DataTable } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { Checkbox, Field, FormError, Input, Select, Textarea } from "@/components/ui/field";
import { GradientCard } from "@/components/ui/gradient-card";
import { IconButton } from "@/components/ui/icon-button";
import { PageHeader } from "@/components/ui/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { StatCard } from "@/components/ui/stat-card";
import { tones } from "@/styles/tokens";
import { KitInteractive } from "./interactive";

export const metadata = { title: "Kit", robots: { index: false } };

const rows = [
  { id: "1", name: "Thandi Mokoena", cls: "4B", status: "Approved" },
  { id: "2", name: "Liam van der Merwe-Abrahams with a very long double-barrelled surname", cls: "4B", status: "Awaiting review" },
];

export default function KitPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <main className="mx-auto flex max-w-5xl flex-col gap-10 px-4 py-10 pb-32">
      <PageHeader title="EduFlow kit" subtitle="Every component and tone" backHref="/" actions={<Button size="sm">Action</Button>} />

      <section className="flex flex-wrap items-center gap-3">
        <Button>Primary</Button>
        <Button variant="soft">Soft</Button>
        <Button variant="ghost">Ghost</Button>
        <Button variant="danger">Danger</Button>
        <Button loading>Saving</Button>
        <Button size="sm">Small</Button>
        <Button size="lg">Large</Button>
        <IconButton label="Notifications" icon={Bell} />
        <IconButton label="Sign out" icon={LogOut} variant="ghost" />
        <IconButton label="Add" icon={Plus} variant="primary" />
      </section>

      <section className="grid gap-4 sm:grid-cols-2">
        <GradientCard tone="mint" eyebrow="Live on after 2 hours" title="All caught up" illustration="check" meta={<Chip tone="neutral" icon={CalendarDays}>31 Oct</Chip>} action={<Button size="sm">Log an observation</Button>} />
        <GradientCard tone="rose" title="3 sent back for changes" illustration="bell" />
        <GradientCard tone="peach" title="Thandi Mokoena" illustration="book" meta={<><Chip>Grade 4B</Chip><Chip icon={CalendarDays}>Updated 30 Oct</Chip></>} />
        <GradientCard tone="lavender" title="Saint Jude's Academy" illustration="clipboard" />
        <GradientCard tone="sky" title="A very long title that should wrap onto two lines and then be clamped with an ellipsis so nothing overflows" illustration="megaphone" />
      </section>

      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard tone="rose" label="Awaiting review" value={5} href="#" />
        <StatCard tone="lavender" label="Learners" value={312} />
        <StatCard tone="peach" label="Parents linked" value={188} />
        <StatCard tone="mint" label="Staff" value={24} />
      </section>

      <section className="flex flex-wrap items-center gap-2">
        {tones.map((t) => <Chip key={t} tone={t}>{t}</Chip>)}
        <Chip tone="neutral">neutral</Chip>
        <Chip tone="danger">danger</Chip>
        <Chip tone="success" icon={ClipboardList}>success</Chip>
        <Avatar name="Thandi Mokoena" />
        <Avatar name="Liam Smith" tone="mint" size="lg" />
        <AvatarStack names={["A B", "C D", "E F", "G H", "I J"]} />
      </section>

      <Card title="Form fields">
        <form className="grid gap-4 sm:grid-cols-2">
          <Field label="Your name"><Input name="fullName" placeholder="Nomsa Dlamini" /></Field>
          <Field label="Work email" error="Enter a valid email."><Input name="email" defaultValue="nomsa@" /></Field>
          <Field label="Number of learners" hint="Roughly is fine"><Select name="band"><option>Under 200</option><option>200–500</option></Select></Field>
          <Field label="Anything we should know?" className="sm:col-span-2"><Textarea name="message" /></Field>
          <Checkbox name="consent" label="I agree to be contacted about a demo." />
          <div className="sm:col-span-2"><FormError message="We couldn't save that. Please try again." /></div>
        </form>
      </Card>

      <DataTable
        caption="Learners"
        rowKey={(r) => r.id}
        rows={rows}
        empty={null}
        columns={[
          { key: "name", header: "Name", cell: (r) => <span className="font-semibold">{r.name}</span> },
          { key: "cls", header: "Class", cell: (r) => r.cls },
          { key: "status", header: "Status", cell: (r) => <Chip tone={r.status === "Approved" ? "mint" : "sky"}>{r.status}</Chip> },
        ]}
      />

      <EmptyState illustration="folder" title="No learners yet" body="Add your first learner or import a class list." action={<Button>Add a learner</Button>} />

      <section className="grid gap-3">
        <Skeleton className="h-8 w-1/3" />
        <Skeleton className="h-28" />
      </section>

      <KitInteractive />

      <BottomNav items={[
        { label: "Home", href: "/dev/kit", icon: "home" },
        { label: "Classes", href: "/dev/classes", icon: "classes" },
        { label: "Log", href: "/dev/log", icon: "log" },
      ]} />
    </main>
  );
}
