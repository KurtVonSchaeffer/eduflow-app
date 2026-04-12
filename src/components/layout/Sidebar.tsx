'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

const menuItems = [
  { icon: 'dashboard', label: 'Dashboard', href: '/admin/dashboard' },
  { icon: 'school', label: 'Classes', href: '/admin/classes' },
  { icon: 'admin_panel_settings', label: 'Admin', href: '/admin/settings' },
  { icon: 'chat_bubble', label: 'Communications', href: '/admin/messages' },
  { icon: 'settings', label: 'Settings', href: '/admin/config' },
];

export const Sidebar = () => {
  const pathname = usePathname();

  return (
    <aside className="fixed left-0 top-0 h-screen w-64 border-r border-outline-variant/5 bg-surface-container-low flex flex-col py-6 px-4 z-50">
      {/* Brand */}
      <div className="mb-10 px-2 flex items-center gap-3">
        <div className="w-10 h-10 rounded-lg bg-primary flex items-center justify-center text-white">
          <span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }}>school</span>
        </div>
        <div>
          <h1 className="text-xl font-bold tracking-tighter text-on-surface font-headline">EduFlow</h1>
          <p className="text-[10px] uppercase tracking-widest text-on-surface-variant font-bold">Premium Admin</p>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 space-y-1">
        {menuItems.map((item) => {
          const isActive = pathname === item.href;
          return (
            <Link 
              key={item.href}
              href={item.href}
              className={`
                flex items-center gap-3 px-4 py-3 font-medium tracking-tight transition-all duration-200 rounded-lg
                ${isActive 
                  ? 'bg-surface-container-highest text-primary font-bold border-l-4 border-primary' 
                  : 'text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface'}
              `}
            >
              <span className={`material-symbols-outlined text-lg ${isActive ? 'fill-1' : ''}`}>
                {item.icon}
              </span>
              {item.label}
            </Link>
          );
        })}
      </nav>

      {/* User Mini Profile */}
      <div className="mt-auto p-4 bg-surface-container-high rounded-xl">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-full overflow-hidden border border-outline-variant/30 flex-shrink-0">
             <img 
               src="https://lh3.googleusercontent.com/aida-public/AB6AXuDRJ6CY3Z-FKyckeSotvXS0jMeaUUf6qnyPn0MDcOVDRij2JRPPJZPOrc-n8OjnIPL6Xp7XLGPsDQxN3FwsK9xWiv9McDD7HLGrGvzvsMUtH-B8Fo1DmachlnAoXzzdb2Tr5sRoGcbE3HASD0zmFq6vnaI-4uMFBxl4rSPDRyv5IT0sWl7anM7m4r8CYpWDcLXLwArNuxjuBtzSAeYgfT4KmfPu5hmhQAA49OrY2yl1PPedvbZaQS9TUT-4TNTVlizqPSC67IDqBPM"
               alt="User"
               className="w-full h-full object-cover"
             />
          </div>
          <div className="overflow-hidden">
            <p className="text-xs font-bold truncate text-on-surface">Alex Sterling</p>
            <p className="text-[10px] text-on-surface-variant truncate font-medium">Super Admin</p>
          </div>
        </div>
      </div>
    </aside>
  );
};
