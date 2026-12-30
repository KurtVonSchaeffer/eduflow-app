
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
            "announcement_emails": {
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
                },"attachment_deletion_queue": {
                  Row: {
                    "created_at": string,"id": string,"last_error": string | null,"path": string,"removed_at": string | null,"school_id": string,"student_id": string
                  }
                  Insert: {
                    "created_at"?: string,"id"?: string,"last_error"?: string | null,"path": string,"removed_at"?: string | null,"school_id": string,"student_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"last_error"?: string | null,"path"?: string,"removed_at"?: string | null,"school_id"?: string,"student_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "attachment_deletion_queue_school_id_fkey"
      columns: ["school_id"]
isOneToOne: false
      referencedRelation: "schools"
      referencedColumns: ["id"]
    }
                  ]
                },"attachments": {
                  Row: {
                    "announcement_id": string | null,"created_at": string,"file_name": string,"id": string,"incident_id": string | null,"mime_type": string,"path": string,"school_id": string,"shared_with_parents": boolean,"size_bytes": number,"student_id": string | null,"uploaded_by": string | null
                  }
                  Insert: {
                    "announcement_id"?: string | null,"created_at"?: string,"file_name": string,"id"?: string,"incident_id"?: string | null,"mime_type": string,"path": string,"school_id": string,"shared_with_parents"?: boolean,"size_bytes": number,"student_id"?: string | null,"uploaded_by"?: string | null
                  }
                  Update: {
                    "announcement_id"?: string | null,"created_at"?: string,"file_name"?: string,"id"?: string,"incident_id"?: string | null,"mime_type"?: string,"path"?: string,"school_id"?: string,"shared_with_parents"?: boolean,"size_bytes"?: number,"student_id"?: string | null,"uploaded_by"?: string | null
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
      foreignKeyName: "attachments_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "students"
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
                    "academic_year": string | null,"archived_at": string | null,"created_at": string,"grade": number | null,"homeroom_teacher_id": string | null,"id": string,"name": string,"school_id": string
                  }
                  Insert: {
                    "academic_year"?: string | null,"archived_at"?: string | null,"created_at"?: string,"grade"?: number | null,"homeroom_teacher_id"?: string | null,"id"?: string,"name": string,"school_id": string
                  }
                  Update: {
                    "academic_year"?: string | null,"archived_at"?: string | null,"created_at"?: string,"grade"?: number | null,"homeroom_teacher_id"?: string | null,"id"?: string,"name"?: string,"school_id"?: string
                  }
                  Relationships: [
                    {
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
                },"data_subject_requests": {
                  Row: {
                    "completed_at": string | null,"completed_by": string | null,"created_at": string,"id": string,"kind": Database["public"]['Enums']["dsr_kind"],"note": string | null,"requested_by": string,"school_id": string,"status": Database["public"]['Enums']["dsr_status"],"student_id": string
                  }
                  Insert: {
                    "completed_at"?: string | null,"completed_by"?: string | null,"created_at"?: string,"id"?: string,"kind": Database["public"]['Enums']["dsr_kind"],"note"?: string | null,"requested_by": string,"school_id": string,"status"?: Database["public"]['Enums']["dsr_status"],"student_id": string
                  }
                  Update: {
                    "completed_at"?: string | null,"completed_by"?: string | null,"created_at"?: string,"id"?: string,"kind"?: Database["public"]['Enums']["dsr_kind"],"note"?: string | null,"requested_by"?: string,"school_id"?: string,"status"?: Database["public"]['Enums']["dsr_status"],"student_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "data_subject_requests_completed_by_fkey"
      columns: ["completed_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "data_subject_requests_requested_by_fkey"
      columns: ["requested_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "data_subject_requests_school_id_fkey"
      columns: ["school_id"]
isOneToOne: false
      referencedRelation: "schools"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "data_subject_requests_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "students"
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
                },"fee_arrangements": {
                  Row: { "created_at": string,"created_by": string | null,"id": string,"school_id": string,"student_id": string }
                  Insert: { "created_at"?: string,"created_by"?: string | null,"id"?: string,"school_id": string,"student_id": string }
                  Update: { "created_at"?: string,"created_by"?: string | null,"id"?: string,"school_id"?: string,"student_id"?: string }
                  Relationships: [{ foreignKeyName: "fee_arrangements_created_by_fkey"; columns: ["created_by"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] }, { foreignKeyName: "fee_arrangements_school_id_fkey"; columns: ["school_id"]; isOneToOne: false; referencedRelation: "schools"; referencedColumns: ["id"] }, { foreignKeyName: "fee_arrangements_student_id_fkey"; columns: ["student_id"]; isOneToOne: true; referencedRelation: "students"; referencedColumns: ["id"] }]
                },"fee_batches": {
                  Row: {
                    "amount_cents": number,"charged_to": string,"created_at": string,"created_by": string | null,"description": string,"due_date": string | null,"entry_date": string,"id": string,"item_id": string | null,"learners": number,"run_id": string | null,"school_id": string,"student_ids": string[]
                  }
                  Insert: {
                    "amount_cents": number,"charged_to": string,"created_at"?: string,"created_by"?: string | null,"description": string,"due_date"?: string | null,"entry_date": string,"id"?: string,"item_id"?: string | null,"learners": number,"run_id"?: string | null,"school_id": string,"student_ids": string[]
                  }
                  Update: {
                    "amount_cents"?: number,"charged_to"?: string,"created_at"?: string,"created_by"?: string | null,"description"?: string,"due_date"?: string | null,"entry_date"?: string,"id"?: string,"item_id"?: string | null,"learners"?: number,"run_id"?: string | null,"school_id"?: string,"student_ids"?: string[]
                  }
                  Relationships: [
                    {
      foreignKeyName: "fee_batches_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "fee_batches_school_id_fkey"
      columns: ["school_id"]
isOneToOne: false
      referencedRelation: "schools"
      referencedColumns: ["id"]
    }
                  ]
                },"fee_entries": {
                  Row: {
                    "amount_cents": number,"batch_id": string | null,"created_at": string,"created_by": string | null,"description": string,"due_date": string | null,"entry_date": string,"id": string,"school_id": string,"student_id": string
                  }
                  Insert: {
                    "amount_cents": number,"batch_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"description": string,"due_date"?: string | null,"entry_date": string,"id"?: string,"school_id": string,"student_id": string
                  }
                  Update: {
                    "amount_cents"?: number,"batch_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"description"?: string,"due_date"?: string | null,"entry_date"?: string,"id"?: string,"school_id"?: string,"student_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "fee_entries_batch_id_fkey"
      columns: ["batch_id"]
isOneToOne: false
      referencedRelation: "fee_batches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "fee_entries_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "fee_entries_school_id_fkey"
      columns: ["school_id"]
isOneToOne: false
      referencedRelation: "schools"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "fee_entries_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "students"
      referencedColumns: ["id"]
    }
                  ]
                },"fee_reminder_emails": {
                  Row: { "parent_id": string,"school_id": string,"sent_at": string }
                  Insert: { "parent_id": string,"school_id": string,"sent_at"?: string }
                  Update: { "parent_id"?: string,"school_id"?: string,"sent_at"?: string }
                  Relationships: [{ foreignKeyName: "fee_reminder_emails_parent_id_fkey"; columns: ["parent_id"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] }, { foreignKeyName: "fee_reminder_emails_school_id_fkey"; columns: ["school_id"]; isOneToOne: false; referencedRelation: "schools"; referencedColumns: ["id"] }]
                },"fee_reminders": {
                  Row: { "created_at": string,"created_by": string | null,"id": string,"parents": number,"school_id": string }
                  Insert: { "created_at"?: string,"created_by"?: string | null,"id"?: string,"parents": number,"school_id": string }
                  Update: { "created_at"?: string,"created_by"?: string | null,"id"?: string,"parents"?: number,"school_id"?: string }
                  Relationships: [{ foreignKeyName: "fee_reminders_created_by_fkey"; columns: ["created_by"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] }, { foreignKeyName: "fee_reminders_school_id_fkey"; columns: ["school_id"]; isOneToOne: false; referencedRelation: "schools"; referencedColumns: ["id"] }]
                },"fee_structure_items": {
                  Row: { "amount_cents": number,"created_at": string,"created_by": string | null,"description": string,"grade": number | null,"id": string,"in_parts": boolean,"school_id": string,"structure_id": string }
                  Insert: { "amount_cents": number,"created_at"?: string,"created_by"?: string | null,"description": string,"grade"?: number | null,"id"?: string,"in_parts": boolean,"school_id": string,"structure_id": string }
                  Update: { "amount_cents"?: number,"created_at"?: string,"created_by"?: string | null,"description"?: string,"grade"?: number | null,"id"?: string,"in_parts"?: boolean,"school_id"?: string,"structure_id"?: string }
                  Relationships: [{ foreignKeyName: "fee_structure_items_created_by_fkey"; columns: ["created_by"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] }, { foreignKeyName: "fee_structure_items_school_id_fkey"; columns: ["school_id"]; isOneToOne: false; referencedRelation: "schools"; referencedColumns: ["id"] }, { foreignKeyName: "fee_structure_items_structure_id_school_id_fkey"; columns: ["structure_id", "school_id"]; isOneToOne: false; referencedRelation: "fee_structures"; referencedColumns: ["id", "school_id"] }]
                },"fee_structures": {
                  Row: { "created_at": string,"created_by": string | null,"due_dates": string[],"id": string,"school_id": string,"year": number }
                  Insert: { "created_at"?: string,"created_by"?: string | null,"due_dates": string[],"id"?: string,"school_id": string,"year": number }
                  Update: { "created_at"?: string,"created_by"?: string | null,"due_dates"?: string[],"id"?: string,"school_id"?: string,"year"?: number }
                  Relationships: [{ foreignKeyName: "fee_structures_created_by_fkey"; columns: ["created_by"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] }, { foreignKeyName: "fee_structures_school_id_fkey"; columns: ["school_id"]; isOneToOne: false; referencedRelation: "schools"; referencedColumns: ["id"] }]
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
                },"guardianships": {
                  Row: {
                    "created_at": string,"parent_id": string,"privacy_accepted_at": string | null,"privacy_version": string | null,"relationship": string | null,"student_id": string
                  }
                  Insert: {
                    "created_at"?: string,"parent_id": string,"privacy_accepted_at"?: string | null,"privacy_version"?: string | null,"relationship"?: string | null,"student_id": string
                  }
                  Update: {
                    "created_at"?: string,"parent_id"?: string,"privacy_accepted_at"?: string | null,"privacy_version"?: string | null,"relationship"?: string | null,"student_id"?: string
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
                },"deletion_requests": {
                  Row: {
                    "created_at": string,"decided_at": string | null,"decided_by": string | null,"deleting_at": string | null,"id": string,"reason": string,"requested_by": string | null,"school_id": string,"status": string,"student_id": string | null
                  }
                  Insert: {
                    "created_at"?: string,"decided_at"?: string | null,"decided_by"?: string | null,"deleting_at"?: string | null,"id"?: string,"reason"?: string,"requested_by"?: string | null,"school_id": string,"status"?: string,"student_id"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"decided_at"?: string | null,"decided_by"?: string | null,"deleting_at"?: string | null,"id"?: string,"reason"?: string,"requested_by"?: string | null,"school_id"?: string,"status"?: string,"student_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "deletion_requests_decided_by_fkey"
      columns: ["decided_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "deletion_requests_requested_by_fkey"
      columns: ["requested_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "deletion_requests_school_id_fkey"
      columns: ["school_id"]
isOneToOne: false
      referencedRelation: "schools"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "deletion_requests_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "students"
      referencedColumns: ["id"]
    }
                  ]
                },"detentions": {
                  Row: {
                    "created_at": string,"created_by": string,"held_on": string,"id": string,"note": string,"outcome": string | null,"reason": string,"recorded_at": string | null,"recorded_by": string | null,"school_id": string,"student_id": string,"supervisor": string
                  }
                  Insert: {
                    "created_at"?: string,"created_by": string,"held_on": string,"id"?: string,"note"?: string,"outcome"?: string | null,"reason": string,"recorded_at"?: string | null,"recorded_by"?: string | null,"school_id": string,"student_id": string,"supervisor"?: string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string,"held_on"?: string,"id"?: string,"note"?: string,"outcome"?: string | null,"reason"?: string,"recorded_at"?: string | null,"recorded_by"?: string | null,"school_id"?: string,"student_id"?: string,"supervisor"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "detentions_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "detentions_recorded_by_fkey"
      columns: ["recorded_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "detentions_school_id_fkey"
      columns: ["school_id"]
isOneToOne: false
      referencedRelation: "schools"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "detentions_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "students"
      referencedColumns: ["id"]
    }
                  ]
                },"incident_versions": {
                  Row: {
                    "description": string,"id": string,"incident_id": string,"occurred_at": string,"school_id": string,"sent_back_at": string,"sent_back_by": string | null,"sent_back_note": string,"severity": Database["public"]['Enums']["incident_severity"],"student_id": string,"title": string,"type": Database["public"]['Enums']["incident_type"]
                  }
                  Insert: {
                    "description": string,"id"?: string,"incident_id": string,"occurred_at": string,"school_id": string,"sent_back_at"?: string,"sent_back_by"?: string | null,"sent_back_note": string,"severity": Database["public"]['Enums']["incident_severity"],"student_id": string,"title": string,"type": Database["public"]['Enums']["incident_type"]
                  }
                  Update: {
                    "description"?: string,"id"?: string,"incident_id"?: string,"occurred_at"?: string,"school_id"?: string,"sent_back_at"?: string,"sent_back_by"?: string | null,"sent_back_note"?: string,"severity"?: Database["public"]['Enums']["incident_severity"],"student_id"?: string,"title"?: string,"type"?: Database["public"]['Enums']["incident_type"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "incident_versions_incident_id_fkey"
      columns: ["incident_id"]
isOneToOne: false
      referencedRelation: "incidents"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "incident_versions_school_id_fkey"
      columns: ["school_id"]
isOneToOne: false
      referencedRelation: "schools"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "incident_versions_sent_back_by_fkey"
      columns: ["sent_back_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "incident_versions_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "students"
      referencedColumns: ["id"]
    }
                  ]
                },"learning_plans": {
                  Row: {
                    "created_at": string,"file_name": string,"grade": number,"id": string,"mime_type": string,"owner_id": string | null,"path": string,"school_id": string,"search_text": string | null,"shared": boolean,"size_bytes": number,"subject": string,"term": number | null,"title": string,"year": number
                  }
                  Insert: {
                    "created_at"?: string,"file_name": string,"grade": number,"id"?: string,"mime_type": string,"owner_id"?: string | null,"path": string,"school_id": string,"shared"?: boolean,"size_bytes": number,"subject": string,"term"?: number | null,"title": string,"year": number
                  }
                  Update: {
                    "created_at"?: string,"file_name"?: string,"grade"?: number,"id"?: string,"mime_type"?: string,"owner_id"?: string | null,"path"?: string,"school_id"?: string,"shared"?: boolean,"size_bytes"?: number,"subject"?: string,"term"?: number | null,"title"?: string,"year"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "learning_plans_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "learning_plans_school_id_fkey"
      columns: ["school_id"]
isOneToOne: false
      referencedRelation: "schools"
      referencedColumns: ["id"]
    }
                  ]
                },"absence_reports": {
                  Row: {
                    "created_at": string,"from_date": string,"id": string,"reason": string,"reported_by": string | null,"school_id": string,"student_id": string,"to_date": string
                  }
                  Insert: {
                    "created_at"?: string,"from_date": string,"id"?: string,"reason"?: string,"reported_by"?: string | null,"school_id": string,"student_id": string,"to_date": string
                  }
                  Update: {
                    "created_at"?: string,"from_date"?: string,"id"?: string,"reason"?: string,"reported_by"?: string | null,"school_id"?: string,"student_id"?: string,"to_date"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "absence_reports_reported_by_fkey"
      columns: ["reported_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "absence_reports_school_id_fkey"
      columns: ["school_id"]
isOneToOne: false
      referencedRelation: "schools"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "absence_reports_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "students"
      referencedColumns: ["id"]
    }
                  ]
                },"school_events": {
                  Row: {
                    "audience": Database["public"]['Enums']["announcement_audience"],"class_id": string | null,"created_at": string,"created_by": string | null,"details": string,"ends_on": string,"grade": number | null,"id": string,"school_id": string,"start_time": string | null,"starts_on": string,"title": string
                  }
                  Insert: {
                    "audience"?: Database["public"]['Enums']["announcement_audience"],"class_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"details"?: string,"ends_on": string,"grade"?: number | null,"id"?: string,"school_id": string,"start_time"?: string | null,"starts_on": string,"title": string
                  }
                  Update: {
                    "audience"?: Database["public"]['Enums']["announcement_audience"],"class_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"details"?: string,"ends_on"?: string,"grade"?: number | null,"id"?: string,"school_id"?: string,"start_time"?: string | null,"starts_on"?: string,"title"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "school_events_class_id_fkey"
      columns: ["class_id"]
isOneToOne: false
      referencedRelation: "classes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "school_events_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "school_events_school_id_fkey"
      columns: ["school_id"]
isOneToOne: false
      referencedRelation: "schools"
      referencedColumns: ["id"]
    }
                  ]
                },"fundraisers": {
                  Row: {
                    "created_at": string,"created_by": string | null,"goal_cents": number,"how_to_pay": string,"id": string,"last_day": string,"name": string,"school_id": string
                  }
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"goal_cents": number,"how_to_pay": string,"id"?: string,"last_day": string,"name": string,"school_id": string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"goal_cents"?: number,"how_to_pay"?: string,"id"?: string,"last_day"?: string,"name"?: string,"school_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "fundraisers_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "fundraisers_school_id_fkey"
      columns: ["school_id"]
isOneToOne: false
      referencedRelation: "schools"
      referencedColumns: ["id"]
    }
                  ]
                },"permission_slips": {
                  Row: {
                    "answer_by": string,"audience": Database["public"]['Enums']["announcement_audience"],"class_id": string | null,"created_at": string,"created_by": string | null,"details": string,"grade": number | null,"id": string,"on_date": string,"reminded_at": string | null,"school_id": string,"title": string
                  }
                  Insert: {
                    "answer_by": string,"audience": Database["public"]['Enums']["announcement_audience"],"class_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"details": string,"grade"?: number | null,"id"?: string,"on_date": string,"reminded_at"?: string | null,"school_id": string,"title": string
                  }
                  Update: {
                    "answer_by"?: string,"audience"?: Database["public"]['Enums']["announcement_audience"],"class_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"details"?: string,"grade"?: number | null,"id"?: string,"on_date"?: string,"reminded_at"?: string | null,"school_id"?: string,"title"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "permission_slips_class_id_fkey"
      columns: ["class_id"]
isOneToOne: false
      referencedRelation: "classes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "permission_slips_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "permission_slips_school_id_fkey"
      columns: ["school_id"]
isOneToOne: false
      referencedRelation: "schools"
      referencedColumns: ["id"]
    }
                  ]
                },"slip_answers": {
                  Row: {
                    "allowed": boolean,"answered_at": string,"answered_by": string | null,"id": string,"parent_name": string,"slip_id": string,"student_id": string
                  }
                  Insert: {
                    "allowed": boolean,"answered_at"?: string,"answered_by"?: string | null,"id"?: string,"parent_name": string,"slip_id": string,"student_id": string
                  }
                  Update: {
                    "allowed"?: boolean,"answered_at"?: string,"answered_by"?: string | null,"id"?: string,"parent_name"?: string,"slip_id"?: string,"student_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "slip_answers_answered_by_fkey"
      columns: ["answered_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "slip_answers_slip_id_fkey"
      columns: ["slip_id"]
isOneToOne: false
      referencedRelation: "permission_slips"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "slip_answers_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "students"
      referencedColumns: ["id"]
    }
                  ]
                },"fundraiser_amounts": {
                  Row: {
                    "amount_cents": number,"class_id": string,"fundraiser_id": string,"id": string,"student_id": string
                  }
                  Insert: {
                    "amount_cents": number,"class_id": string,"fundraiser_id": string,"id"?: string,"student_id": string
                  }
                  Update: {
                    "amount_cents"?: number,"class_id"?: string,"fundraiser_id"?: string,"id"?: string,"student_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "fundraiser_amounts_class_id_fkey"
      columns: ["class_id"]
isOneToOne: false
      referencedRelation: "classes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "fundraiser_amounts_fundraiser_id_fkey"
      columns: ["fundraiser_id"]
isOneToOne: false
      referencedRelation: "fundraisers"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "fundraiser_amounts_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "students"
      referencedColumns: ["id"]
    }
                  ]
                },"assessments": {
                  Row: {
                    "class_id": string,"created_at": string,"created_by": string | null,"date": string,"id": string,"out_of": number,"school_id": string,"shared": boolean,"subject": string,"term": number,"title": string
                  }
                  Insert: {
                    "class_id": string,"created_at"?: string,"created_by"?: string | null,"date": string,"id"?: string,"out_of": number,"school_id": string,"shared"?: boolean,"subject": string,"term": number,"title": string
                  }
                  Update: {
                    "class_id"?: string,"created_at"?: string,"created_by"?: string | null,"date"?: string,"id"?: string,"out_of"?: number,"school_id"?: string,"shared"?: boolean,"subject"?: string,"term"?: number,"title"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "assessments_class_id_fkey"
      columns: ["class_id"]
isOneToOne: false
      referencedRelation: "classes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "assessments_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "assessments_school_id_fkey"
      columns: ["school_id"]
isOneToOne: false
      referencedRelation: "schools"
      referencedColumns: ["id"]
    }
                  ]
                },"marks": {
                  Row: {
                    "assessment_id": string,"mark": number,"student_id": string
                  }
                  Insert: {
                    "assessment_id": string,"mark": number,"student_id": string
                  }
                  Update: {
                    "assessment_id"?: string,"mark"?: number,"student_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "marks_assessment_id_fkey"
      columns: ["assessment_id"]
isOneToOne: false
      referencedRelation: "assessments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "marks_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "students"
      referencedColumns: ["id"]
    }
                  ]
                },"report_cards": {
                  Row: {
                    "academic_year": string,"class_id": string,"class_name": string,"comment": string,"id": string,"release_id": string,"released_at": string,"school_id": string,"student_id": string,"subjects": Json,"term": number
                  }
                  Insert: {
                    "academic_year": string,"class_id": string,"class_name": string,"comment": string,"id"?: string,"release_id": string,"released_at"?: string,"school_id": string,"student_id": string,"subjects": Json,"term": number
                  }
                  Update: {
                    "academic_year"?: string,"class_id"?: string,"class_name"?: string,"comment"?: string,"id"?: string,"release_id"?: string,"released_at"?: string,"school_id"?: string,"student_id"?: string,"subjects"?: Json,"term"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "report_cards_class_id_fkey"
      columns: ["class_id"]
isOneToOne: false
      referencedRelation: "classes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "report_cards_school_id_fkey"
      columns: ["school_id"]
isOneToOne: false
      referencedRelation: "schools"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "report_cards_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "students"
      referencedColumns: ["id"]
    }
                  ]
                },"report_comments": {
                  Row: {
                    "class_id": string,"comment": string,"id": string,"student_id": string,"term": number
                  }
                  Insert: {
                    "class_id": string,"comment": string,"id"?: string,"student_id": string,"term": number
                  }
                  Update: {
                    "class_id"?: string,"comment"?: string,"id"?: string,"student_id"?: string,"term"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "report_comments_class_id_fkey"
      columns: ["class_id"]
isOneToOne: false
      referencedRelation: "classes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "report_comments_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "students"
      referencedColumns: ["id"]
    }
                  ]
                },"homework": {
                  Row: {
                    "class_id": string,"created_at": string,"created_by": string | null,"details": string,"due_date": string,"id": string,"school_id": string,"title": string
                  }
                  Insert: {
                    "class_id": string,"created_at"?: string,"created_by"?: string | null,"details"?: string,"due_date": string,"id"?: string,"school_id": string,"title": string
                  }
                  Update: {
                    "class_id"?: string,"created_at"?: string,"created_by"?: string | null,"details"?: string,"due_date"?: string,"id"?: string,"school_id"?: string,"title"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "homework_class_id_fkey"
      columns: ["class_id"]
isOneToOne: false
      referencedRelation: "classes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "homework_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "homework_school_id_fkey"
      columns: ["school_id"]
isOneToOne: false
      referencedRelation: "schools"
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
                },"learner_consents": {
                  Row: {
                    "consented_at": string,"guardian_id": string | null,"id": string,"notice_version": string,"recorded_by": string,"school_id": string,"student_id": string,"withdrawn_at": string | null,"withdrawn_by": string | null
                  }
                  Insert: {
                    "consented_at"?: string,"guardian_id"?: string | null,"id"?: string,"notice_version": string,"recorded_by": string,"school_id": string,"student_id": string,"withdrawn_at"?: string | null,"withdrawn_by"?: string | null
                  }
                  Update: {
                    "consented_at"?: string,"guardian_id"?: string | null,"id"?: string,"notice_version"?: string,"recorded_by"?: string,"school_id"?: string,"student_id"?: string,"withdrawn_at"?: string | null,"withdrawn_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "learner_consents_guardian_id_fkey"
      columns: ["guardian_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "learner_consents_notice_version_fkey"
      columns: ["notice_version"]
isOneToOne: false
      referencedRelation: "privacy_notices"
      referencedColumns: ["version"]
    },{
      foreignKeyName: "learner_consents_recorded_by_fkey"
      columns: ["recorded_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "learner_consents_school_id_fkey"
      columns: ["school_id"]
isOneToOne: false
      referencedRelation: "schools"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "learner_consents_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "students"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "learner_consents_withdrawn_by_fkey"
      columns: ["withdrawn_by"]
isOneToOne: false
      referencedRelation: "profiles"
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
                },"messages": {
                  Row: {
                    "body": string,"created_at": string,"from_parent": boolean,"id": string,"parent_id": string,"read_at": string | null,"school_id": string,"sender_id": string | null,"sender_name": string,"student_id": string
                  }
                  Insert: {
                    "body": string,"created_at"?: string,"from_parent": boolean,"id"?: string,"parent_id": string,"read_at"?: string | null,"school_id": string,"sender_id"?: string | null,"sender_name": string,"student_id": string
                  }
                  Update: {
                    "body"?: string,"created_at"?: string,"from_parent"?: boolean,"id"?: string,"parent_id"?: string,"read_at"?: string | null,"school_id"?: string,"sender_id"?: string | null,"sender_name"?: string,"student_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "messages_parent_id_fkey"
      columns: ["parent_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "messages_school_id_fkey"
      columns: ["school_id"]
isOneToOne: false
      referencedRelation: "schools"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "messages_sender_id_fkey"
      columns: ["sender_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "messages_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "students"
      referencedColumns: ["id"]
    }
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
                },"privacy_notices": {
                  Row: {
                    "published_at": string,"summary": string,"version": string
                  }
                  Insert: {
                    "published_at"?: string,"summary": string,"version": string
                  }
                  Update: {
                    "published_at"?: string,"summary"?: string,"version"?: string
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
                    "created_at": string,"id": string,"max_grade": number,"min_grade": number,"name": string,"parent_wording_guidance": string,"school_id": string
                  }
                  Insert: {
                    "created_at"?: string,"id"?: string,"max_grade": number,"min_grade": number,"name": string,"parent_wording_guidance"?: string,"school_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"max_grade"?: number,"min_grade"?: number,"name"?: string,"parent_wording_guidance"?: string,"school_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "school_phases_school_id_fkey"
      columns: ["school_id"]
isOneToOne: false
      referencedRelation: "schools"
      referencedColumns: ["id"]
    }
                  ]
                },"push_subscriptions": {
                  Row: {
                    "auth": string,"created_at": string,"endpoint": string,"id": string,"p256dh": string,"profile_id": string
                  }
                  Insert: {
                    "auth": string,"created_at"?: string,"endpoint": string,"id"?: string,"p256dh": string,"profile_id": string
                  }
                  Update: {
                    "auth"?: string,"created_at"?: string,"endpoint"?: string,"id"?: string,"p256dh"?: string,"profile_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "push_subscriptions_profile_id_fkey"
      columns: ["profile_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"schools": {
                  Row: {
                    "consent_grace_ends_on": string | null,"created_at": string,"direct_parent_contact": boolean,"fee_payment_details": string | null,"id": string,"link_code_prefix": string,"name": string,"parent_absence_alerts": boolean,"parent_email_alerts": boolean,"read_only_from": string | null,"slug": string
                  }
                  Insert: {
                    "consent_grace_ends_on"?: string | null,"created_at"?: string,"direct_parent_contact"?: boolean,"fee_payment_details"?: string | null,"id"?: string,"link_code_prefix": string,"name": string,"parent_absence_alerts"?: boolean,"parent_email_alerts"?: boolean,"read_only_from"?: string | null,"slug": string
                  }
                  Update: {
                    "consent_grace_ends_on"?: string | null,"created_at"?: string,"direct_parent_contact"?: boolean,"fee_payment_details"?: string | null,"id"?: string,"link_code_prefix"?: string,"name"?: string,"parent_absence_alerts"?: boolean,"parent_email_alerts"?: boolean,"read_only_from"?: string | null,"slug"?: string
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
"accept_privacy_policy":
{ Args: { "p_version": string }; Returns: undefined
                           },
"action_learner_deletion":
{ Args: { "p_request": string }; Returns: undefined
                           },
"approve_learner_deletion":
{ Args: { "p_request": string }; Returns: undefined
                           },
"refuse_learner_deletion":
{ Args: { "p_reason": string,"p_request": string }; Returns: undefined
                           },
"request_learner_deletion":
{ Args: { "p_student": string }; Returns: undefined
                           },
"start_learner_deletion":
{ Args: { "p_request": string }; Returns: string[]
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
"assert_learner_consent":
{ Args: { "p_student": string }; Returns: undefined
                           },
"assert_link_code_admin":
{ Args: { "p_student": string }; Returns: string
                           },
"attachment_path_deletable":
{ Args: { "p_path": string }; Returns: boolean
                           },
"attachment_path_queued":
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
"claim_announcement_emails":
{ Args: { "p_announcement": string,"p_limit": number }; Returns: {
              "email": string,"guardian_id": string
            }[]
                           },
"complete_parent_signup":
{ Args: { "p_code": string,"p_ip_hash": string,"p_notice_version": string,"p_parent": string }; Returns: string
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
"current_privacy_notice_version":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"direct_contact_on":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"export_learner_data":
{ Args: { "p_student": string }; Returns: Json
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
"is_privileged_session":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"learner_has_consent":
{ Args: { "p_student": string }; Returns: boolean
                           },
"learner_processing_allowed":
{ Args: { "p_student": string }; Returns: boolean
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
"manages_attachments_of":
{ Args: { "p_announcement": string,"p_incident": string }; Returns: boolean
                           },
"mark_announcements_read":
{ Args: { "p_announcements": (string)[] }; Returns: number
                           },
"mark_attachment_deletion_failed":
{ Args: { "p_error": string,"p_path": string }; Returns: undefined
                           },
"mark_attachment_deletions_removed":
{ Args: { "p_paths": (string)[] }; Returns: undefined
                           },
"mark_incidents_read":
{ Args: { "p_incidents": (string)[] }; Returns: number
                           },
"charge_fees":
{ Args: { "p_amount_cents": number,"p_audience": Database["public"]['Enums']["announcement_audience"],"p_batch"?: string,"p_class": string,"p_date": string,"p_description": string,"p_due"?: string,"p_grade": number }; Returns: number
                           },
"fee_alert_recipients":
{ Args: { "p_charge": string }; Returns: {
              "email": string,"first_names": string[],"school_name": string,"student_ids": string[]
            }[]
                           },
"fee_balances":
{ Args: Record<PropertyKey, never>; Returns: {
              "admission_number": string,"arrangement": boolean,"balance_cents": number,"class_name": string,"overdue_cents": number,"student_id": string,"student_name": string,"withdrawn": boolean
            }[]
                           },
"charge_fee_structure": { Args: { "p_run": string,"p_structure": string,"p_total": number }; Returns: number },
"fee_structure_summary": { Args: { "p_structure": string }; Returns: { "charged": number,"each_cents": number,"item_id": string,"to_charge": number }[] },
"fee_reminder_recipients": { Args: { "p_school": string }; Returns: { "email": string,"first_names": string[],"parent_id": string,"school_name": string,"student_ids": string[] }[] },
"parent_fees_due": { Args: Record<PropertyKey, never>; Returns: { "first_name": string,"next_cents": number | null,"next_due": string | null,"overdue_cents": number,"student_id": string }[] },
"remind_fees": { Args: Record<PropertyKey, never>; Returns: number },
"answer_slip": { Args: { "p_allowed": boolean,"p_slip": string,"p_student": string }; Returns: undefined },
"parent_slips": { Args: Record<PropertyKey, never>; Returns: { "allowed": boolean | null,"answer_by": string,"answered_by_you": boolean,"details": string,"first_name": string,"on_date": string,"slip_id": string,"student_id": string,"title": string }[] },
"remind_slip": { Args: { "p_slip": string }; Returns: number },
"slip_alert_recipients": { Args: { "p_slip": string }; Returns: { "email": string,"first_names": string[],"school_name": string,"student_ids": string[] }[] },
"slip_roster": { Args: { "p_class"?: string,"p_slip": string }; Returns: { "allowed": boolean | null,"answered_at": string | null,"class_name": string | null,"first_name": string,"has_parent": boolean,"last_name": string,"parent_name": string | null,"student_id": string }[] },
"slip_waiting": { Args: { "p_class"?: string }; Returns: { "slip_id": string,"waiting": number }[] },
"fundraiser_class_totals": { Args: { "p_fundraiser": string }; Returns: { "class_id": string,"class_name": string,"total_cents": number }[] },
"fundraiser_totals": { Args: Record<PropertyKey, never>; Returns: { "fundraiser_id": string,"total_cents": number }[] },
"release_reports": { Args: { "p_class": string,"p_term": number }; Returns: string },
"record_detention": { Args: { "p_id": string,"p_note": string,"p_outcome": string,"p_supervisor": string }; Returns: undefined },
"report_alert_recipients": { Args: { "p_release": string }; Returns: { "email": string,"first_names": string[],"school_name": string,"student_ids": string[] }[] },
"report_preview": { Args: { "p_class": string,"p_term": number }; Returns: { "comment": string,"student_id": string,"subjects": Json }[] },
"save_fundraiser_amounts": { Args: { "p_class": string,"p_fundraiser": string,"p_rows": Json }; Returns: undefined },
"save_marks": { Args: { "p_assessment": string,"p_rows": Json,"p_shared": boolean }; Returns: undefined },
"save_report_comments": { Args: { "p_class": string,"p_rows": Json,"p_term": number }; Returns: undefined },
"homework_alert_recipients":
{ Args: { "p_homework": string }; Returns: {
              "email": string,"first_names": string[],"school_name": string,"student_ids": string[]
            }[]
                           },
"mark_messages_read":
{ Args: { "p_parent": string,"p_student": string,"p_until": string }; Returns: undefined
                           },
"message_alert_recipients":
{ Args: { "p_message": string }; Returns: {
              "email": string,"first_name": string,"from_parent": boolean,"parent_id": string,"school_name": string,"student_id": string
            }[]
                           },
"message_threads":
{ Args: { "p_student"?: string }; Returns: {
              "last_at": string,"last_body": string,"parent_id": string,"parent_name": string,"student_id": string,"student_name": string,"unread": number
            }[]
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
"record_learner_consent":
{ Args: { "p_notice_version": string,"p_student": string }; Returns: string
                           },
"record_learner_consent_for_parent":
{ Args: { "p_notice_version": string,"p_parent": string,"p_student": string }; Returns: string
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
"removes_photo":
{ Args: { "p_school": string,"p_student": string,"p_uploaded_by": string }; Returns: boolean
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
"photo_alert_recipients":
{ Args: { "p_photo": string }; Returns: {
              "email": string,"first_name": string,"school_name": string,"student_id": string
            }[]
                           },
"send_message":
{ Args: { "p_body": string,"p_parent": string,"p_student": string }; Returns: string
                           },
"sends_photos_of":
{ Args: { "p_student": string }; Returns: boolean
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
"student_date_of_birth":
{ Args: { "p_student": string }; Returns: string
                           },
"submit_demo_request":
{ Args: { "p_email": string,"p_full_name": string,"p_ip_hash": string,"p_learner_band": Database["public"]['Enums']["learner_band"],"p_message": string,"p_phone": string,"p_role": string,"p_school_name": string }; Returns: string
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
"verify_link_code":
{ Args: { "p_code": string,"p_ip_hash": string }; Returns: string
                           },
"withdraw_learner_consent":
{ Args: { "p_student": string }; Returns: undefined
                           }
          }
          Enums: {
            "announcement_audience": "school"|"grade"|"class","attendance_status": "present"|"absent"|"late"|"excused","demo_request_status": "new"|"contacted"|"closed","dsr_kind": "export"|"deletion","dsr_status": "pending"|"completed"|"rejected","incident_severity": "low"|"medium"|"high","incident_status": "draft"|"submitted"|"approved"|"rejected"|"withdrawn","incident_type": "behavioural"|"academic"|"health"|"positive"|"other","learner_band": "under_200"|"200_500"|"500_1000"|"over_1000","notification_status": "pending"|"sent"|"failed","profile_status": "invited"|"active"|"deactivated","staff_notification_kind": "submitted"|"changes_requested"|"approved","student_status": "active"|"withdrawn","user_role": "super_admin"|"admin"|"teacher"|"parent"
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
            "announcement_audience": ["school", "grade", "class"],"attendance_status": ["present", "absent", "late", "excused"],"demo_request_status": ["new", "contacted", "closed"],"dsr_kind": ["export", "deletion"],"dsr_status": ["pending", "completed", "rejected"],"incident_severity": ["low", "medium", "high"],"incident_status": ["draft", "submitted", "approved", "rejected", "withdrawn"],"incident_type": ["behavioural", "academic", "health", "positive", "other"],"learner_band": ["under_200", "200_500", "500_1000", "over_1000"],"notification_status": ["pending", "sent", "failed"],"profile_status": ["invited", "active", "deactivated"],"staff_notification_kind": ["submitted", "changes_requested", "approved"],"student_status": ["active", "withdrawn"],"user_role": ["super_admin", "admin", "teacher", "parent"]
          }
        }
} as const
