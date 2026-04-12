'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

const navItems = [
  { icon: 'dashboard', label: 'Dashboard', href: '/teacher/dashboard' },
  { icon: 'visibility', label: 'Observations', href: '/teacher/observations' },
  { icon: 'payments', label: 'Fundraising', href: '/teacher/fundraising' },
  { icon: 'more_horiz', label: 'More', href: '/teacher/more' },
];

export const BottomNav = () => {
  const pathname = usePathname();

  return (
    <nav className="md:hidden fixed bottom-0 w-full z-50 bg-surface/80 backdrop-blur-xl border-t border-outline-variant/10 flex justify-around items-center h-20 pb-safe px-4 shadow-[0_-4px_16px_rgba(0,0,0,0.04)]">
      {navItems.map((item) => {
        const isActive = pathname === item.href;
        return (
          <Link 
            key={item.href}
            href={item.href}
            className={`
              flex flex-col items-center justify-center px-4 py-1.5 transition-all duration-200 active:scale-95
              ${isActive 
                ? 'bg-primary/10 text-primary rounded-xl' 
                : 'text-on-surface-variant hover:text-primary'}
            `}
          >
            <span className={`material-symbols-outlined ${isActive ? 'fill-1' : ''}`}>
              {item.icon}
            </span>
            <span className="text-[11px] font-medium font-body">{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
};
