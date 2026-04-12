import React from 'react';
import { TeacherTopBar } from '@/components/layout/TeacherTopBar';
import { BottomNav } from '@/components/layout/BottomNav';

export default function TeacherLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <div className="min-h-screen bg-surface flex flex-col">
      <TeacherTopBar />
      <main className="flex-1 pt-24 pb-32 px-6 max-w-7xl mx-auto w-full">
        {children}
      </main>
      <BottomNav />
    </div>
  );
}
