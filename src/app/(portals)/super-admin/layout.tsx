import React from 'react';
import Link from 'next/link';
import { requireRole } from '@/lib/auth';
import { SignOutButton } from '@/components/layout/SignOutButton';

export default async function SuperAdminLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const profile = await requireRole('super_admin');
  return (
    <div className="min-h-screen bg-surface">
      <header className="bg-white/80 backdrop-blur-xl border-b border-outline-variant/10">
        <div className="flex items-center justify-between px-6 h-16 max-w-5xl mx-auto">
          <span className="font-headline font-black tracking-tighter text-on-surface">EduFlow · Platform</span>
          <nav className="flex items-center gap-6">
            <Link href="/super-admin/dashboard" className="font-headline font-semibold text-on-surface-variant hover:text-primary">Schools</Link>
            <span className="text-xs font-semibold text-on-surface">{profile.full_name}</span>
            <SignOutButton />
          </nav>
        </div>
      </header>
      {children}
    </div>
  );
}
