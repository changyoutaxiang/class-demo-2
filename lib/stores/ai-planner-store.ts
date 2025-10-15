import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type {
  PlannerMode,
  PlannerStage,
  PlannerMessage,
  PlannerResponse,
  ClarifyingQuestion,
  ProjectSummary,
  TaskInfo,
  PlannerState,
  PlannerActions,
} from '@/types/ai-planner';

/**
 * AI项目拆解助手 - 状态管理
 *
 * 功能:
 * - 管理引导式/一次性输入两种模式
 * - 维护对话历史和澄清问答进度
 * - 处理生成结果的编辑和管理
 * - 支持会话持久化和恢复
 */

interface PlannerStore extends PlannerState, PlannerActions {}

const initialState: PlannerState = {
  // 模式与阶段
  mode: 'guided',
  stage: 'input',

  // 对话历史
  conversation: [],
  currentRound: 0,
  maxRounds: 3,

  // 生成结果
  result: null,

  // UI状态
  isLoading: false,
  error: null,

  // 澄清问答状态
  clarifyingQuestions: [],
  skippedQuestions: [],

  // 编辑状态
  editedProject: null,
  editedTasks: {},  // 使用空对象代替Map
};

export const usePlannerStore = create<PlannerStore>()(
  persist(
    (set, get) => ({
      ...initialState,

      // ==================== 模式控制 ====================

      setMode: (mode: PlannerMode) => {
        set({ mode, stage: 'input', conversation: [], error: null });
      },

      setStage: (stage: PlannerStage) => {
        set({ stage });
      },

      // ==================== 对话管理 ====================

      addMessage: (message: PlannerMessage) => {
        set((state) => ({
          conversation: [...state.conversation, message],
        }));
      },

      clearConversation: () => {
        set({
          conversation: [],
          currentRound: 0,
          clarifyingQuestions: [],
          skippedQuestions: [],
        });
      },

      // ==================== 澄清问答 ====================

      setClarifyingQuestions: (questions: ClarifyingQuestion[]) => {
        set({
          clarifyingQuestions: questions,
          stage: 'clarifying',
          isLoading: false,
        });
      },

      skipQuestion: (questionIndex: number) => {
        const { skippedQuestions } = get();
        set({
          skippedQuestions: [...skippedQuestions, questionIndex],
        });
      },

      answerQuestion: (answer: string) => {
        const { addMessage, currentRound } = get();
        addMessage({
          role: 'user',
          content: answer,
          timestamp: new Date().toISOString(),
          metadata: { questionRound: currentRound },
        });
        set({ currentRound: currentRound + 1 });
      },

      // ==================== 生成控制 ====================

      startGeneration: () => {
        set({
          stage: 'generating',
          isLoading: true,
          error: null,
        });
      },

      setResult: (result: PlannerResponse) => {
        set({
          result,
          stage: 'preview',
          isLoading: false,
          error: null,
          editedProject: null,
          editedTasks: {},  // 使用空对象代替Map
        });
      },

      regenerate: () => {
        set({
          stage: 'generating',
          isLoading: true,
          error: null,
          result: null,
        });
      },

      // ==================== 编辑功能 ====================

      updateProject: (updates: Partial<ProjectSummary>) => {
        const { editedProject } = get();
        set({
          editedProject: { ...editedProject, ...updates },
        });
      },

      updateTask: (taskIndex: number, updates: Partial<TaskInfo>) => {
        const { editedTasks } = get();
        const currentEdits = editedTasks[taskIndex] || {};
        set({
          editedTasks: {
            ...editedTasks,
            [taskIndex]: { ...currentEdits, ...updates },
          },
        });
      },

      deleteTask: (taskIndex: number) => {
        const { result, setError } = get();

        // 验证result存在
        if (!result) {
          setError('无法删除任务:项目结果不存在');
          return;
        }

        // 验证taskIndex有效性
        if (taskIndex < 0 || taskIndex >= result.tasks.length) {
          setError(`无效的任务索引: ${taskIndex}`);
          return;
        }

        // 删除任务
        const newTasks = result.tasks.filter((_, index) => index !== taskIndex);

        // 重新索引editedTasks,避免索引错位
        const { editedTasks } = get();
        const newEditedTasks: Record<number, Partial<TaskInfo>> = {};

        Object.entries(editedTasks).forEach(([key, value]) => {
          const oldIndex = parseInt(key, 10);
          if (oldIndex < taskIndex) {
            // 删除位置之前的任务索引不变
            newEditedTasks[oldIndex] = value;
          } else if (oldIndex > taskIndex) {
            // 删除位置之后的任务索引减1
            newEditedTasks[oldIndex - 1] = value;
          }
          // oldIndex === taskIndex 的编辑直接丢弃
        });

        set({
          result: { ...result, tasks: newTasks },
          editedTasks: newEditedTasks,
          error: null,  // 清除之前的错误
        });
      },

      // ==================== 错误处理 ====================

      setError: (error: string | null) => {
        set({
          error,
          isLoading: false,
          stage: error ? 'error' : get().stage,
        });
      },

      // ==================== 重置 ====================

      reset: () => {
        set(initialState);
      },
    }),
    {
      name: 'ai-planner-storage',
      // 只持久化关键数据,避免存储过大
      partialize: (state) => ({
        mode: state.mode,
        conversation: state.conversation.slice(-20), // 只保留最近20条消息
        result: state.result,
        editedProject: state.editedProject,
        editedTasks: state.editedTasks,
      }),
    }
  )
);

// ==================== 派生状态和辅助函数 ====================

/**
 * 获取当前项目数据(考虑编辑)
 */
export const useCurrentProject = (): ProjectSummary | null => {
  return usePlannerStore((state) => {
    if (!state.result) return null;
    return {
      ...state.result.project,
      ...state.editedProject,
    };
  });
};

/**
 * 获取当前任务列表(考虑编辑)
 */
export const useCurrentTasks = (): TaskInfo[] => {
  return usePlannerStore((state) => {
    if (!state.result) return [];
    return state.result.tasks.map((task, index) => ({
      ...task,
      ...(state.editedTasks[index] || {}),
    }));
  });
};

/**
 * 检查是否有未保存的编辑
 */
export const useHasUnsavedEdits = (): boolean => {
  return usePlannerStore((state) => {
    return (
      state.editedProject !== null ||
      Object.keys(state.editedTasks).length > 0
    );
  });
};

/**
 * 获取当前轮次进度
 */
export const useRoundProgress = (): { current: number; total: number; percentage: number } => {
  return usePlannerStore((state) => ({
    current: state.currentRound,
    total: state.maxRounds,
    percentage: (state.currentRound / state.maxRounds) * 100,
  }));
};

/**
 * 检查是否可以生成项目
 */
export const useCanGenerate = (): boolean => {
  return usePlannerStore((state) => {
    if (state.mode === 'one-shot') {
      // 一次性模式: 需要至少一条用户输入
      return state.conversation.length > 0;
    } else {
      // 引导式模式: 需要完成至少1轮问答或用户强制生成
      return state.currentRound >= 1 || state.conversation.length >= 2;
    }
  });
};
