/**
 * Kanban UI 状态管理
 *
 * 负责管理：
 * - 对话框开关状态
 * - 拖拽相关状态
 * - 选择和加载状态
 * - 表单相关状态
 */

import { create } from 'zustand';
import { TaskStatus, Task } from '@/types';

interface FormData {
  name: string;
  description: string;
  status: TaskStatus;
  priority: 'urgent' | 'high' | 'medium' | 'low';
  assigned_to: string | null;
  estimated_hours: number;
  due_date: string;
  doc_url: string;
  estimated_cost: string;
  actual_cost: string;
}

interface KanbanUIState {
  // ========== 拖拽状态 ==========
  /** 当前正在拖拽的任务ID */
  activeId: string | null;

  // ========== 对话框状态 ==========
  /** 创建任务对话框是否打开 */
  isCreateDialogOpen: boolean;

  /** 编辑任务对话框是否打开 */
  isEditDialogOpen: boolean;

  /** 任务详情对话框是否打开 */
  isDetailDialogOpen: boolean;

  // ========== 任务选择状态 ==========
  /** 当前选中的任务（用于编辑） */
  selectedTask: Task | null;

  /** 当前查看详情的任务ID */
  detailTaskId: string | null;

  // ========== 加载状态 ==========
  /** 是否正在提交表单 */
  isSubmitting: boolean;

  /** 是否正在标记/取消关键任务 */
  isTogglingKeyTask: boolean;

  // ========== 表单数据 ==========
  /** 当前表单数据 */
  formData: FormData;

  // ========== Actions ==========
  // 拖拽相关
  setActiveId: (id: string | null) => void;

  // 对话框相关
  openCreateDialog: () => void;
  closeCreateDialog: () => void;
  openEditDialog: () => void;
  closeEditDialog: () => void;
  openDetailDialog: (taskId: string) => void;
  closeDetailDialog: () => void;

  // 任务选择
  setSelectedTask: (task: Task | null) => void; // ✅ 使用Task类型替代any

  // 表单数据
  setFormData: (data: Partial<FormData>) => void;
  resetFormData: () => void;

  // 加载状态
  setIsSubmitting: (value: boolean) => void;
  setIsTogglingKeyTask: (value: boolean) => void;

  // 重置所有状态
  reset: () => void;
}

const initialFormData: FormData = {
  name: '',
  description: '',
  status: 'todo' as TaskStatus,
  priority: 'medium',
  assigned_to: null,
  estimated_hours: 0,
  due_date: '',
  doc_url: '',
  estimated_cost: '',
  actual_cost: '',
};

export const useKanbanUIStore = create<KanbanUIState>((set, get) => ({
  // ========== 初始状态 ==========
  activeId: null,
  isCreateDialogOpen: false,
  isEditDialogOpen: false,
  isDetailDialogOpen: false,
  selectedTask: null,
  detailTaskId: null,
  isSubmitting: false,
  isTogglingKeyTask: false,
  formData: initialFormData,

  // ========== Actions ==========
  // 拖拽相关
  setActiveId: (id: string | null) => {
    set({ activeId: id });
  },

  // 对话框相关
  openCreateDialog: () => {
    set({ isCreateDialogOpen: true });
  },

  closeCreateDialog: () => {
    set({ isCreateDialogOpen: false });
  },

  openEditDialog: () => {
    set({ isEditDialogOpen: true });
  },

  closeEditDialog: () => {
    set({ isEditDialogOpen: false });
  },

  openDetailDialog: (taskId: string) => {
    set({
      detailTaskId: taskId,
      isDetailDialogOpen: true,
    });
  },

  closeDetailDialog: () => {
    set({
      detailTaskId: null,
      isDetailDialogOpen: false,
    });
  },

  // 任务选择
  setSelectedTask: (task: Task | null) => {
    set({ selectedTask: task });
  },

  // 表单数据
  setFormData: (data: Partial<FormData>) => {
    set({
      formData: {
        ...get().formData,
        ...data,
      },
    });
  },

  resetFormData: () => {
    set({ formData: initialFormData });
  },

  // 加载状态
  setIsSubmitting: (value: boolean) => {
    set({ isSubmitting: value });
  },

  setIsTogglingKeyTask: (value: boolean) => {
    set({ isTogglingKeyTask: value });
  },

  // 重置所有状态
  reset: () => {
    set({
      activeId: null,
      isCreateDialogOpen: false,
      isEditDialogOpen: false,
      isDetailDialogOpen: false,
      selectedTask: null,
      detailTaskId: null,
      isSubmitting: false,
      isTogglingKeyTask: false,
      formData: initialFormData,
    });
  },
}));
