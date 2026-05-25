'use client';

import { supabase } from '@/lib/supabase';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

export const useAuth = () => {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const login = async (email: string, password: string) => {
    setLoading(true);
    setError(null);

    try {
      const { data, error: authError } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (authError) throw authError;

      if (data.user) {
        // Fetch user role from the users table using user_id
        const { data: userData, error: userError } = await supabase
          .from('users')
          .select('role')
          .eq('user_id', data.user.id)
          .single();

        if (userError) {
          console.error('Error fetching user role:', userError);
          setError('User profile not found. Please contact your administrator.');
          return;
        }

        const role = userData?.role;
        
        // Redirect based on role
        if (role === 'SUPER_ADMIN') {
          router.push('/super-admin/dashboard');
        } else if (role === 'ADMIN') {
          router.push('/admin/dashboard');
        } else if (role === 'TEACHER') {
          router.push('/teacher/dashboard');
        } else if (role === 'PARENT') {
          router.push('/parent/dashboard');
        } else {
          router.push('/');
        }
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'An unexpected error occurred');
    } finally {
      setLoading(false);
    }
  };

  const signUp = async (email: string, password: string, fullName: string, studentLinkCode: string) => {
    setLoading(true);
    setError(null);

    try {
      // 1. Pre-verify the Student Link Code before creating auth account
      let studentRecord;
      try {
        const { portalService } = await import('@/services/portalService');
        studentRecord = await portalService.verifyStudentLinkCode(studentLinkCode);
      } catch (verifyError: unknown) {
        throw new Error(verifyError instanceof Error ? verifyError.message : 'Verification of Link Code failed.');
      }

      // 2. Create the Auth account
      const { data, error: authError } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            full_name: fullName,
          },
        },
      });

      if (authError) throw authError;

      if (data.user) {
        // 3. Create user profile in the users table using user_id
        const { error: profileError } = await supabase
          .from('users')
          .insert({
            user_id: data.user.id,
            email: data.user.email,
            role: 'PARENT',
            school_id: studentRecord?.school_id // Assign school_id based on student
          });

        if (profileError) {
          console.error('Error creating user profile:', profileError);
        }

        // 4. Automatically link the student
        try {
          const { portalService } = await import('@/services/portalService');
          await portalService.linkStudent(data.user.id, studentLinkCode);
        } catch (linkError) {
          console.error('Failed to link student post-signup:', linkError);
          // Non-blocking error since the account was created, they can retry in dashboard
        }

        return data.user;
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'An unexpected error occurred during signup');
    } finally {
      setLoading(false);
    }
  };

  const logout = async () => {
    await supabase.auth.signOut();
    router.push('/auth/login');
  };

  return { login, signUp, logout, loading, error };
};
