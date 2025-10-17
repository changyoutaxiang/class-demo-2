/**
 * Supabase 数据库类型扩展
 *
 * 用于扩展自动生成的类型定义,添加自定义字段和元数据结构
 * 避免使用 `as any` 类型断言
 */

import { Database } from './database.types';

// 基础类型别名
type AIMessage = Database['public']['Tables']['ai_messages']['Row'];
type AIMessageInsert = Database['public']['Tables']['ai_messages']['Insert'];
type AIConversation = Database['public']['Tables']['ai_conversations']['Row'];
type AIConversationInsert = Database['public']['Tables']['ai_conversations']['Insert'];

/**
 * AI 消息扩展类型
 * 包含 token 统计和模型信息
 */
export interface ExtendedAIMessage extends Omit<AIMessage, 'metadata'> {
  token_count?: number | null;
  model_used?: string | null;
  metadata?: {
    usage?: {
      promptTokens: number;
      completionTokens: number;
      totalTokens: number;
      estimatedCost: number;
    };
    [key: string]: any;
  } | null;
}

export interface ExtendedAIMessageInsert extends Omit<AIMessageInsert, 'metadata'> {
  token_count?: number | null;
  model_used?: string | null;
  metadata?: {
    usage?: {
      promptTokens: number;
      completionTokens: number;
      totalTokens: number;
      estimatedCost: number;
    };
    [key: string]: any;
  } | null;
}

/**
 * AI 对话扩展类型
 * 包含累计 token 数和质量评分
 */
export interface ExtendedAIConversation extends Omit<AIConversation, 'metadata'> {
  total_tokens_used?: number | null;
  metadata?: {
    conversation_type?: string;
    status?: 'active' | 'generating' | 'completed' | 'paused';
    quality_score?: {
      clarity: number;
      depth: number;
      readiness: number;
      health: number;
      confidence: number;
    };
    usage?: {
      promptTokens: number;
      completionTokens: number;
      totalTokens: number;
      estimatedCost: number;
    };
    [key: string]: any;
  } | null;
}

export interface ExtendedAIConversationInsert extends Omit<AIConversationInsert, 'metadata'> {
  total_tokens_used?: number | null;
  metadata?: {
    conversation_type?: string;
    status?: 'active' | 'generating' | 'completed' | 'paused';
    quality_score?: {
      clarity: number;
      depth: number;
      readiness: number;
      health: number;
      confidence: number;
    };
    usage?: {
      promptTokens: number;
      completionTokens: number;
      totalTokens: number;
      estimatedCost: number;
    };
    [key: string]: any;
  } | null;
}

/**
 * 质量评分工具函数
 */
export interface QualityScore {
  clarity: number;
  depth: number;
  readiness: number;
  health: number;
  confidence: number;
}

export function formatQualityScore(quality: QualityScore | null | undefined): QualityScore | undefined {
  if (!quality) return undefined;
  return {
    clarity: quality.clarity ?? 0,
    depth: quality.depth ?? 0,
    readiness: quality.readiness ?? 0,
    health: quality.health ?? 0,
    confidence: quality.confidence ?? 0,
  };
}
