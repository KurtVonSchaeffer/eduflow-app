import React from 'react';
import Link from 'next/link';
import { SignOutButton } from './SignOutButton';

export const TEACHER_LINKS = [
  { icon: 'dashboard', label: 'Dashboard', href: '/teacher/dashboard' },
  { icon: 'school', label: 'My classes', href: '/teacher/classes' },
  { icon: 'report', label: 'Incidents', href: '/teacher/incidents' },
];

export const TeacherTopBar = ({ userName }: { userName: string }) => (
  <header className="fixed top-0 w-full z-50 bg-white/80 backdrop-blur-xl border-b border-outline-variant/10">
    <div className="flex items-center justify-between px-6 h-16 max-w-7xl mx-auto">
      <Link href="/teacher/dashboard" className="flex items-center gap-2 font-headline font-black tracking-tighter text-on-surface">
        <span className="material-symbols-outlined text-primary">school</span>EduFlow
      </Link>
      <nav className="hidden md:flex items-center gap-6">
        {TEACHER_LINKS.map((l) => (
          <Link key={l.href} href={l.href} className="text-on-surface-variant font-headline font-semibold tracking-tight hover:text-primary">
            {l.label}
          </Link>
        ))}
      </nav>
      <div className="flex items-center gap-4">
        <span className="hidden sm:inline text-xs font-semibold text-on-surface">{userName}</span>
        <SignOutButton />
      </div>
    </div>
  </header>
);
