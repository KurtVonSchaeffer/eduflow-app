'use client';

import React from 'react';

interface TopHeaderProps {
  title: string;
}

export const TopHeader: React.FC<TopHeaderProps> = ({ title }) => {
  return (
    <header className="fixed top-0 right-0 w-[calc(100%-16rem)] h-16 bg-surface/80 backdrop-blur-xl z-40 flex items-center justify-between px-8 border-b border-outline-variant/10 shadow-sm">
      <div className="flex items-center bg-surface-container-highest/50 px-4 py-2 rounded-full w-96 group focus-within:ring-1 focus-within:ring-primary/20 transition-all">
        <span className="material-symbols-outlined text-outline text-lg group-focus-within:text-primary">search</span>
        <input 
          className="bg-transparent border-none focus:ring-0 text-sm font-body w-full ml-2 text-on-surface placeholder:text-outline" 
          placeholder="Search analytics, students, or reports..." 
          type="text"
        />
      </div>
      
      <div className="flex items-center gap-4">
        <button className="w-10 h-10 rounded-full flex items-center justify-center text-on-surface-variant hover:bg-surface-container-high transition-all active:scale-95 duration-150">
          <span className="material-symbols-outlined">notifications</span>
        </button>
        <button className="w-10 h-10 rounded-full flex items-center justify-center text-on-surface-variant hover:bg-surface-container-high transition-all active:scale-95 duration-150">
          <span className="material-symbols-outlined">help_outline</span>
        </button>
        
        <div className="h-6 w-px bg-outline-variant/30 mx-2"></div>
        
        <div className="flex items-center gap-2">
          <span className="text-sm font-bold font-headline text-primary uppercase tracking-tight">{title}</span>
        </div>
      </div>
    </header>
  );
};
