// 数据库类型定义（通常由Supabase CLI生成）
// 运行: npx supabase gen types typescript --project-id zdgszsstnijidrcmnoqj > lib/supabase/database.types.ts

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
      // 其他表的类型定义...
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
  }
}