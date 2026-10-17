import React from 'react';
import { requireRole } from '@/lib/auth';
import { BottomNav } from '@/components/layout/BottomNav';
import { PARENT_LINKS, ParentTopBar } from '@/components/layout/ParentTopBar';

export default async function ParentLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const profile = await requireRole('parent');
  return (
    <div className="min-h-screen bg-surface flex flex-col">
      <ParentTopBar userName={profile.full_name} />
      <main className="flex-1 pt-24 pb-32 px-6 max-w-7xl mx-auto w-full">{children}</main>
      <BottomNav items={PARENT_LINKS} />
    </div>
  );
}
