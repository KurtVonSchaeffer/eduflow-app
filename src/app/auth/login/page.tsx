'use client';

import React, { useState } from 'react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { useAuth } from '@/hooks/useAuth';
import Link from 'next/link';

export default function LoginPage() {
  const { login, loading, error } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await login(email, password);
  };

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-white selection:bg-primary/20">
      {/* Left Branding/Marketing Side (Visual Only) */}
      <div className="hidden lg:flex lg:col-span-7 bg-surface-container relative overflow-hidden items-center justify-center p-20">
        <div className="absolute inset-0 z-0">
          <div className="absolute top-[-10%] left-[-10%] w-[60%] h-[60%] bg-primary/5 rounded-full blur-[120px] animate-pulse"></div>
          <div className="absolute bottom-[-10%] right-[-10%] w-[70%] h-[70%] bg-tertiary-container/10 rounded-full blur-[140px] animate-pulse duration-[5000ms]"></div>
        </div>

        <div className="relative z-10 max-w-xl space-y-12">
          <div className="flex items-center gap-4 group">
            <div className="w-16 h-16 bg-primary rounded-2xl flex items-center justify-center shadow-2xl shadow-primary/30 group-hover:rotate-6 transition-all duration-500">
              <span className="material-symbols-outlined text-white text-3xl">school</span>
            </div>
            <div>
              <h1 className="text-4xl font-headline font-extrabold tracking-tighter text-on-surface">EduFlow</h1>
              <p className="text-on-surface-variant font-medium tracking-tight">The Digital Curator for Educators</p>
            </div>
          </div>

          <blockquote className="space-y-6">
            <p className="text-3xl font-headline font-bold text-on-surface leading-tight tracking-tight">
              "The most powerful platform we've ever used to manage our school's daily operations. Purely transformative."
            </p>
            <footer className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-full bg-slate-200 border-2 border-white shadow-lg overflow-hidden shrink-0">
                <img alt="Principal" className="w-full h-full object-cover" src="https://lh3.googleusercontent.com/aida-public/AB6AXuBCY5yqYmE_6L-G-95n-l6e-N_7-Lp-p7X-Lpx-7X-Lpx-7X-Lpx-7X-Lpx-7X-Lpx-7X-Lpx-7X-Lpx-7X-Lpx-7X-Lpx-7X-Lpx-7X-Lpx-7X-Lpx-7X-Lpx-7X-Lpx-7X-Lpx-7X-Lpx-7X-Lpx-7X-Lpx-7X-Lpx" />
              </div>
              <div>
                <cite className="not-italic font-bold text-on-surface block">Dr. Sarah Jenkins</cite>
                <span className="text-xs font-bold text-on-surface-variant uppercase tracking-widest">Principal, St. Jude's Academy</span>
              </div>
            </footer>
          </blockquote>
        </div>
      </div>

      {/* Right Login Form Side */}
      <div className="lg:col-span-12 lg:lg:col-span-5 flex items-center justify-center p-8 bg-surface">
        <div className="w-full max-w-md space-y-10">
          <div className="space-y-2">
            <h2 className="text-3xl font-extrabold tracking-tighter text-on-surface font-headline">Welcome Back</h2>
            <p className="text-on-surface-variant font-medium text-sm">Sign in to your institutional dashboard to continue.</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="space-y-4">
              <Input 
                label="Work Email" 
                placeholder="sarah.jenkins@eduflow.com" 
                type="email" 
                required 
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
              <Input 
                label="Password" 
                placeholder="••••••••" 
                type="password" 
                required 
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>

            <div className="flex items-center justify-between">
              <label className="flex items-center gap-2 cursor-pointer group">
                <input className="w-4 h-4 rounded border-outline-variant text-primary" type="checkbox" />
                <span className="text-xs font-bold text-on-surface-variant group-hover:text-primary transition-colors">Remember device</span>
              </label>
              <button type="button" className="text-xs font-bold text-primary hover:underline">Forgot password?</button>
            </div>

            {error && (
              <div className="p-3 bg-error-container text-on-error-container rounded-lg text-xs font-bold animate-in fade-in duration-300">
                {error}
              </div>
            )}

            <Button type="submit" fullWidth loading={loading}>
              Sign In to Portal
            </Button>
          </form>

          <footer className="pt-8 flex flex-col items-center gap-6 border-t border-outline-variant/10 text-center">
            <p className="text-xs text-on-surface-variant font-medium">Don't have an account yet? <Link href="/auth/signup" className="text-primary font-bold hover:underline">Sign Up</Link></p>
            <div className="w-20 h-1 bg-surface-container-highest rounded-full"></div>
            <p className="text-[10px] font-bold text-outline uppercase tracking-[0.2em]">Secured by EduFlow Auth</p>
          </footer>
        </div>
      </div>
    </div>
  );
}
