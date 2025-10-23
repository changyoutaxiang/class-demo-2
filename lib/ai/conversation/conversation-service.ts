import { createClient } from '@/lib/supabase/server';
import { logger } from '@/lib/utils/logger';
import { ContextBuilder } from './context-builder';
import { getTokenManager } from './token-manager';
import type {
  Conversation,
  Message,
  ConversationContext,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  ContextItem,
} from './types';

/**
 * 对话服务
 * 负责管理 AI 对话、消息和上下文
 */
export class ConversationService {
  private contextBuilder: ContextBuilder;
  private tokenManager = getTokenManager(); // 使用单例

  constructor() {
    this.contextBuilder = new ContextBuilder();
  }

  // ============================================================================
  // 对话管理
  // ============================================================================

  /**
   * 创建新对话
   */
  async createConversation(userId: string, title: string = '新对话'): Promise<Conversation> {
    const supabase = await createClient();

    const { data, error } = await supabase
      .from('ai_conversations')
      .insert({
        user_id: userId,
        title,
      })
      .select()
      .single();

    if (error) {
      throw new Error(`创建对话失败: ${error.message}`);
    }

    return data as Conversation;
  }

  /**
   * 获取用户的对话列表
   */
  async getConversations(userId: string): Promise<Conversation[]> {
    const supabase = await createClient();

    const { data, error } = await supabase
      .from('ai_conversations')
      .select('*')
      .eq('user_id', userId)
      .order('updated_at', { ascending: false });

    if (error) {
      throw new Error(`获取对话列表失败: ${error.message}`);
    }

    return data as Conversation[];
  }

  /**
   * 获取对话详情
   */
  async getConversation(conversationId: string): Promise<Conversation> {
    const supabase = await createClient();

    const { data, error } = await supabase
      .from('ai_conversations')
      .select('*')
      .eq('id', conversationId)
      .single();

    if (error) {
      throw new Error(`获取对话详情失败: ${error.message}`);
    }

    return data as Conversation;
  }

  /**
   * 更新对话标题
   */
  async updateConversationTitle(
    conversationId: string,
    title: string
  ): Promise<void> {
    const supabase = await createClient();

    const { error } = await supabase
      .from('ai_conversations')
      .update({ title })
      .eq('id', conversationId);

    if (error) {
      throw new Error(`更新对话标题失败: ${error.message}`);
    }
  }

  /**
   * 删除对话
   */
  async deleteConversation(conversationId: string): Promise<void> {
    const supabase = await createClient();

    const { error } = await supabase
      .from('ai_conversations')
      .delete()
      .eq('id', conversationId);

    if (error) {
      throw new Error(`删除对话失败: ${error.message}`);
    }
  }

  // ============================================================================
  // 消息管理
  // ============================================================================

  /**
   * 获取对话历史（优化版：支持游标分页）
   *
   * @param conversationId 对话ID
   * @param options 分页选项
   * @returns 消息列表和分页信息
   */
  async getConversationHistory(
    conversationId: string,
    options?: {
      limit?: number;        // 每页消息数量（默认 50）
      cursor?: string;       // 游标（上一页最后一条消息的 ID）
      direction?: 'before' | 'after';  // 相对于游标的方向
    }
  ): Promise<{
    messages: Message[];
    hasMore: boolean;
    nextCursor?: string;
    prevCursor?: string;
  }> {
    const supabase = await createClient();
    const limit = options?.limit || 50;
    const direction = options?.direction || 'after';

    // 构建查询
    let query = supabase
      .from('ai_messages')
      .select('*')
      .eq('conversation_id', conversationId);

    // 应用游标过滤
    if (options?.cursor) {
      if (direction === 'before') {
        // 获取游标之前的消息
        query = query.lt('created_at', options.cursor);
      } else {
        // 获取游标之后的消息
        query = query.gt('created_at', options.cursor);
      }
    }

    // 排序和限制
    query = query
      .order('created_at', { ascending: direction === 'after' })
      .limit(limit + 1);  // 多获取一条以检查是否还有更多

    const { data, error } = await query;

    if (error) {
      throw new Error(`获取对话历史失败: ${error.message}`);
    }

    const messages = (data as Message[]) || [];
    const hasMore = messages.length > limit;

    // 如果有更多消息，移除多余的一条
    if (hasMore) {
      messages.pop();
    }

    // 如果是向前查询，反转消息顺序
    if (direction === 'before') {
      messages.reverse();
    }

    return {
      messages,
      hasMore,
      nextCursor: hasMore && messages.length > 0
        ? messages[messages.length - 1].created_at
        : undefined,
      prevCursor: messages.length > 0
        ? messages[0].created_at
        : undefined,
    };
  }

  /**
   * 获取对话历史（简化版：获取所有消息）
   * 用于向后兼容，小对话场景
   */
  async getAllMessages(conversationId: string): Promise<Message[]> {
    const supabase = await createClient();

    const { data, error } = await supabase
      .from('ai_messages')
      .select('*')
      .eq('conversation_id', conversationId)
      .order('created_at', { ascending: true });

    if (error) {
      throw new Error(`获取对话历史失败: ${error.message}`);
    }

    return data as Message[];
  }

  /**
   * 保存消息
   */
  async saveMessage(
    conversationId: string,
    role: 'user' | 'assistant' | 'system',
    content: string,
    options?: {
      tokenCount?: number;
      contextSnapshot?: Record<string, any>;
      modelUsed?: string;
      metadata?: Record<string, any>;
    }
  ): Promise<Message> {
    const supabase = await createClient();

    const { data, error } = await supabase
      .from('ai_messages')
      .insert({
        conversation_id: conversationId,
        role,
        content,
        token_count: options?.tokenCount,
        context_snapshot: options?.contextSnapshot,
        model_used: options?.modelUsed,
        metadata: options?.metadata || {},
      })
      .select()
      .single();

    if (error) {
      throw new Error(`保存消息失败: ${error.message}`);
    }

    return data as Message;
  }

  // ============================================================================
  // 上下文管理
  // ============================================================================

  /**
   * 添加上下文
   */
  async addContext(
    conversationId: string,
    contextType: 'project' | 'task',
    contextId: string
  ): Promise<ConversationContext> {
    const supabase = await createClient();

    // 构建上下文快照
    let contextSnapshot: Record<string, any> | null = null;

    try {
      if (contextType === 'project') {
        const contextText = await this.contextBuilder.buildProjectContext(contextId);
        contextSnapshot = { preview: contextText.substring(0, 500) };
      } else {
        const contextText = await this.contextBuilder.buildTaskContext(contextId);
        contextSnapshot = { preview: contextText.substring(0, 500) };
      }
    } catch (error) {
      logger.error('构建上下文快照失败', { contextType, contextId, error });
    }

    const { data, error } = await supabase
      .from('ai_conversation_contexts')
      .insert({
        conversation_id: conversationId,
        context_type: contextType,
        context_id: contextId,
        context_snapshot: contextSnapshot,
      })
      .select()
      .single();

    if (error) {
      throw new Error(`添加上下文失败: ${error.message}`);
    }

    return data as ConversationContext;
  }

  /**
   * 移除上下文
   */
  async removeContext(contextRecordId: string): Promise<void> {
    const supabase = await createClient();

    const { error } = await supabase
      .from('ai_conversation_contexts')
      .delete()
      .eq('id', contextRecordId);

    if (error) {
      throw new Error(`移除上下文失败: ${error.message}`);
    }
  }

  /**
   * 获取对话的上下文列表
   */
  async getConversationContexts(conversationId: string): Promise<ConversationContext[]> {
    const supabase = await createClient();

    const { data, error } = await supabase
      .from('ai_conversation_contexts')
      .select('*')
      .eq('conversation_id', conversationId)
      .order('added_at', { ascending: false });

    if (error) {
      throw new Error(`获取上下文列表失败: ${error.message}`);
    }

    return data as ConversationContext[];
  }

  // ============================================================================
  // AI 对话
  // ============================================================================

  /**
   * 发送消息并获取 AI 回复
   */
  async sendMessage(
    conversationId: string,
    userMessage: string,
    options?: {
      stream?: boolean;
      onToken?: (token: string) => void;
    }
  ): Promise<string | ReadableStream> {
    logger.debug('发送消息到对话', { conversationId });

    // 1. 获取对话历史（使用分页获取所有消息）
    const { messages: history } = await this.getConversationHistory(conversationId, { limit: 1000 });
    logger.debug('对话历史', { count: history.length });

    // 2. 获取上下文
    const contexts = await this.getConversationContexts(conversationId);
    logger.debug('上下文数量', { count: contexts.length });

    let contextText = '';
    let contextSnapshot: Record<string, any> = {};

    if (contexts.length > 0) {
      contextText = await this.buildFullContext(contexts);
      const contextTokens = await this.tokenManager.countTokens(contextText);
      logger.debug('原始上下文', { tokens: contextTokens });

      // 3. 检查并压缩上下文
      if (await this.tokenManager.needsCompression(contextText)) {
        logger.info('上下文过大，开始压缩');
        contextText = await this.tokenManager.compressContext(contextText, contextTokens);
        logger.info('压缩完成');
      }

      contextSnapshot = {
        contexts: contexts.map(c => ({ type: c.context_type, id: c.context_id })),
        tokenCount: await this.tokenManager.countTokens(contextText),
      };
    }

    // 4. 构建完整的消息列表
    const messages = this.buildMessages(history, contextText, userMessage);
    let totalTokens = 0;
    for (const msg of messages) {
      totalTokens += await this.tokenManager.countTokens(msg.content);
    }
    logger.debug('总token数', { totalTokens });

    // 5. 保存用户消息
    await this.saveMessage(conversationId, 'user', userMessage, {
      tokenCount: await this.tokenManager.countTokens(userMessage),
      contextSnapshot,
    });

    // 6. 调用 AI 模型
    const response = await this.callAI(messages, {
      stream: options?.stream,
      onToken: options?.onToken,
    });

    // 7. 如果不是流式，保存 AI 回复
    if (typeof response === 'string') {
      await this.saveMessage(conversationId, 'assistant', response, {
        tokenCount: await this.tokenManager.countTokens(response),
        modelUsed: 'google/gemini-2.5-flash',
      });
    }

    return response;
  }

  /**
   * 构建完整的消息列表
   */
  private buildMessages(
    history: Message[],
    contextText: string,
    userMessage: string
  ): Array<{ role: string; content: string }> {
    const messages: Array<{ role: string; content: string }> = [];

    // 系统消息（包含上下文）
    if (contextText) {
      messages.push({
        role: 'system',
        content: `你是一个专业的项目管理助手。用户提供了以下上下文信息，请基于这些信息回答问题。

${contextText}

---

**回答要求**：
1. 基于上述上下文信息回答问题
2. 如果上下文中没有相关信息，明确告知用户
3. 提供专业、详细、有建设性的建议
4. 使用中文回答
5. 可以引用上下文中的具体内容（如项目名称、任务名称、日期等）`,
      });
    } else {
      messages.push({
        role: 'system',
        content: '你是一个专业的项目管理助手。请用中文回答用户的问题，提供专业、详细、有建设性的建议。',
      });
    }

    // 对话历史（只保留最近的消息，避免超限）
    const recentHistory = history.slice(-10); // 只保留最近 10 条
    for (const msg of recentHistory) {
      if (msg.role !== 'system') {
        messages.push({
          role: msg.role,
          content: msg.content,
        });
      }
    }

    // 当前用户消息
    messages.push({
      role: 'user',
      content: userMessage,
    });

    return messages;
  }

  /**
   * 构建完整上下文（并发优化）
   */
  private async buildFullContext(contexts: ConversationContext[]): Promise<string> {
    // 并发构建所有上下文
    const contextPromises = contexts.map(async (ctx) => {
      try {
        if (ctx.context_type === 'project') {
          return await this.contextBuilder.buildProjectContext(ctx.context_id);
        } else if (ctx.context_type === 'task') {
          return await this.contextBuilder.buildTaskContext(ctx.context_id);
        }
        return null;
      } catch (error) {
        logger.error('构建上下文失败', {
          contextType: ctx.context_type,
          contextId: ctx.context_id,
          error,
        });
        return `\n# ⚠️ 上下文加载失败: ${ctx.context_type} ${ctx.context_id}\n`;
      }
    });

    const results = await Promise.all(contextPromises);
    return results.filter(Boolean).join('\n\n═══════════════════════════════════\n\n');
  }

  /**
   * 调用 AI 模型
   */
  private async callAI(
    messages: Array<{ role: string; content: string }>,
    options?: {
      stream?: boolean;
      onToken?: (token: string) => void;
    }
  ): Promise<string | ReadableStream> {
    const apiKey = process.env.OPENROUTER_API_KEY;

    if (!apiKey) {
      throw new Error('OPENROUTER_API_KEY 未配置');
    }

    const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000',
        'X-Title': 'Project Manager AI',
      },
      body: JSON.stringify({
        model: 'google/gemini-2.5-flash', // 使用 Gemini Flash
        messages,
        temperature: 0.7,
        max_tokens: 8000,
        stream: options?.stream ?? false,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`AI API 调用失败: ${response.status} ${errorText}`);
    }

    // 流式响应
    if (options?.stream) {
      return response.body!;
    }

    // 普通响应
    const data = await response.json();
    return data.choices[0]?.message?.content || '';
  }

}
