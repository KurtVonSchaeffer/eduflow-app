'use client';

import React, { useEffect, useState } from 'react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import Link from 'next/link';
import { useUser } from '@/hooks/useUser';
import { portalService } from '@/services/portalService';
import { Input } from '@/components/ui/Input';
import type { StudentRecord, PaymentRecord } from '@/types';

export default function ParentDashboard() {
  const { profile, loading: userLoading } = useUser();
  const [data, setData] = useState<{ students: StudentRecord[]; payments: PaymentRecord[] }>({ students: [], payments: [] });
  const [loading, setLoading] = useState(true);
  const [showLinkModal, setShowLinkModal] = useState(false);

  useEffect(() => {
    const fetchData = async () => {
      if (profile?.user_id) {
        const result = await portalService.getParentDashboardData(profile.user_id);
        setData(result as { students: StudentRecord[]; payments: PaymentRecord[] });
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

  const actions = [
    { icon: 'description', label: 'Consent Forms' },
    { icon: 'chat_bubble', label: 'Message Teacher' },
    { icon: 'event_busy', label: 'Absence Report' },
    { icon: 'calendar_today', label: 'Timetable' }
  ];

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
      {/* Hero Section: Student Overview */}
      <section className="relative group">
        <div className="absolute inset-0 bg-gradient-to-br from-primary-container to-primary opacity-[0.03] rounded-3xl -m-2"></div>
        {data.students?.length > 0 ? data.students.map((student: StudentRecord, idx: number) => (
          <div key={idx} className="relative grid grid-cols-1 md:grid-cols-12 gap-6 items-stretch mb-6">
            <Card className="md:col-span-8 p-8 flex flex-col md:flex-row gap-8 items-center md:items-start transition-all duration-300">
              <div className="relative shrink-0">
                <div className="w-32 h-32 rounded-2xl overflow-hidden shadow-lg ring-4 ring-surface-container-low">
                  <img 
                    alt={student.email} 
                    className="w-full h-full object-cover" 
                    src={student.profile_photo_url || "https://lh3.googleusercontent.com/aida-public/AB6AXuAe2z-2ItJigveuQTDIBFrHR6BYKexC3tQbSIujGwM5dygq5Bc1ikHNKGhMKMZcjtKdeD24g6dsyHNViArInVI457ccMcnL_yeExJFuJq8hCgSwFjOM4HdFMcmc_ATY0URtQXREsV1neyd_SKU7bN4aIdkbZvnUUK2jnxqiZoRGOL8WFL-zhRZHGWoPQuKYUfOJEdqTk7JR-LsH-VNvhAHAWZYf3SnYsbGps0_p15LzncL96KIbm3N5wZsyUg3mw8-3-W6NrCWfTmg"}
                  />
                </div>
              </div>
              
              <div className="flex-1 space-y-4 text-center md:text-left">
                <div>
                  <h2 className="font-headline text-3xl font-extrabold tracking-tight text-on-surface">{student.name || student.email.split('@')[0]}</h2>
                  <p className="text-on-surface-variant font-medium text-sm">Student ID: #{student.user_id.slice(0, 8).toUpperCase()}</p>
                </div>
                
                <div className="flex flex-wrap items-center gap-3 justify-center md:justify-start">
                  <span className="inline-flex items-center gap-1.5 px-4 py-1.5 bg-green-50 text-green-700 text-xs font-bold rounded-full border border-green-100">
                    <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></span>
                    Enrolled
                  </span>
                </div>
              </div>
            </Card>

            <Card className="md:col-span-4 bg-primary-container p-8 text-white flex flex-col justify-between shadow-xl ring-1 ring-white/10">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.2em] opacity-60">Pending Balance</p>
                <h3 className="text-5xl font-headline font-bold tracking-tighter mt-1">
                  ${data.payments?.filter((p: PaymentRecord) => p.status === 'PENDING').reduce((acc: number, p: PaymentRecord) => acc + Number(p.amount), 0).toLocaleString() || '0.00'}
                </h3>
              </div>
              <button className="w-full bg-white text-primary-container font-extrabold py-4 rounded-xl active:scale-95 transition-all text-sm uppercase tracking-widest hover:bg-slate-50 mt-8 shadow-lg shadow-black/20">
                Settle Account
              </button>
            </Card>
          </div>
        )) : (
          <div className="max-w-2xl mx-auto py-20 px-8 text-center bg-surface-container-low rounded-[40px] border-2 border-dashed border-outline-variant/30 space-y-8 animate-in fade-in zoom-in duration-700">
            <div className="w-20 h-20 bg-primary/10 rounded-full flex items-center justify-center mx-auto">
              <span className="material-symbols-outlined text-4xl text-primary" style={{ fontVariationSettings: "'FILL' 1" }}>person_add</span>
            </div>
            <div className="space-y-3">
              <h3 className="text-2xl font-headline font-extrabold text-on-surface tracking-tight">Connect to Your Child</h3>
              <p className="text-on-surface-variant font-medium leading-relaxed">Enter your child&apos;s student ID provided by the school to link their academic and financial records to your portal.</p>
            </div>
            <LinkStudentForm onLink={() => window.location.reload()} parentId={profile!.user_id} />
          </div>
        )}
      </section>

      {data.students?.length > 0 && (
        <section className="flex justify-center pt-8">
           <button 
             onClick={() => setShowLinkModal(true)} 
             className="flex items-center gap-2 text-primary font-bold hover:gap-3 transition-all uppercase tracking-widest text-[10px]"
           >
             <span className="material-symbols-outlined text-base">add_circle</span>
             Link another student
           </button>
        </section>
      )}

      {showLinkModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-black/40 backdrop-blur-sm animate-in fade-in duration-300">
          <Card className="max-w-md w-full p-10 relative space-y-8 shadow-2xl">
            <button onClick={() => setShowLinkModal(false)} className="absolute top-6 right-6 text-on-surface-variant hover:text-primary transition-colors">
              <span className="material-symbols-outlined">close</span>
            </button>
            <div className="space-y-2">
              <h3 className="text-xl font-headline font-bold text-on-surface">Link Student</h3>
              <p className="text-sm text-on-surface-variant font-medium">Add another child to your account profile.</p>
            </div>
            <LinkStudentForm onLink={() => window.location.reload()} parentId={profile!.user_id} />
          </Card>
        </div>
      )}

      {/* Bento Grid: Actions & Events */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-7 space-y-6">
          <h4 className="font-headline text-sm font-extrabold uppercase tracking-widest text-on-surface-variant ml-1">Quick Actions</h4>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {actions.map((action, i) => (
              <button key={i} className="flex flex-col items-center justify-center p-6 bg-surface-container-lowest rounded-2xl hover:bg-surface-container transition-all group border border-outline-variant/10 hover:shadow-md active:scale-95">
                <div className="w-12 h-12 rounded-full bg-surface-container-low flex items-center justify-center mb-3 group-hover:bg-primary group-hover:text-white transition-all duration-300 group-hover:rotate-12">
                  <span className="material-symbols-outlined">{action.icon}</span>
                </div>
                <span className="text-[10px] font-bold text-on-surface text-center uppercase tracking-tight">{action.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Payment History Feed */}
        <div className="lg:col-span-5 space-y-6">
          <div className="flex justify-between items-end px-1">
            <h4 className="font-headline text-sm font-extrabold uppercase tracking-widest text-on-surface-variant">Recent Payments</h4>
            <Link href="#" className="text-xs font-bold text-primary hover:underline decoration-2 underline-offset-4">View All</Link>
          </div>
          <div className="space-y-4">
            {data.payments?.length > 0 ? data.payments.map((payment: PaymentRecord, i: number) => (
              <div key={i} className="bg-surface-container-lowest rounded-2xl p-5 flex gap-5 group cursor-pointer hover:shadow-xl transition-all duration-300 border border-outline-variant/5 hover:border-primary/10">
                <div className={`flex flex-col items-center justify-center w-16 h-16 rounded-2xl shrink-0 group-hover:bg-primary/5 transition-colors ${payment.status === 'COMPLETED' ? 'bg-green-50' : 'bg-surface-container-low'}`}>
                  <span className="material-symbols-outlined text-on-surface-variant group-hover:text-primary transition-colors">
                    {payment.status === 'COMPLETED' ? 'check_circle' : 'pending'}
                  </span>
                </div>
                <div className="flex-1 py-1">
                  <h5 className="text-sm font-bold text-on-surface group-hover:text-primary transition-colors">{payment.type}</h5>
                  <p className="text-xs text-on-surface-variant mt-1 font-medium">${payment.amount.toLocaleString()}</p>
                  <span className={`inline-block mt-3 px-3 py-1 text-[9px] font-bold rounded-full uppercase tracking-wider ${payment.status === 'COMPLETED' ? 'bg-green-100 text-green-700' : 'bg-yellow-100 text-yellow-700'}`}>
                    {payment.status}
                  </span>
                </div>
              </div>
            )) : (
              <p className="text-on-surface-variant text-sm italic py-4">No recent transactions.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function LinkStudentForm({ parentId, onLink }: { parentId: string, onLink: () => void }) {
  const [studentId, setStudentId] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const handleLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentId.trim()) return;

    setLoading(true);
    setError(null);

    try {
      await portalService.linkStudent(parentId, studentId);
      setSuccess(true);
      setTimeout(onLink, 1500);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Linking failed. Please check the ID.');
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <div className="p-4 bg-green-50 text-green-700 rounded-2xl flex items-center justify-center gap-3 animate-in fade-in duration-300">
        <span className="material-symbols-outlined">check_circle</span>
        <span className="font-bold text-sm">Successfully linked student!</span>
      </div>
    );
  }

  return (
    <form onSubmit={handleLink} className="space-y-4 max-w-sm mx-auto">
      <div className="space-y-1 text-left">
        <Input 
          label="Student ID or ID Suffix" 
          placeholder="e.g. 9F82 or full UUID" 
          value={studentId}
          onChange={(e) => setStudentId(e.target.value)}
          required
        />
        <p className="text-[10px] text-on-surface-variant px-1 font-medium italic opacity-70">
          *Found in the student&apos;s profile or school ID card.
        </p>
      </div>

      {error && (
        <div className="p-3 bg-error-container text-on-error-container rounded-lg text-[10px] font-bold animate-in shake duration-300">
          {error}
        </div>
      )}

      <Button type="submit" fullWidth loading={loading} disabled={!studentId.trim()}>
        Link Record
      </Button>
    </form>
  );
}
