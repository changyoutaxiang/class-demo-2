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
        Relationships: [
          {
            foreignKeyName: "ai_conversations_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "user_ai_usage_summary"
            referencedColumns: ["user_id"]
          },
        ]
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
            foreignKeyName: "ai_generation_logs_created_project_id_fkey"
            columns: ["created_project_id"]
            isOneToOne: false
            referencedRelation: "v_risk_projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_generation_logs_created_project_id_fkey"
            columns: ["created_project_id"]
            isOneToOne: false
            referencedRelation: "v_task_stats"
            referencedColumns: ["project_id"]
          },
          {
            foreignKeyName: "ai_generation_logs_matched_project_group_id_fkey"
            columns: ["matched_project_group_id"]
            isOneToOne: false
            referencedRelation: "project_groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_generation_logs_matched_project_group_id_fkey"
            columns: ["matched_project_group_id"]
            isOneToOne: false
            referencedRelation: "v_project_stats"
            referencedColumns: ["project_group_id"]
          },
          {
            foreignKeyName: "ai_generation_logs_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "user_ai_usage_summary"
            referencedColumns: ["user_id"]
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
            foreignKeyName: "attachments_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "v_risk_projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attachments_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "v_task_stats"
            referencedColumns: ["project_id"]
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
            referencedRelation: "task_assignees_view"
            referencedColumns: ["task_id"]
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
            referencedRelation: "tasks_with_assignee"
            referencedColumns: ["task_id"]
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
      embedding_jobs: {
        Row: {
          content: string
          content_hash: string
          created_at: string
          created_by: string
          entity_id: string
          entity_type: string
          id: string
          last_error: string | null
          max_retries: number
          priority: number
          processed_at: string | null
          processing_time_ms: number | null
          retry_count: number
          status: string
          updated_at: string
        }
        Insert: {
          content: string
          content_hash: string
          created_at?: string
          created_by: string
          entity_id: string
          entity_type: string
          id?: string
          last_error?: string | null
          max_retries?: number
          priority?: number
          processed_at?: string | null
          processing_time_ms?: number | null
          retry_count?: number
          status?: string
          updated_at?: string
        }
        Update: {
          content?: string
          content_hash?: string
          created_at?: string
          created_by?: string
          entity_id?: string
          entity_type?: string
          id?: string
          last_error?: string | null
          max_retries?: number
          priority?: number
          processed_at?: string | null
          processing_time_ms?: number | null
          retry_count?: number
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "embedding_jobs_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "user_ai_usage_summary"
            referencedColumns: ["user_id"]
          },
        ]
      }
      embedding_migration_log: {
        Row: {
          error_message: string | null
          id: string
          migrated_at: string | null
          migration_time_ms: number | null
          new_dimension: number | null
          notebook_id: string
          old_dimension: number | null
          success: boolean | null
          token_usage: number | null
        }
        Insert: {
          error_message?: string | null
          id?: string
          migrated_at?: string | null
          migration_time_ms?: number | null
          new_dimension?: number | null
          notebook_id: string
          old_dimension?: number | null
          success?: boolean | null
          token_usage?: number | null
        }
        Update: {
          error_message?: string | null
          id?: string
          migrated_at?: string | null
          migration_time_ms?: number | null
          new_dimension?: number | null
          notebook_id?: string
          old_dimension?: number | null
          success?: boolean | null
          token_usage?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "embedding_migration_log_notebook_id_fkey"
            columns: ["notebook_id"]
            isOneToOne: true
            referencedRelation: "notebook_version_stats"
            referencedColumns: ["notebook_id"]
          },
          {
            foreignKeyName: "embedding_migration_log_notebook_id_fkey"
            columns: ["notebook_id"]
            isOneToOne: true
            referencedRelation: "notebooks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "embedding_migration_log_notebook_id_fkey"
            columns: ["notebook_id"]
            isOneToOne: true
            referencedRelation: "notebooks_with_creator"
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
          {
            foreignKeyName: "notebook_tag_stats_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "v_risk_projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notebook_tag_stats_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "v_task_stats"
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
          content_embedding_v2: string | null
          content_embedding_v4: string | null
          content_hash: string | null
          content_preview: string | null
          content_type: string | null
          created_at: string | null
          created_by: string | null
          document_type: string | null
          embedding_generated_at: string | null
          embedding_hash: string | null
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
          content_embedding_v2?: string | null
          content_embedding_v4?: string | null
          content_hash?: string | null
          content_preview?: string | null
          content_type?: string | null
          created_at?: string | null
          created_by?: string | null
          document_type?: string | null
          embedding_generated_at?: string | null
          embedding_hash?: string | null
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
          content_embedding_v2?: string | null
          content_embedding_v4?: string | null
          content_hash?: string | null
          content_preview?: string | null
          content_type?: string | null
          created_at?: string | null
          created_by?: string | null
          document_type?: string | null
          embedding_generated_at?: string | null
          embedding_hash?: string | null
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
            foreignKeyName: "fk_notebooks_category_project_group"
            columns: ["category"]
            isOneToOne: false
            referencedRelation: "v_project_stats"
            referencedColumns: ["project_group_id"]
          },
          {
            foreignKeyName: "notebooks_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "user_ai_usage_summary"
            referencedColumns: ["user_id"]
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
            isOneToOne: false
            referencedRelation: "projects_with_creator"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notebooks_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "v_project_statistics"
            referencedColumns: ["project_id"]
          },
          {
            foreignKeyName: "notebooks_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "v_risk_projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notebooks_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "v_task_stats"
            referencedColumns: ["project_id"]
          },
          {
            foreignKeyName: "notebooks_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "task_assignees_view"
            referencedColumns: ["task_id"]
          },
          {
            foreignKeyName: "notebooks_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notebooks_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks_with_assignee"
            referencedColumns: ["task_id"]
          },
          {
            foreignKeyName: "notebooks_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks_with_creator"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notebooks_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "notebook_version_stats"
            referencedColumns: ["notebook_id"]
          },
          {
            foreignKeyName: "notebooks_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "notebooks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notebooks_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "notebooks_with_creator"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notebooks_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "user_ai_usage_summary"
            referencedColumns: ["user_id"]
          },
        ]
      }
      project_baselines: {
        Row: {
          approved_by: string | null
          baseline_data: Json
          baseline_date: string
          baseline_name: string
          baseline_type: string | null
          created_at: string | null
          id: string
          is_current: boolean | null
          project_id: string | null
        }
        Insert: {
          approved_by?: string | null
          baseline_data: Json
          baseline_date: string
          baseline_name: string
          baseline_type?: string | null
          created_at?: string | null
          id?: string
          is_current?: boolean | null
          project_id?: string | null
        }
        Update: {
          approved_by?: string | null
          baseline_data?: Json
          baseline_date?: string
          baseline_name?: string
          baseline_type?: string | null
          created_at?: string | null
          id?: string
          is_current?: boolean | null
          project_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "project_baselines_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_baselines_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects_with_creator"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_baselines_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "v_project_statistics"
            referencedColumns: ["project_id"]
          },
          {
            foreignKeyName: "project_baselines_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "v_risk_projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_baselines_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "v_task_stats"
            referencedColumns: ["project_id"]
          },
        ]
      }
      project_budgets: {
        Row: {
          actual_cost: number | null
          budget_id: string | null
          budget_name: string | null
          category: string | null
          created_at: string | null
          currency: string | null
          description: string | null
          earned_value: number | null
          id: string
          planned_value: number | null
          project_id: string
          status: string | null
          total_budget: number | null
          updated_at: string | null
        }
        Insert: {
          actual_cost?: number | null
          budget_id?: string | null
          budget_name?: string | null
          category?: string | null
          created_at?: string | null
          currency?: string | null
          description?: string | null
          earned_value?: number | null
          id?: string
          planned_value?: number | null
          project_id: string
          status?: string | null
          total_budget?: number | null
          updated_at?: string | null
        }
        Update: {
          actual_cost?: number | null
          budget_id?: string | null
          budget_name?: string | null
          category?: string | null
          created_at?: string | null
          currency?: string | null
          description?: string | null
          earned_value?: number | null
          id?: string
          planned_value?: number | null
          project_id?: string
          status?: string | null
          total_budget?: number | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "project_budgets_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_budgets_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects_with_creator"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_budgets_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "v_project_statistics"
            referencedColumns: ["project_id"]
          },
          {
            foreignKeyName: "project_budgets_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "v_risk_projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_budgets_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "v_task_stats"
            referencedColumns: ["project_id"]
          },
        ]
      }
      project_decomposition_history: {
        Row: {
          ai_model_used: string | null
          created_at: string | null
          final_project_id: string | null
          generated_structure: Json
          id: string
          original_description: string
          processing_time: number | null
          satisfaction_score: number | null
          template_used_id: string | null
          user_modifications: Json | null
        }
        Insert: {
          ai_model_used?: string | null
          created_at?: string | null
          final_project_id?: string | null
          generated_structure: Json
          id?: string
          original_description: string
          processing_time?: number | null
          satisfaction_score?: number | null
          template_used_id?: string | null
          user_modifications?: Json | null
        }
        Update: {
          ai_model_used?: string | null
          created_at?: string | null
          final_project_id?: string | null
          generated_structure?: Json
          id?: string
          original_description?: string
          processing_time?: number | null
          satisfaction_score?: number | null
          template_used_id?: string | null
          user_modifications?: Json | null
        }
        Relationships: []
      }
      project_groups: {
        Row: {
          color: string | null
          created_at: string | null
          description: string | null
          display_order: number | null
          id: string
          name: string
          sort_order: number | null
          updated_at: string | null
        }
        Insert: {
          color?: string | null
          created_at?: string | null
          description?: string | null
          display_order?: number | null
          id?: string
          name: string
          sort_order?: number | null
          updated_at?: string | null
        }
        Update: {
          color?: string | null
          created_at?: string | null
          description?: string | null
          display_order?: number | null
          id?: string
          name?: string
          sort_order?: number | null
          updated_at?: string | null
        }
        Relationships: []
      }
      project_members: {
        Row: {
          actual_hours: number | null
          allocated_hours: number | null
          created_at: string | null
          id: string
          joined_at: string | null
          project_id: string
          role: string
          updated_at: string | null
          user_id: string
        }
        Insert: {
          actual_hours?: number | null
          allocated_hours?: number | null
          created_at?: string | null
          id?: string
          joined_at?: string | null
          project_id: string
          role?: string
          updated_at?: string | null
          user_id: string
        }
        Update: {
          actual_hours?: number | null
          allocated_hours?: number | null
          created_at?: string | null
          id?: string
          joined_at?: string | null
          project_id?: string
          role?: string
          updated_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_members_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_members_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects_with_creator"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_members_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "v_project_statistics"
            referencedColumns: ["project_id"]
          },
          {
            foreignKeyName: "project_members_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "v_risk_projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_members_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "v_task_stats"
            referencedColumns: ["project_id"]
          },
          {
            foreignKeyName: "project_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      project_milestones: {
        Row: {
          completed_at: string | null
          created_at: string
          description: string | null
          id: string
          project_id: string
          related_task_ids: string[] | null
          status: string
          target_date: string
          title: string
          updated_at: string
          user_id: string
        }
        Insert: {
          completed_at?: string | null
          created_at?: string
          description?: string | null
          id?: string
          project_id: string
          related_task_ids?: string[] | null
          status?: string
          target_date: string
          title: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          description?: string | null
          id?: string
          project_id?: string
          related_task_ids?: string[] | null
          status?: string
          target_date?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_milestones_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_milestones_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects_with_creator"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_milestones_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "v_project_statistics"
            referencedColumns: ["project_id"]
          },
          {
            foreignKeyName: "project_milestones_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "v_risk_projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_milestones_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "v_task_stats"
            referencedColumns: ["project_id"]
          },
          {
            foreignKeyName: "project_milestones_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "user_ai_usage_summary"
            referencedColumns: ["user_id"]
          },
        ]
      }
      project_risks: {
        Row: {
          category: string | null
          contingency_plan: string | null
          created_at: string | null
          description: string | null
          due_date: string | null
          id: string
          impact: number | null
          mitigation_plan: string | null
          owner: string | null
          probability: number | null
          project_id: string | null
          response_strategy: string | null
          risk_id: string
          risk_name: string
          risk_score: number | null
          status: string | null
          updated_at: string | null
        }
        Insert: {
          category?: string | null
          contingency_plan?: string | null
          created_at?: string | null
          description?: string | null
          due_date?: string | null
          id?: string
          impact?: number | null
          mitigation_plan?: string | null
          owner?: string | null
          probability?: number | null
          project_id?: string | null
          response_strategy?: string | null
          risk_id: string
          risk_name: string
          risk_score?: number | null
          status?: string | null
          updated_at?: string | null
        }
        Update: {
          category?: string | null
          contingency_plan?: string | null
          created_at?: string | null
          description?: string | null
          due_date?: string | null
          id?: string
          impact?: number | null
          mitigation_plan?: string | null
          owner?: string | null
          probability?: number | null
          project_id?: string | null
          response_strategy?: string | null
          risk_id?: string
          risk_name?: string
          risk_score?: number | null
          status?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "project_risks_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_risks_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects_with_creator"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_risks_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "v_project_statistics"
            referencedColumns: ["project_id"]
          },
          {
            foreignKeyName: "project_risks_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "v_risk_projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_risks_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "v_task_stats"
            referencedColumns: ["project_id"]
          },
        ]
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
        Relationships: [
          {
            foreignKeyName: "project_tags_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_tags_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects_with_creator"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_tags_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "v_project_statistics"
            referencedColumns: ["project_id"]
          },
          {
            foreignKeyName: "project_tags_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "v_risk_projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_tags_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "v_task_stats"
            referencedColumns: ["project_id"]
          },
          {
            foreignKeyName: "project_tags_tag_id_fkey"
            columns: ["tag_id"]
            isOneToOne: false
            referencedRelation: "tags"
            referencedColumns: ["id"]
          },
        ]
      }
      project_templates: {
        Row: {
          category: string
          color: string | null
          created_at: string
          created_by: string | null
          description: string | null
          icon: string | null
          id: string
          is_public: boolean | null
          name: string
          structure: Json
          updated_at: string
        }
        Insert: {
          category: string
          color?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          icon?: string | null
          id: string
          is_public?: boolean | null
          name: string
          structure: Json
          updated_at?: string
        }
        Update: {
          category?: string
          color?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          icon?: string | null
          id?: string
          is_public?: boolean | null
          name?: string
          structure?: Json
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_templates_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "user_ai_usage_summary"
            referencedColumns: ["user_id"]
          },
        ]
      }
      projects: {
        Row: {
          actual_end_date: string | null
          ai_conversation_id: string | null
          ai_generated: boolean | null
          budget: number | null
          completed_task_count: number | null
          created_at: string | null
          created_by: string | null
          currency: string | null
          description: string | null
          description_embedding_v4: string | null
          doc_url: string | null
          embedding_generated_at: string | null
          embedding_hash: string | null
          end_date: string | null
          estimated_end_date: string | null
          goals: string | null
          id: string
          is_archived: boolean
          is_category_pinned: boolean | null
          is_featured: boolean
          name: string
          okr_key_results: Json
          okr_objective: string | null
          owner: string | null
          priority: string | null
          progress_auto: number | null
          progress_percentage: number | null
          project_group_id: string | null
          risk_register: Json
          start_date: string | null
          status: string | null
          task_count: number | null
          updated_at: string | null
          user_id: string
        }
        Insert: {
          actual_end_date?: string | null
          ai_conversation_id?: string | null
          ai_generated?: boolean | null
          budget?: number | null
          completed_task_count?: number | null
          created_at?: string | null
          created_by?: string | null
          currency?: string | null
          description?: string | null
          description_embedding_v4?: string | null
          doc_url?: string | null
          embedding_generated_at?: string | null
          embedding_hash?: string | null
          end_date?: string | null
          estimated_end_date?: string | null
          goals?: string | null
          id?: string
          is_archived?: boolean
          is_category_pinned?: boolean | null
          is_featured?: boolean
          name: string
          okr_key_results?: Json
          okr_objective?: string | null
          owner?: string | null
          priority?: string | null
          progress_auto?: number | null
          progress_percentage?: number | null
          project_group_id?: string | null
          risk_register?: Json
          start_date?: string | null
          status?: string | null
          task_count?: number | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          actual_end_date?: string | null
          ai_conversation_id?: string | null
          ai_generated?: boolean | null
          budget?: number | null
          completed_task_count?: number | null
          created_at?: string | null
          created_by?: string | null
          currency?: string | null
          description?: string | null
          description_embedding_v4?: string | null
          doc_url?: string | null
          embedding_generated_at?: string | null
          embedding_hash?: string | null
          end_date?: string | null
          estimated_end_date?: string | null
          goals?: string | null
          id?: string
          is_archived?: boolean
          is_category_pinned?: boolean | null
          is_featured?: boolean
          name?: string
          okr_key_results?: Json
          okr_objective?: string | null
          owner?: string | null
          priority?: string | null
          progress_auto?: number | null
          progress_percentage?: number | null
          project_group_id?: string | null
          risk_register?: Json
          start_date?: string | null
          status?: string | null
          task_count?: number | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_projects_user"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "user_ai_usage_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "projects_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "user_ai_usage_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "projects_project_group_id_fkey"
            columns: ["project_group_id"]
            isOneToOne: false
            referencedRelation: "project_groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "projects_project_group_id_fkey"
            columns: ["project_group_id"]
            isOneToOne: false
            referencedRelation: "v_project_stats"
            referencedColumns: ["project_group_id"]
          },
        ]
      }
      qa_conversations: {
        Row: {
          ai_response: string
          context_sources: Json | null
          created_at: string | null
          id: string
          processing_time: number | null
          response_rating: number | null
          session_id: string | null
          token_usage: Json | null
          user_question: string
        }
        Insert: {
          ai_response: string
          context_sources?: Json | null
          created_at?: string | null
          id?: string
          processing_time?: number | null
          response_rating?: number | null
          session_id?: string | null
          token_usage?: Json | null
          user_question: string
        }
        Update: {
          ai_response?: string
          context_sources?: Json | null
          created_at?: string | null
          id?: string
          processing_time?: number | null
          response_rating?: number | null
          session_id?: string | null
          token_usage?: Json | null
          user_question?: string
        }
        Relationships: [
          {
            foreignKeyName: "qa_conversations_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "qa_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      qa_sessions: {
        Row: {
          conversation_count: number | null
          created_at: string | null
          id: string
          session_title: string | null
          updated_at: string | null
        }
        Insert: {
          conversation_count?: number | null
          created_at?: string | null
          id?: string
          session_title?: string | null
          updated_at?: string | null
        }
        Update: {
          conversation_count?: number | null
          created_at?: string | null
          id?: string
          session_title?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
      recommendation_feedbacks: {
        Row: {
          created_at: string | null
          feedback_context: Json | null
          feedback_type: string
          id: string
          recommendation_type: string
          recommended_entity_id: string
          similarity_score: number
          source_entity_id: string
          source_entity_type: string
          user_id: string
        }
        Insert: {
          created_at?: string | null
          feedback_context?: Json | null
          feedback_type: string
          id?: string
          recommendation_type: string
          recommended_entity_id: string
          similarity_score: number
          source_entity_id: string
          source_entity_type: string
          user_id: string
        }
        Update: {
          created_at?: string | null
          feedback_context?: Json | null
          feedback_type?: string
          id?: string
          recommendation_type?: string
          recommended_entity_id?: string
          similarity_score?: number
          source_entity_id?: string
          source_entity_type?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "recommendation_feedbacks_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "user_ai_usage_summary"
            referencedColumns: ["user_id"]
          },
        ]
      }
      recommendation_quality_metrics: {
        Row: {
          acceptance_rate: number | null
          accepted_count: number | null
          avg_similarity_score: number | null
          id: string
          recommendation_type: string
          reference_rate: number | null
          referenced_count: number | null
          rejected_count: number | null
          rejection_rate: number | null
          time_bucket: string
          total_feedbacks: number | null
          total_recommendations: number | null
          updated_at: string | null
        }
        Insert: {
          acceptance_rate?: number | null
          accepted_count?: number | null
          avg_similarity_score?: number | null
          id?: string
          recommendation_type: string
          reference_rate?: number | null
          referenced_count?: number | null
          rejected_count?: number | null
          rejection_rate?: number | null
          time_bucket: string
          total_feedbacks?: number | null
          total_recommendations?: number | null
          updated_at?: string | null
        }
        Update: {
          acceptance_rate?: number | null
          accepted_count?: number | null
          avg_similarity_score?: number | null
          id?: string
          recommendation_type?: string
          reference_rate?: number | null
          referenced_count?: number | null
          rejected_count?: number | null
          rejection_rate?: number | null
          time_bucket?: string
          total_feedbacks?: number | null
          total_recommendations?: number | null
          updated_at?: string | null
        }
        Relationships: []
      }
      resource_allocations: {
        Row: {
          allocated_hours: number
          created_at: string | null
          end_date: string
          id: string
          project_id: string | null
          resource_id: string | null
          start_date: string
          task_id: string | null
          utilization_rate: number | null
        }
        Insert: {
          allocated_hours: number
          created_at?: string | null
          end_date: string
          id?: string
          project_id?: string | null
          resource_id?: string | null
          start_date: string
          task_id?: string | null
          utilization_rate?: number | null
        }
        Update: {
          allocated_hours?: number
          created_at?: string | null
          end_date?: string
          id?: string
          project_id?: string | null
          resource_id?: string | null
          start_date?: string
          task_id?: string | null
          utilization_rate?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "resource_allocations_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "resource_allocations_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects_with_creator"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "resource_allocations_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "v_project_statistics"
            referencedColumns: ["project_id"]
          },
          {
            foreignKeyName: "resource_allocations_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "v_risk_projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "resource_allocations_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "v_task_stats"
            referencedColumns: ["project_id"]
          },
          {
            foreignKeyName: "resource_allocations_resource_id_fkey"
            columns: ["resource_id"]
            isOneToOne: false
            referencedRelation: "resources"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "resource_allocations_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "task_assignees_view"
            referencedColumns: ["task_id"]
          },
          {
            foreignKeyName: "resource_allocations_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "resource_allocations_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks_with_assignee"
            referencedColumns: ["task_id"]
          },
          {
            foreignKeyName: "resource_allocations_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks_with_creator"
            referencedColumns: ["id"]
          },
        ]
      }
      resources: {
        Row: {
          availability_hours: number | null
          cost_per_hour: number | null
          created_at: string | null
          department: string | null
          efficiency_rating: number | null
          id: string
          name: string
          skills: string[] | null
          type: string | null
        }
        Insert: {
          availability_hours?: number | null
          cost_per_hour?: number | null
          created_at?: string | null
          department?: string | null
          efficiency_rating?: number | null
          id?: string
          name: string
          skills?: string[] | null
          type?: string | null
        }
        Update: {
          availability_hours?: number | null
          cost_per_hour?: number | null
          created_at?: string | null
          department?: string | null
          efficiency_rating?: number | null
          id?: string
          name?: string
          skills?: string[] | null
          type?: string | null
        }
        Relationships: []
      }
      schedule_alerts: {
        Row: {
          created_at: string | null
          current_value: number | null
          id: string
          is_active: boolean | null
          message: string
          project_id: string | null
          recommended_actions: string[] | null
          resolved_at: string | null
          rule_type: string
          severity: string
          threshold_value: number | null
          trigger_condition: string
        }
        Insert: {
          created_at?: string | null
          current_value?: number | null
          id?: string
          is_active?: boolean | null
          message: string
          project_id?: string | null
          recommended_actions?: string[] | null
          resolved_at?: string | null
          rule_type: string
          severity?: string
          threshold_value?: number | null
          trigger_condition: string
        }
        Update: {
          created_at?: string | null
          current_value?: number | null
          id?: string
          is_active?: boolean | null
          message?: string
          project_id?: string | null
          recommended_actions?: string[] | null
          resolved_at?: string | null
          rule_type?: string
          severity?: string
          threshold_value?: number | null
          trigger_condition?: string
        }
        Relationships: [
          {
            foreignKeyName: "schedule_alerts_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "schedule_alerts_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects_with_creator"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "schedule_alerts_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "v_project_statistics"
            referencedColumns: ["project_id"]
          },
          {
            foreignKeyName: "schedule_alerts_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "v_risk_projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "schedule_alerts_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "v_task_stats"
            referencedColumns: ["project_id"]
          },
        ]
      }
      smart_suggestions: {
        Row: {
          confidence_score: number | null
          created_at: string | null
          id: string
          implemented_at: string | null
          status: string | null
          suggestion_content: string
          suggestion_title: string
          suggestion_type: string
          target_id: string
          target_type: string
        }
        Insert: {
          confidence_score?: number | null
          created_at?: string | null
          id?: string
          implemented_at?: string | null
          status?: string | null
          suggestion_content: string
          suggestion_title: string
          suggestion_type: string
          target_id: string
          target_type: string
        }
        Update: {
          confidence_score?: number | null
          created_at?: string | null
          id?: string
          implemented_at?: string | null
          status?: string | null
          suggestion_content?: string
          suggestion_title?: string
          suggestion_type?: string
          target_id?: string
          target_type?: string
        }
        Relationships: []
      }
      subtask_dependencies: {
        Row: {
          created_at: string | null
          dependency_type: string | null
          id: string
          predecessor_id: string | null
          successor_id: string | null
        }
        Insert: {
          created_at?: string | null
          dependency_type?: string | null
          id?: string
          predecessor_id?: string | null
          successor_id?: string | null
        }
        Update: {
          created_at?: string | null
          dependency_type?: string | null
          id?: string
          predecessor_id?: string | null
          successor_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "subtask_dependencies_predecessor_id_fkey"
            columns: ["predecessor_id"]
            isOneToOne: false
            referencedRelation: "subtasks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subtask_dependencies_successor_id_fkey"
            columns: ["successor_id"]
            isOneToOne: false
            referencedRelation: "subtasks"
            referencedColumns: ["id"]
          },
        ]
      }
      subtasks: {
        Row: {
          actual_cost: number | null
          budget: number | null
          created_at: string | null
          created_by: string | null
          description: string | null
          due_date: string | null
          estimated_cost: number | null
          id: string
          name: string
          owner: string | null
          position: number | null
          priority: string | null
          start_date: string | null
          status: string | null
          task_id: string | null
          updated_at: string | null
          user_id: string | null
        }
        Insert: {
          actual_cost?: number | null
          budget?: number | null
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          due_date?: string | null
          estimated_cost?: number | null
          id?: string
          name: string
          owner?: string | null
          position?: number | null
          priority?: string | null
          start_date?: string | null
          status?: string | null
          task_id?: string | null
          updated_at?: string | null
          user_id?: string | null
        }
        Update: {
          actual_cost?: number | null
          budget?: number | null
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          due_date?: string | null
          estimated_cost?: number | null
          id?: string
          name?: string
          owner?: string | null
          position?: number | null
          priority?: string | null
          start_date?: string | null
          status?: string | null
          task_id?: string | null
          updated_at?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "subtasks_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "user_ai_usage_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "subtasks_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "task_assignees_view"
            referencedColumns: ["task_id"]
          },
          {
            foreignKeyName: "subtasks_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subtasks_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks_with_assignee"
            referencedColumns: ["task_id"]
          },
          {
            foreignKeyName: "subtasks_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks_with_creator"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subtasks_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "user_ai_usage_summary"
            referencedColumns: ["user_id"]
          },
        ]
      }
      tags: {
        Row: {
          color: string | null
          created_at: string | null
          id: string
          name: string
        }
        Insert: {
          color?: string | null
          created_at?: string | null
          id?: string
          name: string
        }
        Update: {
          color?: string | null
          created_at?: string | null
          id?: string
          name?: string
        }
        Relationships: []
      }
      task_assignees: {
        Row: {
          assigned_at: string | null
          assigned_by: string | null
          created_at: string | null
          id: string
          role: string | null
          task_id: string
          user_id: string
        }
        Insert: {
          assigned_at?: string | null
          assigned_by?: string | null
          created_at?: string | null
          id?: string
          role?: string | null
          task_id: string
          user_id: string
        }
        Update: {
          assigned_at?: string | null
          assigned_by?: string | null
          created_at?: string | null
          id?: string
          role?: string | null
          task_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "task_assignees_assigned_by_fkey"
            columns: ["assigned_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_assignees_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "task_assignees_view"
            referencedColumns: ["task_id"]
          },
          {
            foreignKeyName: "task_assignees_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_assignees_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks_with_assignee"
            referencedColumns: ["task_id"]
          },
          {
            foreignKeyName: "task_assignees_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks_with_creator"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_assignees_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      task_assignees_backup: {
        Row: {
          assigned_at: string | null
          assigned_by: string | null
          backup_time: string | null
          created_at: string | null
          id: string | null
          role: string | null
          task_id: string | null
          user_id: string | null
        }
        Insert: {
          assigned_at?: string | null
          assigned_by?: string | null
          backup_time?: string | null
          created_at?: string | null
          id?: string | null
          role?: string | null
          task_id?: string | null
          user_id?: string | null
        }
        Update: {
          assigned_at?: string | null
          assigned_by?: string | null
          backup_time?: string | null
          created_at?: string | null
          id?: string | null
          role?: string | null
          task_id?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      task_tags: {
        Row: {
          tag_id: string
          task_id: string
        }
        Insert: {
          tag_id: string
          task_id: string
        }
        Update: {
          tag_id?: string
          task_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "task_tags_tag_id_fkey"
            columns: ["tag_id"]
            isOneToOne: false
            referencedRelation: "tags"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_tags_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "task_assignees_view"
            referencedColumns: ["task_id"]
          },
          {
            foreignKeyName: "task_tags_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_tags_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks_with_assignee"
            referencedColumns: ["task_id"]
          },
          {
            foreignKeyName: "task_tags_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks_with_creator"
            referencedColumns: ["id"]
          },
        ]
      }
      tasks: {
        Row: {
          actual_cost: number | null
          actual_hours: number | null
          assigned_to: string | null
          budget: number | null
          completed_subtask_count: number | null
          created_at: string | null
          created_by: string | null
          description: string | null
          description_embedding_v4: string | null
          doc_url: string | null
          due_date: string | null
          embedding_generated_at: string | null
          embedding_hash: string | null
          end_date: string | null
          estimated_cost: number | null
          estimated_hours: number | null
          id: string
          manual_urgency: boolean | null
          name: string
          owner: string | null
          position: number | null
          priority: string | null
          project_id: string | null
          start_date: string | null
          status: string | null
          subtask_count: number | null
          total_time_minutes: number | null
          updated_at: string | null
          user_id: string
        }
        Insert: {
          actual_cost?: number | null
          actual_hours?: number | null
          assigned_to?: string | null
          budget?: number | null
          completed_subtask_count?: number | null
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          description_embedding_v4?: string | null
          doc_url?: string | null
          due_date?: string | null
          embedding_generated_at?: string | null
          embedding_hash?: string | null
          end_date?: string | null
          estimated_cost?: number | null
          estimated_hours?: number | null
          id?: string
          manual_urgency?: boolean | null
          name: string
          owner?: string | null
          position?: number | null
          priority?: string | null
          project_id?: string | null
          start_date?: string | null
          status?: string | null
          subtask_count?: number | null
          total_time_minutes?: number | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          actual_cost?: number | null
          actual_hours?: number | null
          assigned_to?: string | null
          budget?: number | null
          completed_subtask_count?: number | null
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          description_embedding_v4?: string | null
          doc_url?: string | null
          due_date?: string | null
          embedding_generated_at?: string | null
          embedding_hash?: string | null
          end_date?: string | null
          estimated_cost?: number | null
          estimated_hours?: number | null
          id?: string
          manual_urgency?: boolean | null
          name?: string
          owner?: string | null
          position?: number | null
          priority?: string | null
          project_id?: string | null
          start_date?: string | null
          status?: string | null
          subtask_count?: number | null
          total_time_minutes?: number | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_tasks_user"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "user_ai_usage_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "tasks_assigned_to_fkey"
            columns: ["assigned_to"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "user_ai_usage_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "tasks_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects_with_creator"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "v_project_statistics"
            referencedColumns: ["project_id"]
          },
          {
            foreignKeyName: "tasks_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "v_risk_projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "v_task_stats"
            referencedColumns: ["project_id"]
          },
        ]
      }
      time_entries: {
        Row: {
          created_at: string | null
          description: string | null
          duration_minutes: number | null
          end_time: string | null
          id: string
          project_id: string | null
          start_time: string
          task_id: string | null
        }
        Insert: {
          created_at?: string | null
          description?: string | null
          duration_minutes?: number | null
          end_time?: string | null
          id?: string
          project_id?: string | null
          start_time: string
          task_id?: string | null
        }
        Update: {
          created_at?: string | null
          description?: string | null
          duration_minutes?: number | null
          end_time?: string | null
          id?: string
          project_id?: string | null
          start_time?: string
          task_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "time_entries_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "task_assignees_view"
            referencedColumns: ["task_id"]
          },
          {
            foreignKeyName: "time_entries_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "time_entries_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks_with_assignee"
            referencedColumns: ["task_id"]
          },
          {
            foreignKeyName: "time_entries_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks_with_creator"
            referencedColumns: ["id"]
          },
        ]
      }
      user_preferences: {
        Row: {
          created_at: string | null
          id: string
          preference_data: Json
          preference_type: string
          success_rate: number | null
          updated_at: string | null
          usage_count: number | null
        }
        Insert: {
          created_at?: string | null
          id?: string
          preference_data: Json
          preference_type: string
          success_rate?: number | null
          updated_at?: string | null
          usage_count?: number | null
        }
        Update: {
          created_at?: string | null
          id?: string
          preference_data?: Json
          preference_type?: string
          success_rate?: number | null
          updated_at?: string | null
          usage_count?: number | null
        }
        Relationships: []
      }
      user_settings: {
        Row: {
          created_at: string | null
          id: string
          timezone_mode: string | null
          timezone_updated_at: string | null
          timezone_value: string | null
          updated_at: string | null
          user_id: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          timezone_mode?: string | null
          timezone_updated_at?: string | null
          timezone_value?: string | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          timezone_mode?: string | null
          timezone_updated_at?: string | null
          timezone_value?: string | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_settings_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "user_ai_usage_summary"
            referencedColumns: ["user_id"]
          },
        ]
      }
      users: {
        Row: {
          auth_user_id: string | null
          avatar: string | null
          created_at: string | null
          department: string | null
          email: string
          hourly_rate: number | null
          id: string
          max_weekly_hours: number | null
          name: string
          position: string | null
          role: string
          skills: Json | null
          status: string
          updated_at: string | null
        }
        Insert: {
          auth_user_id?: string | null
          avatar?: string | null
          created_at?: string | null
          department?: string | null
          email: string
          hourly_rate?: number | null
          id?: string
          max_weekly_hours?: number | null
          name: string
          position?: string | null
          role?: string
          skills?: Json | null
          status?: string
          updated_at?: string | null
        }
        Update: {
          auth_user_id?: string | null
          avatar?: string | null
          created_at?: string | null
          department?: string | null
          email?: string
          hourly_rate?: number | null
          id?: string
          max_weekly_hours?: number | null
          name?: string
          position?: string | null
          role?: string
          skills?: Json | null
          status?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "users_auth_user_id_fkey"
            columns: ["auth_user_id"]
            isOneToOne: false
            referencedRelation: "user_ai_usage_summary"
            referencedColumns: ["user_id"]
          },
        ]
      }
      vector_embeddings: {
        Row: {
          content_hash: string
          created_at: string
          created_by: string
          embedding: string
          entity_id: string
          entity_type: string
          id: string
          model: string
          updated_at: string
        }
        Insert: {
          content_hash: string
          created_at?: string
          created_by: string
          embedding: string
          entity_id: string
          entity_type: string
          id?: string
          model?: string
          updated_at?: string
        }
        Update: {
          content_hash?: string
          created_at?: string
          created_by?: string
          embedding?: string
          entity_id?: string
          entity_type?: string
          id?: string
          model?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "vector_embeddings_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "user_ai_usage_summary"
            referencedColumns: ["user_id"]
          },
        ]
      }
    }
    Views: {
      notebook_embedding_stats: {
        Row: {
          active_with_embedding: number | null
          embedding_coverage_percent: number | null
          needs_embedding: number | null
          notebooks_with_embedding: number | null
          recently_generated: number | null
          total_notebooks: number | null
        }
        Relationships: []
      }
      notebook_embedding_stats_v2: {
        Row: {
          needs_embedding: number | null
          notebooks_with_1024d: number | null
          notebooks_with_1536d: number | null
          notebooks_with_3072d: number | null
          recently_generated: number | null
          total_notebooks: number | null
          v4_coverage_percent: number | null
        }
        Relationships: []
      }
      notebook_version_comparison: {
        Row: {
          content_diff_chars: number | null
          notebook_id: string | null
          time_diff_seconds: number | null
          version1_date: string | null
          version1_id: string | null
          version1_number: number | null
          version2_date: string | null
          version2_id: string | null
          version2_number: number | null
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
      notebook_version_stats: {
        Row: {
          avg_content_length: number | null
          first_version_date: string | null
          last_version_date: string | null
          latest_version: number | null
          notebook_id: string | null
          notebook_title: string | null
          total_storage_bytes: number | null
          total_versions: number | null
        }
        Relationships: []
      }
      notebooks_with_creator: {
        Row: {
          category: string | null
          category_name: string | null
          content: string | null
          content_preview: string | null
          content_type: string | null
          created_at: string | null
          created_by: string | null
          creator_email: string | null
          creator_name: string | null
          id: string | null
          is_archived: boolean | null
          is_favorite: boolean | null
          is_template: boolean | null
          project_id: string | null
          project_name: string | null
          search_vector: unknown | null
          tags: string[] | null
          task_id: string | null
          task_name: string | null
          template_id: string | null
          title: string | null
          type: string | null
          updated_at: string | null
          user_id: string | null
          version: number | null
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
            foreignKeyName: "fk_notebooks_category_project_group"
            columns: ["category"]
            isOneToOne: false
            referencedRelation: "v_project_stats"
            referencedColumns: ["project_group_id"]
          },
          {
            foreignKeyName: "notebooks_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "user_ai_usage_summary"
            referencedColumns: ["user_id"]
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
            isOneToOne: false
            referencedRelation: "projects_with_creator"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notebooks_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "v_project_statistics"
            referencedColumns: ["project_id"]
          },
          {
            foreignKeyName: "notebooks_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "v_risk_projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notebooks_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "v_task_stats"
            referencedColumns: ["project_id"]
          },
          {
            foreignKeyName: "notebooks_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "task_assignees_view"
            referencedColumns: ["task_id"]
          },
          {
            foreignKeyName: "notebooks_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notebooks_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks_with_assignee"
            referencedColumns: ["task_id"]
          },
          {
            foreignKeyName: "notebooks_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks_with_creator"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notebooks_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "notebook_version_stats"
            referencedColumns: ["notebook_id"]
          },
          {
            foreignKeyName: "notebooks_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "notebooks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notebooks_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "notebooks_with_creator"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notebooks_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "user_ai_usage_summary"
            referencedColumns: ["user_id"]
          },
        ]
      }
      popular_searches: {
        Row: {
          avg_results: number | null
          last_searched: string | null
          search_count: number | null
          search_query: string | null
        }
        Relationships: []
      }
      project_embedding_stats: {
        Row: {
          embedding_coverage_percent: number | null
          needs_embedding: number | null
          projects_with_embedding: number | null
          recently_generated: number | null
          total_projects: number | null
        }
        Relationships: []
      }
      projects_with_creator: {
        Row: {
          actual_end_date: string | null
          budget: number | null
          created_at: string | null
          created_by: string | null
          creator_email: string | null
          creator_name: string | null
          currency: string | null
          description: string | null
          doc_url: string | null
          end_date: string | null
          estimated_end_date: string | null
          goals: string | null
          id: string | null
          name: string | null
          owner: string | null
          priority: string | null
          progress_percentage: number | null
          project_group_id: string | null
          start_date: string | null
          status: string | null
          updated_at: string | null
        }
        Relationships: [
          {
            foreignKeyName: "projects_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "user_ai_usage_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "projects_project_group_id_fkey"
            columns: ["project_group_id"]
            isOneToOne: false
            referencedRelation: "project_groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "projects_project_group_id_fkey"
            columns: ["project_group_id"]
            isOneToOne: false
            referencedRelation: "v_project_stats"
            referencedColumns: ["project_group_id"]
          },
        ]
      }
      recommendation_quality_dashboard: {
        Row: {
          acceptance_rate_24h_percent: number | null
          acceptance_rate_percent: number | null
          accepted_count: number | null
          avg_similarity_score: number | null
          feedbacks_24h: number | null
          recommendation_type: string | null
          reference_rate_percent: number | null
          referenced_count: number | null
          rejected_count: number | null
          rejection_rate_percent: number | null
          total_feedbacks: number | null
        }
        Relationships: []
      }
      task_assignees_view: {
        Row: {
          assigned_at: string | null
          assignee_id: string | null
          created_at: string | null
          role: string | null
          task_id: string | null
          task_name: string | null
          task_status: string | null
          user_avatar: string | null
          user_email: string | null
          user_id: string | null
          user_name: string | null
        }
        Relationships: [
          {
            foreignKeyName: "task_assignees_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      task_embedding_stats: {
        Row: {
          completed_with_embedding: number | null
          embedding_coverage_percent: number | null
          needs_embedding: number | null
          recently_generated: number | null
          tasks_with_embedding: number | null
          total_tasks: number | null
        }
        Relationships: []
      }
      tasks_with_assignee: {
        Row: {
          assignee_avatar: string | null
          assignee_email: string | null
          assignee_id: string | null
          assignee_name: string | null
          task_id: string | null
          task_name: string | null
          task_priority: string | null
          task_status: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tasks_assigned_to_fkey"
            columns: ["assignee_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      tasks_with_creator: {
        Row: {
          actual_cost: number | null
          actual_hours: number | null
          budget: number | null
          created_at: string | null
          created_by: string | null
          creator_email: string | null
          creator_name: string | null
          description: string | null
          doc_url: string | null
          due_date: string | null
          end_date: string | null
          estimated_cost: number | null
          estimated_hours: number | null
          id: string | null
          name: string | null
          owner: string | null
          position: number | null
          priority: string | null
          project_id: string | null
          start_date: string | null
          status: string | null
          updated_at: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tasks_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "user_ai_usage_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "tasks_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects_with_creator"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "v_project_statistics"
            referencedColumns: ["project_id"]
          },
          {
            foreignKeyName: "tasks_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "v_risk_projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "v_task_stats"
            referencedColumns: ["project_id"]
          },
        ]
      }
      user_ai_usage_summary: {
        Row: {
          email: string | null
          estimated_cost_usd: number | null
          first_ai_usage: string | null
          grand_total_tokens: number | null
          last_ai_usage: string | null
          model_distribution: Json | null
          total_conversation_tokens: number | null
          total_conversations: number | null
          total_generation_tokens: number | null
          total_generations: number | null
          total_message_tokens: number | null
          total_messages: number | null
          user_id: string | null
        }
        Relationships: []
      }
      v_project_statistics: {
        Row: {
          actual_completed_count: number | null
          actual_progress: number | null
          actual_task_count: number | null
          cached_completed_count: number | null
          cached_progress: number | null
          cached_task_count: number | null
          project_id: string | null
          project_name: string | null
        }
        Relationships: []
      }
      v_project_stats: {
        Row: {
          active_projects: number | null
          archived_projects: number | null
          avg_progress: number | null
          completed_projects: number | null
          created_by: string | null
          high_priority_projects: number | null
          overdue_projects: number | null
          planning_projects: number | null
          project_group_id: string | null
          project_group_name: string | null
          total_projects: number | null
          urgent_projects: number | null
        }
        Relationships: [
          {
            foreignKeyName: "projects_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "user_ai_usage_summary"
            referencedColumns: ["user_id"]
          },
        ]
      }
      v_project_trends: {
        Row: {
          archived_projects: number | null
          completed_projects: number | null
          date: string | null
          new_projects: number | null
          user_id: string | null
        }
        Relationships: [
          {
            foreignKeyName: "projects_created_by_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "user_ai_usage_summary"
            referencedColumns: ["user_id"]
          },
        ]
      }
      v_resource_workload: {
        Row: {
          active_tasks: number | null
          blocked_tasks: number | null
          owner_name: string | null
          project_count: number | null
          time_utilization_rate: number | null
          todo_tasks: number | null
          total_actual_hours: number | null
          total_estimated_hours: number | null
          total_tasks: number | null
          user_id: string | null
        }
        Relationships: [
          {
            foreignKeyName: "projects_created_by_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "user_ai_usage_summary"
            referencedColumns: ["user_id"]
          },
        ]
      }
      v_risk_projects: {
        Row: {
          blocked_tasks: number | null
          completion_rate: number | null
          created_by: string | null
          estimated_end_date: string | null
          id: string | null
          name: string | null
          overdue_tasks: number | null
          priority: string | null
          progress_percentage: number | null
          project_group_id: string | null
          project_group_name: string | null
          risk_level: string | null
          risk_score: number | null
          status: string | null
        }
        Relationships: [
          {
            foreignKeyName: "projects_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "user_ai_usage_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "projects_project_group_id_fkey"
            columns: ["project_group_id"]
            isOneToOne: false
            referencedRelation: "project_groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "projects_project_group_id_fkey"
            columns: ["project_group_id"]
            isOneToOne: false
            referencedRelation: "v_project_stats"
            referencedColumns: ["project_group_id"]
          },
        ]
      }
      v_task_stats: {
        Row: {
          blocked_tasks: number | null
          completed_tasks: number | null
          completion_rate: number | null
          created_by: string | null
          in_progress_tasks: number | null
          overdue_tasks: number | null
          pending_tasks: number | null
          planning_tasks: number | null
          project_group_id: string | null
          project_id: string | null
          project_name: string | null
          todo_tasks: number | null
          total_actual_hours: number | null
          total_estimated_hours: number | null
          total_tasks: number | null
        }
        Relationships: [
          {
            foreignKeyName: "projects_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "user_ai_usage_summary"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "projects_project_group_id_fkey"
            columns: ["project_group_id"]
            isOneToOne: false
            referencedRelation: "project_groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "projects_project_group_id_fkey"
            columns: ["project_group_id"]
            isOneToOne: false
            referencedRelation: "v_project_stats"
            referencedColumns: ["project_group_id"]
          },
        ]
      }
    }
    Functions: {
      analyze_search_effectiveness: {
        Args: Record<PropertyKey, never>
        Returns: {
          avg_results_per_search: number
          most_common_queries: Json
          searches_with_no_results: number
          total_searches: number
          unique_queries: number
        }[]
      }
      assign_users_to_task: {
        Args: {
          p_assigned_by?: string
          p_role?: string
          p_task_id: string
          p_user_ids: string[]
        }
        Returns: number
      }
      batch_assign_tasks: {
        Args: { p_task_ids: string[]; p_user_id: string }
        Returns: number
      }
      binary_quantize: {
        Args: { "": string } | { "": unknown }
        Returns: unknown
      }
      cleanup_old_embeddings: {
        Args: { keep_days?: number }
        Returns: number
      }
      cleanup_old_notebook_versions: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      cleanup_outdated_relations: {
        Args: { days_threshold?: number }
        Returns: number
      }
      complete_embedding_job: {
        Args: { p_job_id: string; p_processing_time_ms?: number }
        Returns: undefined
      }
      fail_embedding_job: {
        Args: { p_error_message?: string; p_job_id: string }
        Returns: undefined
      }
      find_related_projects_for_notebook_v4: {
        Args: {
          match_count?: number
          match_threshold?: number
          query_embedding: string
          user_id: string
        }
        Returns: {
          created_at: string
          description: string
          end_date: string
          id: string
          name: string
          priority: string
          progress: number
          similarity: number
          start_date: string
          status: string
          tags: string[]
          task_count: number
          updated_at: string
        }[]
      }
      find_related_tasks_for_notebook_v4: {
        Args: {
          include_completed?: boolean
          match_count?: number
          match_threshold?: number
          query_embedding: string
          user_id: string
        }
        Returns: {
          assignee_id: string
          assignee_name: string
          created_at: string
          description: string
          due_date: string
          id: string
          name: string
          priority: string
          project_id: string
          project_name: string
          similarity: number
          status: string
          tags: string[]
        }[]
      }
      find_similar_entities: {
        Args: {
          p_entity_id: string
          p_entity_type: string
          p_limit?: number
          p_similarity_threshold?: number
        }
        Returns: {
          entity_id: string
          entity_type: string
          similarity_score: number
        }[]
      }
      get_co_occurring_tags: {
        Args: { p_existing_tags: string[]; p_limit?: number; p_user_id: string }
        Returns: {
          co_occurrence_count: number
          confidence: number
          tag: string
        }[]
      }
      get_embedding_coverage: {
        Args: Record<PropertyKey, never>
        Returns: {
          coverage_percentage: number
          entities_with_embeddings: number
          entity_type: string
          total_entities: number
        }[]
      }
      get_embedding_queue_stats: {
        Args: { p_user_id?: string }
        Returns: {
          avg_processing_time_ms: number
          count: number
          status: string
        }[]
      }
      get_knowledge_graph_data: {
        Args: {
          p_max_nodes?: number
          p_min_similarity?: number
          p_project_id?: string
          p_user_id: string
        }
        Returns: Json
      }
      get_migration_progress: {
        Args: Record<PropertyKey, never>
        Returns: {
          estimated_time_hours: number
          failed_count: number
          migrated_count: number
          progress_percent: number
          success_count: number
          total_notebooks: number
        }[]
      }
      get_next_embedding_job: {
        Args: { p_user_id?: string }
        Returns: {
          content: string
          content_hash: string
          created_by: string
          entity_id: string
          entity_type: string
          id: string
          priority: number
        }[]
      }
      get_notebook_embedding_dimension: {
        Args: { notebook_id: string }
        Returns: number
      }
      get_popular_tags: {
        Args: { p_limit?: number; p_project_id?: string; p_user_id: string }
        Returns: {
          last_used_at: string
          tag: string
          usage_count: number
        }[]
      }
      get_popular_tags_for_user: {
        Args: { p_limit?: number; p_user_id: string }
        Returns: {
          last_used: string
          project_count: number
          tag: string
          usage_count: number
        }[]
      }
      get_popular_tags_in_project: {
        Args: { p_limit?: number; p_project_id: string; p_user_id: string }
        Returns: {
          last_used: string
          tag: string
          usage_count: number
        }[]
      }
      get_recommendation_quality_report: {
        Args: {
          p_end_time: string
          p_recommendation_type?: string
          p_start_time: string
        }
        Returns: {
          acceptance_rate: number
          accepted_count: number
          avg_similarity_score: number
          recommendation_type: string
          reference_rate: number
          referenced_count: number
          rejected_count: number
          rejection_rate: number
          total_feedbacks: number
          total_recommendations: number
        }[]
      }
      get_related_notebooks: {
        Args: {
          notebook_id: string
          p_limit?: number
          similarity_threshold?: number
        }
        Returns: {
          id: string
          relation_type: string
          similarity_score: number
          title: string
        }[]
      }
      get_related_notebooks_v2: {
        Args: {
          notebook_id: string
          p_limit?: number
          similarity_threshold?: number
          use_v2_embedding?: boolean
        }
        Returns: {
          id: string
          relation_type: string
          similarity_score: number
          title: string
        }[]
      }
      get_related_notebooks_v4: {
        Args: {
          notebook_id: string
          p_limit?: number
          similarity_threshold?: number
        }
        Returns: {
          id: string
          relation_type: string
          similarity_score: number
          title: string
        }[]
      }
      get_resource_stats: {
        Args: { p_user_id: string }
        Returns: Json
      }
      get_risk_projects: {
        Args: {
          p_min_risk_level?: string
          p_project_group_ids?: string[]
          p_user_id: string
        }
        Returns: Json
      }
      get_search_suggestions: {
        Args: { p_limit?: number; partial_query: string }
        Returns: {
          suggestion: string
          suggestion_type: string
          usage_count: number
        }[]
      }
      get_stats_overview: {
        Args: {
          p_from_date?: string
          p_project_group_ids?: string[]
          p_status?: string[]
          p_to_date?: string
          p_user_id: string
        }
        Returns: Json
      }
      get_task_assignees: {
        Args: { p_task_id: string }
        Returns: {
          assigned_at: string
          role: string
          user_avatar: string
          user_email: string
          user_id: string
          user_name: string
        }[]
      }
      get_user_ai_usage_stats: {
        Args: { p_end_date?: string; p_start_date?: string; p_user_id: string }
        Returns: {
          conversation_count: number
          conversation_tokens: number
          estimated_cost: number
          generation_count: number
          generation_tokens: number
          message_count: number
          model_stats: Json
          total_tokens: number
        }[]
      }
      get_user_feedback_history: {
        Args: { p_limit?: number; p_offset?: number; p_user_id: string }
        Returns: {
          created_at: string
          feedback_type: string
          id: string
          recommendation_type: string
          recommended_entity_id: string
          similarity_score: number
          source_entity_id: string
          source_entity_type: string
        }[]
      }
      gtrgm_compress: {
        Args: { "": unknown }
        Returns: unknown
      }
      gtrgm_decompress: {
        Args: { "": unknown }
        Returns: unknown
      }
      gtrgm_in: {
        Args: { "": unknown }
        Returns: unknown
      }
      gtrgm_options: {
        Args: { "": unknown }
        Returns: undefined
      }
      gtrgm_out: {
        Args: { "": unknown }
        Returns: unknown
      }
      halfvec_avg: {
        Args: { "": number[] }
        Returns: unknown
      }
      halfvec_out: {
        Args: { "": unknown }
        Returns: unknown
      }
      halfvec_send: {
        Args: { "": unknown }
        Returns: string
      }
      halfvec_typmod_in: {
        Args: { "": unknown[] }
        Returns: number
      }
      hnsw_bit_support: {
        Args: { "": unknown }
        Returns: unknown
      }
      hnsw_halfvec_support: {
        Args: { "": unknown }
        Returns: unknown
      }
      hnsw_sparsevec_support: {
        Args: { "": unknown }
        Returns: unknown
      }
      hnswhandler: {
        Args: { "": unknown }
        Returns: unknown
      }
      hybrid_search_notebooks_v4: {
        Args: {
          exclude_archived?: boolean
          filter_project_id?: string
          filter_type?: string
          filter_user_id?: string
          match_count?: number
          match_threshold?: number
          query_embedding: string
          search_query: string
        }
        Returns: {
          combined_score: number
          content: string
          content_preview: string
          created_at: string
          id: string
          keyword_score: number
          match_type: string
          project_id: string
          similarity_score: number
          tags: string[]
          title: string
          type: string
          updated_at: string
        }[]
      }
      increment_ai_feature_usage: {
        Args: { p_feature_key: string }
        Returns: undefined
      }
      increment_ai_feature_usage_with_stats: {
        Args: {
          p_error_message?: string
          p_execution_time_ms?: number
          p_feature_key: string
          p_model_used?: string
          p_success?: boolean
          p_tokens_used?: number
        }
        Returns: undefined
      }
      ivfflat_bit_support: {
        Args: { "": unknown }
        Returns: unknown
      }
      ivfflat_halfvec_support: {
        Args: { "": unknown }
        Returns: unknown
      }
      ivfflathandler: {
        Args: { "": unknown }
        Returns: unknown
      }
      l2_norm: {
        Args: { "": unknown } | { "": unknown }
        Returns: number
      }
      l2_normalize: {
        Args: { "": string } | { "": unknown } | { "": unknown }
        Returns: unknown
      }
      recommend_task_assignees_v4: {
        Args: {
          analysis_pool_size?: number
          filter_project_id?: string
          match_count?: number
          query_embedding: string
          user_id: string
        }
        Returns: {
          assignee_id: string
          avatar_url: string
          avg_completion_time_days: number
          email: string
          name: string
          relevance_score: number
          similar_tasks_completed: number
          success_rate: number
        }[]
      }
      record_recommendation_feedback: {
        Args: {
          p_feedback_context?: Json
          p_feedback_type: string
          p_recommendation_type: string
          p_recommended_entity_id: string
          p_similarity_score: number
          p_source_entity_id: string
          p_source_entity_type: string
          p_user_id: string
        }
        Returns: string
      }
      search_notebooks: {
        Args: {
          p_limit?: number
          p_offset?: number
          p_project_id?: string
          p_tags?: string[]
          p_task_id?: string
          search_query: string
        }
        Returns: {
          content_preview: string
          content_type: string
          created_at: string
          id: string
          is_archived: boolean
          match_type: string
          project_id: string
          relevance_score: number
          tags: string[]
          task_id: string
          title: string
          type: string
          updated_at: string
          version: number
        }[]
      }
      search_related_notebooks_v4: {
        Args: {
          exclude_notebook_id?: string
          filter_category?: string
          match_count?: number
          match_threshold?: number
          query_embedding: string
          user_id: string
        }
        Returns: {
          ai_keywords: string[]
          ai_summary: string
          category: string
          content: string
          created_at: string
          id: string
          is_favorite: boolean
          is_template: boolean
          project_id: string
          similarity: number
          tags: string[]
          task_id: string
          title: string
          type: string
          updated_at: string
        }[]
      }
      search_similar_projects_v4: {
        Args: {
          include_archived?: boolean
          match_count?: number
          match_threshold?: number
          query_embedding: string
          user_id: string
        }
        Returns: {
          created_at: string
          description: string
          id: string
          member_count: number
          name: string
          priority: string
          progress: number
          similarity: number
          status: string
          tags: string[]
          task_count: number
          updated_at: string
        }[]
      }
      search_similar_tasks_v4: {
        Args: {
          filter_project_id?: string
          include_completed?: boolean
          match_count?: number
          match_threshold?: number
          query_embedding: string
          user_id: string
        }
        Returns: {
          assignee_avatar: string
          assignee_id: string
          assignee_name: string
          completed_at: string
          created_at: string
          description: string
          id: string
          priority: string
          project_id: string
          project_name: string
          similarity: number
          solution: string
          status: string
          subtask_count: number
          tags: string[]
          time_spent: number
          title: string
        }[]
      }
      semantic_search_notebooks_v4: {
        Args: {
          exclude_archived?: boolean
          filter_project_id?: string
          filter_type?: string
          filter_user_id?: string
          match_count?: number
          match_threshold?: number
          query_embedding: string
        }
        Returns: {
          content: string
          content_preview: string
          created_at: string
          id: string
          project_id: string
          similarity_score: number
          tags: string[]
          title: string
          type: string
          updated_at: string
        }[]
      }
      set_limit: {
        Args: { "": number }
        Returns: number
      }
      should_migrate_to_v2: {
        Args: { force_migrate?: boolean; p_notebook_id: string }
        Returns: boolean
      }
      show_limit: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      show_trgm: {
        Args: { "": string }
        Returns: string[]
      }
      sparsevec_out: {
        Args: { "": unknown }
        Returns: unknown
      }
      sparsevec_send: {
        Args: { "": unknown }
        Returns: string
      }
      sparsevec_typmod_in: {
        Args: { "": unknown[] }
        Returns: number
      }
      suggest_tags_from_similar_notebooks: {
        Args: {
          p_max_similar_notebooks?: number
          p_max_suggestions?: number
          p_notebook_id: string
          p_similarity_threshold?: number
        }
        Returns: {
          avg_similarity: number
          confidence_score: number
          frequency: number
          source_count: number
          tag: string
        }[]
      }
      unaccent: {
        Args: { "": string }
        Returns: string
      }
      unaccent_init: {
        Args: { "": unknown }
        Returns: unknown
      }
      update_recommendation_quality_metrics: {
        Args: { p_recommendation_type: string; p_time_bucket: string }
        Returns: undefined
      }
      upsert_tag_stat: {
        Args: { p_project_id: string; p_tag: string; p_user_id: string }
        Returns: undefined
      }
      vector_avg: {
        Args: { "": number[] }
        Returns: string
      }
      vector_dims: {
        Args: { "": string } | { "": unknown }
        Returns: number
      }
      vector_norm: {
        Args: { "": string }
        Returns: number
      }
      vector_out: {
        Args: { "": string }
        Returns: unknown
      }
      vector_send: {
        Args: { "": string }
        Returns: string
      }
      vector_typmod_in: {
        Args: { "": unknown[] }
        Returns: number
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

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
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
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
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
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
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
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
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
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
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
