'use client';

import React, { useEffect, useState } from 'react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { useUser } from '@/hooks/useUser';
import { portalService } from '@/services/portalService';

export default function AdminDashboard() {
  const { profile, loading: userLoading } = useUser();
  const [metrics, setMetrics] = useState({ studentCount: 0, staffCount: 0, incidentCount: 0 });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchMetrics = async () => {
      if (profile?.school_id) {
        const data = await portalService.getAdminMetrics(profile.school_id);
        setMetrics(data);
      }
      setLoading(false);
    };

    if (profile !== undefined) {
      if (profile) {
        fetchMetrics();
      } else if (!userLoading) {
        setLoading(false);
      }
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
    <div className="max-w-7xl mx-auto space-y-10 animate-in fade-in duration-500">
      {/* Hero Heading Section */}
      <section className="flex justify-between items-end">
        <div>
          <h2 className="text-3xl font-extrabold tracking-tighter text-on-surface font-headline">{profile?.schools?.name || 'Institutional Dashboard'}</h2>
          <p className="text-on-surface-variant font-body text-sm mt-1">Real-time oversight and administrative configuration for {profile?.schools?.slug}.</p>
        </div>
        <div className="flex gap-3">
          <Button variant="secondary">
            <span className="material-symbols-outlined text-base">download</span>
            Download Report
          </Button>
          <Button>
            <span className="material-symbols-outlined text-base">person_add</span>
            Generate Invite
          </Button>
        </div>
      </section>

      {/* Metrics Bento Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Total Students */}
        <Card className="p-6 flex items-start justify-between group hover:shadow-xl transition-all duration-300">
          <div>
            <p className="text-on-secondary-container font-medium text-[10px] uppercase tracking-widest mb-2">Total Enrollment</p>
            <h3 className="text-4xl font-headline font-extrabold text-on-surface">{metrics.studentCount.toLocaleString()}</h3>
            <div className="mt-4 flex items-center gap-1 text-on-tertiary-container font-semibold text-sm">
              <span className="material-symbols-outlined text-base">trending_up</span>
              <span>Live Count</span>
            </div>
          </div>
          <div className="w-12 h-12 bg-primary-fixed rounded-xl flex items-center justify-center text-on-primary-fixed group-hover:rotate-12 transition-transform shadow-lg">
            <span className="material-symbols-outlined text-2xl">groups</span>
          </div>
        </Card>

        {/* Active Staff */}
        <Card className="p-6 flex items-start justify-between group hover:shadow-xl transition-all duration-300">
          <div>
            <p className="text-on-secondary-container font-medium text-[10px] uppercase tracking-widest mb-2">Faculty & Staff</p>
            <h3 className="text-4xl font-headline font-extrabold text-on-surface">{metrics.staffCount.toLocaleString()}</h3>
            <div className="mt-4 flex items-center gap-1 text-on-tertiary-container font-semibold text-sm">
              <span className="material-symbols-outlined text-base">verified</span>
              <span>Active Status</span>
            </div>
          </div>
          <div className="w-12 h-12 bg-secondary-fixed rounded-xl flex items-center justify-center text-on-secondary-fixed group-hover:scale-110 transition-transform shadow-lg">
            <span className="material-symbols-outlined text-2xl">badge</span>
          </div>
        </Card>

        {/* Incidents */}
        <Card className="p-6 flex items-start justify-between group hover:shadow-xl transition-all duration-300">
          <div>
            <p className="text-on-secondary-container font-medium text-[10px] uppercase tracking-widest mb-2">Open Incidents</p>
            <h3 className="text-4xl font-headline font-extrabold text-on-surface">{metrics.incidentCount}</h3>
            <div className="mt-4 flex items-center gap-1 text-error font-semibold text-sm">
              <span className="material-symbols-outlined text-base">warning</span>
              <span>Attention Required</span>
            </div>
          </div>
          <div className="w-12 h-12 bg-error-container rounded-xl flex items-center justify-center text-on-error-container group-hover:pulse transition-all shadow-lg">
            <span className="material-symbols-outlined text-2xl text-error" style={{ fontVariationSettings: "'FILL' 1" }}>report</span>
          </div>
        </Card>
      </div>

      {/* Central Content Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* White-Labeling Section */}
        <div className="lg:col-span-12 space-y-6">
          <Card className="p-8">
            <div className="flex items-center justify-between mb-8">
              <div>
                <h3 className="font-headline text-xl font-bold text-on-surface">Institutional Identity</h3>
                <p className="text-sm text-on-surface-variant">Configure white-label settings for your institution.</p>
              </div>
              <div className="bg-tertiary-fixed text-on-tertiary-fixed px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider">Enterprise Feature</div>
            </div>
            
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <label className="text-xs font-bold text-on-surface-variant uppercase tracking-wider ml-1">School Name</label>
                  <input 
                    className="w-full bg-surface-container border-none rounded-lg p-4 text-sm font-medium focus:ring-2 focus:ring-primary/20 transition-all outline-none" 
                    type="text" 
                    defaultValue={profile?.schools?.name || ""}
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-bold text-on-surface-variant uppercase tracking-wider ml-1">School Slug (URL)</label>
                  <input 
                    className="w-full bg-surface-container border-none rounded-lg p-4 text-sm font-medium focus:ring-2 focus:ring-primary/20 transition-all outline-none" 
                    type="text" 
                    defaultValue={profile?.schools?.slug || ""}
                  />
                </div>
              </div>
              
              <div className="space-y-2">
                <label className="text-xs font-bold text-on-surface-variant uppercase tracking-wider ml-1">Identity Assets</label>
                <div className="flex items-center gap-6 p-8 bg-surface-container-low rounded-2xl border-2 border-dashed border-outline-variant/30">
                  <div className="w-24 h-24 bg-white rounded-xl flex items-center justify-center shadow-xl overflow-hidden border border-outline-variant/10">
                    {profile?.schools?.logo_url ? (
                      <img src={profile.schools.logo_url} alt="Logo" className="w-full h-full object-contain" />
                    ) : (
                      <span className="material-symbols-outlined text-4xl text-primary">school</span>
                    )}
                  </div>
                  <div className="flex-1">
                    <h4 className="text-base font-bold text-on-surface">Primary Institution Logo</h4>
                    <p className="text-xs text-on-surface-variant mt-1 leading-relaxed">This logo will appear on all dashboards, parent reports, and official certificates. Use a high-resolution PNG or SVG with a transparent background.</p>
                    <div className="mt-4 flex gap-3">
                      <Button className="py-2 text-xs">Upload New</Button>
                      <Button variant="ghost" className="py-2 text-xs">Remove</Button>
                    </div>
                  </div>
                </div>
              </div>
              
              <div className="pt-6 flex justify-end">
                <Button size="lg">Save All Configuration</Button>
              </div>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
