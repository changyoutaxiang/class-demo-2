export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export interface Database {
  public: {
    Tables: {
      project_groups: {
        Row: {
          id: string
          name: string
          description: string | null
          display_order: number
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          name: string
          description?: string | null
          display_order?: number
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          name?: string
          description?: string | null
          display_order?: number
          created_at?: string
          updated_at?: string
        }
      }
      projects: {
        Row: {
          id: string
          project_group_id: string | null
          name: string
          description: string | null
          goals: string | null
          owner: string | null
          status: string
          priority: string
          start_date: string | null
          estimated_end_date: string | null
          actual_end_date: string | null
          progress_percentage: number
          doc_url: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          project_group_id?: string | null
          name: string
          description?: string | null
          goals?: string | null
          owner?: string | null
          status?: string
          priority?: string
          start_date?: string | null
          estimated_end_date?: string | null
          actual_end_date?: string | null
          progress_percentage?: number
          doc_url?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          project_group_id?: string | null
          name?: string
          description?: string | null
          goals?: string | null
          owner?: string | null
          status?: string
          priority?: string
          start_date?: string | null
          estimated_end_date?: string | null
          actual_end_date?: string | null
          progress_percentage?: number
          doc_url?: string | null
          created_at?: string
          updated_at?: string
        }
      }
      tasks: {
        Row: {
          id: string
          project_id: string | null
          name: string
          description: string | null
          status: string
          priority: string
          owner: string | null
          estimated_hours: number
          actual_hours: number
          start_date: string | null
          due_date: string | null
          position: number
          doc_url: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          project_id?: string | null
          name: string
          description?: string | null
          status?: string
          priority?: string
          owner?: string | null
          estimated_hours?: number
          actual_hours?: number
          start_date?: string | null
          due_date?: string | null
          position?: number
          doc_url?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          project_id?: string | null
          name?: string
          description?: string | null
          status?: string
          priority?: string
          owner?: string | null
          estimated_hours?: number
          actual_hours?: number
          start_date?: string | null
          due_date?: string | null
          position?: number
          doc_url?: string | null
          created_at?: string
          updated_at?: string
        }
      }
      subtasks: {
        Row: {
          id: string
          task_id: string | null
          name: string
          description: string | null
          status: string
          priority: string
          owner: string | null
          estimated_hours: number
          actual_hours: number
          start_date: string | null
          due_date: string | null
          position: number
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          task_id?: string | null
          name: string
          description?: string | null
          status?: string
          priority?: string
          owner?: string | null
          estimated_hours?: number
          actual_hours?: number
          start_date?: string | null
          due_date?: string | null
          position?: number
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          task_id?: string | null
          name?: string
          description?: string | null
          status?: string
          priority?: string
          owner?: string | null
          estimated_hours?: number
          actual_hours?: number
          start_date?: string | null
          due_date?: string | null
          position?: number
          created_at?: string
          updated_at?: string
        }
      }
      subtask_dependencies: {
        Row: {
          id: string
          predecessor_id: string | null
          successor_id: string | null
          dependency_type: string
          created_at: string
        }
        Insert: {
          id?: string
          predecessor_id?: string | null
          successor_id?: string | null
          dependency_type?: string
          created_at?: string
        }
        Update: {
          id?: string
          predecessor_id?: string | null
          successor_id?: string | null
          dependency_type?: string
          created_at?: string
        }
      }
      tags: {
        Row: {
          id: string
          name: string
          color: string
          created_at: string
        }
        Insert: {
          id?: string
          name: string
          color?: string
          created_at?: string
        }
        Update: {
          id?: string
          name?: string
          color?: string
          created_at?: string
        }
      }
      project_tags: {
        Row: {
          project_id: string
          tag_id: string
        }
        Insert: {
          project_id: string
          tag_id: string
        }
        Update: {
          project_id?: string
          tag_id?: string
        }
      }
      task_tags: {
        Row: {
          task_id: string
          tag_id: string
        }
        Insert: {
          task_id: string
          tag_id: string
        }
        Update: {
          task_id?: string
          tag_id?: string
        }
      }
      time_entries: {
        Row: {
          id: string
          task_id: string | null
          subtask_id: string | null
          start_time: string
          end_time: string | null
          duration_minutes: number | null
          description: string | null
          created_at: string
        }
        Insert: {
          id?: string
          task_id?: string | null
          subtask_id?: string | null
          start_time: string
          end_time?: string | null
          duration_minutes?: number | null
          description?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          task_id?: string | null
          subtask_id?: string | null
          start_time?: string
          end_time?: string | null
          duration_minutes?: number | null
          description?: string | null
          created_at?: string
        }
      }
      attachments: {
        Row: {
          id: string
          project_id: string | null
          task_id: string | null
          subtask_id: string | null
          filename: string
          file_path: string
          file_size: number | null
          mime_type: string | null
          uploaded_by: string | null
          created_at: string
        }
        Insert: {
          id?: string
          project_id?: string | null
          task_id?: string | null
          subtask_id?: string | null
          filename: string
          file_path: string
          file_size?: number | null
          mime_type?: string | null
          uploaded_by?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          project_id?: string | null
          task_id?: string | null
          subtask_id?: string | null
          filename?: string
          file_path?: string
          file_size?: number | null
          mime_type?: string | null
          uploaded_by?: string | null
          created_at?: string
        }
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}