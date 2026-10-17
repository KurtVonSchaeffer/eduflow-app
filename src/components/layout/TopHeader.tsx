import React from 'react';

export const TopHeader = ({ title }: { title: string }) => (
  <header className="fixed top-0 right-0 left-64 z-40 h-16 flex items-center px-8 bg-white/80 backdrop-blur-xl border-b border-outline-variant/10">
    <h2 className="font-headline font-bold text-on-surface tracking-tight">{title}</h2>
  </header>
);
