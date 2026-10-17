'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

type NavItem = { icon: string; label: string; href: string };

/** Mobile bottom navigation shared by the teacher and parent portals. */
export const BottomNav = ({ items }: { items: NavItem[] }) => {
  const pathname = usePathname();
  return (
    <nav className="md:hidden fixed bottom-0 w-full z-50 bg-white/90 backdrop-blur-xl border-t border-outline-variant/10 flex justify-around py-3">
      {items.map((item) => {
        const isActive = pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <Link key={item.href} href={item.href} className={`flex flex-col items-center gap-1 text-[11px] font-semibold ${isActive ? 'text-primary' : 'text-on-surface-variant'}`}>
            <span className="material-symbols-outlined">{item.icon}</span>
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
};
