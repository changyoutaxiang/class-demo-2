import { create } from 'zustand';
import {
  ProjectTemplate,
  ProjectDecomposeRequest,
  ProjectDecomposeResponse,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  ProjectStructure,
  UserPreference,
  ProjectDecompositionHistory,
  QAConversation,
  QASession,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  KnowledgeBase,
  SmartSuggestion
} from '@/types/professional';

interface AIStore {
  // 项目拆解状态
  isDecomposing: boolean;
  decomposeResult: ProjectDecomposeResponse | null;
  decomposeError: string | null;

  // 模板管理
  templates: ProjectTemplate[];
  isLoadingTemplates: boolean;
  templatesError: string | null;

  // 用户偏好
  preferences: UserPreference[];
  isLoadingPreferences: boolean;

  // 拆解历史
  decompositionHistory: ProjectDecompositionHistory[];
  isLoadingHistory: boolean;

  // 问答系统状态
  conversations: QAConversation[];
  isLoadingConversations: boolean;
  currentSessionId: string;
  sessions: QASession[];
  isLoadingSessions: boolean;

  // 知识库状态
  knowledgeStats: { total_entries: number; source_breakdown: Record<string, number> } | null;
  isLoadingKnowledgeStats: boolean;

  // 智能建议状态
  suggestions: SmartSuggestion[];
  isLoadingSuggestions: boolean;

  // Actions
  decomposeProject: (request: ProjectDecomposeRequest) => Promise<ProjectDecomposeResponse>;
  fetchTemplates: () => Promise<void>;
  fetchPreferences: () => Promise<void>;
  fetchDecompositionHistory: (limit?: number) => Promise<void>;
  updateTemplate: (id: string, updates: Partial<ProjectTemplate>) => Promise<void>;
  createTemplate: (template: Omit<ProjectTemplate, 'id' | 'created_at' | 'updated_at'>) => Promise<void>;
  deleteTemplate: (id: string) => Promise<void>;
  clearDecomposeResult: () => void;
  recordSatisfaction: (historyId: string, score: number) => Promise<void>;

  // 问答系统Actions
  askQuestion: (question: string, sessionId?: string, contextParams?: unknown) => Promise<{ response: string; conversation_id: string }>;
  fetchConversations: (sessionId?: string, limit?: number) => Promise<void>;
  rateResponse: (conversationId: string, rating: number) => Promise<void>;

  // 知识库Actions
  syncKnowledgeBase: (sourceType?: string, forceRefresh?: boolean, scopeParams?: unknown) => Promise<any>;
  fetchKnowledgeStats: (scopeParams?: unknown) => Promise<void>;

  // 智能建议Actions
  fetchSuggestions: () => Promise<void>;
  updateSuggestionStatus: (suggestionId: string, status: string) => Promise<void>;

  // 统计方法
  getTemplateStats: () => {
    totalTemplates: number;
    mostUsedTemplate: ProjectTemplate | null;
    averageSuccessRate: number;
    categoryCounts: Record<string, number>;
  };

  getDecompositionStats: () => {
    totalDecompositions: number;
    averageProcessingTime: number;
    averageSatisfaction: number;
    successRate: number;
  };
}

export const useAIStore = create<AIStore>((set, get) => ({
  // 初始状态
  isDecomposing: false,
  decomposeResult: null,
  decomposeError: null,

  templates: [],
  isLoadingTemplates: false,
  templatesError: null,

  preferences: [],
  isLoadingPreferences: false,

  decompositionHistory: [],
  isLoadingHistory: false,

  // 问答系统初始状态
  conversations: [],
  isLoadingConversations: false,
  currentSessionId: '00000000-0000-0000-0000-000000000001',
  sessions: [],
  isLoadingSessions: false,

  // 知识库初始状态
  knowledgeStats: null,
  isLoadingKnowledgeStats: false,

  // 智能建议初始状态
  suggestions: [],
  isLoadingSuggestions: false,

  // 项目拆解
  decomposeProject: async (request: ProjectDecomposeRequest) => {
    set({ isDecomposing: true, decomposeError: null });

    try {
      const response = await fetch('/api/ai/decompose-project', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(request),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || '项目拆解失败');
      }

      const result: ProjectDecomposeResponse = await response.json();

      set({
        decomposeResult: result,
        isDecomposing: false,
        decomposeError: null
      });

      // 自动刷新拆解历史
      get().fetchDecompositionHistory(10);

      return result;

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : '项目拆解服务异常';
      set({
        decomposeError: errorMessage,
        isDecomposing: false,
        decomposeResult: null
      });
      throw error;
    }
  },

  // 获取模板列表
  fetchTemplates: async () => {
    set({ isLoadingTemplates: true, templatesError: null });

    try {
      const response = await fetch('/api/ai/templates');

      if (!response.ok) {
        throw new Error('获取模板列表失败');
      }

      const templates: ProjectTemplate[] = await response.json();
      set({
        templates,
        isLoadingTemplates: false,
        templatesError: null
      });

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : '获取模板失败';
      set({
        templatesError: errorMessage,
        isLoadingTemplates: false
      });
    }
  },

  // 获取用户偏好
  fetchPreferences: async () => {
    set({ isLoadingPreferences: true });

    try {
      const response = await fetch('/api/ai/preferences');

      if (!response.ok) {
        throw new Error('获取用户偏好失败');
      }

      const preferences: UserPreference[] = await response.json();
      set({ preferences, isLoadingPreferences: false });

    } catch (error) {
      console.error('获取用户偏好失败:', error);
      set({ isLoadingPreferences: false });
    }
  },

  // 获取拆解历史
  fetchDecompositionHistory: async (limit = 20) => {
    set({ isLoadingHistory: true });

    try {
      const response = await fetch(`/api/ai/decomposition-history?limit=${limit}`);

      if (!response.ok) {
        throw new Error('获取拆解历史失败');
      }

      const history: ProjectDecompositionHistory[] = await response.json();
      set({ decompositionHistory: history, isLoadingHistory: false });

    } catch (error) {
      console.error('获取拆解历史失败:', error);
      set({ isLoadingHistory: false });
    }
  },

  // 更新模板
  updateTemplate: async (id: string, updates: Partial<ProjectTemplate>) => {
    try {
      const response = await fetch(`/api/ai/templates?id=${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updates),
      });

      if (!response.ok) {
        throw new Error('更新模板失败');
      }

      const updatedTemplate: ProjectTemplate = await response.json();

      set(state => ({
        templates: state.templates.map(t => t.id === id ? updatedTemplate : t)
      }));

    } catch (error) {
      console.error('更新模板失败:', error);
      throw error;
    }
  },

  // 创建模板
  createTemplate: async (template: Omit<ProjectTemplate, 'id' | 'created_at' | 'updated_at'>) => {
    try {
      const response = await fetch('/api/ai/templates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(template),
      });

      if (!response.ok) {
        throw new Error('创建模板失败');
      }

      const newTemplate: ProjectTemplate = await response.json();

      set(state => ({
        templates: [...state.templates, newTemplate]
      }));

    } catch (error) {
      console.error('创建模板失败:', error);
      throw error;
    }
  },

  // 删除模板
  deleteTemplate: async (id: string) => {
    try {
      const response = await fetch(`/api/ai/templates?id=${id}`, {
        method: 'DELETE',
      });

      if (!response.ok) {
        throw new Error('删除模板失败');
      }

      set(state => ({
        templates: state.templates.filter(t => t.id !== id)
      }));

    } catch (error) {
      console.error('删除模板失败:', error);
      throw error;
    }
  },

  // 清除拆解结果
  clearDecomposeResult: () => {
    set({
      decomposeResult: null,
      decomposeError: null
    });
  },

  // 记录满意度
  recordSatisfaction: async (historyId: string, score: number) => {
    try {
      const response = await fetch(`/api/ai/decomposition-history?id=${historyId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ satisfaction_score: score }),
      });

      if (!response.ok) {
        throw new Error('记录满意度失败');
      }

      // 更新本地状态
      set(state => ({
        decompositionHistory: state.decompositionHistory.map(h =>
          h.id === historyId ? { ...h, satisfaction_score: score } : h
        )
      }));

    } catch (error) {
      console.error('记录满意度失败:', error);
      throw error;
    }
  },

  // 获取模板统计
  getTemplateStats: () => {
    const { templates } = get();

    if (templates.length === 0) {
      return {
        totalTemplates: 0,
        mostUsedTemplate: null,
        averageSuccessRate: 0,
        categoryCounts: {}
      };
    }

    const mostUsedTemplate = templates.reduce((prev, current) =>
      current.usage_count > prev.usage_count ? current : prev
    );

    const averageSuccessRate = templates.reduce((sum, t) => sum + t.success_rate, 0) / templates.length;

    const categoryCounts = templates.reduce((counts, template) => {
      counts[template.category] = (counts[template.category] || 0) + 1;
      return counts;
    }, {} as Record<string, number>);

    return {
      totalTemplates: templates.length,
      mostUsedTemplate,
      averageSuccessRate,
      categoryCounts
    };
  },

  // 获取拆解统计
  getDecompositionStats: () => {
    const { decompositionHistory } = get();

    if (decompositionHistory.length === 0) {
      return {
        totalDecompositions: 0,
        averageProcessingTime: 0,
        averageSatisfaction: 0,
        successRate: 0
      };
    }

    const totalDecompositions = decompositionHistory.length;

    const averageProcessingTime = decompositionHistory
      .filter(h => h.processing_time)
      .reduce((sum, h) => sum + (h.processing_time || 0), 0) /
      decompositionHistory.filter(h => h.processing_time).length;

    const satisfactionScores = decompositionHistory
      .filter(h => h.satisfaction_score)
      .map(h => h.satisfaction_score!);

    const averageSatisfaction = satisfactionScores.length > 0
      ? satisfactionScores.reduce((sum, score) => sum + score, 0) / satisfactionScores.length
      : 0;

    const successfulDecompositions = decompositionHistory.filter(h => h.final_project_id).length;
    const successRate = successfulDecompositions / totalDecompositions;

    return {
      totalDecompositions,
      averageProcessingTime,
      averageSatisfaction,
      successRate
    };
  },

  // ========================================
  // 问答系统功能实现
  // ========================================

  // 提问
  askQuestion: async (question: string, sessionId?: string, contextParams?: unknown) => {
    set({ isLoadingConversations: true });

    try {
      const requestBody: any = {
        question,
        session_id: sessionId || get().currentSessionId
      };

      // 添加层级上下文参数
      if (contextParams) {
        Object.assign(requestBody, contextParams);
      }

      const response = await fetch('/api/ai/qa', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(requestBody),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'AI问答失败');
      }

      const result = await response.json();

      // 自动刷新对话历史
      await get().fetchConversations(result.session_id, 20);

      set({ isLoadingConversations: false });

      return {
        response: result.response,
        conversation_id: result.conversation_id
      };

    } catch (error) {
      console.error('AI问答失败:', error);
      set({ isLoadingConversations: false });
      throw error;
    }
  },

  // 获取对话历史
  fetchConversations: async (sessionId?: string, limit = 20) => {
    set({ isLoadingConversations: true });

    try {
      const params = new URLSearchParams();
      if (sessionId) params.append('session_id', sessionId);
      params.append('limit', limit.toString());

      const response = await fetch(`/api/ai/qa?${params}`);

      if (!response.ok) {
        throw new Error('获取对话历史失败');
      }

      const conversations: QAConversation[] = await response.json();

      set({
        conversations: conversations.reverse(), // 按时间正序显示
        isLoadingConversations: false
      });

    } catch (error) {
      console.error('获取对话历史失败:', error);
      set({ isLoadingConversations: false });
    }
  },

  // 评价回答
  rateResponse: async (conversationId: string, rating: number) => {
    try {
      const response = await fetch('/api/ai/qa', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          conversation_id: conversationId,
          rating
        }),
      });

      if (!response.ok) {
        throw new Error('评价提交失败');
      }

      // 更新本地状态
      set(state => ({
        conversations: state.conversations.map(conv =>
          conv.id === conversationId
            ? { ...conv, response_rating: rating }
            : conv
        )
      }));

    } catch (error) {
      console.error('评价提交失败:', error);
      throw error;
    }
  },

  // 同步知识库
  syncKnowledgeBase: async (sourceType?: string, forceRefresh = false, scopeParams?: unknown) => {
    set({ isLoadingKnowledgeStats: true });

    try {
      const requestBody: any = {
        source_type: sourceType,
        force_refresh: forceRefresh
      };

      // 添加层级过滤参数
      if (scopeParams) {
        Object.assign(requestBody, scopeParams);
      }

      const response = await fetch('/api/ai/knowledge-sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(requestBody),
      });

      if (!response.ok) {
        throw new Error('知识库同步失败');
      }

      const result = await response.json();

      // 同步后自动刷新统计信息
      await get().fetchKnowledgeStats(scopeParams);

      return result;

    } catch (error) {
      console.error('知识库同步失败:', error);
      set({ isLoadingKnowledgeStats: false });
      throw error;
    }
  },

  // 获取知识库统计
  fetchKnowledgeStats: async (scopeParams?: unknown) => {
    set({ isLoadingKnowledgeStats: true });

    try {
      let url = '/api/ai/knowledge-sync';

      // 添加查询参数
      if (scopeParams && typeof scopeParams === 'object') {
        const params = new URLSearchParams();
        const paramsObj = scopeParams as Record<string, string>;
        Object.keys(paramsObj).forEach(key => {
          if (paramsObj[key]) {
            params.append(key, paramsObj[key]);
          }
        });
        if (params.toString()) {
          url += '?' + params.toString();
        }
      }

      const response = await fetch(url);

      if (!response.ok) {
        throw new Error('获取知识库统计失败');
      }

      const stats = await response.json();

      set({
        knowledgeStats: stats,
        isLoadingKnowledgeStats: false
      });

    } catch (error) {
      console.error('获取知识库统计失败:', error);
      set({ isLoadingKnowledgeStats: false });
    }
  },

  // 获取智能建议
  fetchSuggestions: async () => {
    set({ isLoadingSuggestions: true });

    try {
      // TODO: 实现智能建议API
      const suggestions: SmartSuggestion[] = [];

      set({
        suggestions,
        isLoadingSuggestions: false
      });

    } catch (error) {
      console.error('获取智能建议失败:', error);
      set({ isLoadingSuggestions: false });
    }
  },

  // 更新建议状态
  updateSuggestionStatus: async (suggestionId: string, status: string) => {
    try {
      // TODO: 实现更新建议状态API

      set(state => ({
        suggestions: state.suggestions.map(suggestion =>
          suggestion.id === suggestionId
            ? { ...suggestion, status: status as 'pending' | 'accepted' | 'rejected' | 'implemented' }
            : suggestion
        )
      }));

    } catch (error) {
      console.error('更新建议状态失败:', error);
      throw error;
    }
  }
}));