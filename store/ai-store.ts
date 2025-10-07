import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface AIMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: Date;
  action?: any;
  metadata?: {
    model?: string;
    tokens?: number;
    latency?: number;
    error?: string;
  };
}

interface AISuggestion {
  id: string;
  type: 'task' | 'optimization' | 'risk' | 'insight';
  title: string;
  description: string;
  priority: 'low' | 'medium' | 'high';
  actionable: boolean;
  action?: {
    type: string;
    params: any;
  };
  createdAt: Date;
  dismissed: boolean;
}

interface AIProcessingTask {
  id: string;
  type: 'decompose' | 'analyze' | 'generate' | 'translate';
  status: 'pending' | 'processing' | 'completed' | 'failed';
  input: any;
  output?: any;
  error?: string;
  startedAt?: Date;
  completedAt?: Date;
}

interface AIStore {
  // Chat History
  chatHistory: AIMessage[];
  currentConversationId: string | null;
  conversations: Record<string, AIMessage[]>;

  // AI Suggestions
  suggestions: AISuggestion[];
  dismissedSuggestions: string[];

  // Processing Queue
  processingQueue: AIProcessingTask[];
  currentProcessing: AIProcessingTask | null;

  // Settings
  aiSettings: {
    enabled: boolean;
    autoSuggest: boolean;
    preferredModel: 'flagship' | 'fast' | 'backup';
    maxTokens: number;
    temperature: number;
    contextWindow: number;
  };

  // Usage Stats
  usageStats: {
    totalRequests: number;
    totalTokens: number;
    successRate: number;
    averageLatency: number;
    lastReset: Date;
  };

  // Actions - Chat
  addMessage: (message: Omit<AIMessage, 'id' | 'timestamp'>) => void;
  clearChat: () => void;
  startNewConversation: () => void;
  loadConversation: (id: string) => void;
  deleteConversation: (id: string) => void;

  // Actions - Suggestions
  addSuggestion: (suggestion: Omit<AISuggestion, 'id' | 'createdAt' | 'dismissed'>) => void;
  dismissSuggestion: (id: string) => void;
  clearSuggestions: () => void;
  applySuggestion: (id: string) => Promise<void>;

  // Actions - Processing
  addToQueue: (task: Omit<AIProcessingTask, 'id' | 'status'>) => void;
  startProcessing: (id: string) => void;
  completeProcessing: (id: string, output: any) => void;
  failProcessing: (id: string, error: string) => void;
  clearQueue: () => void;

  // Actions - Settings
  updateAISettings: (settings: Partial<AIStore['aiSettings']>) => void;
  resetUsageStats: () => void;
  incrementUsage: (tokens: number, latency: number, success: boolean) => void;

  // Helper Methods
  getRecentSuggestions: (limit?: number) => AISuggestion[];
  getActiveTasks: () => AIProcessingTask[];
  getConversationSummary: (id: string) => string;
  exportChatHistory: () => string;
}

export const useAIStore = create<AIStore>()(
  persist(
    (set, get) => ({
      // Initial State
      chatHistory: [],
      currentConversationId: null,
      conversations: {},
      suggestions: [],
      dismissedSuggestions: [],
      processingQueue: [],
      currentProcessing: null,

      aiSettings: {
        enabled: true,
        autoSuggest: true,
        preferredModel: 'flagship',
        maxTokens: 4096,
        temperature: 0.7,
        contextWindow: 10,
      },

      usageStats: {
        totalRequests: 0,
        totalTokens: 0,
        successRate: 100,
        averageLatency: 0,
        lastReset: new Date(),
      },

      // Chat Actions
      addMessage: (message) => {
        const newMessage: AIMessage = {
          ...message,
          id: `msg_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
          timestamp: new Date(),
        };

        set((state) => ({
          chatHistory: [...state.chatHistory, newMessage],
          conversations: state.currentConversationId
            ? {
                ...state.conversations,
                [state.currentConversationId]: [
                  ...(state.conversations[state.currentConversationId] || []),
                  newMessage,
                ],
              }
            : state.conversations,
        }));
      },

      clearChat: () => {
        set({ chatHistory: [] });
      },

      startNewConversation: () => {
        const conversationId = `conv_${Date.now()}`;
        set((state) => ({
          currentConversationId: conversationId,
          chatHistory: [],
          conversations: {
            ...state.conversations,
            [conversationId]: [],
          },
        }));
      },

      loadConversation: (id) => {
        set((state) => ({
          currentConversationId: id,
          chatHistory: state.conversations[id] || [],
        }));
      },

      deleteConversation: (id) => {
        set((state) => {
          // eslint-disable-next-line @typescript-eslint/no-unused-vars
          const { [id]: _, ...remaining } = state.conversations;
          return {
            conversations: remaining,
            currentConversationId: state.currentConversationId === id ? null : state.currentConversationId,
            chatHistory: state.currentConversationId === id ? [] : state.chatHistory,
          };
        });
      },

      // Suggestion Actions
      addSuggestion: (suggestion) => {
        const newSuggestion: AISuggestion = {
          ...suggestion,
          id: `sug_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
          createdAt: new Date(),
          dismissed: false,
        };

        set((state) => ({
          suggestions: [newSuggestion, ...state.suggestions],
        }));
      },

      dismissSuggestion: (id) => {
        set((state) => ({
          suggestions: state.suggestions.map((s) =>
            s.id === id ? { ...s, dismissed: true } : s
          ),
          dismissedSuggestions: [...state.dismissedSuggestions, id],
        }));
      },

      clearSuggestions: () => {
        set({ suggestions: [], dismissedSuggestions: [] });
      },

      applySuggestion: async (id) => {
        const suggestion = get().suggestions.find((s) => s.id === id);
        if (!suggestion || !suggestion.action) return;

        try {
          // Implementation would depend on the action type
          // This is a placeholder for the actual implementation
          console.log('Applying suggestion:', suggestion);

          // Mark suggestion as applied (dismissed)
          get().dismissSuggestion(id);
        } catch (error) {
          console.error('Failed to apply suggestion:', error);
        }
      },

      // Processing Actions
      addToQueue: (task) => {
        const newTask: AIProcessingTask = {
          ...task,
          id: `task_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
          status: 'pending',
        };

        set((state) => ({
          processingQueue: [...state.processingQueue, newTask],
        }));
      },

      startProcessing: (id) => {
        set((state) => {
          const task = state.processingQueue.find((t) => t.id === id);
          if (!task) return state;

          return {
            processingQueue: state.processingQueue.map((t) =>
              t.id === id
                ? { ...t, status: 'processing' as const, startedAt: new Date() }
                : t
            ),
            currentProcessing: { ...task, status: 'processing' as const, startedAt: new Date() },
          };
        });
      },

      completeProcessing: (id, output) => {
        set((state) => ({
          processingQueue: state.processingQueue.map((t) =>
            t.id === id
              ? { ...t, status: 'completed' as const, output, completedAt: new Date() }
              : t
          ),
          currentProcessing: state.currentProcessing?.id === id ? null : state.currentProcessing,
        }));
      },

      failProcessing: (id, error) => {
        set((state) => ({
          processingQueue: state.processingQueue.map((t) =>
            t.id === id
              ? { ...t, status: 'failed' as const, error, completedAt: new Date() }
              : t
          ),
          currentProcessing: state.currentProcessing?.id === id ? null : state.currentProcessing,
        }));
      },

      clearQueue: () => {
        set({ processingQueue: [], currentProcessing: null });
      },

      // Settings Actions
      updateAISettings: (settings) => {
        set((state) => ({
          aiSettings: { ...state.aiSettings, ...settings },
        }));
      },

      resetUsageStats: () => {
        set({
          usageStats: {
            totalRequests: 0,
            totalTokens: 0,
            successRate: 100,
            averageLatency: 0,
            lastReset: new Date(),
          },
        });
      },

      incrementUsage: (tokens, latency, success) => {
        set((state) => {
          const totalRequests = state.usageStats.totalRequests + 1;
          const totalTokens = state.usageStats.totalTokens + tokens;
          const successCount = Math.round((state.usageStats.successRate / 100) * state.usageStats.totalRequests) + (success ? 1 : 0);
          const successRate = (successCount / totalRequests) * 100;
          const totalLatency = state.usageStats.averageLatency * state.usageStats.totalRequests + latency;
          const averageLatency = totalLatency / totalRequests;

          return {
            usageStats: {
              ...state.usageStats,
              totalRequests,
              totalTokens,
              successRate,
              averageLatency,
            },
          };
        });
      },

      // Helper Methods
      getRecentSuggestions: (limit = 5) => {
        return get()
          .suggestions.filter((s) => !s.dismissed)
          .slice(0, limit);
      },

      getActiveTasks: () => {
        return get().processingQueue.filter(
          (t) => t.status === 'pending' || t.status === 'processing'
        );
      },

      getConversationSummary: (id) => {
        const messages = get().conversations[id] || [];
        if (messages.length === 0) return 'Empty conversation';

        const firstUserMessage = messages.find((m) => m.role === 'user');
        return firstUserMessage?.content.substring(0, 100) + '...' || 'No user messages';
      },

      exportChatHistory: () => {
        const history = get().chatHistory;
        return JSON.stringify(history, null, 2);
      },
    }),
    {
      name: 'ai-store',
      partialize: (state) => ({
        conversations: state.conversations,
        dismissedSuggestions: state.dismissedSuggestions,
        aiSettings: state.aiSettings,
        usageStats: state.usageStats,
      }),
    }
  )
);