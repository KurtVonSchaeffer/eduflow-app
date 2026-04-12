import React from 'react';
import { Sidebar } from '@/components/layout/Sidebar';
import { TopHeader } from '@/components/layout/TopHeader';

export default function AdminLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <div className="flex min-h-screen bg-surface">
      <Sidebar />
      <div className="flex-1 ml-64 flex flex-col">
        <TopHeader title="Administrator Portal" />
        <main className="flex-1 pt-24 p-8 overflow-y-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
