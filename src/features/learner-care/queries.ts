import "server-only";
import { isUuid } from "@/lib/ids";
import { createServerSupabase } from "@/lib/supabase/server";

export type Contact = {
  id: string;
  name: string;
  relationship: string;
  phone: string;
  altPhone: string | null;
  email: string | null;
  isEmergency: boolean;
  priority: number;
  notes: string;
};

export type Medical = {
  allergies: string;
  conditions: string;
  medication: string;
  doctorName: string;
  doctorPhone: string;
  notes: string;
  updatedAt: string;
};

export type LearnerCare = { contacts: Contact[]; medical: Medical | null };

/**
 * Contacts (call order first) and medical notes for a learner, as visible to the caller.
 * RLS decides: admins of the school; the learner's teachers and grade heads (read only);
 * linked parents of an active learner. Anyone else gets nothing back.
 */
export async function getLearnerCare(studentId: string): Promise<LearnerCare> {
  if (!isUuid(studentId)) return { contacts: [], medical: null };
  const supabase = await createServerSupabase();
  const [contacts, medical] = await Promise.all([
    supabase
      .from("student_contacts")
      .select("id, name, relationship, phone, alt_phone, email, is_emergency, priority, notes")
      .eq("student_id", studentId)
      .order("priority")
      .order("created_at"),
    supabase
      .from("student_medical")
      .select("allergies, conditions, medication, doctor_name, doctor_phone, notes, updated_at")
      .eq("student_id", studentId)
      .maybeSingle(),
  ]);
  if (contacts.error) throw contacts.error;
  if (medical.error) throw medical.error;
  return {
    contacts: (contacts.data ?? []).map((c) => ({
      id: c.id,
      name: c.name,
      relationship: c.relationship,
      phone: c.phone,
      altPhone: c.alt_phone,
      email: c.email,
      isEmergency: c.is_emergency,
      priority: c.priority,
      notes: c.notes,
    })),
    medical: medical.data
      ? {
          allergies: medical.data.allergies,
          conditions: medical.data.conditions,
          medication: medical.data.medication,
          doctorName: medical.data.doctor_name,
          doctorPhone: medical.data.doctor_phone,
          notes: medical.data.notes,
          updatedAt: medical.data.updated_at,
        }
      : null,
  };
}

/** Whether a learner the caller can see is active (parents may edit only while it is). */
export async function isStudentActive(studentId: string): Promise<boolean> {
  if (!isUuid(studentId)) return false;
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.from("students").select("status").eq("id", studentId).maybeSingle();
  if (error) throw error;
  return data?.status === "active";
}
