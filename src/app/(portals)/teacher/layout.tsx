import React from 'react';
import { requireRole } from '@/lib/auth';
import { BottomNav } from '@/components/layout/BottomNav';
import { TEACHER_LINKS, TeacherTopBar } from '@/components/layout/TeacherTopBar';

export default async function TeacherLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const profile = await requireRole('teacher');
  return (
    <div className="min-h-screen bg-surface flex flex-col">
      <TeacherTopBar userName={profile.full_name} />
      <main className="flex-1 pt-16 pb-24">{children}</main>
      <BottomNav items={TEACHER_LINKS} />
    </div>
  );
}
