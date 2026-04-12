'use client';

import React from 'react';
import Link from 'next/link';

export const ParentTopBar = () => {
  return (
    <header className="fixed top-0 w-full z-50 bg-surface/80 backdrop-blur-xl border-b border-outline-variant/10 shadow-sm flex justify-between items-center px-6 h-16">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-lg overflow-hidden flex items-center justify-center bg-primary text-white">
          <span className="material-symbols-outlined">school</span>
        </div>
        <div className="flex flex-col">
          <h1 className="font-headline tracking-tighter font-bold text-lg text-on-surface leading-none">Saint Jude's</h1>
          <span className="text-[10px] font-bold text-on-surface-variant uppercase tracking-widest mt-0.5">Parent Portal</span>
        </div>
      </div>
      
      <div className="flex items-center gap-4">
        <button className="text-on-surface-variant hover:text-primary transition-all">
          <span className="material-symbols-outlined">notifications</span>
        </button>
        <div className="w-8 h-8 rounded-full bg-surface-container-highest overflow-hidden border border-outline-variant/30">
          <img 
            alt="Parent Profile" 
            className="w-full h-full object-cover" 
            src="https://lh3.googleusercontent.com/aida-public/AB6AXuBcbtXC5q_KjqX8KBlLar_y5yhIEk1y1lC6kUHiY98ly1QvL9DZQmpE5gkJRZicucPDSa3f3DFQaFL0C9FY5YwqXWGJn7-IiQVwcjjLi5YjDFzcSkmG6CCbodV8CwzKZV1KTJ9JDxbtE90cCQel0AGGoMSNp6sCxA3Gb26Jryho3JHpT9FfkhL7AXnBdUYIFwld5Vmh8vEEJNblfH3urwA11pmgnBg06fJAdl0RJJG7AcHoPtZF7m6wphaiEJIvNbESpJSvYx5QXlo"
          />
        </div>
      </div>
    </header>
  );
};
