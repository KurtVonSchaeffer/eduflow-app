'use client';

import React, { useEffect, useState } from 'react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { useUser } from '@/hooks/useUser';
import { portalService } from '@/services/portalService';
import { useAuth } from '@/hooks/useAuth';
import type { School } from '@/types';

export default function SuperAdminDashboard() {
  const { profile, loading: userLoading, user } = useUser();
  const { logout } = useAuth();
  const [schools, setSchools] = useState<School[]>([]);
  const [loading, setLoading] = useState(true);

  // Modals state
  const [showSchoolModal, setShowSchoolModal] = useState(false);
  const [showAdminModal, setShowAdminModal] = useState<{ isOpen: boolean, schoolId: string | null, schoolName: string | null }>({ isOpen: false, schoolId: null, schoolName: null });

  const fetchGlobalData = async () => {
    if (profile?.role === 'SUPER_ADMIN') {
      try {
        const data = await portalService.getGlobalSchools();
        setSchools((data as School[]) || []);
      } catch (err) {
        console.error("Error fetching global data:", err);
      }
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchGlobalData();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile, userLoading]);

  if (userLoading || loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (profile?.role !== 'SUPER_ADMIN') {
    return (
      <div className="flex flex-col items-center justify-center h-96 gap-4">
        <p className="text-on-surface-variant font-medium text-lg">Global Access Denied.</p>
        <Button onClick={() => window.location.href = '/'}>Go Home</Button>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto space-y-10 animate-in fade-in duration-500">
      
      {/* Hero Section */}
      <section className="flex flex-col md:flex-row justify-between items-start md:items-end gap-6 bg-surface-container-low p-8 rounded-3xl border border-outline-variant/20 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-primary/5 rounded-full blur-[80px] -z-10"></div>
        <div>
          <div className="flex items-center gap-2 mb-2">
            <span className="material-symbols-outlined text-primary text-xl" style={{fontVariationSettings: "'FILL' 1"}}>admin_panel_settings</span>
            <span className="text-xs font-bold text-primary uppercase tracking-widest">Global Overview</span>
          </div>
          <h2 className="text-4xl font-extrabold tracking-tighter text-on-surface font-headline">EduFlow System Control</h2>
          <p className="text-on-surface-variant font-body text-sm mt-2 max-w-xl leading-relaxed">
            Manage all onboarded institutions. You are currently authenticated as the platform owner (<span className="font-semibold text-on-surface">{user?.email}</span>).
          </p>
        </div>
        <div className="flex gap-3">
          <Button onClick={() => setShowSchoolModal(true)}>
            <span className="material-symbols-outlined text-base">domain_add</span>
            Register New Institution
          </Button>
        </div>
      </section>

      {/* Schools List */}
      <section className="space-y-6">
        <div className="flex justify-between items-end">
          <h3 className="font-headline text-xl font-bold">Active Institutions</h3>
          <span className="text-xs font-bold text-on-surface-variant uppercase tracking-widest bg-surface-container py-1 px-3 rounded-full">{schools.length} total</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {schools.map((school, index) => (
            <Card key={school.id || school.school_id || index} className="p-6 flex flex-col justify-between group hover:shadow-xl transition-all duration-300">
              <div>
                <div className="flex justify-between items-start mb-4">
                  <div className="w-12 h-12 bg-surface-container-high rounded-xl flex items-center justify-center text-on-surface">
                    {school.logo_url ? (
                       <img src={school.logo_url} alt={school.name} className="w-8 h-8 object-contain" />
                    ) : (
                       <span className="material-symbols-outlined">school</span>
                    )}
                  </div>
                  <span className="text-[10px] font-bold text-green-700 bg-green-50 px-2 py-1 rounded border border-green-200 uppercase">Live</span>
                </div>
                <h4 className="font-headline font-bold text-xl text-on-surface mb-1">{school.name}</h4>
                <p className="text-xs text-on-surface-variant font-mono mb-4">{school.slug}</p>
                
                <div className="flex items-center gap-2 mb-6">
                  <span className="material-symbols-outlined text-sm text-primary">groups</span>
                  <span className="text-sm font-semibold">{school.users?.[0]?.count || 0} Registered Admins</span>
                </div>
              </div>

              <Button 
                variant="outline" 
                fullWidth 
                onClick={() => setShowAdminModal({ isOpen: true, schoolId: school.id || school.school_id || school.uuid || null, schoolName: school.name })}
              >
                Provision Admin
              </Button>
            </Card>
          ))}

          {schools.length === 0 && (
            <div className="col-span-full py-20 text-center border-2 border-dashed border-outline-variant/30 rounded-3xl text-on-surface-variant">
               <span className="material-symbols-outlined text-4xl mb-4 opacity-50">domain</span>
               <p className="font-semibold">No institutions registered yet.</p>
               <p className="text-sm">Click &ldquo;Register New Institution&rdquo; to onboard your first school.</p>
            </div>
          )}
        </div>
      </section>

      {/* Modals */}
      {showSchoolModal && (
        <CreateSchoolModal 
          onClose={() => setShowSchoolModal(false)} 
          onSuccess={() => { setShowSchoolModal(false); fetchGlobalData(); }} 
        />
      )}

      {showAdminModal.isOpen && showAdminModal.schoolId && (
        <ProvisionAdminModal
          schoolId={showAdminModal.schoolId}
          schoolName={showAdminModal.schoolName!}
          onClose={() => setShowAdminModal({ isOpen: false, schoolId: null, schoolName: null })}
          onSuccess={() => {
            // Note: because signup forces a login switch in standard flow, we'll log out first
            alert("Institutional admin created! The system will now log you out so the new admin can be handed their credential flow securely.");
            logout();
          }}
        />
      )}
    </div>
  );
}

// ----------------------------------------------------------------------
// Sub-components for Modals
// ----------------------------------------------------------------------

function CreateSchoolModal({ onClose, onSuccess }: { onClose: () => void, onSuccess: () => void }) {
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      await portalService.createSchool(name, slug);
      onSuccess();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to create institution');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-black/40 backdrop-blur-sm animate-in fade-in duration-300">
      <Card className="max-w-md w-full p-8 relative shadow-2xl">
        <button onClick={onClose} className="absolute top-6 right-6 text-on-surface-variant hover:text-primary">
          <span className="material-symbols-outlined">close</span>
        </button>
        <h3 className="text-xl font-headline font-bold mb-6">Register Institution</h3>
        
        <form onSubmit={handleSubmit} className="space-y-4">
          <Input 
            label="Institution Name" 
            placeholder="e.g. Saint Jude's Academy" 
            required 
            value={name} 
            onChange={e => setName(e.target.value)} 
          />
          <Input 
            label="URL Slug" 
            placeholder="e.g. saint-judes" 
            required 
            value={slug} 
            onChange={e => setSlug(e.target.value)} 
          />
          
          {error && <p className="text-xs text-error font-bold">{error}</p>}
          
          <Button type="submit" fullWidth loading={loading}>Save Institution</Button>
        </form>
      </Card>
    </div>
  );
}

function ProvisionAdminModal({ schoolId, schoolName, onClose, onSuccess }: { schoolId: string, schoolName: string, onClose: () => void, onSuccess: () => void }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      await portalService.createInstitutionalAdmin(email, name, schoolId);
      onSuccess();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to provision admin');
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-black/40 backdrop-blur-sm animate-in fade-in duration-300">
      <Card className="max-w-md w-full p-8 relative shadow-2xl">
        <button onClick={onClose} className="absolute top-6 right-6 text-on-surface-variant hover:text-primary">
          <span className="material-symbols-outlined">close</span>
        </button>
        <h3 className="text-xl font-headline font-bold mb-2">Provision Admin</h3>
        <p className="text-xs font-semibold text-on-surface-variant uppercase mb-6">For: {schoolName}</p>
        
        <div className="p-3 mb-6 bg-yellow-50 text-yellow-800 text-xs font-medium rounded-lg border border-yellow-200 leading-relaxed">
          <strong>Security Note:</strong> Creating this user will generate their auth credentials. For security (and limitation of client SDKs), creating a user logs you out. You will need to sign back into your Super Admin account afterwards. The new admin will be given the temporary password: <code>TemporaryPassword123!</code>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <Input 
            label="Admin Full Name" 
            placeholder="e.g. Director Smith" 
            required 
            value={name} 
            onChange={e => setName(e.target.value)} 
          />
          <Input 
            label="Admin Email" 
            type="email"
            placeholder="admin@school.edu" 
            required 
            value={email} 
            onChange={e => setEmail(e.target.value)} 
          />
          
          {error && <p className="text-xs text-error font-bold">{error}</p>}
          
          <Button type="submit" fullWidth loading={loading}>Provision & Deploy</Button>
        </form>
      </Card>
    </div>
  );
}
