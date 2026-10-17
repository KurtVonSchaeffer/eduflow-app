import React from 'react';
import { requireRole } from '@/lib/auth';
import { Sidebar } from '@/components/layout/Sidebar';
import { TopHeader } from '@/components/layout/TopHeader';

export default async function AdminLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const profile = await requireRole('admin');
  return (
    <div className="flex min-h-screen bg-surface">
      <Sidebar userName={profile.full_name} />
      <div className="flex-1 ml-64 flex flex-col">
        <TopHeader title="Administrator Portal" />
        <main className="flex-1 pt-24 p-8 overflow-y-auto">{children}</main>
      </div>
    </div>
  );
}
