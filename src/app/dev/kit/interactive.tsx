"use client";

import { Button } from "@/components/ui/button";
import { ConfirmDialog, Dialog } from "@/components/ui/dialog";
import { SideNav } from "@/components/ui/side-nav";
import { toast } from "@/components/ui/toast";

export function KitInteractive() {
  return (
    <section className="flex flex-wrap items-center gap-3">
      <Dialog trigger={<Button variant="soft">Open dialog</Button>} title="Remove teacher" description="They lose access to this class.">
        <p className="text-sm">Dialog body.</p>
      </Dialog>
      <ConfirmDialog trigger={<Button variant="danger">Withdraw</Button>} title="Withdraw learner?" description="Their link code is revoked." confirmLabel="Yes, withdraw" tone="danger" onConfirm={() => toast({ title: "Learner withdrawn." })} />
      <Button variant="ghost" onClick={() => toast({ title: "Teachers saved." })}>Toast</Button>
      <SideNav items={[{ label: "Dashboard", href: "/dev/kit", icon: "dashboard" }, { label: "Students", href: "/dev/students", icon: "learners", badge: 3 }]} header={<span className="font-headline font-bold">EduFlow</span>} />
    </section>
  );
}
