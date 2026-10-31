import Link from 'next/link';

export default function WelcomeOnboarding() {
  return (
    <div className="min-h-screen bg-surface font-body text-on-surface flex flex-col relative overflow-hidden">
      {/* Top Navigation Anchor */}
      <header className="fixed top-0 w-full z-50 bg-slate-50/80 backdrop-blur-xl shadow-sm">
        <div className="flex items-center justify-between px-6 py-4 max-w-screen-xl mx-auto">
          <div className="flex items-center gap-3">
            <span className="material-symbols-outlined text-[#131b2e] text-2xl" style={{fontVariationSettings: "'FILL' 1"}}>school</span>
            <span className="font-headline font-black text-slate-900 tracking-tighter text-lg">Saint Jude&apos;s Academy</span>
          </div>
          <div className="hidden md:block">
            <span className="text-[#54647a] font-label text-sm font-medium">Digital Campus Portal</span>
          </div>
        </div>
        <div className="bg-slate-200/20 h-[1px] w-full"></div>
      </header>

      {/* Main Content */}
      <main className="flex-1 flex flex-col justify-center items-center px-6 relative pt-24 pb-12 z-10 w-full max-w-6xl mx-auto">
        {/* Abstract Background Shapes */}
        <div className="absolute top-[-20%] left-[-10%] w-[50%] h-[50%] rounded-full bg-[#d0e1fb]/30 blur-[120px] -z-10"></div>
        <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] rounded-full bg-[#c4e7ff]/30 blur-[100px] -z-10"></div>

        <div className="text-center space-y-6 mb-16 max-w-2xl mx-auto animate-in fade-in slide-in-from-bottom-8 duration-700">
          <div className="inline-flex items-center gap-2 bg-[#131b2e]/5 px-4 py-2 rounded-full border border-[#131b2e]/10 mb-4">
             <span className="material-symbols-outlined text-[#131b2e] text-sm">waving_hand</span>
             <span className="text-xs font-bold text-[#131b2e] tracking-widest uppercase">Welcome</span>
          </div>
          <h1 className="text-5xl md:text-6xl font-headline font-extrabold tracking-tighter text-slate-900 leading-tight">
            Who is signing in today?
          </h1>
          <p className="text-lg text-[#54647a] leading-relaxed max-w-lg mx-auto font-medium">
            Select your portal to connect, manage, and engage with the Saint Jude&apos;s Academy community.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 w-full max-w-4xl relative z-20">
          {/* Teacher Portal Card */}
          <div className="group relative">
            <div className="absolute inset-0 bg-gradient-to-br from-[#131b2e] to-black opacity-0 group-hover:opacity-100 transition-opacity duration-500 rounded-[2rem] blur-xl -z-10"></div>
            <Link href="/auth/login" className="block h-full cursor-pointer">
              <div className="bg-white rounded-[2rem] p-10 h-full border border-slate-200/60 shadow-xl shadow-slate-200/20 group-hover:-translate-y-2 group-hover:shadow-2xl transition-all duration-500 overflow-hidden relative">
                <div className="absolute top-0 right-0 p-8 opacity-5 group-hover:opacity-10 group-hover:scale-110 transition-all duration-700">
                  <span className="material-symbols-outlined text-9xl">cast_for_education</span>
                </div>
                
                <div className="w-20 h-20 bg-[#131b2e] rounded-2xl flex items-center justify-center mb-8 shadow-lg shadow-[#131b2e]/20 group-hover:scale-110 transition-transform duration-500">
                  <span className="material-symbols-outlined text-white text-4xl" style={{fontVariationSettings: "'FILL' 1"}}>work</span>
                </div>
                
                <h3 className="text-2xl font-headline font-bold text-slate-900 tracking-tight mb-4">Faculty & Staff</h3>
                <p className="text-[#54647a] leading-relaxed font-body">Access your classroom management tools, record observations, log incidents, and review student progress.</p>
                
                <div className="mt-8 flex items-center gap-2 text-[#008ebf] font-bold group-hover:gap-4 transition-all uppercase tracking-wider text-sm">
                  <span>Enter Staff Portal</span>
                  <span className="material-symbols-outlined text-sm">arrow_forward</span>
                </div>
              </div>
            </Link>
          </div>

          {/* Parent Portal Card */}
          <div className="group relative">
            <div className="absolute inset-0 bg-gradient-to-br from-[#008ebf] to-[#131b2e] opacity-0 group-hover:opacity-100 transition-opacity duration-500 rounded-[2rem] blur-xl -z-10"></div>
            <Link href="/auth/signup" className="block h-full cursor-pointer">
              <div className="bg-white rounded-[2rem] p-10 h-full border border-slate-200/60 shadow-xl shadow-slate-200/20 group-hover:-translate-y-2 group-hover:shadow-2xl transition-all duration-500 overflow-hidden relative">
                <div className="absolute top-0 right-0 p-8 opacity-5 group-hover:opacity-10 group-hover:scale-110 transition-all duration-700">
                  <span className="material-symbols-outlined text-9xl">family_restroom</span>
                </div>
                
                <div className="w-20 h-20 bg-[#f2f4f6] border-2 border-slate-100 rounded-2xl flex items-center justify-center mb-8 group-hover:bg-[#d0e1fb] transition-colors duration-500 group-hover:scale-110">
                  <span className="material-symbols-outlined text-[#131b2e] text-4xl" style={{fontVariationSettings: "'FILL' 1"}}>group</span>
                </div>
                
                <h3 className="text-2xl font-headline font-bold text-slate-900 tracking-tight mb-4">I am a Parent</h3>
                <p className="text-[#54647a] leading-relaxed font-body">Register with your Student Link Code to track your child&apos;s education, settle fees, and stay updated seamlessly.</p>
                
                <div className="mt-8 flex items-center gap-2 text-[#131b2e] font-bold group-hover:gap-4 transition-all uppercase tracking-wider text-sm">
                  <span>Sign Up / Access Portal</span>
                  <span className="material-symbols-outlined text-sm">arrow_forward</span>
                </div>
              </div>
            </Link>
          </div>
        </div>
      </main>

      {/* Powered by Footer Badge & Admin Link */}
      <footer className="w-full relative z-20 flex flex-col items-center gap-6 pb-10">
        <div className="inline-flex items-center gap-2 bg-white/60 backdrop-blur px-5 py-2.5 rounded-full border border-slate-200 shadow-sm">
          <span className="text-[10px] font-bold text-[#54647a] uppercase tracking-[0.2em]">Platform secured by</span>
          <div className="flex items-center gap-1.5 opacity-90">
            <span className="material-symbols-outlined text-[#131b2e] text-sm" style={{fontVariationSettings: "'FILL' 1"}}>api</span>
            <span className="text-sm font-headline font-extrabold text-[#131b2e]">EduFlow</span>
          </div>
        </div>
        
        <Link href="/auth/login" className="text-xs font-semibold text-[#54647a] hover:text-[#131b2e] hover:underline underline-offset-4 transition-colors">
          Institutional Administrator? Sign in securely
        </Link>
      </footer>
    </div>
  );
}
