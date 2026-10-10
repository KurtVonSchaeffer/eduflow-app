import React from 'react';
import { requireRole } from '@/lib/auth';
import { ParentTopBar } from '@/components/layout/ParentTopBar';
import { ParentBottomNav } from '@/components/layout/ParentBottomNav';

export default async function ParentLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  await requireRole('parent');
  return (
    <div className="min-h-screen bg-surface flex flex-col">
      <ParentTopBar />
      <main className="flex-1 pt-24 pb-32 px-6 max-w-7xl mx-auto w-full">
        {children}
      </main>
      <ParentBottomNav />
    </div>
  );
}
