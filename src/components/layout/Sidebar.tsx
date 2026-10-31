'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { SignOutButton } from './SignOutButton';

const menuItems = [
  { icon: 'dashboard', label: 'Dashboard', href: '/admin/dashboard' },
  { icon: 'groups', label: 'Students', href: '/admin/students' },
  { icon: 'school', label: 'Classes', href: '/admin/classes' },
  { icon: 'badge', label: 'Staff', href: '/admin/staff' },
  { icon: 'report', label: 'Incidents', href: '/admin/incidents' },
  { icon: 'history', label: 'Audit log', href: '/admin/audit' },
];

export const Sidebar = ({ userName }: { userName: string }) => {
  const pathname = usePathname();

  return (
    <aside className="fixed left-0 top-0 h-screen w-64 border-r border-outline-variant/5 bg-surface-container-low flex flex-col py-6 px-4 z-50">
      <div className="mb-10 px-2 flex items-center gap-3">
        <div className="w-10 h-10 rounded-lg bg-primary flex items-center justify-center text-white">
          <span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }}>school</span>
        </div>
        <div>
          <h1 className="text-xl font-bold tracking-tighter text-on-surface font-headline">EduFlow</h1>
          <p className="text-[10px] uppercase tracking-widest text-on-surface-variant font-bold">Administrator</p>
        </div>
      </div>

      <nav className="flex-1 space-y-1">
        {menuItems.map((item) => {
          const isActive = pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-3 px-4 py-3 font-medium tracking-tight transition-all duration-200 rounded-lg ${
                isActive
                  ? 'bg-surface-container-highest text-primary font-bold border-l-4 border-primary'
                  : 'text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface'
              }`}
            >
              <span className="material-symbols-outlined text-lg">{item.icon}</span>
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="mt-auto p-4 bg-surface-container-high rounded-xl space-y-2">
        <p className="text-xs font-bold truncate text-on-surface">{userName}</p>
        <SignOutButton />
      </div>
    </aside>
  );
};
