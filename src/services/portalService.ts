import { supabase } from '@/lib/supabase';

export const portalService = {
  /**
   * SUPER ADMIN: Multi-Tenant Data Management
   */
  async getGlobalSchools() {
    const { data: schools, error } = await supabase
      .from('schools')
      .select('*, users(count)')
      .eq('users.role', 'ADMIN');
      
    if (error) throw error;
    return schools;
  },

  async createSchool(name: string, slug: string) {
    const { data, error } = await supabase
      .from('schools')
      .insert({ name, slug })
      .select()
      .single();

    if (error) throw error;
    return data;
  },

  async createInstitutionalAdmin(email: string, name: string, schoolId: string) {
    // 1. Create the auth account
    const { data, error: authError } = await supabase.auth.signUp({
      email,
      password: 'TemporaryPassword123!', // Generate a temp password or send reset email
      options: {
        data: { full_name: name },
      },
    });

    if (authError) throw authError;

    // 2. Insert into users table as an ADMIN for that specific school
    if (data.user) {
      const { error: profileError } = await supabase
        .from('users')
        .insert({
          user_id: data.user.id,
          email: data.user.email,
          role: 'ADMIN',
          school_id: schoolId
        });

      if (profileError) throw profileError;
    }
    
    return data.user;
  },

  /**
   * Admin Dashboard Metrics
   */
  async getAdminMetrics(schoolId: string) {
    // In a real app, these would be separate aggregate queries
    const { count: studentCount } = await supabase
      .from('users')
      .select('*', { count: 'exact', head: true })
      .eq('school_id', schoolId)
      .eq('role', 'STUDENT');

    const { count: staffCount } = await supabase
      .from('users')
      .select('*', { count: 'exact', head: true })
      .eq('school_id', schoolId)
      .eq('role', 'TEACHER');

    const { count: incidentCount } = await supabase
      .from('incidents')
      .select('*', { count: 'exact', head: true })
      .eq('status', 'PENDING');

    return {
      studentCount: studentCount || 0,
      staffCount: staffCount || 0,
      incidentCount: incidentCount || 0,
    };
  },

  /**
   * Teacher Dashboard Data
   */
  async getTeacherDashboardData(teacherId: string) {
    const { data: classes } = await supabase
      .from('classes')
      .select('*')
      .eq('teacher_id', teacherId);

    const { data: incidents } = await supabase
      .from('incidents')
      .select('*')
      .eq('reporter_id', teacherId)
      .order('created_at', { ascending: false })
      .limit(5);

    return { classes, incidents };
  },

  /**
   * Parent Dashboard Data
   */
  async getParentDashboardData(parentId: string) {
    // Get students linked to this parent
    const { data: links } = await supabase
      .from('student_parent_links')
      .select('student_id')
      .eq('parent_id', parentId);

    const studentIds = links?.map(l => l.student_id) || [];

    const { data: students } = await supabase
      .from('users')
      .select('*')
      .in('user_id', studentIds);

    const { data: payments } = await supabase
      .from('payments')
      .select('*')
      .eq('payer_id', parentId)
      .order('created_at', { ascending: false });

    return { students, payments };
  },

  /**
   * Verify Student Link Code
   * Ensures the provided code corresponds to a valid student before proceeding with signup
   */
  async verifyStudentLinkCode(linkCode: string) {
    const { data: student, error } = await supabase
      .from('users')
      .select('user_id, name, school_id')
      .eq('role', 'STUDENT')
      .or(`user_id.eq.${linkCode},email.ilike.${linkCode}%`)
      .single();

    if (error || !student) {
      throw new Error('Invalid Student Link Code. Please verify with the school.');
    }

    return student;
  },

  /**
   * Link a parent to a student using their Student ID
   */
  async linkStudent(parentId: string, studentIdInput: string) {
    // 1. Find the student. We search for role: 'STUDENT' and 
    // a matching ID (handling potential shorthands or full UUIDs)
    const { data: student, error: searchError } = await supabase
      .from('users')
      .select('user_id, name, school_id')
      .eq('role', 'STUDENT')
      .or(`user_id.eq.${studentIdInput},email.ilike.${studentIdInput}%`) // Flexible search
      .single();

    if (searchError || !student) {
      throw new Error('Student not found. Please verify the ID.');
    }

    // 2. Create the link
    const { error: linkError } = await supabase
      .from('student_parent_links')
      .insert({
        student_id: student.user_id,
        parent_id: parentId,
      });

    if (linkError) {
      if (linkError.code === '23505') {
        throw new Error('This student is already linked to your account.');
      }
      throw linkError;
    }

    // 3. Update parent profile with school_id if they don't have one
    await supabase
      .from('users')
      .update({ school_id: student.school_id })
      .eq('user_id', parentId)
      .is('school_id', null);

    return student;
  }
};
