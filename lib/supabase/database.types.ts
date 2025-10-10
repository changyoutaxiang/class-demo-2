export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "13.0.5"
  }
  public: {
    Tables: {
      ai_available_models: {
        Row: {
          category: string
          context_window: number | null
          created_at: string | null
          description: string | null
          id: string
          input_cost_per_1m: number | null
          is_active: boolean | null
          metadata: Json | null
          model_id: string
          model_name: string
          output_cost_per_1m: number | null
          provider: string
          sort_order: number | null
          updated_at: string | null
        }
        Insert: {
          category: string
          context_window?: number | null
          created_at?: string | null
          description?: string | null
          id?: string
          input_cost_per_1m?: number | null
          is_active?: boolean | null
          metadata?: Json | null
          model_id: string
          model_name: string
          output_cost_per_1m?: number | null
          provider: string
          sort_order?: number | null
          updated_at?: string | null
        }
        Update: {
          category?: string
          context_window?: number | null
          created_at?: string | null
          description?: string | null
          id?: string
          input_cost_per_1m?: number | null
          is_active?: boolean | null
          metadata?: Json | null
          model_id?: string
          model_name?: string
          output_cost_per_1m?: number | null
          provider?: string
          sort_order?: number | null
          updated_at?: string | null
        }
        Relationships: []
      }
      ai_config_history: {
        Row: {
          change_reason: string | null
          change_type: string
          changed_by: string | null
          created_at: string | null
          feature_config_id: string | null
          feature_key: string
          id: string
          new_config: Json
          old_config: Json | null
          version_after: number | null
          version_before: number | null
        }
        Insert: {
          change_reason?: string | null
          change_type: string
          changed_by?: string | null
          created_at?: string | null
          feature_config_id?: string | null
          feature_key: string
          id?: string
          new_config: Json
          old_config?: Json | null
          version_after?: number | null
          version_before?: number | null
        }
        Update: {
          change_reason?: string | null
          change_type?: string
          changed_by?: string | null
          created_at?: string | null
          feature_config_id?: string | null
          feature_key?: string
          id?: string
          new_config?: Json
          old_config?: Json | null
          version_after?: number | null
          version_before?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_feature_config"
            columns: ["feature_config_id"]
            isOneToOne: false
            referencedRelation: "ai_feature_configs"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_conversation_contexts: {
        Row: {
          added_at: string | null
          context_id: string
          context_snapshot: Json | null
          context_type: string
          conversation_id: string
          id: string
        }
        Insert: {
          added_at?: string | null
          context_id: string
          context_snapshot?: Json | null
          context_type: string
          conversation_id: string
          id?: string
        }
        Update: {
          added_at?: string | null
          context_id?: string
          context_snapshot?: Json | null
          context_type?: string
          conversation_id?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_conversation_contexts_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "ai_conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_conversations: {
        Row: {
          created_at: string | null
          id: string
          last_message_at: string | null
          message_count: number | null
          metadata: Json | null
          title: string
          total_tokens_used: number | null
          updated_at: string | null
          user_id: string | null
        }
        Insert: {
          created_at?: string | null
          id?: string
          last_message_at?: string | null
          message_count?: number | null
          metadata?: Json | null
          title: string
          total_tokens_used?: number | null
          updated_at?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string | null
          id?: string
          last_message_at?: string | null
          message_count?: number | null
          metadata?: Json | null
          title?: string
          total_tokens_used?: number | null
          updated_at?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      ai_feature_configs: {
        Row: {
          allow_user_override: boolean | null
          category: string
          created_at: string | null
          created_by: string | null
          description: string | null
          fallback_model_id: string | null
          feature_key: string
          feature_name: string
          id: string
          is_enabled: boolean | null
          last_used_at: string | null
          max_tokens: number | null
          selected_model_id: string | null
          system_prompt: string
          temperature: number | null
          timeout_ms: number | null
          updated_at: string | null
          updated_by: string | null
          usage_count: number | null
          user_prompt_template: string
          version: number | null
        }
        Insert: {
          allow_user_override?: boolean | null
          category: string
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          fallback_model_id?: string | null
          feature_key: string
          feature_name: string
          id?: string
          is_enabled?: boolean | null
          last_used_at?: string | null
          max_tokens?: number | null
          selected_model_id?: string | null
          system_prompt: string
          temperature?: number | null
          timeout_ms?: number | null
          updated_at?: string | null
          updated_by?: string | null
          usage_count?: number | null
          user_prompt_template: string
          version?: number | null
        }
        Update: {
          allow_user_override?: boolean | null
          category?: string
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          fallback_model_id?: string | null
          feature_key?: string
          feature_name?: string
          id?: string
          is_enabled?: boolean | null
          last_used_at?: string | null
          max_tokens?: number | null
          selected_model_id?: string | null
          system_prompt?: string
          temperature?: number | null
          timeout_ms?: number | null
          updated_at?: string | null
          updated_by?: string | null
          usage_count?: number | null
          user_prompt_template?: string
          version?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_fallback_model"
            columns: ["fallback_model_id"]
            isOneToOne: false
            referencedRelation: "ai_available_models"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_selected_model"
            columns: ["selected_model_id"]
            isOneToOne: false
            referencedRelation: "ai_available_models"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_generation_logs: {
        Row: {
          clarified_requirements: Json | null
          conversation_id: string
          created_at: string
          created_project_id: string | null
          error_message: string | null
          executed_at: string | null
          execution_status: string
          generated_structure: Json
          generation_time_ms: number | null
          id: string
          match_confidence: number | null
          match_reasoning: string | null
          matched_project_group_id: string | null
          model_used: string
          tokens_used: Json | null
          user_id: string
          user_input: string
        }
        Insert: {
          clarified_requirements?: Json | null
          conversation_id: string
          created_at?: string
          created_project_id?: string | null
          error_message?: string | null
          executed_at?: string | null
          execution_status?: string
          generated_structure: Json
          generation_time_ms?: number | null
          id?: string
          match_confidence?: number | null
          match_reasoning?: string | null
          matched_project_group_id?: string | null
          model_used: string
          tokens_used?: Json | null
          user_id?: string
          user_input: string
        }
        Update: {
          clarified_requirements?: Json | null
          conversation_id?: string
          created_at?: string
          created_project_id?: string | null
          error_message?: string | null
          executed_at?: string | null
          execution_status?: string
          generated_structure?: Json
          generation_time_ms?: number | null
          id?: string
          match_confidence?: number | null
          match_reasoning?: string | null
          matched_project_group_id?: string | null
          model_used?: string
          tokens_used?: Json | null
          user_id?: string
          user_input?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_generation_logs_created_project_id_fkey"
            columns: ["created_project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_generation_logs_created_project_id_fkey"
            columns: ["created_project_id"]
            isOneToOne: false
            referencedRelation: "projects_with_creator"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_generation_logs_created_project_id_fkey"
            columns: ["created_project_id"]
            isOneToOne: false
            referencedRelation: "v_project_statistics"
            referencedColumns: ["project_id"]
          },
          {
            foreignKeyName: "ai_generation_logs_matched_project_group_id_fkey"
            columns: ["matched_project_group_id"]
            isOneToOne: false
            referencedRelation: "project_groups"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_messages: {
        Row: {
          content: string
          context_snapshot: Json | null
          conversation_id: string
          created_at: string | null
          id: string
          metadata: Json | null
          model_used: string | null
          role: string
          token_count: number | null
        }
        Insert: {
          content: string
          context_snapshot?: Json | null
          conversation_id: string
          created_at?: string | null
          id?: string
          metadata?: Json | null
          model_used?: string | null
          role: string
          token_count?: number | null
        }
        Update: {
          content?: string
          context_snapshot?: Json | null
          conversation_id?: string
          created_at?: string | null
          id?: string
          metadata?: Json | null
          model_used?: string | null
          role?: string
          token_count?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "ai_messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "ai_conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      attachments: {
        Row: {
          created_at: string | null
          file_path: string
          file_size: number | null
          filename: string
          id: string
          mime_type: string | null
          project_id: string | null
          subtask_id: string | null
          task_id: string | null
          uploaded_by: string | null
        }
        Insert: {
          created_at?: string | null
          file_path: string
          file_size?: number | null
          filename: string
          id?: string
          mime_type?: string | null
          project_id?: string | null
          subtask_id?: string | null
          task_id?: string | null
          uploaded_by?: string | null
        }
        Update: {
          created_at?: string | null
          file_path?: string
          file_size?: number | null
          filename?: string
          id?: string
          mime_type?: string | null
          project_id?: string | null
          subtask_id?: string | null
          task_id?: string | null
          uploaded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "attachments_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attachments_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects_with_creator"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attachments_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "v_project_statistics"
            referencedColumns: ["project_id"]
          },
          {
            foreignKeyName: "attachments_subtask_id_fkey"
            columns: ["subtask_id"]
            isOneToOne: false
            referencedRelation: "subtask_with_dependencies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attachments_subtask_id_fkey"
            columns: ["subtask_id"]
            isOneToOne: false
            referencedRelation: "subtasks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attachments_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attachments_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks_with_creator"
            referencedColumns: ["id"]
          },
        ]
      }
      knowledge_base: {
        Row: {
          content: string
          created_at: string | null
          id: string
          source_id: string
          source_type: string
          tags: string[] | null
          title: string
          updated_at: string | null
        }
        Insert: {
          content: string
          created_at?: string | null
          id?: string
          source_id: string
          source_type: string
          tags?: string[] | null
          title: string
          updated_at?: string | null
        }
        Update: {
          content?: string
          created_at?: string | null
          id?: string
          source_id?: string
          source_type?: string
          tags?: string[] | null
          title?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      notebook_relations: {
        Row: {
          created_at: string | null
          id: string
          metadata: Json | null
          relation_type: string
          source_notebook_id: string
          strength: number
          target_notebook_id: string
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          id?: string
          metadata?: Json | null
          relation_type: string
          source_notebook_id: string
          strength: number
          target_notebook_id: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          id?: string
          metadata?: Json | null
          relation_type?: string
          source_notebook_id?: string
          strength?: number
          target_notebook_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "notebook_relations_source_notebook_id_fkey"
            columns: ["source_notebook_id"]
            isOneToOne: false
            referencedRelation: "notebook_version_stats"
            referencedColumns: ["notebook_id"]
          },
          {
            foreignKeyName: "notebook_relations_source_notebook_id_fkey"
            columns: ["source_notebook_id"]
            isOneToOne: false
            referencedRelation: "notebooks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notebook_relations_source_notebook_id_fkey"
            columns: ["source_notebook_id"]
            isOneToOne: false
            referencedRelation: "notebooks_with_creator"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notebook_relations_target_notebook_id_fkey"
            columns: ["target_notebook_id"]
            isOneToOne: false
            referencedRelation: "notebook_version_stats"
            referencedColumns: ["notebook_id"]
          },
          {
            foreignKeyName: "notebook_relations_target_notebook_id_fkey"
            columns: ["target_notebook_id"]
            isOneToOne: false
            referencedRelation: "notebooks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notebook_relations_target_notebook_id_fkey"
            columns: ["target_notebook_id"]
            isOneToOne: false
            referencedRelation: "notebooks_with_creator"
            referencedColumns: ["id"]
          },
        ]
      }
      notebook_search_history: {
        Row: {
          created_at: string | null
          id: string
          result_count: number | null
          search_query: string
          user_id: string | null
        }
        Insert: {
          created_at?: string | null
          id?: string
          result_count?: number | null
          search_query: string
          user_id?: string | null
        }
        Update: {
          created_at?: string | null
          id?: string
          result_count?: number | null
          search_query?: string
          user_id?: string | null
        }
        Relationships: []
      }
      notebook_tag_stats: {
        Row: {
          created_at: string | null
          id: string
          last_used_at: string | null
          project_id: string | null
          tag: string
          usage_count: number | null
          user_id: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          last_used_at?: string | null
          project_id?: string | null
          tag: string
          usage_count?: number | null
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          last_used_at?: string | null
          project_id?: string | null
          tag?: string
          usage_count?: number | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notebook_tag_stats_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notebook_tag_stats_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects_with_creator"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notebook_tag_stats_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "v_project_statistics"
            referencedColumns: ["project_id"]
          },
        ]
      }
      notebook_templates: {
        Row: {
          content: string
          created_at: string | null
          description: string | null
          id: string
          is_system: boolean | null
          name: string
          type: string | null
          usage_count: number | null
          variables: Json | null
        }
        Insert: {
          content: string
          created_at?: string | null
          description?: string | null
          id?: string
          is_system?: boolean | null
          name: string
          type?: string | null
          usage_count?: number | null
          variables?: Json | null
        }
        Update: {
          content?: string
          created_at?: string | null
          description?: string | null
          id?: string
          is_system?: boolean | null
          name?: string
          type?: string | null
          usage_count?: number | null
          variables?: Json | null
        }
        Relationships: []
      }
      notebook_version_config: {
        Row: {
          auto_cleanup_enabled: boolean | null
          cleanup_keep_days: number | null
          created_at: string | null
          id: string
          max_versions_per_notebook: number | null
          min_interval_seconds: number | null
          updated_at: string | null
        }
        Insert: {
          auto_cleanup_enabled?: boolean | null
          cleanup_keep_days?: number | null
          created_at?: string | null
          id?: string
          max_versions_per_notebook?: number | null
          min_interval_seconds?: number | null
          updated_at?: string | null
        }
        Update: {
          auto_cleanup_enabled?: boolean | null
          cleanup_keep_days?: number | null
          created_at?: string | null
          id?: string
          max_versions_per_notebook?: number | null
          min_interval_seconds?: number | null
          updated_at?: string | null
        }
        Relationships: []
      }
      notebook_versions: {
        Row: {
          change_summary: string | null
          content: string | null
          created_at: string | null
          id: string
          notebook_id: string | null
          title: string
          version: number
        }
        Insert: {
          change_summary?: string | null
          content?: string | null
          created_at?: string | null
          id?: string
          notebook_id?: string | null
          title: string
          version: number
        }
        Update: {
          change_summary?: string | null
          content?: string | null
          created_at?: string | null
          id?: string
          notebook_id?: string | null
          title?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "notebook_versions_notebook_id_fkey"
            columns: ["notebook_id"]
            isOneToOne: false
            referencedRelation: "notebook_version_stats"
            referencedColumns: ["notebook_id"]
          },
          {
            foreignKeyName: "notebook_versions_notebook_id_fkey"
            columns: ["notebook_id"]
            isOneToOne: false
            referencedRelation: "notebooks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notebook_versions_notebook_id_fkey"
            columns: ["notebook_id"]
            isOneToOne: false
            referencedRelation: "notebooks_with_creator"
            referencedColumns: ["id"]
          },
        ]
      }
      notebooks: {
        Row: {
          ai_keywords: string[] | null
          ai_metadata: Json | null
          ai_quality_score: number | null
          ai_summary: string | null
          category: string | null
          content: string | null
          content_embedding: string | null
          content_hash: string | null
          content_preview: string | null
          content_type: string | null
          created_at: string | null
          created_by: string | null
          embedding_generated_at: string | null
          id: string
          is_archived: boolean | null
          is_favorite: boolean | null
          is_featured: boolean
          is_template: boolean | null
          last_ai_analysis_at: string | null
          project_id: string | null
          search_vector: unknown | null
          tags: string[] | null
          task_id: string | null
          template_id: string | null
          title: string
          type: string | null
          updated_at: string | null
          user_id: string | null
          version: number | null
        }
        Insert: {
          ai_keywords?: string[] | null
          ai_metadata?: Json | null
          ai_quality_score?: number | null
          ai_summary?: string | null
          category?: string | null
          content?: string | null
          content_embedding?: string | null
          content_hash?: string | null
          content_preview?: string | null
          content_type?: string | null
          created_at?: string | null
          created_by?: string | null
          embedding_generated_at?: string | null
          id?: string
          is_archived?: boolean | null
          is_favorite?: boolean | null
          is_featured?: boolean
          is_template?: boolean | null
          last_ai_analysis_at?: string | null
          project_id?: string | null
          search_vector?: unknown | null
          tags?: string[] | null
          task_id?: string | null
          template_id?: string | null
          title: string
          type?: string | null
          updated_at?: string | null
          user_id?: string | null
          version?: number | null
        }
        Update: {
          ai_keywords?: string[] | null
          ai_metadata?: Json | null
          ai_quality_score?: number | null
          ai_summary?: string | null
          category?: string | null
          content?: string | null
          content_embedding?: string | null
          content_hash?: string | null
          content_preview?: string | null
          content_type?: string | null
          created_at?: string | null
          created_by?: string | null
          embedding_generated_at?: string | null
          id?: string
          is_archived?: boolean | null
          is_favorite?: boolean | null
          is_featured?: boolean
          is_template?: boolean | null
          last_ai_analysis_at?: string | null
          project_id?: string | null
          search_vector?: unknown | null
          tags?: string[] | null
          task_id?: string | null
          template_id?: string | null
          title?: string
          type?: string | null
          updated_at?: string | null
          user_id?: string | null
          version?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_notebooks_category_project_group"
            columns: ["category"]
            isOneToOne: false
            referencedRelation: "project_groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notebooks_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notebooks_project_id_fkey"
            columns: ["project_id"]
          