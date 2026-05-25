'use client';

import React, { useEffect, useState } from 'react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import Link from 'next/link';
import { useUser } from '@/hooks/useUser';
import { portalService } from '@/services/portalService';
import type { ClassRecord, IncidentRecord } from '@/types';

export default function TeacherDashboard() {
  const { profile, loading: userLoading } = useUser();
  const [data, setData] = useState<{ classes: ClassRecord[]; incidents: IncidentRecord[] }>({ classes: [], incidents: [] });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      if (profile?.user_id) {
        const result = await portalService.getTeacherDashboardData(profile.user_id);
        setData(result as { classes: ClassRecord[]; incidents: IncidentRecord[] });
      }
      setLoading(false);
    };

    if (!userLoading) {
      fetchData();
    }
  }, [profile, userLoading]);

  if (userLoading || loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (!profile && !userLoading) {
    return (
      <div className="flex flex-col items-center justify-center h-96 gap-4">
        <p className="text-on-surface-variant font-medium text-lg">Access Denied. Please sign in to viewing this dashboard.</p>
        <Button onClick={() => window.location.href = '/auth/login'}>Go to Login</Button>
      </div>
    );
  }

  return (
    <div className="animate-in fade-in slide-in-from-bottom-4 duration-700">
      {/* Welcome Header */}
      <div className="mb-10">
        <h2 className="text-4xl font-extrabold font-headline tracking-tighter text-on-surface mb-2 tracking-tight">Today at a Glance</h2>
        <p className="text-on-surface-variant font-medium">{profile?.schools?.name || 'Lumen Academy'} • {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}</p>
      </div>

      {/* Quick Actions Bento Section */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12">
        <button className="bg-gradient-to-br from-primary to-primary-container text-white p-8 rounded-3xl flex flex-col items-start gap-4 transition-all hover:scale-[1.02] hover:shadow-xl hover:shadow-primary/20 active:scale-95 text-left group">
          <span className="material-symbols-outlined text-3xl group-hover:rotate-12 transition-transform">add_circle</span>
          <span className="font-headline text-lg font-bold">New Observation</span>
        </button>
        <button className="bg-surface-container-highest text-on-surface p-8 rounded-3xl flex flex-col items-start gap-4 transition-all hover:scale-[1.02] hover:shadow-lg active:scale-95 text-left group">
          <span className="material-symbols-outlined text-3xl text-primary group-hover:scale-110 transition-transform">payments</span>
          <span className="font-headline text-lg font-bold">Log Money</span>
        </button>
        <button className="bg-surface-container-highest text-on-surface p-8 rounded-3xl flex flex-col items-start gap-4 transition-all hover:scale-[1.02] hover:shadow-lg active:scale-95 text-left group">
          <span className="material-symbols-outlined text-3xl text-error group-hover:pulse transition-all">report_problem</span>
          <span className="font-headline text-lg font-bold">Report Incident</span>
        </button>
      </section>

      {/* Main Dashboard Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Column: Classes & Fundraising */}
        <div className="lg:col-span-8 space-y-8">
          <Card className="p-8 border-b-4 border-primary/10">
            <div className="flex justify-between items-center mb-8">
              <h3 className="font-headline text-xl font-bold flex items-center gap-2">
                <span className="material-symbols-outlined text-primary" style={{ fontVariationSettings: "'FILL' 1" }}>visibility</span>
                Assigned Classes
              </h3>
              <span className="bg-primary-container text-on-primary-fixed px-3 py-1 rounded-full text-xs font-bold font-headline uppercase tracking-wider">{data.classes?.length || 0} Groups</span>
            </div>
            
            <div className="space-y-4">
              {data.classes?.length > 0 ? data.classes.map((cls: ClassRecord, i: number) => (
                <div key={i} className="flex items-center gap-4 p-4 rounded-2xl hover:bg-surface-container-low transition-all group cursor-pointer border border-transparent hover:border-outline-variant/10">
                  <div className="w-14 h-14 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold">
                    {cls.grade_level}
                  </div>
                  <div className="flex-1">
                    <h4 className="font-headline font-bold text-on-surface">{cls.subject}</h4>
                    <p className="text-sm text-on-surface-variant font-medium">Room {cls.room_number}</p>
                  </div>
                  <span className="material-symbols-outlined text-outline-variant group-hover:text-primary transition-colors">chevron_right</span>
                </div>
              )) : (
                <p className="text-on-surface-variant text-sm italic">No classes assigned for this term.</p>
              )}
            </div>
          </Card>
        </div>

        {/* Right Column: Recent Incidents */}
        <div className="lg:col-span-4">
          <Card className="p-8 h-full bg-surface-container-low border-none shadow-none">
            <h3 className="font-headline text-xl font-bold mb-8 flex items-center gap-3">
              <span className="material-symbols-outlined text-error" style={{ fontVariationSettings: "'FILL' 1" }}>history</span>
              My Incident Reports
            </h3>
            
            <div className="space-y-8 relative">
              {/* Timeline Connector */}
              <div className="absolute left-[3px] top-4 bottom-4 w-px bg-outline-variant/30"></div>
              
              {data.incidents?.length > 0 ? data.incidents.map((incident: IncidentRecord, i: number) => (
                <div key={i} className="relative pl-8 group">
                  <div className={`absolute left-0 top-1.5 w-2 h-2 rounded-full bg-error ring-4 ring-surface-container-low z-10`}></div>
                  <h4 className="font-bold text-sm text-on-surface mb-1 group-hover:text-primary transition-colors">{incident.type} - {incident.severity}/5</h4>
                  <p className="text-sm text-on-surface-variant mb-3 leading-relaxed line-clamp-2">{incident.description}</p>
                  <Link href="#" className="text-xs font-bold text-primary flex items-center gap-1 hover:gap-2 transition-all uppercase tracking-wider">
                    View Case <span className="material-symbols-outlined text-xs">arrow_forward</span>
                  </Link>
                </div>
              )) : (
                <p className="text-on-surface-variant text-sm italic py-4">No recent incidents reported.</p>
              )}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
