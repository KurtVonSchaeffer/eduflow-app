import React from 'react';
import { ParentTopBar } from '@/components/layout/ParentTopBar';
import { ParentBottomNav } from '@/components/layout/ParentBottomNav';

export default function ParentLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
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
