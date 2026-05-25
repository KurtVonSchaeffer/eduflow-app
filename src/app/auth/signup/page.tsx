'use client';

import React, { useState } from 'react';
import { useAuth } from '@/hooks/useAuth';
import Link from 'next/link';

export default function SignupPage() {
  const { signUp, loading, error } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [linkCode, setLinkCode] = useState('');
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const user = await signUp(email, password, fullName, linkCode);
    if (user) {
      setSuccess(true);
    }
  };

  if (success) {
    return (
      <div className="min-h-screen bg-surface flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-surface-container-lowest p-10 rounded-xl shadow-lg border border-outline-variant/10 text-center animate-in fade-in duration-500">
          <div className="w-20 h-20 bg-primary-fixed rounded-full flex items-center justify-center mx-auto mb-6 text-on-primary-fixed">
            <span className="material-symbols-outlined text-4xl" style={{fontVariationSettings: "'FILL' 1"}}>check_circle</span>
          </div>
          <h2 className="text-2xl font-headline font-bold text-on-surface mb-2 tracking-tight">Setup Complete!</h2>
          <p className="text-sm font-body text-on-surface-variant mb-8 leading-relaxed">
            Your parent account has been successfully created and linked to your child. We&apos;ve sent a confirmation to <span className="font-semibold text-primary">{email}</span>.
          </p>
          <button 
            onClick={() => window.location.href = '/auth/login'}
            className="w-full bg-gradient-to-br from-black to-[#131b2e] text-white font-headline font-bold py-4 rounded-xl shadow-lg active:scale-[0.98] transition-transform duration-200"
          >
            Access Your Family Portal
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-surface font-body text-on-surface selection:bg-primary-fixed selection:text-primary-container relative">
      {/* Top Navigation Anchor */}
      <header className="fixed top-0 w-full z-50 bg-slate-50/80 backdrop-blur-xl shadow-sm">
        <div className="flex items-center justify-between px-6 py-4 max-w-screen-xl mx-auto">
          <div className="flex items-center gap-3">
            <span className="material-symbols-outlined text-primary-container">school</span>
            <span className="font-headline font-black text-slate-900 tracking-tighter text-lg">Saint Jude&apos;s Academy</span>
          </div>
          <div className="hidden md:block">
            <span className="text-on-secondary-container font-label text-sm font-medium">Admissions Office • 2024</span>
          </div>
        </div>
        <div className="bg-slate-200/20 h-[1px] w-full"></div>
      </header>

      <main className="min-h-screen flex items-center justify-center px-4 pt-20 pb-12 relative overflow-hidden">
        {/* Abstract Background Elements */}
        <div className="absolute top-[-10%] left-[-5%] w-[40%] h-[40%] rounded-full bg-secondary-container/20 blur-[120px]"></div>
        <div className="absolute bottom-[-10%] right-[-5%] w-[30%] h-[30%] rounded-full bg-tertiary-fixed/30 blur-[100px]"></div>
        
        <div className="w-full max-w-5xl flex flex-col md:flex-row gap-0 rounded-2xl overflow-hidden shadow-sm bg-surface-container-low border border-outline-variant/10 relative z-10">
          {/* Left Side: Editorial Context */}
          <div className="hidden md:flex md:w-5/12 bg-primary-container p-12 flex-col justify-between relative overflow-hidden">
            <div className="z-10">
              <div className="h-1 w-12 bg-[#008ebf] mb-8"></div>
              <h2 className="font-headline font-bold text-4xl text-white tracking-tight leading-tight mb-6">
                Excellence in <br/>Every Chapter.
              </h2>
              <p className="text-[#7c839b] font-body leading-relaxed max-w-xs text-sm">
                Join our community of dedicated educators and engaged families. Access the parent portal to track student progress, coordinate events, and stay connected.
              </p>
            </div>
            <div className="z-10 mt-12">
              <div className="flex -space-x-3 mb-4">
                <img className="w-10 h-10 rounded-full border-2 border-primary-container object-cover" alt="Parent active" src="https://lh3.googleusercontent.com/aida-public/AB6AXuDQ8u0nERkBwrChTxtn62Y1LR2a1drTAuFr_Make1Kiyq6v4ZotwjMxwnr9IJimUA7esp6u2QbeVUim5rO_r37LiP9r9BXhgHkz0YYGn-ejGX1OtjUe_wYoZx0Gt9LNmm3v6vyiE6HODXKfZd1T93N89y8uw5T1Imtdny3iSeA2GzPj1L4nVRvVa-AY3tnbli-r0l1qx8RwmhSCY0bFGIw6J2h4oOlso-hDfyPIZdyjmpxPn1M_xkFX4IB9DarD2Bp4I_a5bKJzDTA" />
                <img className="w-10 h-10 rounded-full border-2 border-primary-container object-cover" alt="Parent active" src="https://lh3.googleusercontent.com/aida-public/AB6AXuAhZlAU_gEC1OShQM349ZinBCBPk_GfNHfLqyFxV9Cu_nTRzltCwTmAIDQyPhAZQpToMQTkI9iS1oIj3jJu_ThMYj98ND8Sh96rq_44noMiUEipWfXKEHmee-daoig4yUGpXPzuznSQ2UsUqjkbcxG5znCA9X2i0oTTbSZ-zkbSuhVCFler0e_xoQj0oukqipZz_J-bhVO5KdDU0BCEojRO2kSuyVZXa4PyTQOv6xFrSezRfeCurlfw_ZDBrRPhdl9N9TcI56dhV_4" />
                <img className="w-10 h-10 rounded-full border-2 border-primary-container object-cover" alt="Parent active" src="https://lh3.googleusercontent.com/aida-public/AB6AXuDvY6veLSoEe1IcHfhxsOLPwMKXLUQ4moaOWL7328aQrcZf73CNqGOjJE19IVBzf0IrHtCCYADS49u0ioXeD_xVhws4CX8WMMA-v5u79Ei8WcrWgaS74B6OncBLKy45uRB_o1xLjG6P-32cj-JqvN3I-FDFunjgps4j6WxXuTBEeXyTd1hWYGEw_2kWWCRcr62YJJclnhSvD9KTsyj-TFt1ibuxrofSXdGRQHFr5y9fFujTp3Wq6G7yqO5a2kcAKbZr2jO7z5Y1YFg" />
                <div className="w-10 h-10 rounded-full border-2 border-primary-container bg-[#505f76] flex items-center justify-center text-[10px] font-bold text-white tracking-widest">+4k</div>
              </div>
              <p className="text-xs text-[#7c839b] uppercase tracking-widest font-semibold">Verified Parents Active</p>
            </div>
            {/* Abstract shape in background */}
            <div className="absolute -bottom-20 -right-20 w-64 h-64 bg-white/5 rounded-full blur-3xl"></div>
          </div>

          {/* Right Side: The Form */}
          <div className="flex-1 bg-white p-8 md:p-16">
            <div className="max-w-md mx-auto">
              <header className="mb-10 text-center md:text-left">
                <h1 className="font-headline font-extrabold text-3xl text-on-surface tracking-tight mb-2">Join the Community</h1>
                <p className="text-on-surface-variant font-body text-sm">Set up your secure parent account today.</p>
              </header>
              <form onSubmit={handleSubmit} className="space-y-6">
                <div className="grid grid-cols-1 gap-6">
                  {/* Full Name */}
                  <div className="group">
                    <label htmlFor="full_name" className="block text-[11px] font-semibold text-on-surface-variant uppercase tracking-wider mb-2 transition-colors group-focus-within:text-black">Full Name</label>
                    <input 
                      id="full_name" 
                      type="text" 
                      required 
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="E.g. Jonathan Edwards" 
                      className="w-full bg-[#f2f4f6] border-none rounded-lg px-4 py-3 text-on-surface placeholder:text-[#76777d]/50 focus:ring-1 focus:ring-black/20 focus:bg-white transition-all duration-200" 
                    />
                  </div>

                  {/* Email */}
                  <div className="group">
                    <label htmlFor="email" className="block text-[11px] font-semibold text-on-surface-variant uppercase tracking-wider mb-2 transition-colors group-focus-within:text-black">Official Email</label>
                    <input 
                      id="email" 
                      type="email" 
                      required 
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@example.com" 
                      className="w-full bg-[#f2f4f6] border-none rounded-lg px-4 py-3 text-on-surface placeholder:text-[#76777d]/50 focus:ring-1 focus:ring-black/20 focus:bg-white transition-all duration-200" 
                    />
                  </div>

                  {/* Password */}
                  <div className="group">
                    <label htmlFor="password" className="block text-[11px] font-semibold text-on-surface-variant uppercase tracking-wider mb-2 transition-colors group-focus-within:text-black">Password</label>
                    <div className="relative">
                      <input 
                        id="password" 
                        type="password" 
                        required 
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••" 
                        className="w-full bg-[#f2f4f6] border-none rounded-lg px-4 py-3 text-on-surface placeholder:text-[#76777d]/50 focus:ring-1 focus:ring-black/20 focus:bg-white transition-all duration-200" 
                      />
                    </div>
                  </div>

                  {/* Student Link Code */}
                  <div className="group">
                    <div className="flex items-center justify-between mb-2">
                      <label htmlFor="link_code" className="block text-[11px] font-semibold text-on-surface-variant uppercase tracking-wider transition-colors group-focus-within:text-black">Student Link Code</label>
                      <div className="flex items-center gap-1 group/tooltip relative cursor-help">
                        <span className="material-symbols-outlined text-[#008ebf] text-[16px]">help_outline</span>
                        <span className="text-[10px] text-[#008ebf] font-medium">Provided by the school bursar</span>
                        {/* Tooltip Hover State */}
                        <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-48 p-3 bg-white/90 backdrop-blur-md rounded-xl text-[10px] text-on-surface-variant shadow-xl opacity-0 invisible group-hover/tooltip:opacity-100 group-hover/tooltip:visible transition-all duration-300 z-20 border border-outline-variant/10">
                          This code was sent to your registered postal address during enrollment.
                        </div>
                      </div>
                    </div>
                    <input 
                      id="link_code" 
                      type="text" 
                      required 
                      value={linkCode}
                      onChange={(e) => setLinkCode(e.target.value)}
                      placeholder="SJA-000-000" 
                      className="w-full bg-[#f2f4f6] border-none rounded-lg px-4 py-3 text-on-surface placeholder:text-[#76777d]/50 focus:ring-1 focus:ring-black/20 focus:bg-white transition-all duration-200 font-mono tracking-widest text-sm" 
                    />
                  </div>
                </div>
                
                {error && (
                  <div className="p-4 mt-2 bg-[#ffdad6] text-[#93000a] text-xs font-bold rounded-lg animate-in fade-in duration-300">
                    {error}
                  </div>
                )}

                <button 
                  type="submit" 
                  disabled={loading}
                  className="w-full bg-gradient-to-br from-[#000000] to-[#131b2e] disabled:opacity-70 text-white font-headline font-bold py-4 px-6 rounded-xl shadow-lg shadow-[#131b2e]/10 active:scale-[0.98] transition-all duration-200 mt-6"
                >
                  {loading ? 'Creating Account...' : 'Create Account'}
                </button>
              </form>

              <footer className="mt-12 text-center md:text-left flex flex-col xl:flex-row items-center justify-between gap-6">
                <p className="text-sm text-on-surface-variant font-medium">
                  Already have an account?{' '}
                  <Link href="/auth/login" className="text-black font-extrabold hover:underline underline-offset-4 decoration-black/30">Sign In</Link>
                </p>
                {/* Powered by EduFlow Badge */}
                <div className="inline-flex items-center gap-2 bg-[#f2f4f6] px-4 py-2 rounded-full border border-outline-variant/10">
                  <span className="text-[10px] font-bold text-[#38485d] uppercase tracking-[0.15em]">Powered by</span>
                  <div className="flex items-center gap-1">
                    <span className="material-symbols-outlined text-black text-sm" style={{fontVariationSettings: "'FILL' 1"}}>api</span>
                    <span className="text-sm font-headline font-extrabold text-black">EduFlow</span>
                  </div>
                </div>
              </footer>
            </div>
          </div>
        </div>
      </main>

      {/* Support Navigation */}
      <nav className="fixed bottom-0 left-0 w-full z-50 flex justify-center gap-12 items-center px-8 pb-8 pt-4 pointer-events-none">
        <div className="flex items-center gap-2 px-6 py-3 bg-white/70 backdrop-blur-2xl rounded-full shadow-[0_-8px_24px_rgba(0,0,0,0.04)] border border-white/40 pointer-events-auto">
          <a href="#" className="flex items-center gap-2 text-slate-500 hover:text-slate-900 transition-all duration-300 px-4 py-1">
            <span className="material-symbols-outlined text-lg">help_outline</span>
            <span className="font-label text-[10px] font-bold uppercase tracking-widest">Help</span>
          </a>
          <div className="w-[1px] h-4 bg-slate-200"></div>
          <a href="#" className="flex items-center gap-2 text-slate-500 hover:text-slate-900 transition-all duration-300 px-4 py-1">
            <span className="material-symbols-outlined text-lg">mail</span>
            <span className="font-label text-[10px] font-bold uppercase tracking-widest">Contact</span>
          </a>
        </div>
      </nav>
    </div>
  );
}
