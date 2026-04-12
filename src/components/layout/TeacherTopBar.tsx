'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

export const TeacherTopBar = () => {
  return (
    <header className="fixed top-0 w-full z-50 bg-surface/80 backdrop-blur-xl border-b border-outline-variant/10 flex justify-between items-center px-6 h-16">
      <div className="flex items-center gap-4">
        <div className="w-10 h-10 rounded-full overflow-hidden border border-outline-variant/30 ring-2 ring-white">
          <img 
            alt="Teacher" 
            className="w-full h-full object-cover" 
            src="https://lh3.googleusercontent.com/aida-public/AB6AXuCO1mrTCt7doootRt-nan70iH1xwWANYe7qZZy8XrjIWDX2IamRU-2mgmepRchfZdsW6KmmY8iiGt5tLPW0ozWJCIuYjobtqqjN-FebtRuO-8qKcrW9To4gBTa9eoQs4iNX5O3Z0eDl3F9rnW4VrO1FHZDkaN9jUkC77-XAy8VpvWv3jfFGFvV0gxX2Wl1ZF72kQpxldYjQIFSvk9SHg8bgwvsfD6gjfbONL5hoRnkpNnPKpD-dYeiFVkGhmWZhw2nY39ugxmjltDQ"
          />
        </div>
        <h1 className="text-xl font-bold text-on-surface font-headline tracking-tighter uppercase">The Educator</h1>
      </div>
      
      <div className="flex items-center gap-6">
        <nav className="hidden md:flex gap-8 items-center">
          <Link href="/teacher/dashboard" className="text-primary font-headline font-bold tracking-tight">Dashboard</Link>
          <Link href="/teacher/observations" className="text-on-surface-variant font-headline font-semibold tracking-tight hover:text-primary transition-colors">Observations</Link>
          <Link href="/teacher/fundraising" className="text-on-surface-variant font-headline font-semibold tracking-tight hover:text-primary transition-colors">Fundraising</Link>
        </nav>
        <button className="material-symbols-outlined text-on-surface-variant hover:text-primary transition-all">notifications</button>
      </div>
    </header>
  );
};
