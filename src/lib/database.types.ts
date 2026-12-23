
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "academic_years": {
                  Row: {
                    "created_at": string,"ends_on": string,"id": string,"is_current": boolean,"label": string,"school_id": string,"starts_on": string
                  }
                  Insert: {
                    "created_at"?: string,"ends_on": string,"id"?: string,"is_current"?: boolean,"label": string,"school_id": string,"starts_on": string
                  }
                  Update: {
                    "created_at"?: string,"ends_on"?: string,"id"?: string,"is_current"?: boolean,"label"?: string,"school_id"?: string,"starts_on"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "academic_years_school_id_fkey"
      columns: ["school_id"]
isOneToOne: false
      referencedRelation: "schools"
      referencedColumns: ["id"]
    }
                  ]
                },"announcement_emails": {
                  Row: {
                    "announcement_id": string,"claimed_at": string | null,"error": string | null,"guardian_id": string,"queued_at": string,"sent_at": string | null,"status": Database["public"]['Enums']["notification_status"]
                  }
                  Insert: {
                    "announcement_id": string,"claimed_at"?: string | null,"error"?: string | null,"guardian_id": string,"queued_at"?: string,"sent_at"?: string | null,"status"?: Database["public"]['Enums']["notification_status"]
                  }
                  Update: {
                    "announcement_id"?: string,"claimed_at"?: string | null,"error"?: string | null,"guardian_id"?: string,"queued_at"?: string,"sent_at"?: string | null,"status"?: Database["public"]['Enums']["notification_status"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "announcement_emails_announcement_id_fkey"
      columns: ["announcement_id"]
isOneToOne: false
      referencedRelation: "announcements"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "announcement_emails_guardian_id_fkey"
      columns: ["guardian_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"announcement_reads": {
                  Row: {
                    "announcement_id": string,"profile_id": string,"read_at": string
                  }
                  Insert: {
                    "announcement_id": string,"profile_id": string,"read_at"?: string
                  }
                  Update: {
                    "announcement_id"?: string,"profile_id"?: string,"read_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "announcement_reads_announcement_id_fkey"
      columns: ["announcement_id"]
isOneToOne: false
      referencedRelation: "announcements"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "announcement_reads_profile_id_fkey"
      columns: ["profile_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"announcements": {
                  Row: {
                    "audience": Database["public"]['Enums']["announcement_audience"],"body": string,"class_id": string | null,"created_at": string,"created_by": string | null,"grade": number | null,"id": string,"pinned": boolean,"school_id": string,"title": string,"updated_at": string
                  }
                  Insert: {
                    "audience"?: Database["public"]['Enums']["announcement_audience"],"body": string,"class_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"grade"?: number | null,"id"?: string,"pinned"?: boolean,"school_id": string,"title": string,"updated_at"?: string
                  }
                  Update: {
                    "audience"?: Database["public"]['Enums']["announcement_audience"],"body"?: string,"class_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"grade"?: number | null,"id"?: string,"pinned"?: boolean,"school_id"?: string,"title"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "announcements_class_id_fkey"
      columns: ["class_id"]
isOneToOne: false
      referencedRelation: "classes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "announcements_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "announcements_school_id_fkey"
      columns: ["school_id"]
isOneToOne: false
      referencedRelation: "schools"
      referencedColumns: ["id"]
    }
                  ]
                },"attachments": {
                  Row: {
                    "announcement_id": string | null,"created_at": string,"file_name": string,"id": string,"incident_id": string | null,"mime_type": string,"path": string,"school_id": string,"shared_with_parents": boolean,"size_bytes": number,"uploaded_by": string | null
                  }
                  Insert: {
                    "announcement_id"?: string | null,"created_at"?: string,"file_name": string,"id"?: string,"incident_id"?: string | null,"mime_type": string,"path": string,"school_id": string,"shared_with_parents"?: boolean,"size_bytes": number,"uploaded_by"?: string | null
                  }
                  Update: {
                    "announcement_id"?: string | null,"created_at"?: string,"file_name"?: string,"id"?: string,"incident_id"?: string | null,"mime_type"?: string,"path"?: string,"school_id"?: string,"shared_with_parents"?: boolean,"size_bytes"?: number,"uploaded_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "attachments_announcement_id_fkey"
      columns: ["announcement_id"]
isOneToOne: false
      referencedRelation: "announcements"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "attachments_incident_id_fkey"
      columns: ["incident_id"]
isOneToOne: false
      referencedRelation: "incidents"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "attachments_incident_id_fkey"
      columns: ["incident_id"]
isOneToOne: false
      referencedRelation: "parent_incidents"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "attachments_school_id_fkey"
      columns: ["school_id"]
isOneToOne: false
      referencedRelation: "schools"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "attachments_uploaded_by_fkey"
      columns: ["uploaded_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"attendance": {
                  Row: {
                    "class_id": string,"date": string,"id": string,"note": string | null,"recorded_at": string,"recorded_by": string | null,"school_id": string,"status": Database["public"]['Enums']["attendance_status"],"student_id": string
                  }
                  Insert: {
                    "class_id": string,"date": string,"id"?: string,"note"?: string | null,"recorded_at"?: string,"recorded_by"?: string | null,"school_id": string,"status": Database["public"]['Enums']["attendance_status"],"student_id": string
                  }
                  Update: {
                    "class_id"?: string,"date"?: string,"id"?: string,"note"?: string | null,"recorded_at"?: string,"recorded_by"?: string | null,"school_id"?: string,"status"?: Database["public"]['Enums']["attendance_status"],"student_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "attendance_class_id_fkey"
      columns: ["class_id"]
isOneToOne: false
      referencedRelation: "classes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "attendance_recorded_by_fkey"
      columns: ["recorded_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "attendance_school_id_fkey"
      columns: ["school_id"]
isOneToOne: false
      referencedRelation: "schools"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "attendance_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "students"
      referencedColumns: ["id"]
    }
                  ]
                },"audit_log": {
                  Row: {
                    "action": string,"actor_id": string | null,"created_at": string,"details": Json | null,"entity": string,"entity_id": string | null,"id": number,"school_id": string | null
                  }
                  Insert: {
                    "action": string,"actor_id"?: string | null,"created_at"?: string,"details"?: Json | null,"entity": string,"entity_id"?: string | null,"id"?: number,"school_id"?: string | null
                  }
                  Update: {
                    "action"?: string,"actor_id"?: string | null,"created_at"?: string,"details"?: Json | null,"entity"?: string,"entity_id"?: string | null,"id"?: number,"school_id"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"auth_attempts": {
                  Row: {
                    "attempted_at": string,"bucket": string,"id": number
                  }
                  Insert: {
                    "attempted_at"?: string,"bucket": string,"id"?: number
                  }
                  Update: {
                    "attempted_at"?: string,"bucket"?: string,"id"?: number
                  }
                  Relationships: [
                    
                  ]
                },"class_teachers": {
                  Row: {
                    "class_id": string,"teacher_id": string
                  }
                  Insert: {
                    "class_id": string,"teacher_id": string
                  }
                  Update: {
                    "class_id"?: string,"teacher_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "class_teachers_class_id_fkey"
      columns: ["class_id"]
isOneToOne: false
      referencedRelation: "classes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "class_teachers_teacher_id_fkey"
      columns: ["teacher_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"classes": {
                  Row: {
                    "academic_year": string | null,"academic_year_id": string | null,"archived_at": string | null,"created_at": string,"grade": number | null,"grade_id": string | null,"homeroom_teacher_id": string | null,"id": string,"name": string,"school_id": string
                  }
                  Insert: {
                    "academic_year"?: string | null,"academic_year_id"?: string | null,"archived_at"?: string | null,"created_at"?: string,"grade"?: number | null,"grade_id"?: string | null,"homeroom_teacher_id"?: string | null,"id"?: string,"name": string,"school_id": string
                  }
                  Update: {
                    "academic_year"?: string | null,"academic_year_id"?: string | null,"archived_at"?: string | null,"created_at"?: string,"grade"?: number | null,"grade_id"?: string | null,"homeroom_teacher_id"?: string | null,"id"?: string,"name"?: string,"school_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "classes_academic_year_fk"
      columns: ["academic_year_id","school_id"]
isOneToOne: false
      referencedRelation: "academic_years"
      referencedColumns: ["id","school_id"]
    },{
      foreignKeyName: "classes_grade_fk"
      columns: ["grade_id","school_id"]
isOneToOne: false
      referencedRelation: "grades"
      referencedColumns: ["id","school_id"]
    },{
      foreignKeyName: "classes_homeroom_teacher_id_fkey"
      columns: ["homeroom_teacher_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "classes_school_id_fkey"
      columns: ["school_id"]
isOneToOne: false
      referencedRelation: "schools"
      referencedColumns: ["id"]
    }
                  ]
                },"demo_requests": {
                  Row: {
                    "closed_at": string | null,"consented_at": string,"created_at": string,"email": string,"full_name": string,"id": string,"internal_note": string | null,"ip_hash": string,"learner_band": Database["public"]['Enums']["learner_band"],"message": string | null,"phone": string | null,"role": string,"school_name": string,"status": Database["public"]['Enums']["demo_request_status"],"updated_at": string
                  }
                  Insert: {
                    "closed_at"?: string | null,"consented_at": string,"created_at"?: string,"email": string,"full_name": string,"id"?: string,"internal_note"?: string | null,"ip_hash": string,"learner_band": Database["public"]['Enums']["learner_band"],"message"?: string | null,"phone"?: string | null,"role": string,"school_name": string,"status"?: Database["public"]['Enums']["demo_request_status"],"updated_at"?: string
                  }
                  Update: {
                    "closed_at"?: string | null,"consented_at"?: string,"created_at"?: string,"email"?: string,"full_name"?: string,"id"?: string,"internal_note"?: string | null,"ip_hash"?: string,"learner_band"?: Database["public"]['Enums']["learner_band"],"message"?: string | null,"phone"?: string | null,"role"?: string,"school_name"?: string,"status"?: Database["public"]['Enums']["demo_request_status"],"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"grade_head_assignments": {
                  Row: {
                    "academic_year_id": string,"created_at": string,"grade_id": string,"id": string,"profile_id": string,"school_id": string
                  }
                  Insert: {
                    "academic_year_id": string,"created_at"?: string,"grade_id": string,"id"?: string,"profile_id": string,"school_id": string
                  }
                  Update: {
                    "academic_year_id"?: string,"created_at"?: string,"grade_id"?: string,"id"?: string,"profile_id"?: string,"school_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "grade_head_assignments_academic_year_id_school_id_fkey"
      columns: ["academic_year_id","school_id"]
isOneToOne: false
      referencedRelation: "academic_years"
      referencedColumns: ["id","school_id"]
    },{
      foreignKeyName: "grade_head_assignments_grade_id_school_id_fkey"
      columns: ["grade_id","school_id"]
isOneToOne: false
      referencedRelation: "grades"
      referencedColumns: ["id","school_id"]
    },{
      foreignKeyName: "grade_head_assignments_profile_id_fkey"
      columns: ["profile_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "grade_head_assignments_school_id_fkey"
      columns: ["school_id"]
isOneToOne: false
      referencedRelation: "schools"
      referencedColumns: ["id"]
    }
                  ]
                },"grade_heads": {
                  Row: {
                    "created_at": string,"grade": number,"profile_id": string,"school_id": string
                  }
                  Insert: {
                    "created_at"?: string,"grade": number,"profile_id": string,"school_id": string
                  }
                  Update: {
                    "created_at"?: string,"grade"?: number,"profile_id"?: string,"school_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "grade_heads_profile_id_fkey"
      columns: ["profile_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "grade_heads_school_id_fkey"
      columns: ["school_id"]
isOneToOne: false
      referencedRelation: "schools"
      referencedColumns: ["id"]
    }
                  ]
                },"grade_subjects": {
                  Row: {
                    "created_at": string,"grade_id": string,"school_id": string,"subject_id": string
                  }
                  Insert: {
                    "created_at"?: string,"grade_id": string,"school_id": string,"subject_id": string
                  }
                  Update: {
                    "created_at"?: string,"grade_id"?: string,"school_id"?: string,"subject_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "grade_subjects_grade_id_school_id_fkey"
      columns: ["grade_id","school_id"]
isOneToOne: false
      referencedRelation: "grades"
      referencedColumns: ["id","school_id"]
    },{
      foreignKeyName: "grade_subjects_school_id_fkey"
      columns: ["school_id"]
isOneToOne: false
      referencedRelation: "schools"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "grade_subjects_subject_id_fkey"
      columns: ["subject_id"]
isOneToOne: false
      referencedRelation: "subjects"
      referencedColumns: ["id"]
    }
                  ]
                },"grades": {
                  Row: {
                    "code": string,"created_at": string,"id": string,"is_active": boolean,"label": string,"ordinal": number,"phase_id": string,"school_id": string,"school_phase_id": string | null
                  }
                  Insert: {
                    "code": string,"created_at"?: string,"id"?: string,"is_active"?: boolean,"label": string,"ordinal": number,"phase_id": string,"school_id": string,"school_phase_id"?: string | null
                  }
                  Update: {
                    "code"?: string,"created_at"?: string,"id"?: string,"is_active"?: boolean,"label"?: string,"ordinal"?: number,"phase_id"?: string,"school_id"?: string,"school_phase_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "grades_phase_id_fkey"
      columns: ["phase_id"]
isOneToOne: false
      referencedRelation: "phases"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "grades_school_id_fkey"
      columns: ["school_id"]
isOneToOne: false
      referencedRelation: "schools"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "grades_school_phase_id_fkey"
      columns: ["school_phase_id"]
isOneToOne: false
      referencedRelation: "school_phases"
      referencedColumns: ["id"]
    }
                  ]
                },"guardianships": {
                  Row: {
                    "created_at": string,"parent_id": string,"relationship": string | null,"student_id": string
                  }
                  Insert: {
                    "created_at"?: string,"parent_id": string,"relationship"?: string | null,"student_id": string
                  }
                  Update: {
                    "created_at"?: string,"parent_id"?: string,"relationship"?: string | null,"student_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "guardianships_parent_id_fkey"
      columns: ["parent_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "guardianships_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "students"
      referencedColumns: ["id"]
    }
                  ]
                },"hod_assignments": {
                  Row: {
                    "academic_year_id": string,"created_at": string,"id": string,"phase_id": string | null,"profile_id": string,"school_id": string,"subject_id": string | null
                  }
                  Insert: {
                    "academic_year_id": string,"created_at"?: string,"id"?: string,"phase_id"?: string | null,"profile_id": string,"school_id": string,"subject_id"?: string | null
                  }
                  Update: {
                    "academic_year_id"?: string,"created_at"?: string,"id"?: string,"phase_id"?: string | null,"profile_id"?: string,"school_id"?: string,"subject_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "hod_assignments_academic_year_id_school_id_fkey"
      columns: ["academic_year_id","school_id"]
isOneToOne: false
      referencedRelation: "academic_years"
      referencedColumns: ["id","school_id"]
    },{
      foreignKeyName: "hod_assignments_phase_id_fkey"
      columns: ["phase_id"]
isOneToOne: false
      referencedRelation: "phases"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "hod_assignments_profile_id_fkey"
      columns: ["profile_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "hod_assignments_school_id_fkey"
      columns: ["school_id"]
isOneToOne: false
      referencedRelation: "schools"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "hod_assignments_subject_id_fkey"
      columns: ["subject_id"]
isOneToOne: false
      referencedRelation: "subjects"
      referencedColumns: ["id"]
    }
                  ]
                },"incident_notifications": {
                  Row: {
                    "created_at": string,"error": string | null,"guardian_id": string,"id": string,"incident_id": string,"school_id": string,"sent_at": string | null,"status": Database["public"]['Enums']["notification_status"]
                  }
                  Insert: {
                    "created_at"?: string,"error"?: string | null,"guardian_id": string,"id"?: string,"incident_id": string,"school_id": string,"sent_at"?: string | null,"status"?: Database["public"]['Enums']["notification_status"]
                  }
                  Update: {
                    "created_at"?: string,"error"?: string | null,"guardian_id"?: string,"id"?: string,"incident_id"?: string,"school_id"?: string,"sent_at"?: string | null,"status"?: Database["public"]['Enums']["notification_status"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "incident_notifications_guardian_id_fkey"
      columns: ["guardian_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "incident_notifications_incident_id_fkey"
      columns: ["incident_id"]
isOneToOne: false
      referencedRelation: "incidents"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "incident_notifications_incident_id_fkey"
      columns: ["incident_id"]
isOneToOne: false
      referencedRelation: "parent_incidents"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "incident_notifications_school_id_fkey"
      columns: ["school_id"]
isOneToOne: false
      referencedRelation: "schools"
      referencedColumns: ["id"]
    }
                  ]
                },"incident_reads": {
                  Row: {
                    "incident_id": string,"parent_id": string,"read_at": string
                  }
                  Insert: {
                    "incident_id": string,"parent_id": string,"read_at"?: string
                  }
                  Update: {
                    "incident_id"?: string,"parent_id"?: string,"read_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "incident_reads_incident_id_fkey"
      columns: ["incident_id"]
isOneToOne: false
      referencedRelation: "incidents"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "incident_reads_incident_id_fkey"
      columns: ["incident_id"]
isOneToOne: false
      referencedRelation: "parent_incidents"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "incident_reads_parent_id_fkey"
      columns: ["parent_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"incidents": {
                  Row: {
                    "created_at": string,"description": string,"id": string,"observation_type_id": string | null,"occurred_at": string,"parent_summary": string | null,"reported_by": string,"review_note": string | null,"reviewed_at": string | null,"reviewed_by": string | null,"school_id": string,"severity": Database["public"]['Enums']["incident_severity"],"status": Database["public"]['Enums']["incident_status"],"student_id": string,"title": string,"type": Database["public"]['Enums']["incident_type"],"updated_at": string
                  }
                  Insert: {
                    "created_at"?: string,"description": string,"id"?: string,"observation_type_id"?: string | null,"occurred_at": string,"parent_summary"?: string | null,"reported_by": string,"review_note"?: string | null,"reviewed_at"?: string | null,"reviewed_by"?: string | null,"school_id": string,"severity": Database["public"]['Enums']["incident_severity"],"status"?: Database["public"]['Enums']["incident_status"],"student_id": string,"title": string,"type": Database["public"]['Enums']["incident_type"],"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"description"?: string,"id"?: string,"observation_type_id"?: string | null,"occurred_at"?: string,"parent_summary"?: string | null,"reported_by"?: string,"review_note"?: string | null,"reviewed_at"?: string | null,"reviewed_by"?: string | null,"school_id"?: string,"severity"?: Database["public"]['Enums']["incident_severity"],"status"?: Database["public"]['Enums']["incident_status"],"student_id"?: string,"title"?: string,"type"?: Database["public"]['Enums']["incident_type"],"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "incidents_observation_type_id_fkey"
      columns: ["observation_type_id"]
isOneToOne: false
      referencedRelation: "observation_types"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "incidents_reported_by_fkey"
      columns: ["reported_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "incidents_reviewed_by_fkey"
      columns: ["reviewed_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "incidents_school_id_fkey"
      columns: ["school_id"]
isOneToOne: false
      referencedRelation: "schools"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "incidents_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "students"
      referencedColumns: ["id"]
    }
                  ]
                },"link_code_attempts": {
                  Row: {
                    "attempted_at": string,"id": number,"ip_hash": string,"succeeded": boolean
                  }
                  Insert: {
                    "attempted_at"?: string,"id"?: number,"ip_hash": string,"succeeded"?: boolean
                  }
                  Update: {
                    "attempted_at"?: string,"id"?: number,"ip_hash"?: string,"succeeded"?: boolean
                  }
                  Relationships: [
                    
                  ]
                },"observation_types": {
                  Row: {
                    "active": boolean,"category": Database["public"]['Enums']["incident_type"],"created_at": string,"id": string,"label": string,"phase_id": string | null,"position": number,"school_id": string
                  }
                  Insert: {
                    "active"?: boolean,"category": Database["public"]['Enums']["incident_type"],"created_at"?: string,"id"?: string,"label": string,"phase_id"?: string | null,"position"?: number,"school_id": string
                  }
                  Update: {
                    "active"?: boolean,"category"?: Database["public"]['Enums']["incident_type"],"created_at"?: string,"id"?: string,"label"?: string,"phase_id"?: string | null,"position"?: number,"school_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "observation_types_phase_id_fkey"
      columns: ["phase_id"]
isOneToOne: false
      referencedRelation: "school_phases"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "observation_types_school_id_fkey"
      columns: ["school_id"]
isOneToOne: false
      referencedRelation: "schools"
      referencedColumns: ["id"]
    }
                  ]
                },"phases": {
                  Row: {
                    "code": string,"id": string,"max_ordinal": number,"min_ordinal": number,"name": string,"sort_order": number
                  }
                  Insert: {
                    "code": string,"id"?: string,"max_ordinal": number,"min_ordinal": number,"name": string,"sort_order": number
                  }
                  Update: {
                    "code"?: string,"id"?: string,"max_ordinal"?: number,"min_ordinal"?: number,"name"?: string,"sort_order"?: number
                  }
                  Relationships: [
                    
                  ]
                },"profiles": {
                  Row: {
                    "created_at": string,"email": string,"email_alerts": boolean,"full_name": string,"id": string,"role": Database["public"]['Enums']["user_role"],"school_id": string | null,"status": Database["public"]['Enums']["profile_status"]
                  }
                  Insert: {
                    "created_at"?: string,"email": string,"email_alerts"?: boolean,"full_name": string,"id": string,"role": Database["public"]['Enums']["user_role"],"school_id"?: string | null,"status"?: Database["public"]['Enums']["profile_status"]
                  }
                  Update: {
                    "created_at"?: string,"email"?: string,"email_alerts"?: boolean,"full_name"?: string,"id"?: string,"role"?: Database["public"]['Enums']["user_role"],"school_id"?: string | null,"status"?: Database["public"]['Enums']["profile_status"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "profiles_school_id_fkey"
      columns: ["school_id"]
isOneToOne: false
      referencedRelation: "schools"
      referencedColumns: ["id"]
    }
                  ]
                },"school_phases": {
                  Row: {
                    "created_at": string,"id": string,"max_grade": number,"min_grade": number,"name": string,"parent_wording_guidance": string,"phase_id": string | null,"school_id": string
                  }
                  Insert: {
                    "created_at"?: string,"id"?: string,"max_grade": number,"min_grade": number,"name": string,"parent_wording_guidance"?: string,"phase_id"?: string | null,"school_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"max_grade"?: number,"min_grade"?: number,"name"?: string,"parent_wording_guidance"?: string,"phase_id"?: string | null,"school_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "school_phases_phase_id_fkey"
      columns: ["phase_id"]
isOneToOne: false
      referencedRelation: "phases"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "school_phases_school_id_fkey"
      columns: ["school_id"]
isOneToOne: false
      referencedRelation: "schools"
      referencedColumns: ["id"]
    }
                  ]
                },"schools": {
                  Row: {
                    "created_at": string,"id": string,"link_code_prefix": string,"name": string,"parent_absence_alerts": boolean,"parent_email_alerts": boolean,"slug": string
                  }
                  Insert: {
                    "created_at"?: string,"id"?: string,"link_code_prefix": string,"name": string,"parent_absence_alerts"?: boolean,"parent_email_alerts"?: boolean,"slug": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"link_code_prefix"?: string,"name"?: string,"parent_absence_alerts"?: boolean,"parent_email_alerts"?: boolean,"slug"?: string
                  }
                  Relationships: [
                    
                  ]
                },"staff_notifications": {
                  Row: {
                    "created_at": string,"error": string | null,"id": string,"incident_id": string,"kind": Database["public"]['Enums']["staff_notification_kind"],"recipient_id": string,"school_id": string,"status": Database["public"]['Enums']["notification_status"]
                  }
                  Insert: {
                    "created_at"?: string,"error"?: string | null,"id"?: string,"incident_id": string,"kind": Database["public"]['Enums']["staff_notification_kind"],"recipient_id": string,"school_id": string,"status"?: Database["public"]['Enums']["notification_status"]
                  }
                  Update: {
                    "created_at"?: string,"error"?: string | null,"id"?: string,"incident_id"?: string,"kind"?: Database["public"]['Enums']["staff_notification_kind"],"recipient_id"?: string,"school_id"?: string,"status"?: Database["public"]['Enums']["notification_status"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "staff_notifications_incident_id_fkey"
      columns: ["incident_id"]
isOneToOne: false
      referencedRelation: "incidents"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "staff_notifications_incident_id_fkey"
      columns: ["incident_id"]
isOneToOne: false
      referencedRelation: "parent_incidents"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "staff_notifications_recipient_id_fkey"
      columns: ["recipient_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "staff_notifications_school_id_fkey"
      columns: ["school_id"]
isOneToOne: false
      referencedRelation: "schools"
      referencedColumns: ["id"]
    }
                  ]
                },"student_contacts": {
                  Row: {
                    "alt_phone": string | null,"created_at": string,"email": string | null,"id": string,"is_emergency": boolean,"name": string,"notes": string,"phone": string,"priority": number,"relationship": string,"school_id": string,"student_id": string,"updated_at": string,"updated_by": string | null
                  }
                  Insert: {
                    "alt_phone"?: string | null,"created_at"?: string,"email"?: string | null,"id"?: string,"is_emergency"?: boolean,"name": string,"notes"?: string,"phone": string,"priority"?: number,"relationship": string,"school_id": string,"student_id": string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "alt_phone"?: string | null,"created_at"?: string,"email"?: string | null,"id"?: string,"is_emergency"?: boolean,"name"?: string,"notes"?: string,"phone"?: string,"priority"?: number,"relationship"?: string,"school_id"?: string,"student_id"?: string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "student_contacts_school_id_fkey"
      columns: ["school_id"]
isOneToOne: false
      referencedRelation: "schools"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "student_contacts_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "students"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "student_contacts_updated_by_fkey"
      columns: ["updated_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"student_enrolments": {
                  Row: {
                    "academic_year_id": string,"class_id": string,"created_at": string,"ended_on": string | null,"id": string,"school_id": string,"started_on": string,"status": Database["public"]['Enums']["enrolment_status"],"student_id": string
                  }
                  Insert: {
                    "academic_year_id": string,"class_id": string,"created_at"?: string,"ended_on"?: string | null,"id"?: string,"school_id": string,"started_on"?: string,"status"?: Database["public"]['Enums']["enrolment_status"],"student_id": string
                  }
                  Update: {
                    "academic_year_id"?: string,"class_id"?: string,"created_at"?: string,"ended_on"?: string | null,"id"?: string,"school_id"?: string,"started_on"?: string,"status"?: Database["public"]['Enums']["enrolment_status"],"student_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "student_enrolments_academic_year_id_school_id_fkey"
      columns: ["academic_year_id","school_id"]
isOneToOne: false
      referencedRelation: "academic_years"
      referencedColumns: ["id","school_id"]
    },{
      foreignKeyName: "student_enrolments_class_id_school_id_fkey"
      columns: ["class_id","school_id"]
isOneToOne: false
      referencedRelation: "classes"
      referencedColumns: ["id","school_id"]
    },{
      foreignKeyName: "student_enrolments_school_id_fkey"
      columns: ["school_id"]
isOneToOne: false
      referencedRelation: "schools"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "student_enrolments_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "students"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "student_enrolments_student_id_school_id_fkey"
      columns: ["student_id","school_id"]
isOneToOne: false
      referencedRelation: "students"
      referencedColumns: ["id","school_id"]
    }
                  ]
                },"student_link_codes": {
                  Row: {
                    "code_hash": string,"code_last4": string | null,"created_at": string,"created_by": string | null,"id": string,"revoked_at": string | null,"student_id": string
                  }
                  Insert: {
                    "code_hash": string,"code_last4"?: string | null,"created_at"?: string,"created_by"?: string | null,"id"?: string,"revoked_at"?: string | null,"student_id": string
                  }
                  Update: {
                    "code_hash"?: string,"code_last4"?: string | null,"created_at"?: string,"created_by"?: string | null,"id"?: string,"revoked_at"?: string | null,"student_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "student_link_codes_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "student_link_codes_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "students"
      referencedColumns: ["id"]
    }
                  ]
                },"student_medical": {
                  Row: {
                    "allergies": string,"conditions": string,"doctor_name": string,"doctor_phone": string,"medication": string,"notes": string,"school_id": string,"student_id": string,"updated_at": string,"updated_by": string | null
                  }
                  Insert: {
                    "allergies"?: string,"conditions"?: string,"doctor_name"?: string,"doctor_phone"?: string,"medication"?: string,"notes"?: string,"school_id": string,"student_id": string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "allergies"?: string,"conditions"?: string,"doctor_name"?: string,"doctor_phone"?: string,"medication"?: string,"notes"?: string,"school_id"?: string,"student_id"?: string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "student_medical_school_id_fkey"
      columns: ["school_id"]
isOneToOne: false
      referencedRelation: "schools"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "student_medical_student_id_fkey"
      columns: ["student_id"]
isOneToOne: true
      referencedRelation: "students"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "student_medical_updated_by_fkey"
      columns: ["updated_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"students": {
                  Row: {
                    "admission_number": string,"class_id": string | null,"created_at": string,"date_of_birth": string | null,"first_name": string,"id": string,"last_name": string,"school_id": string,"search_text": string | null,"status": Database["public"]['Enums']["student_status"]
                  }
                  Insert: {
                    "admission_number": string,"class_id"?: string | null,"created_at"?: string,"date_of_birth"?: string | null,"first_name": string,"id"?: string,"last_name": string,"school_id": string,"search_text"?: never,"status"?: Database["public"]['Enums']["student_status"]
                  }
                  Update: {
                    "admission_number"?: string,"class_id"?: string | null,"created_at"?: string,"date_of_birth"?: string | null,"first_name"?: string,"id"?: string,"last_name"?: string,"school_id"?: string,"search_text"?: never,"status"?: Database["public"]['Enums']["student_status"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "students_class_id_fkey"
      columns: ["class_id"]
isOneToOne: false
      referencedRelation: "classes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "students_school_id_fkey"
      columns: ["school_id"]
isOneToOne: false
      referencedRelation: "schools"
      referencedColumns: ["id"]
    }
                  ]
                },"subjects": {
                  Row: {
                    "code": string,"created_at": string,"id": string,"is_active": boolean,"is_caps": boolean,"name": string,"phase_id": string,"school_id": string | null
                  }
                  Insert: {
                    "code": string,"created_at"?: string,"id"?: string,"is_active"?: boolean,"is_caps"?: boolean,"name": string,"phase_id": string,"school_id"?: string | null
                  }
                  Update: {
                    "code"?: string,"created_at"?: string,"id"?: string,"is_active"?: boolean,"is_caps"?: boolean,"name"?: string,"phase_id"?: string,"school_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "subjects_phase_id_fkey"
      columns: ["phase_id"]
isOneToOne: false
      referencedRelation: "phases"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "subjects_school_id_fkey"
      columns: ["school_id"]
isOneToOne: false
      referencedRelation: "schools"
      referencedColumns: ["id"]
    }
                  ]
                },"teaching_assignments": {
                  Row: {
                    "academic_year_id": string,"class_id": string,"created_at": string,"id": string,"is_homeroom": boolean,"school_id": string,"subject_id": string | null,"teacher_id": string
                  }
                  Insert: {
                    "academic_year_id": string,"class_id": string,"created_at"?: string,"id"?: string,"is_homeroom"?: boolean,"school_id": string,"subject_id"?: string | null,"teacher_id": string
                  }
                  Update: {
                    "academic_year_id"?: string,"class_id"?: string,"created_at"?: string,"id"?: string,"is_homeroom"?: boolean,"school_id"?: string,"subject_id"?: string | null,"teacher_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "teaching_assignments_academic_year_id_school_id_fkey"
      columns: ["academic_year_id","school_id"]
isOneToOne: false
      referencedRelation: "academic_years"
      referencedColumns: ["id","school_id"]
    },{
      foreignKeyName: "teaching_assignments_class_id_school_id_fkey"
      columns: ["class_id","school_id"]
isOneToOne: false
      referencedRelation: "classes"
      referencedColumns: ["id","school_id"]
    },{
      foreignKeyName: "teaching_assignments_school_id_fkey"
      columns: ["school_id"]
isOneToOne: false
      referencedRelation: "schools"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "teaching_assignments_subject_id_fkey"
      columns: ["subject_id"]
isOneToOne: false
      referencedRelation: "subjects"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "teaching_assignments_teacher_id_fkey"
      columns: ["teacher_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            "parent_incidents": {
                  Row: {
                    "id": string | null,"occurred_at": string | null,"parent_summary": string | null,"reviewed_at": string | null,"student_id": string | null,"title": string | null,"type": Database["public"]['Enums']["incident_type"] | null
                  }
                  Insert: {
                           "id"?: string | null,"occurred_at"?: string | null,"parent_summary"?: string | null,"reviewed_at"?: string | null,"student_id"?: string | null,"title"?: string | null,"type"?: Database["public"]['Enums']["incident_type"] | null
                         }
                        Update: {
                           "id"?: string | null,"occurred_at"?: string | null,"parent_summary"?: string | null,"reviewed_at"?: string | null,"student_id"?: string | null,"title"?: string | null,"type"?: Database["public"]['Enums']["incident_type"] | null
                         }
                        Relationships: [
                    {
      foreignKeyName: "incidents_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "students"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Functions: {
            "absence_alert_candidates":
{ Args: { "p_class": string,"p_date": string,"p_students": (string)[] }; Returns: {
              "attendance_status": Database["public"]['Enums']["attendance_status"],"email": string,"email_alerts": boolean,"email_confirmed": boolean,"guardian_id": string,"profile_status": Database["public"]['Enums']["profile_status"],"school_alerts": boolean,"school_name": string,"student_first_name": string,"student_id": string
            }[]
                           },
"admin_of_announcement":
{ Args: { "p_announcement": string }; Returns: boolean
                           },
"admin_of_incident":
{ Args: { "p_incident": string }; Returns: boolean
                           },
"announcement_email_candidates":
{ Args: { "p_announcement": string }; Returns: {
              "email": string,"email_alerts": boolean,"email_confirmed": boolean,"guardian_id": string,"profile_status": Database["public"]['Enums']["profile_status"],"school_alerts": boolean,"school_name": string,"title": string
            }[]
                           },
"announcement_email_eligible":
{ Args: { "p_announcement": string }; Returns: {
              "email": string,"guardian_id": string
            }[]
                           },
"announcement_email_summary":
{ Args: { "p_announcements": (string)[] }; Returns: {
              "announcement_id": string,"sending": boolean,"sent": number,"total": number
            }[]
                           },
"announcement_emails_sending":
{ Args: { "p_announcement": string }; Returns: boolean
                           },
"announcement_seen_counts":
{ Args: { "p_announcements": (string)[] }; Returns: {
              "announcement_id": string,"parents": number
            }[]
                           },
"assert_link_code_admin":
{ Args: { "p_student": string }; Returns: string
                           },
"attachment_path_deletable":
{ Args: { "p_path": string }; Returns: boolean
                           },
"attachment_path_registered":
{ Args: { "p_path": string }; Returns: boolean
                           },
"attachment_upload_allowed":
{ Args: { "p_path": string }; Returns: boolean
                           },
"audit_attendance_export":
{ Args: { "filters": Json,"rows": number }; Returns: undefined
                           },
"audit_incident_export":
{ Args: { "filters": Json,"rows": number }; Returns: undefined
                           },
"auth_role":
{ Args: Record<PropertyKey, never>; Returns: Database["public"]['Enums']["user_role"]
                           },
"auth_school":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"can_view_class":
{ Args: { "p_class": string }; Returns: boolean
                           },
"can_view_student":
{ Args: { "p_student": string }; Returns: boolean
                           },
"caps_phase_for_ordinal":
{ Args: { "p_ordinal": number }; Returns: string
                           },
"claim_announcement_emails":
{ Args: { "p_announcement": string,"p_limit": number }; Returns: {
              "email": string,"guardian_id": string
            }[]
                           },
"claim_attempt":
{ Args: { "p_buckets": (string)[],"p_max": (number)[],"p_window_seconds": number }; Returns: (number)[]
                           },
"claim_incident_notifications":
{ Args: { "p_guardians": (string)[],"p_incident": string }; Returns: string[]
                           },
"class_homeroom_name":
{ Args: { "p_class": string }; Returns: string
                           },
"current_academic_year":
{ Args: { "p_school": string }; Returns: string
                           },
"ensure_academic_year":
{ Args: { "p_label": string,"p_school": string }; Returns: string
                           },
"generate_link_code":
{ Args: { "p_student": string }; Returns: string
                           },
"guards_active_student":
{ Args: { "p_student": string }; Returns: boolean
                           },
"guards_student":
{ Args: { "p_student": string }; Returns: boolean
                           },
"heads_class":
{ Args: { "p_class": string }; Returns: boolean
                           },
"heads_grade":
{ Args: { "p_grade": number }; Returns: boolean
                           },
"heads_student":
{ Args: { "p_student": string }; Returns: boolean
                           },
"import_students":
{ Args: { "payload": Json }; Returns: Json
                           },
"incident_alert_candidates":
{ Args: { "p_incident": string }; Returns: {
              "already_notified": boolean,"email": string,"email_alerts": boolean,"email_confirmed": boolean,"guardian_id": string,"incident_status": Database["public"]['Enums']["incident_status"],"profile_status": Database["public"]['Enums']["profile_status"],"school_alerts": boolean,"school_name": string,"student_first_name": string,"student_id": string
            }[]
                           },
"incident_read_summary":
{ Args: { "p_incident": string }; Returns: {
              "full_name": string,"parent_id": string,"read_at": string
            }[]
                           },
"is_grade_head":
{ Args: { "p_grade_id": string }; Returns: boolean
                           },
"is_hod_of_class":
{ Args: { "p_class": string }; Returns: boolean
                           },
"is_privileged_session":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"link_code_hash":
{ Args: { "p_normalized": string }; Returns: string
                           },
"link_code_match":
{ Args: { "p_code": string,"p_ip_hash": string }; Returns: Record<string, unknown>
                           },
"link_code_status":
{ Args: { "p_student": string }; Returns: {
              "created_at": string,"last4": string
            }[]
                           },
"list_school_grades":
{ Args: { "p_active_only"?: boolean }; Returns: {
              "code": string,"id": string,"is_active": boolean,"label": string,"ordinal": number,"phase_id": string,"school_id": string
            }[]
                           },
"manages_attachments_of":
{ Args: { "p_announcement": string,"p_incident": string }; Returns: boolean
                           },
"mark_announcements_read":
{ Args: { "p_announcements": (string)[] }; Returns: number
                           },
"mark_incidents_read":
{ Args: { "p_incidents": (string)[] }; Returns: number
                           },
"normalize_link_code":
{ Args: { "code": string }; Returns: string
                           },
"parent_reads_announcement":
{ Args: { "p_audience": Database["public"]['Enums']["announcement_audience"],"p_class": string,"p_grade": number,"p_school": string }; Returns: boolean
                           },
"parent_reads_incident":
{ Args: { "p_incident": string }; Returns: boolean
                           },
"purge_auth_attempts":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"purge_demo_requests":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"purge_link_code_attempts":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"queue_announcement_emails":
{ Args: { "p_announcement": string }; Returns: number
                           },
"reads_announcement":
{ Args: { "p_announcement": string }; Returns: boolean
                           },
"record_staff_notifications":
{ Args: { "p_incident": string,"p_kind": Database["public"]['Enums']["staff_notification_kind"],"p_recipients": (string)[] }; Returns: {
              "id": string,"recipient_id": string
            }[]
                           },
"redeem_link_code":
{ Args: { "p_code": string,"p_ip_hash": string,"p_parent": string }; Returns: string
                           },
"release_attempt":
{ Args: { "p_ids": (number)[] }; Returns: undefined
                           },
"retry_announcement_emails":
{ Args: { "p_announcement": string }; Returns: number
                           },
"revoke_link_code":
{ Args: { "p_student": string }; Returns: undefined
                           },
"rollover_year":
{ Args: { "payload": Json }; Returns: Json
                           },
"save_register":
{ Args: { "p_class": string,"p_date": string,"p_rows": Json }; Returns: (string)[]
                           },
"seed_school_grade_defaults":
{ Args: { "p_school": string }; Returns: undefined
                           },
"seed_school_grade_foundation":
{ Args: { "p_school": string }; Returns: undefined
                           },
"seed_school_grade_subjects":
{ Args: { "p_school": string }; Returns: undefined
                           },
"seed_school_grades":
{ Args: { "p_school": string }; Returns: undefined
                           },
"staff_alert_candidates":
{ Args: { "p_incident": string,"p_kind": Database["public"]['Enums']["staff_notification_kind"] }; Returns: {
              "email": string,"email_alerts": boolean,"email_confirmed": boolean,"full_name": string,"incident_status": Database["public"]['Enums']["incident_status"],"profile_status": Database["public"]['Enums']["profile_status"],"recipient_id": string,"school_name": string,"student_first_name": string,"teacher_name": string
            }[]
                           },
"staff_of_school":
{ Args: { "p_profile": string,"p_school": string }; Returns: boolean
                           },
"staff_reads_student_care":
{ Args: { "p_student": string }; Returns: boolean
                           },
"submit_demo_request":
{ Args: { "p_email": string,"p_full_name": string,"p_ip_hash": string,"p_learner_band": Database["public"]['Enums']["learner_band"],"p_message": string,"p_phone": string,"p_role": string,"p_school_name": string }; Returns: string
                           },
"teacher_class_ids":
{ Args: Record<PropertyKey, never>; Returns: string[]
                           },
"teacher_reads_announcement":
{ Args: { "p_audience": Database["public"]['Enums']["announcement_audience"],"p_class": string,"p_grade": number,"p_school": string }; Returns: boolean
                           },
"teaches_class":
{ Args: { "p_class": string }; Returns: boolean
                           },
"teaches_student":
{ Args: { "p_student": string }; Returns: boolean
                           },
"update_school_phases":
{ Args: { "payload": Json }; Returns: undefined
                           },
"user_scope":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"verify_link_code":
{ Args: { "p_code": string,"p_ip_hash": string }; Returns: string
                           },
"year_is_current":
{ Args: { "p_school": string,"p_year": string }; Returns: boolean
                           }
          }
          Enums: {
            "announcement_audience": "school"|"grade"|"class","attendance_status": "present"|"absent"|"late"|"excused","demo_request_status": "new"|"contacted"|"closed","enrolment_status": "enrolled"|"transferred"|"promoted"|"withdrawn"|"completed","incident_severity": "low"|"medium"|"high","incident_status": "draft"|"submitted"|"approved"|"rejected"|"withdrawn","incident_type": "behavioural"|"academic"|"health"|"positive"|"other","learner_band": "under_200"|"200_500"|"500_1000"|"over_1000","notification_status": "pending"|"sent"|"failed","profile_status": "invited"|"active"|"deactivated","staff_notification_kind": "submitted"|"changes_requested"|"approved","student_status": "active"|"withdrawn","user_role": "super_admin"|"admin"|"teacher"|"parent"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            "announcement_audience": ["school", "grade", "class"],"attendance_status": ["present", "absent", "late", "excused"],"demo_request_status": ["new", "contacted", "closed"],"enrolment_status": ["enrolled", "transferred", "promoted", "withdrawn", "completed"],"incident_severity": ["low", "medium", "high"],"incident_status": ["draft", "submitted", "approved", "rejected", "withdrawn"],"incident_type": ["behavioural", "academic", "health", "positive", "other"],"learner_band": ["under_200", "200_500", "500_1000", "over_1000"],"notification_status": ["pending", "sent", "failed"],"profile_status": ["invited", "active", "deactivated"],"staff_notification_kind": ["submitted", "changes_requested", "approved"],"student_status": ["active", "withdrawn"],"user_role": ["super_admin", "admin", "teacher", "parent"]
          }
        }
} as const
