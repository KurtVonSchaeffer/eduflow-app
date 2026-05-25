export interface School {
  id?: string;
  school_id?: string;
  uuid?: string;
  name: string;
  slug: string;
  logo_url?: string;
  users?: { count: number }[];
}

export interface UserProfile {
  id?: string;
  user_id: string;
  email: string;
  role: string;
  school_id: string | null;
  name?: string;
  profile_photo_url?: string;
  schools?: School;
}

export interface ClassRecord {
  grade_level: string;
  subject: string;
  room_number: string;
}

export interface IncidentRecord {
  type: string;
  severity: number;
  description: string;
  status?: string;
}

export interface PaymentRecord {
  type: string;
  amount: number;
  status: string;
  created_at?: string;
}

export interface StudentRecord {
  user_id: string;
  email: string;
  name?: string;
  school_id?: string;
  profile_photo_url?: string;
}
