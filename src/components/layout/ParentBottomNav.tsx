'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

const navItems = [
  { icon: 'payments', label: 'Payments', href: '/parent/payments' },
  { icon: 'history', label: 'History', href: '/parent/history' },
  { icon: 'receipt_long', label: 'Receipts', href: '/parent/receipts' },
  { icon: 'person', label: 'Profile', href: '/parent/dashboard' }, // Profile is the main dashboard for now
];

export const ParentBottomNav = () => {
  const pathname = usePathname();

  return (
    <nav className="fixed bottom-0 left-0 w-full flex justify-around items-center px-4 py-3 pb-8 bg-surface/80 backdrop-blur-2xl z-50 rounded-t-3xl border-t border-outline-variant/10 shadow-[0_-4px_24px_rgba(0,0,0,0.04)]">
      {navItems.map((item) => {
        const isActive = pathname === item.href;
        return (
          <Link 
            key={item.href}
            href={item.href}
            className={`
              flex flex-col items-center justify-center px-4 py-2 rounded-xl transition-all duration-200 active:scale-90
              ${isActive 
                ? 'bg-primary text-white shadow-lg shadow-primary/20' 
                : 'text-on-surface-variant hover:bg-surface-container-high'}
            `}
          >
            <span className={`material-symbols-outlined ${isActive ? 'fill-1' : ''}`}>
              {item.icon}
            </span>
            <span className="text-[10px] font-bold uppercase tracking-wider mt-1 font-body">{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
};
