# Task 组件重构优化规划

> **创建时间:** 2025-10-20
> **重构类型:** 渐进式重构（低风险、可回滚）
> **预计工期:** 3-5 个工作日

---

## 📋 目录

1. [现状分析](#现状分析)
2. [核心问题](#核心问题)
3. [重构目标](#重构目标)
4. [架构设计](#架构设计)
5. [类型系统重构](#类型系统重构)
6. [组件拆分方案](#组件拆分方案)
7. [状态管理优化](#状态管理优化)
8. [数据流设计](#数据流设计)
9. [性能优化方案](#性能优化方案)
10. [实施计划](#实施计划)
11. [测试策略](#测试策略)
12. [风险评估与回滚方案](#风险评估与回滚方案)

---

## 现状分析

### 当前组件结构

```
components/task/
├── unified-task-card.tsx        (446行) - 统一任务卡片
├── task-detail-dialog.tsx       (1103行) ⚠️ 代码量过大
├── task-create-dialog.tsx       - 任务创建对话框
├── task-transfer-dialog.tsx     - 任务转移对话框
├── TaskAssigneeSelector.tsx     - 负责人选择器
├── SimpleAssigneeSelector.tsx   - 简化负责人选择器
├── task-item.tsx                - 任务列表项
└── subtask-item.tsx             - 子任务列表项

components/kanban/
├── TaskEditDialog.tsx           (201行) - 看板编辑对话框
├── TaskCreateDialog.tsx         - 看板创建对话框
└── TaskFilters.tsx              - 任务筛选器
```

### 代码指标统计

| 文件 | 行数 | useState数量 | useEffect数量 | 主要问题 |
|------|------|--------------|---------------|----------|
| task-detail-dialog.tsx | 1103 | 15+ | 3 | 功能臃肿、状态混乱、单一职责违反 |
| unified-task-card.tsx | 446 | 2 | 0 | 类型定义独立、难以复用 |
| TaskEditDialog.tsx | 201 | 0 | 0 | 功能重复、与detail dialog职责不清 |

### 用户需求变更

- ❌ **移除时间跟踪功能** - 不再需要 TimeTracker 和 TimeEntriesList
- ✅ **保留核心功能**：任务信息编辑、子任务管理、记事本关联、协作状态

---

## 核心问题

### 1. 单一职责违反 (SRP Violation)

**问题描述:**
`task-detail-dialog.tsx` 包含了 **6 个不同职责**：

```typescript
// 1. 任务基本信息管理 (~150行)
- 任务名称、描述、状态、优先级
- 负责人、开始日期、截止日期、预估工时

// 2. 子任务完整 CRUD (~300行)
- 子任务列表展示
- 创建子任务表单
- 编辑子任务表单
- 删除子任务确认
- 子任务状态切换
- 子任务展开/收起

// 3. 记事本管理 (~150行)
- 记事本列表加载
- 模板选择器集成
- 记事本跳转导航

// 4. 时间跟踪 (~100行) ❌ 即将移除
- 时间跟踪器显示/隐藏
- 时间记录列表

// 5. 协作功能 (~50行)
- 活跃用户指示器
- 编辑冲突警告
- 表单活动追踪

// 6. 任务转移 (~30行)
- 转移对话框集成
```

**影响:**
- 代码难以理解和维护
- 修改任一功能可能影响其他功能
- 难以进行单元测试
- 难以复用子功能模块

### 2. 状态管理混乱

**问题代码:**
```typescript
// ❌ 15+ 个独立 useState，缺乏组织
const [task, setTask] = useState<Task | null>(null);
const [subtasks, setSubtasks] = useState<Subtask[]>([]);
const [dependencies, setDependencies] = useState<Record<string, unknown>[]>([]);
const [loading, setLoading] = useState(false);
const [isEditingTask, setIsEditingTask] = useState(false);
const [expandedSubtasks, setExpandedSubtasks] = useState<Set<string>>(new Set());
const [showTimeTracker, setShowTimeTracker] = useState(false); // ❌ 移除
const [activeTab, setActiveTab] = useState("subtasks");
const [notebooks, setNotebooks] = useState<Record<string, unknown>[]>([]);
const [templateSelectorOpen, setTemplateSelectorOpen] = useState(false);
const [transferDialogOpen, setTransferDialogOpen] = useState(false);

// 子任务相关状态
const [isCreatingSubtask, setIsCreatingSubtask] = useState(false);
const [editingSubtaskId, setEditingSubtaskId] = useState<string | null>(null);
const [subtaskForm, setSubtaskForm] = useState({ /* 7个字段 */ });

// 任务编辑表单状态
const [taskForm, setTaskForm] = useState({ /* 8个字段 */ });
```

**影响:**
- 状态更新逻辑分散
- 难以追踪状态变化
- 容易出现状态同步问题
- 性能优化困难

### 3. 类型系统不统一

**问题对比:**

```typescript
// ❌ unified-task-card.tsx 定义了自己的类型
export interface StandardTask {
  id: string;
  name: string;
  status: 'planning' | 'todo' | 'in_progress' | 'done' | 'blocked' | 'pending' | 'cancelled';
  priority: 'urgent' | 'high' | 'medium' | 'low';
  project: {
    id: string;
    name: string;
    color?: string | null;
    groupName?: string;
  };
  // ... 12 个字段
}

// ✅ types/index.ts 使用数据库类型
export type Task = Tables<'tasks'> & {
  baseline_start?: string;
  // ... 扩展字段
}
```

**影响:**
- 需要数据转换，增加代码复杂度
- 类型不匹配导致运行时错误
- 难以维护一致性

### 4. UI 模式切换逻辑重复

**问题代码:**
```typescript
// ❌ 只读/编辑模式判断散落在 50+ 处
{isEditingTask ? (
  <Input value={taskForm.name} ... />
) : (
  task.name
)}

{isEditingTask ? (
  <Textarea value={taskForm.description} ... />
) : (
  <DialogDescription>{task.description || "暂无描述"}</DialogDescription>
)}

{isEditingTask ? (
  <Select value={taskForm.priority} ... />
) : (
  <Badge>{getPriorityName(task.priority)}</Badge>
)}
```

**影响:**
- 代码重复度高
- 修改显示逻辑需要改动多处
- 难以统一样式和行为

### 5. 副作用依赖管理不当

**问题代码:**
```typescript
// ❌ 禁用了 ESLint 依赖检查
useEffect(() => {
  if (open && taskId) {
    loadTaskDetails();
    const editMode = urlParams.get('editMode') === 'true';
    setIsEditingTask(editMode);
  }
// eslint-disable-next-line react-hooks/exhaustive-deps
}, [open, taskId]); // ⚠️ 缺少 loadTaskDetails 依赖

// ❌ 副作用链条过长
useEffect(() => {
  if (task && isEditingTask) {
    setTaskForm({ /* 填充表单 */ });
  }
}, [task, isEditingTask]);
```

**影响:**
- 潜在的 stale closure 问题
- 难以追踪数据流
- 可能导致死循环或无限渲染

---

## 重构目标

### 功能目标

✅ **保留功能:**
1. 任务基本信息查看与编辑（名称、描述、状态、优先级等）
2. 负责人管理（快速修改、负责人选择器）
3. 子任务完整 CRUD（创建、编辑、删除、状态切换）
4. 记事本关联管理（列表、创建、跳转）
5. 协作状态展示（活跃用户、编辑警告）
6. 任务转移功能

❌ **移除功能:**
1. 时间跟踪器（TimeTracker）
2. 时间记录列表（TimeEntriesList）
3. "开始时间跟踪"按钮
4. "查看时间记录"标签页

### 技术目标

| 指标 | 当前值 | 目标值 | 改进幅度 |
|------|--------|--------|----------|
| task-detail-dialog.tsx 行数 | 1103 | < 300 | ↓ 73% |
| 单文件 useState 数量 | 15 | < 5 | ↓ 67% |
| 组件嵌套层级 | 6 | < 4 | ↓ 33% |
| 类型定义统一性 | 60% | 100% | ↑ 40% |
| 代码复用率 | 40% | > 80% | ↑ 100% |

### 质量目标

1. **可维护性:** 每个组件职责单一，易于理解和修改
2. **可测试性:** 组件解耦，便于单元测试和集成测试
3. **可复用性:** 子组件可在其他场景复用
4. **性能:** 减少不必要的渲染，优化加载速度
5. **类型安全:** 100% TypeScript 类型覆盖，无 `any` 类型

---

## 架构设计

### 整体架构图

```
┌─────────────────────────────────────────────────────────────┐
│                    TaskDetailDialog (容器)                    │
│  职责: 对话框管理、数据加载、子组件协调                         │
│  大小: ~200 行                                                │
└─────────────────┬───────────────────────────────────────────┘
                  │
      ┌───────────┴───────────┬───────────────────┬─────────────┐
      │                       │                   │             │
┌─────▼──────┐      ┌────────▼────────┐  ┌──────▼──────┐ ┌───▼─────┐
│ TaskHeader │      │ TaskInfoPanel   │  │SubtaskPanel │ │Notebook │
│            │      │                 │  │             │ │Panel    │
│ • 标题      │      │ • 只读/编辑模式  │  │ • 列表展示  │ │ • 列表  │
│ • 徽章      │      │ • 表单验证      │  │ • CRUD操作  │ │ • 创建  │
│ • 编辑按钮  │      │ • 字段管理      │  │ • 状态切换  │ │ • 跳转  │
│ • 协作状态  │      │ • 负责人选择    │  │ • 展开收起  │ │         │
└────────────┘      └─────────────────┘  └─────────────┘ └─────────┘
                             │
                    ┌────────┴────────┐
              ┌─────▼──────┐    ┌────▼──────┐
              │TaskFormView│    │TaskDisplay│
              │            │    │           │
              │ 编辑模式    │    │ 只读模式   │
              └────────────┘    └───────────┘
```

### 新组件树结构

```
components/task/
├── unified-task-card.tsx              (保留，优化类型)
│
├── task-detail/                       (新目录)
│   ├── TaskDetailDialog.tsx           (~200行) - 容器组件
│   ├── TaskHeader.tsx                 (~100行) - 标题区域
│   ├── TaskInfoPanel.tsx              (~150行) - 信息面板
│   ├── TaskFormView.tsx               (~150行) - 编辑表单
│   ├── TaskDisplayView.tsx            (~100行) - 只读展示
│   ├── SubtaskPanel.tsx               (~200行) - 子任务面板
│   ├── SubtaskList.tsx                (~150行) - 子任务列表
│   ├── SubtaskForm.tsx                (~100行) - 子任务表单
│   ├── NotebookPanel.tsx              (~150行) - 记事本面板
│   └── index.ts                       - 导出所有组件
│
├── hooks/                             (新目录)
│   ├── useTaskDetail.ts               - 任务详情数据管理
│   ├── useTaskForm.ts                 - 任务表单逻辑
│   ├── useSubtaskManagement.ts        - 子任务管理逻辑
│   ├── useNotebookManagement.ts       - 记事本管理逻辑
│   └── index.ts                       - 导出所有 hooks
│
├── types/                             (新目录)
│   ├── task.types.ts                  - 任务相关类型定义
│   ├── subtask.types.ts               - 子任务类型定义
│   └── index.ts                       - 导出所有类型
│
└── utils/                             (新目录)
    ├── task-helpers.ts                - 任务工具函数
    ├── priority-helpers.ts            - 优先级相关函数
    └── index.ts                       - 导出所有工具
```

### 组件职责划分

| 组件 | 职责 | Props 数量 | 是否可复用 |
|------|------|-----------|-----------|
| TaskDetailDialog | 对话框管理、数据加载 | 4 | ❌ |
| TaskHeader | 标题、徽章、编辑按钮、协作状态 | 6 | ✅ |
| TaskInfoPanel | 任务信息展示/编辑切换 | 5 | ✅ |
| TaskFormView | 编辑模式表单 | 4 | ✅ |
| TaskDisplayView | 只读模式展示 | 3 | ✅ |
| SubtaskPanel | 子任务标签页管理 | 4 | ✅ |
| SubtaskList | 子任务列表渲染 | 5 | ✅ |
| SubtaskForm | 子任务创建/编辑表单 | 6 | ✅ |
| NotebookPanel | 记事本列表和创建 | 3 | ✅ |

---

## 类型系统重构

### 问题分析

**当前存在的类型定义:**

1. `types/index.ts` - `Task` (基于数据库)
2. `unified-task-card.tsx` - `StandardTask` (自定义)
3. `task-detail-dialog.tsx` - 直接使用 `Task`
4. `TaskEditDialog.tsx` - 内联类型定义

### 重构方案

#### 1. 创建统一的类型定义文件

**文件:** `components/task/types/task.types.ts`

```typescript
import { Tables } from '@/lib/supabase/database.types';
import type { Priority, TaskStatus } from '@/types';

// ============================================
// 基础任务类型（从数据库扩展）
// ============================================

/**
 * 任务完整类型
 * 包含所有数据库字段 + 关联数据
 */
export type Task = Tables<'tasks'> & {
  // 项目关联
  project?: {
    id: string;
    name: string;
    color?: string | null;
    group_name?: string | null;
  };

  // 子任务统计
  subtask_count?: number;
  completed_subtasks?: number;

  // 预算信息
  estimated_cost?: number | null;
  actual_cost?: number | null;

  // 负责人信息（扩展字段）
  assignee_profile?: {
    id: string;
    name: string;
    avatar?: string | null;
  } | null;
};

// ============================================
// 卡片显示类型（用于 unified-task-card）
// ============================================

/**
 * 任务卡片显示数据
 * 精简版，只包含卡片渲染所需字段
 */
export interface TaskCardData {
  id: string;
  name: string;
  description?: string | null;
  status: TaskStatus;
  priority: Priority;
  due_date?: string | null;
  owner?: string | null;
  assigned_to?: string | null;

  // 项目信息（必需）
  project: {
    id: string;
    name: string;
    color?: string | null;
    group_name?: string | null;
  };

  // 可选统计数据
  subtask_count?: number;
  completed_subtasks?: number;
  estimated_cost?: number | null;
  actual_cost?: number | null;
}

// ============================================
// 表单类型
// ============================================

/**
 * 任务创建表单数据
 */
export interface TaskCreateFormData {
  name: string;
  description?: string;
  status: TaskStatus;
  priority: Priority;
  project_id: string;
  owner?: string;
  assigned_to?: string | null;
  start_date?: string;
  due_date?: string;
  estimated_hours?: number;
  estimated_cost?: number;
}

/**
 * 任务编辑表单数据
 */
export interface TaskEditFormData {
  name: string;
  description?: string;
  status: TaskStatus;
  priority: Priority;
  owner?: string;
  assigned_to?: string | null;
  start_date?: string;
  due_date?: string;
  estimated_hours?: number;
  estimated_cost?: number;
  actual_cost?: number;
}

/**
 * 任务详情对话框 Props
 */
export interface TaskDetailDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  taskId: string;
  onUpdate?: () => void;
}

// ============================================
// 工具类型
// ============================================

/**
 * 将完整 Task 转换为卡片数据
 */
export function taskToCardData(task: Task): TaskCardData {
  return {
    id: task.id,
    name: task.name,
    description: task.description,
    status: task.status as TaskStatus,
    priority: task.priority as Priority,
    due_date: task.due_date,
    owner: task.owner,
    assigned_to: task.assigned_to,
    project: task.project || {
      id: task.project_id || '',
      name: '未知项目',
      color: null,
      group_name: null,
    },
    subtask_count: task.subtask_count,
    completed_subtasks: task.completed_subtasks,
    estimated_cost: task.estimated_cost,
    actual_cost: task.actual_cost,
  };
}

/**
 * 将表单数据转换为 API 请求数据
 */
export function formDataToTaskUpdate(formData: TaskEditFormData): Partial<Tables<'tasks'>> {
  return {
    name: formData.name,
    description: formData.description || null,
    status: formData.status,
    priority: formData.priority,
    owner: formData.owner || null,
    assigned_to: formData.assigned_to,
    start_date: formData.start_date || null,
    due_date: formData.due_date || null,
    estimated_hours: formData.estimated_hours || 0,
    estimated_cost: formData.estimated_cost || null,
    actual_cost: formData.actual_cost || null,
  };
}
```

#### 2. 子任务类型定义

**文件:** `components/task/types/subtask.types.ts`

```typescript
import { Tables } from '@/lib/supabase/database.types';
import type { Priority, TaskStatus } from '@/types';

/**
 * 子任务完整类型
 */
export type Subtask = Tables<'subtasks'> & {
  // 依赖关系
  dependencies?: SubtaskDependency[];
};

/**
 * 子任务依赖关系
 */
export type SubtaskDependency = Tables<'subtask_dependencies'>;

/**
 * 子任务表单数据
 */
export interface SubtaskFormData {
  name: string;
  description?: string;
  status: TaskStatus;
  priority: Priority;
  owner?: string;
  start_date?: string;
  due_date?: string;
}

/**
 * 子任务列表 Props
 */
export interface SubtaskListProps {
  subtasks: Subtask[];
  expandedIds: Set<string>;
  editingId: string | null;
  onToggleExpand: (id: string) => void;
  onToggleStatus: (subtask: Subtask) => void;
  onEdit: (subtask: Subtask) => void;
  onDelete: (id: string) => void;
}

/**
 * 子任务表单 Props
 */
export interface SubtaskFormProps {
  mode: 'create' | 'edit';
  initialData?: SubtaskFormData;
  onSubmit: (data: SubtaskFormData) => void;
  onCancel: () => void;
  isSubmitting?: boolean;
}
```

#### 3. 类型导出统一管理

**文件:** `components/task/types/index.ts`

```typescript
// 任务相关类型
export * from './task.types';
export * from './subtask.types';

// 从全局类型重新导出常用类型
export type { Priority, TaskStatus, TaskType } from '@/types';
```

### 类型使用规范

| 场景 | 使用类型 | 说明 |
|------|---------|------|
| 数据库查询结果 | `Task` | 完整任务数据 |
| 任务卡片展示 | `TaskCardData` | 精简卡片数据 |
| 任务创建表单 | `TaskCreateFormData` | 创建表单字段 |
| 任务编辑表单 | `TaskEditFormData` | 编辑表单字段 |
| API 请求体 | `Partial<Tables<'tasks'>>` | 部分更新数据 |
| 子任务数据 | `Subtask` | 完整子任务数据 |
| 子任务表单 | `SubtaskFormData` | 子任务表单字段 |

---

## 组件拆分方案

### 1. TaskDetailDialog (容器组件)

**职责:** 对话框管理、数据加载、状态协调

**文件:** `components/task/task-detail/TaskDetailDialog.tsx`

```typescript
'use client';

import { useState } from 'react';
import {
  Dialog,
  DialogContent,
} from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { TaskHeader } from './TaskHeader';
import { TaskInfoPanel } from './TaskInfoPanel';
import { SubtaskPanel } from './SubtaskPanel';
import { NotebookPanel } from './NotebookPanel';
import { useTaskDetail } from '../hooks/useTaskDetail';
import { useSubtaskManagement } from '../hooks/useSubtaskManagement';
import { useNotebookManagement } from '../hooks/useNotebookManagement';
import type { TaskDetailDialogProps } from '../types';

export function TaskDetailDialog({
  open,
  onOpenChange,
  taskId,
  onUpdate,
}: TaskDetailDialogProps) {
  // 标签页状态
  const [activeTab, setActiveTab] = useState('subtasks');

  // 任务详情管理
  const {
    task,
    loading,
    isEditing,
    setIsEditing,
    handleSave,
    handleCancel,
    handleQuickUpdate,
  } = useTaskDetail(taskId, open, onUpdate);

  // 子任务管理
  const {
    subtasks,
    subtaskState,
    handleCreateSubtask,
    handleUpdateSubtask,
    handleDeleteSubtask,
    handleToggleStatus,
  } = useSubtaskManagement(taskId, open);

  // 记事本管理
  const {
    notebooks,
    handleCreateNotebook,
    handleNavigateToNotebook,
  } = useNotebookManagement(taskId, open);

  if (!task && !loading) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-[#1e293b] border-[#475569] text-white max-w-4xl max-h-[80vh] overflow-y-auto">
        {/* 标题区域 */}
        <TaskHeader
          task={task}
          isEditing={isEditing}
          onEditToggle={() => setIsEditing(!isEditing)}
          onSave={handleSave}
          onCancel={handleCancel}
        />

        {/* 任务信息面板 */}
        <TaskInfoPanel
          task={task}
          isEditing={isEditing}
          onQuickUpdate={handleQuickUpdate}
        />

        {/* 标签页 */}
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="grid w-full grid-cols-2 bg-[#0f172a]">
            <TabsTrigger value="subtasks">
              子任务 ({subtasks.filter(s => s.status === 'done').length}/{subtasks.length})
            </TabsTrigger>
            <TabsTrigger value="notebooks">
              记事本 ({notebooks.length})
            </TabsTrigger>
          </TabsList>

          <TabsContent value="subtasks">
            <SubtaskPanel
              subtasks={subtasks}
              subtaskState={subtaskState}
              onCreate={handleCreateSubtask}
              onUpdate={handleUpdateSubtask}
              onDelete={handleDeleteSubtask}
              onToggleStatus={handleToggleStatus}
            />
          </TabsContent>

          <TabsContent value="notebooks">
            <NotebookPanel
              notebooks={notebooks}
              taskId={taskId}
              onCreate={handleCreateNotebook}
              onNavigate={handleNavigateToNotebook}
            />
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
```

**预计代码量:** ~200 行
**复杂度:** 低（只负责组合）

---

### 2. TaskHeader (标题组件)

**职责:** 任务标题、状态徽章、编辑按钮、协作状态

**文件:** `components/task/task-detail/TaskHeader.tsx`

```typescript
'use client';

import {
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Edit, MoreVertical } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { ActiveUsersIndicator, EditingWarning } from '@/components/collaboration/active-users-indicator';
import { useIsUserEditing } from '@/store/collaboration-store';
import { getPriorityColor, getStatusName, getPriorityName } from '../utils/priority-helpers';
import type { Task } from '../types';

interface TaskHeaderProps {
  task: Task | null;
  isEditing: boolean;
  taskForm?: {
    name: string;
    status: string;
    priority: string;
  };
  onEditToggle: () => void;
  onSave: () => void;
  onCancel: () => void;
  onFormChange?: (field: string, value: string) => void;
  onTransferClick?: () => void;
}

export function TaskHeader({
  task,
  isEditing,
  taskForm,
  onEditToggle,
  onSave,
  onCancel,
  onFormChange,
  onTransferClick,
}: TaskHeaderProps) {
  const isOtherUserEditing = useIsUserEditing(task?.id || '', true);

  if (!task) return null;

  return (
    <DialogHeader>
      <div className="flex items-center justify-between pr-12">
        <DialogTitle className="text-xl flex items-center gap-2 flex-1">
          {isEditing ? (
            <Input
              value={taskForm?.name || task.name}
              onChange={(e) => onFormChange?.('name', e.target.value)}
              className="bg-[#0f172a] border-[#475569] text-white"
              placeholder="任务名称"
            />
          ) : (
            <>
              {task.name}
              <Badge className={getPriorityColor(task.priority)}>
                {getPriorityName(task.priority)}
              </Badge>
              <Badge variant="outline" className="border-gray-400 text-gray-300">
                {getStatusName(task.status)}
              </Badge>
            </>
          )}
        </DialogTitle>

        <div className="flex items-center gap-3 flex-shrink-0">
          {/* 协作状态指示器 */}
          <ActiveUsersIndicator
            resourceId={task.id}
            size="md"
            showActivity={true}
            maxUsers={3}
          />

          {/* 编辑/保存按钮 */}
          {isEditing ? (
            <>
              <Button
                size="sm"
                onClick={onSave}
                className="bg-[#3b82f6] hover:bg-[#2563eb]"
              >
                保存
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={onCancel}
              >
                取消
              </Button>
            </>
          ) : (
            <>
              <Button
                size="sm"
                variant="outline"
                onClick={onEditToggle}
                className="border-gray-400 text-gray-300 hover:bg-[#475569]"
              >
                <Edit className="h-4 w-4 mr-1" />
                编辑
              </Button>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    size="sm"
                    variant="outline"
                    className="border-gray-400 text-gray-300 hover:bg-[#475569]"
                  >
                    <MoreVertical className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent className="bg-[#1e293b] border-[#475569]">
                  <DropdownMenuItem
                    onClick={onTransferClick}
                    className="text-white hover:bg-[#475569]"
                  >
                    转移任务
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </>
          )}
        </div>
      </div>

      {/* 编辑警告 */}
      {isOtherUserEditing && (
        <EditingWarning resourceId={task.id} className="mt-2" />
      )}

      {/* 任务描述 */}
      <DialogDescription
        id="task-detail-description"
        className={isEditing ? "sr-only" : "text-gray-400"}
      >
        {isEditing ? "编辑任务详情" : (task.description || "暂无描述")}
      </DialogDescription>
    </DialogHeader>
  );
}
```

**预计代码量:** ~100 行
**可复用性:** ✅ 高

---

### 3. TaskInfoPanel (信息面板)

**职责:** 任务信息展示/编辑模式切换

**文件:** `components/task/task-detail/TaskInfoPanel.tsx`

```typescript
'use client';

import { TaskFormView } from './TaskFormView';
import { TaskDisplayView } from './TaskDisplayView';
import type { Task, TaskEditFormData } from '../types';

interface TaskInfoPanelProps {
  task: Task | null;
  isEditing: boolean;
  formData?: TaskEditFormData;
  onFormChange?: (field: keyof TaskEditFormData, value: unknown) => void;
  onQuickUpdate?: (updates: Partial<TaskEditFormData>) => void;
}

export function TaskInfoPanel({
  task,
  isEditing,
  formData,
  onFormChange,
  onQuickUpdate,
}: TaskInfoPanelProps) {
  if (!task) return null;

  return (
    <div className="py-4 border-b border-gray-700">
      {isEditing ? (
        <TaskFormView
          formData={formData}
          onChange={onFormChange}
          projectId={task.project_id || ''}
        />
      ) : (
        <TaskDisplayView
          task={task}
          onQuickUpdate={onQuickUpdate}
        />
      )}
    </div>
  );
}
```

**预计代码量:** ~50 行
**可复用性:** ✅ 高

---

### 4. TaskFormView (编辑表单)

**职责:** 任务编辑表单渲染

**文件:** `components/task/task-detail/TaskFormView.tsx`

```typescript
'use client';

import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { SimpleAssigneeSelector } from '@/components/task/SimpleAssigneeSelector';
import type { TaskEditFormData, Priority, TaskStatus } from '../types';

interface TaskFormViewProps {
  formData?: TaskEditFormData;
  onChange?: (field: keyof TaskEditFormData, value: unknown) => void;
  projectId: string;
}

export function TaskFormView({
  formData,
  onChange,
  projectId,
}: TaskFormViewProps) {
  if (!formData) return null;

  return (
    <div className="space-y-4">
      {/* 任务描述 */}
      <div>
        <Label className="text-sm text-gray-300">任务描述</Label>
        <Textarea
          value={formData.description || ''}
          onChange={(e) => onChange?.('description', e.target.value)}
          className="bg-[#0f172a] border-[#475569] text-white mt-1"
          placeholder="任务描述（可选）"
          rows={3}
        />
      </div>

      {/* 优先级和状态 */}
      <div className="grid grid-cols-2 gap-4">
        <div>
          <Label className="text-sm text-gray-300">优先级</Label>
          <Select
            value={formData.priority}
            onValueChange={(value) => onChange?.('priority', value as Priority)}
          >
            <SelectTrigger className="bg-[#0f172a] border-[#475569] text-white mt-1">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="bg-[#1e293b] border-[#475569]">
              <SelectItem value="urgent">紧急</SelectItem>
              <SelectItem value="high">高</SelectItem>
              <SelectItem value="medium">中</SelectItem>
              <SelectItem value="low">低</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div>
          <Label className="text-sm text-gray-300">状态</Label>
          <Select
            value={formData.status}
            onValueChange={(value) => onChange?.('status', value as TaskStatus)}
          >
            <SelectTrigger className="bg-[#0f172a] border-[#475569] text-white mt-1">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="bg-[#1e293b] border-[#475569]">
              <SelectItem value="planning">规划中</SelectItem>
              <SelectItem value="todo">待办</SelectItem>
              <SelectItem value="in_progress">进行中</SelectItem>
              <SelectItem value="done">已完成</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* 责任人管理 */}
      <div>
        <Label className="text-sm text-gray-300 mb-2 block">任务负责人</Label>
        <SimpleAssigneeSelector
          projectId={projectId}
          assignedTo={formData.assigned_to}
          onChange={(userId) => onChange?.('assigned_to', userId)}
        />
      </div>

      {/* 日期和工时 */}
      <div className="grid grid-cols-2 gap-4">
        <div>
          <Label className="text-sm text-gray-300">完成日期</Label>
          <Input
            type="date"
            value={formData.due_date || ''}
            onChange={(e) => onChange?.('due_date', e.target.value)}
            className="bg-[#0f172a] border-[#475569] text-white mt-1"
          />
        </div>
        <div>
          <Label className="text-sm text-gray-300">开始日期</Label>
          <Input
            type="date"
            value={formData.start_date || ''}
            onChange={(e) => onChange?.('start_date', e.target.value)}
            className="bg-[#0f172a] border-[#475569] text-white mt-1"
          />
        </div>
        <div>
          <Label className="text-sm text-gray-300">预估工时</Label>
          <Input
            type="number"
            min="0"
            step="0.5"
            value={formData.estimated_hours || 0}
            onChange={(e) => onChange?.('estimated_hours', Number(e.target.value))}
            className="bg-[#0f172a] border-[#475569] text-white mt-1"
            placeholder="小时"
          />
        </div>
      </div>
    </div>
  );
}
```

**预计代码量:** ~150 行
**可复用性:** ✅ 高

---

### 5. TaskDisplayView (只读展示)

**职责:** 任务信息只读展示

**文件:** `components/task/task-detail/TaskDisplayView.tsx`

```typescript
'use client';

import { Label } from '@/components/ui/label';
import { Calendar, Clock, Target } from 'lucide-react';
import { SimpleAssigneeSelector } from '@/components/task/SimpleAssigneeSelector';
import type { Task, TaskEditFormData } from '../types';

interface TaskDisplayViewProps {
  task: Task;
  onQuickUpdate?: (updates: Partial<TaskEditFormData>) => void;
}

export function TaskDisplayView({
  task,
  onQuickUpdate,
}: TaskDisplayViewProps) {
  return (
    <div className="space-y-4">
      {/* 责任人显示 - 支持快速修改 */}
      <div>
        <Label className="text-sm text-gray-300 mb-2 block">任务负责人</Label>
        <SimpleAssigneeSelector
          projectId={task.project_id || ''}
          assignedTo={task.assigned_to}
          onChange={(userId) => {
            onQuickUpdate?.({ assigned_to: userId });
          }}
        />
      </div>

      {/* 日期和工时信息 */}
      <div className="grid grid-cols-2 gap-4">
        <div className="flex items-center gap-2 text-sm">
          <Calendar className="h-4 w-4 text-gray-400" />
          <span className="text-gray-400">完成日期:</span>
          <span>{task.due_date || "未设置"}</span>
        </div>
        <div className="flex items-center gap-2 text-sm">
          <Clock className="h-4 w-4 text-gray-400" />
          <span className="text-gray-400">预估工时:</span>
          <span>{task.estimated_hours || 0} 小时</span>
        </div>
        <div className="flex items-center gap-2 text-sm">
          <Target className="h-4 w-4 text-gray-400" />
          <span className="text-gray-400">实际工时:</span>
          <span>{task.actual_hours || 0} 小时</span>
        </div>
      </div>
    </div>
  );
}
```

**预计代码量:** ~100 行
**可复用性:** ✅ 高

---

### 6. SubtaskPanel (子任务面板)

**职责:** 子任务列表和创建入口

**文件:** `components/task/task-detail/SubtaskPanel.tsx`

```typescript
'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Plus } from 'lucide-react';
import { SubtaskList } from './SubtaskList';
import { SubtaskForm } from './SubtaskForm';
import type { Subtask, SubtaskFormData } from '../types';

interface SubtaskPanelProps {
  subtasks: Subtask[];
  onCreate: (data: SubtaskFormData) => Promise<void>;
  onUpdate: (id: string, data: SubtaskFormData) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onToggleStatus: (subtask: Subtask) => Promise<void>;
}

export function SubtaskPanel({
  subtasks,
  onCreate,
  onUpdate,
  onDelete,
  onToggleStatus,
}: SubtaskPanelProps) {
  const [isCreating, setIsCreating] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());

  const handleToggleExpand = (id: string) => {
    const newSet = new Set(expandedIds);
    if (newSet.has(id)) {
      newSet.delete(id);
    } else {
      newSet.add(id);
    }
    setExpandedIds(newSet);
  };

  const handleCreate = async (data: SubtaskFormData) => {
    await onCreate(data);
    setIsCreating(false);
  };

  const handleEdit = (subtask: Subtask) => {
    setEditingId(subtask.id);
  };

  const handleUpdate = async (data: SubtaskFormData) => {
    if (editingId) {
      await onUpdate(editingId, data);
      setEditingId(null);
    }
  };

  const completedCount = subtasks.filter(s => s.status === 'done').length;
  const progress = subtasks.length > 0 ? (completedCount / subtasks.length) * 100 : 0;

  return (
    <div className="space-y-4">
      {/* 标题和添加按钮 */}
      <div className="flex justify-between items-center">
        <h3 className="text-lg font-semibold">
          子任务 ({completedCount}/{subtasks.length})
        </h3>
        <Button
          size="sm"
          onClick={() => setIsCreating(true)}
          className="bg-[#3b82f6] hover:bg-[#2563eb]"
        >
          <Plus className="h-4 w-4 mr-1" />
          添加子任务
        </Button>
      </div>

      {/* 进度条 */}
      {subtasks.length > 0 && (
        <div className="h-2 bg-gray-700 rounded-full overflow-hidden">
          <div
            className="h-full bg-[#3b82f6] transition-all"
            style={{ width: `${progress}%` }}
          />
        </div>
      )}

      {/* 子任务列表 */}
      <SubtaskList
        subtasks={subtasks}
        expandedIds={expandedIds}
        editingId={editingId}
        onToggleExpand={handleToggleExpand}
        onToggleStatus={onToggleStatus}
        onEdit={handleEdit}
        onDelete={onDelete}
      />

      {/* 创建子任务表单 */}
      {isCreating && (
        <SubtaskForm
          mode="create"
          onSubmit={handleCreate}
          onCancel={() => setIsCreating(false)}
        />
      )}

      {/* 空状态 */}
      {subtasks.length === 0 && !isCreating && (
        <div className="text-center py-8 text-gray-400">
          <p>暂无子任务</p>
        </div>
      )}
    </div>
  );
}
```

**预计代码量:** ~150 行
**可复用性:** ✅ 高

---

### 7. SubtaskList (子任务列表)

**职责:** 子任务列表渲染和交互

**文件:** `components/task/task-detail/SubtaskList.tsx`

```typescript
'use client';

import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  CheckCircle2,
  Circle,
  Clock,
  ChevronDown,
  ChevronRight,
  Edit,
  Trash2,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { SubtaskForm } from './SubtaskForm';
import { getPriorityColor, getPriorityName } from '../utils/priority-helpers';
import type { Subtask, SubtaskFormData } from '../types';

interface SubtaskListProps {
  subtasks: Subtask[];
  expandedIds: Set<string>;
  editingId: string | null;
  onToggleExpand: (id: string) => void;
  onToggleStatus: (subtask: Subtask) => Promise<void>;
  onEdit: (subtask: Subtask) => void;
  onDelete: (id: string) => Promise<void>;
  onUpdateSubmit?: (data: SubtaskFormData) => Promise<void>;
  onUpdateCancel?: () => void;
}

export function SubtaskList({
  subtasks,
  expandedIds,
  editingId,
  onToggleExpand,
  onToggleStatus,
  onEdit,
  onDelete,
  onUpdateSubmit,
  onUpdateCancel,
}: SubtaskListProps) {
  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'done':
        return <CheckCircle2 className="h-4 w-4 text-green-500" />;
      case 'in_progress':
        return <Clock className="h-4 w-4 text-blue-500" />;
      default:
        return <Circle className="h-4 w-4 text-gray-400" />;
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('确定要删除这个子任务吗？')) return;
    await onDelete(id);
  };

  return (
    <div className="space-y-2">
      {subtasks.map((subtask) => (
        <div
          key={subtask.id}
          className="bg-[#0f172a] rounded-lg border border-[#475569] p-3"
        >
          {editingId === subtask.id ? (
            // 编辑模式
            <SubtaskForm
              mode="edit"
              initialData={{
                name: subtask.name,
                description: subtask.description || '',
                status: subtask.status,
                priority: subtask.priority,
                owner: subtask.owner || '',
                start_date: subtask.start_date || '',
                due_date: subtask.due_date || '',
              }}
              onSubmit={onUpdateSubmit}
              onCancel={onUpdateCancel}
            />
          ) : (
            // 显示模式
            <div className="flex items-start justify-between">
              <div className="flex items-start gap-2 flex-1">
                {/* 状态图标 */}
                <button
                  onClick={() => onToggleStatus(subtask)}
                  className="mt-0.5"
                >
                  {getStatusIcon(subtask.status)}
                </button>

                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    {/* 展开/收起按钮 */}
                    <button
                      onClick={() => onToggleExpand(subtask.id)}
                      className="hover:text-blue-400"
                    >
                      {expandedIds.has(subtask.id) ? (
                        <ChevronDown className="h-4 w-4" />
                      ) : (
                        <ChevronRight className="h-4 w-4" />
                      )}
                    </button>

                    {/* 子任务名称 */}
                    <span className={cn(
                      subtask.status === 'done' && "line-through text-gray-500"
                    )}>
                      {subtask.name}
                    </span>

                    {/* 优先级徽章 */}
                    <Badge className={cn("text-xs", getPriorityColor(subtask.priority))}>
                      {getPriorityName(subtask.priority)}
                    </Badge>
                  </div>

                  {/* 展开详情 */}
                  {expandedIds.has(subtask.id) && (
                    <div className="mt-2 pl-6 space-y-2">
                      {subtask.description && (
                        <p className="text-sm text-gray-400">{subtask.description}</p>
                      )}
                      <div className="flex gap-4 text-xs text-gray-500">
                        {subtask.owner && (
                          <span>负责人: {subtask.owner}</span>
                        )}
                        {subtask.due_date && (
                          <span>完成: {subtask.due_date}</span>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* 操作按钮 */}
              <div className="flex items-center gap-1">
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-8 w-8"
                  onClick={() => onEdit(subtask)}
                >
                  <Edit className="h-4 w-4" />
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-8 w-8 text-red-400 hover:text-red-500"
                  onClick={() => handleDelete(subtask.id)}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
```

**预计代码量:** ~200 行
**可复用性:** ✅ 高

---

### 8. SubtaskForm (子任务表单)

**职责:** 子任务创建/编辑表单

**文件:** `components/task/task-detail/SubtaskForm.tsx`

```typescript
'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import type { SubtaskFormData, Priority, TaskStatus } from '../types';

interface SubtaskFormProps {
  mode: 'create' | 'edit';
  initialData?: SubtaskFormData;
  onSubmit: (data: SubtaskFormData) => Promise<void>;
  onCancel: () => void;
  isSubmitting?: boolean;
}

export function SubtaskForm({
  mode,
  initialData,
  onSubmit,
  onCancel,
  isSubmitting = false,
}: SubtaskFormProps) {
  const [formData, setFormData] = useState<SubtaskFormData>(
    initialData || {
      name: '',
      description: '',
      status: 'todo' as TaskStatus,
      priority: 'medium' as Priority,
      owner: '',
      start_date: '',
      due_date: '',
    }
  );

  const handleSubmit = async () => {
    if (!formData.name.trim()) {
      return;
    }
    await onSubmit(formData);
  };

  const updateField = (field: keyof SubtaskFormData, value: unknown) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  return (
    <div className="bg-[#0f172a] rounded-lg border border-[#475569] p-3 space-y-3">
      {/* 子任务名称 */}
      <Input
        value={formData.name}
        onChange={(e) => updateField('name', e.target.value)}
        className="bg-[#1e293b] border-[#475569]"
        placeholder="子任务名称"
        autoFocus={mode === 'create'}
      />

      {/* 子任务描述 */}
      <Textarea
        value={formData.description}
        onChange={(e) => updateField('description', e.target.value)}
        className="bg-[#1e293b] border-[#475569]"
        placeholder="子任务描述（可选）"
      />

      {/* 优先级和负责人 */}
      <div className="grid grid-cols-2 gap-2">
        <Select
          value={formData.priority}
          onValueChange={(value) => updateField('priority', value as Priority)}
        >
          <SelectTrigger className="bg-[#1e293b] border-[#475569]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="bg-[#1e293b] border-[#475569]">
            <SelectItem value="urgent">紧急</SelectItem>
            <SelectItem value="high">高</SelectItem>
            <SelectItem value="medium">中</SelectItem>
            <SelectItem value="low">低</SelectItem>
          </SelectContent>
        </Select>
        <Input
          value={formData.owner}
          onChange={(e) => updateField('owner', e.target.value)}
          className="bg-[#1e293b] border-[#475569]"
          placeholder="负责人"
        />
      </div>

      {/* 操作按钮 */}
      <div className="flex gap-2">
        <Button
          size="sm"
          onClick={handleSubmit}
          disabled={!formData.name || isSubmitting}
          className="bg-[#3b82f6] hover:bg-[#2563eb]"
        >
          {mode === 'create' ? '创建' : '保存'}
        </Button>
        <Button
          size="sm"
          variant="outline"
          onClick={onCancel}
          disabled={isSubmitting}
        >
          取消
        </Button>
      </div>
    </div>
  );
}
```

**预计代码量:** ~150 行
**可复用性:** ✅ 高

---

### 9. NotebookPanel (记事本面板)

**职责:** 记事本列表和创建

**文件:** `components/task/task-detail/NotebookPanel.tsx`

```typescript
'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import { Plus, FileText, Edit } from 'lucide-react';
import { TemplateSelector } from '@/components/notebook/template-selector';
import { format } from 'date-fns';
import { zhCN } from 'date-fns/locale';

interface NotebookPanelProps {
  notebooks: Array<{
    id: string;
    title: string;
    type?: string;
    content?: string;
    updated_at: string;
  }>;
  taskId: string;
  onCreate: () => void;
  onNavigate: (notebookId: string) => void;
}

export function NotebookPanel({
  notebooks,
  taskId,
  onCreate,
  onNavigate,
}: NotebookPanelProps) {
  const [templateSelectorOpen, setTemplateSelectorOpen] = useState(false);

  return (
    <div className="space-y-4">
      {/* 标题和添加按钮 */}
      <div className="flex justify-between items-center">
        <h3 className="text-lg font-semibold">
          任务记事本 ({notebooks.length})
        </h3>
        <Button
          size="sm"
          onClick={() => setTemplateSelectorOpen(true)}
          className="bg-[#3b82f6] hover:bg-[#2563eb]"
        >
          <Plus className="h-4 w-4 mr-1" />
          新建记事本
        </Button>
      </div>

      {/* 记事本列表 */}
      {notebooks.length > 0 ? (
        <ScrollArea className="h-[400px]">
          <div className="space-y-3 pr-4">
            {notebooks.map((notebook) => (
              <div
                key={notebook.id}
                className="bg-[#0f172a] rounded-lg border border-[#475569] p-4 hover:bg-[#1e293b] transition-colors cursor-pointer"
                onClick={() => onNavigate(notebook.id)}
              >
                <div className="flex items-start justify-between">
                  <div className="flex items-start gap-3 flex-1">
                    <FileText className="h-5 w-5 text-[#3b82f6] mt-1" />
                    <div className="flex-1">
                      <h4 className="font-medium text-white mb-1">
                        {notebook.title}
                      </h4>
                      {notebook.type && (
                        <Badge variant="secondary" className="mb-2">
                          {notebook.type}
                        </Badge>
                      )}
                      {notebook.content && (
                        <p className="text-sm text-gray-400 line-clamp-2">
                          {notebook.content.substring(0, 150)}...
                        </p>
                      )}
                      <p className="text-xs text-gray-500 mt-2">
                        更新于 {format(new Date(notebook.updated_at), 'PPP HH:mm', { locale: zhCN })}
                      </p>
                    </div>
                  </div>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={(e) => {
                      e.stopPropagation();
                      onNavigate(notebook.id);
                    }}
                    className="text-gray-400 hover:text-white"
                  >
                    <Edit className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </ScrollArea>
      ) : (
        <div className="text-center py-12">
          <FileText className="h-12 w-12 text-gray-600 mx-auto mb-4" />
          <p className="text-gray-400">
            暂无记事本
          </p>
          <p className="text-sm text-gray-500 mt-2">
            点击上方按钮创建任务相关的记事本
          </p>
        </div>
      )}

      {/* 模板选择器 */}
      <TemplateSelector
        open={templateSelectorOpen}
        onClose={() => {
          setTemplateSelectorOpen(false);
          onCreate();
        }}
        onSelect={() => {
          setTemplateSelectorOpen(false);
          onCreate();
        }}
        taskId={taskId}
      />
    </div>
  );
}
```

**预计代码量:** ~150 行
**可复用性:** ✅ 高

---

## 状态管理优化

### 问题分析

**当前状态管理的问题:**
1. 15+ 个独立 `useState`，缺乏组织
2. 状态更新逻辑分散在多处
3. 表单状态和 UI 状态混在一起
4. 缺少状态派生逻辑的封装

### 优化方案：自定义 Hooks

#### 1. useTaskDetail (任务详情管理)

**文件:** `components/task/hooks/useTaskDetail.ts`

```typescript
import { useState, useEffect, useCallback } from 'react';
import { toast } from 'sonner';
import { taskService } from '@/lib/services/tasks';
import { useFormActivity } from '@/hooks/use-user-activity';
import type { Task, TaskEditFormData } from '../types';
import { formDataToTaskUpdate } from '../types/task.types';

export function useTaskDetail(
  taskId: string,
  open: boolean,
  onUpdate?: () => void
) {
  const [task, setTask] = useState<Task | null>(null);
  const [loading, setLoading] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [formData, setFormData] = useState<TaskEditFormData | null>(null);

  // 协作功能
  const {} = useFormActivity('task', taskId);

  // 加载任务详情
  const loadTask = useCallback(async () => {
    if (!taskId) return;

    setLoading(true);
    try {
      const taskData = await taskService.getTask(taskId);
      setTask(taskData);

      // 检测编辑模式（从 URL 参数）
      const urlParams = new URLSearchParams(window.location.search);
      const editMode = urlParams.get('editMode') === 'true';
      setIsEditing(editMode);

      // 填充表单数据
      if (taskData) {
        setFormData({
          name: taskData.name || '',
          description: taskData.description || '',
          status: taskData.status,
          priority: taskData.priority,
          owner: taskData.owner || '',
          assigned_to: taskData.assigned_to || null,
          start_date: taskData.start_date || '',
          due_date: taskData.due_date || '',
          estimated_hours: taskData.estimated_hours || 0,
          estimated_cost: taskData.estimated_cost || undefined,
          actual_cost: taskData.actual_cost || undefined,
        });
      }
    } catch (error) {
      console.error('加载任务详情失败:', error);
      toast.error('加载任务详情失败');
    } finally {
      setLoading(false);
    }
  }, [taskId]);

  // 监听对话框打开
  useEffect(() => {
    if (open && taskId) {
      loadTask();
    }
  }, [open, taskId, loadTask]);

  // 更新表单字段
  const updateFormField = useCallback(
    (field: keyof TaskEditFormData, value: unknown) => {
      setFormData(prev => prev ? { ...prev, [field]: value } : null);
    },
    []
  );

  // 保存任务
  const handleSave = useCallback(async () => {
    if (!formData) return;

    try {
      const updates = formDataToTaskUpdate(formData);
      const response = await fetch(`/api/tasks/${taskId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updates),
      });

      if (!response.ok) throw new Error('保存失败');

      toast.success('任务更新成功');
      onUpdate?.();

      // 清除 URL 参数
      const url = new URL(window.location.href);
      url.searchParams.delete('editMode');
      window.history.pushState({}, '', url.toString());

      setIsEditing(false);
      await loadTask();
    } catch (error) {
      console.error('保存任务失败:', error);
      toast.error('保存任务失败');
    }
  }, [formData, taskId, onUpdate, loadTask]);

  // 取消编辑
  const handleCancel = useCallback(() => {
    setIsEditing(false);

    // 清除 URL 参数
    const url = new URL(window.location.href);
    url.searchParams.delete('editMode');
    window.history.pushState({}, '', url.toString());

    // 重置表单为原始数据
    if (task) {
      setFormData({
        name: task.name || '',
        description: task.description || '',
        status: task.status,
        priority: task.priority,
        owner: task.owner || '',
        assigned_to: task.assigned_to || null,
        start_date: task.start_date || '',
        due_date: task.due_date || '',
        estimated_hours: task.estimated_hours || 0,
        estimated_cost: task.estimated_cost || undefined,
        actual_cost: task.actual_cost || undefined,
      });
    }
  }, [task]);

  // 快速更新（只读模式下修改单个字段）
  const handleQuickUpdate = useCallback(
    async (updates: Partial<TaskEditFormData>) => {
      const oldTask = task;

      try {
        // 乐观更新
        if (task) {
          setTask({ ...task, ...updates } as Task);
        }

        const response = await fetch(`/api/tasks/${taskId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(formDataToTaskUpdate({ ...formData!, ...updates })),
        });

        if (!response.ok) {
          // 回滚
          if (oldTask) setTask(oldTask);
          throw new Error('更新失败');
        }

        toast.success('任务更新成功');
        await loadTask();
        onUpdate?.();
      } catch (error) {
        console.error('更新任务失败:', error);
        toast.error('更新任务失败');
      }
    },
    [task, taskId, formData, loadTask, onUpdate]
  );

  return {
    task,
    loading,
    isEditing,
    setIsEditing,
    formData,
    updateFormField,
    handleSave,
    handleCancel,
    handleQuickUpdate,
    refreshTask: loadTask,
  };
}
```

**复杂度:** 中等
**维护性:** ✅ 高（状态逻辑集中）

---

#### 2. useSubtaskManagement (子任务管理)

**文件:** `components/task/hooks/useSubtaskManagement.ts`

```typescript
import { useState, useEffect, useCallback } from 'react';
import { toast } from 'sonner';
import { subtaskService } from '@/lib/services/subtasks';
import type { Subtask, SubtaskFormData, TaskStatus } from '../types';

export function useSubtaskManagement(taskId: string, open: boolean) {
  const [subtasks, setSubtasks] = useState<Subtask[]>([]);
  const [loading, setLoading] = useState(false);

  // 加载子任务列表
  const loadSubtasks = useCallback(async () => {
    if (!taskId) return;

    setLoading(true);
    try {
      const data = await subtaskService.getTaskSubtasks(taskId);
      setSubtasks(data as Subtask[]);
    } catch (error) {
      console.error('加载子任务失败:', error);
      toast.error('加载子任务失败');
    } finally {
      setLoading(false);
    }
  }, [taskId]);

  // 监听对话框打开
  useEffect(() => {
    if (open && taskId) {
      loadSubtasks();
    }
  }, [open, taskId, loadSubtasks]);

  // 创建子任务
  const handleCreateSubtask = useCallback(
    async (data: SubtaskFormData) => {
      if (!data.name.trim()) {
        toast.error('请输入子任务名称');
        return;
      }

      try {
        await subtaskService.createSubtask({
          task_id: taskId,
          name: data.name.trim(),
          description: data.description || '',
          status: data.status || 'todo',
          priority: data.priority || 'medium',
          owner: data.owner || '',
          start_date: data.start_date || undefined,
          due_date: data.due_date || undefined,
        });

        toast.success('子任务创建成功');
        await loadSubtasks();
      } catch (error) {
        console.error('创建子任务失败:', error);
        toast.error('创建子任务失败');
        throw error;
      }
    },
    [taskId, loadSubtasks]
  );

  // 更新子任务
  const handleUpdateSubtask = useCallback(
    async (subtaskId: string, data: SubtaskFormData) => {
      try {
        const result = await subtaskService.updateSubtask(subtaskId, data);
        if (result) {
          toast.success('子任务更新成功');
          await loadSubtasks();
        } else {
          toast.info('没有需要更新的内容');
        }
      } catch (error) {
        console.error('更新子任务失败:', error);
        toast.error('更新子任务失败');
        throw error;
      }
    },
    [loadSubtasks]
  );

  // 删除子任务
  const handleDeleteSubtask = useCallback(
    async (subtaskId: string) => {
      try {
        await subtaskService.deleteSubtask(subtaskId);
        toast.success('子任务删除成功');
        await loadSubtasks();
      } catch (error) {
        console.error('删除子任务失败:', error);
        toast.error('删除子任务失败');
        throw error;
      }
    },
    [loadSubtasks]
  );

  // 切换子任务状态
  const handleToggleStatus = useCallback(
    async (subtask: Subtask) => {
      const nextStatus: Record<TaskStatus, TaskStatus> = {
        planning: 'todo',
        todo: 'in_progress',
        in_progress: 'done',
        done: 'todo',
      };

      try {
        await subtaskService.updateSubtaskStatus(
          subtask.id,
          nextStatus[subtask.status]
        );
        await loadSubtasks();
      } catch (error) {
        console.error('更新子任务状态失败:', error);
        toast.error('更新子任务状态失败');
      }
    },
    [loadSubtasks]
  );

  return {
    subtasks,
    loading,
    handleCreateSubtask,
    handleUpdateSubtask,
    handleDeleteSubtask,
    handleToggleStatus,
    refreshSubtasks: loadSubtasks,
  };
}
```

**复杂度:** 中等
**维护性:** ✅ 高

---

#### 3. useNotebookManagement (记事本管理)

**文件:** `components/task/hooks/useNotebookManagement.ts`

```typescript
import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';

interface Notebook {
  id: string;
  title: string;
  type?: string;
  content?: string;
  updated_at: string;
}

export function useNotebookManagement(taskId: string, open: boolean) {
  const router = useRouter();
  const [notebooks, setNotebooks] = useState<Notebook[]>([]);
  const [loading, setLoading] = useState(false);

  // 加载记事本列表
  const loadNotebooks = useCallback(async () => {
    if (!taskId) return;

    setLoading(true);
    try {
      const response = await fetch(`/api/notebooks?task_id=${taskId}`);
      if (response.ok) {
        const data = await response.json();
        setNotebooks(data);
      }
    } catch (error) {
      console.error('获取记事本失败:', error);
    } finally {
      setLoading(false);
    }
  }, [taskId]);

  // 监听对话框打开
  useEffect(() => {
    if (open && taskId) {
      loadNotebooks();
    }
  }, [open, taskId, loadNotebooks]);

  // 创建记事本后刷新列表
  const handleCreateNotebook = useCallback(() => {
    loadNotebooks();
  }, [loadNotebooks]);

  // 导航到记事本详情
  const handleNavigateToNotebook = useCallback(
    (notebookId: string) => {
      router.push(`/notebooks/${notebookId}`);
    },
    [router]
  );

  return {
    notebooks,
    loading,
    handleCreateNotebook,
    handleNavigateToNotebook,
    refreshNotebooks: loadNotebooks,
  };
}
```

**复杂度:** 低
**维护性:** ✅ 高

---

## 数据流设计

### 数据流向图

```
┌─────────────────────────────────────────────────────────┐
│                    TaskDetailDialog                      │
│                                                          │
│  useTaskDetail(taskId, open, onUpdate)                  │
│    ├─ task: Task | null                                 │
│    ├─ loading: boolean                                  │
│    ├─ isEditing: boolean                                │
│    ├─ formData: TaskEditFormData                        │
│    ├─ handleSave()                                       │
│    ├─ handleCancel()                                     │
│    └─ handleQuickUpdate(updates)                        │
│                                                          │
│  useSubtaskManagement(taskId, open)                     │
│    ├─ subtasks: Subtask[]                               │
│    ├─ handleCreateSubtask(data)                         │
│    ├─ handleUpdateSubtask(id, data)                     │
│    ├─ handleDeleteSubtask(id)                           │
│    └─ handleToggleStatus(subtask)                       │
│                                                          │
│  useNotebookManagement(taskId, open)                    │
│    ├─ notebooks: Notebook[]                             │
│    ├─ handleCreateNotebook()                            │
│    └─ handleNavigateToNotebook(id)                      │
└─────────────────────────────────────────────────────────┘
                     │
                     │ Props 传递
                     ▼
┌─────────────────────────────────────────────────────────┐
│                    子组件层                               │
│                                                          │
│  TaskHeader                                              │
│    ← task, isEditing, formData                          │
│    → onSave(), onCancel(), onFormChange()               │
│                                                          │
│  TaskInfoPanel                                           │
│    ← task, isEditing, formData                          │
│    → onQuickUpdate(updates)                             │
│                                                          │
│  SubtaskPanel                                            │
│    ← subtasks                                            │
│    → onCreate(), onUpdate(), onDelete()                 │
│                                                          │
│  NotebookPanel                                           │
│    ← notebooks, taskId                                   │
│    → onCreate(), onNavigate()                           │
└─────────────────────────────────────────────────────────┘
                     │
                     │ Props 传递
                     ▼
┌─────────────────────────────────────────────────────────┐
│                    孙组件层                               │
│                                                          │
│  TaskFormView / TaskDisplayView                         │
│    ← task, formData, isEditing                          │
│    → onFormChange(), onQuickUpdate()                    │
│                                                          │
│  SubtaskList / SubtaskForm                              │
│    ← subtasks, expandedIds, editingId                   │
│    → onToggleExpand(), onEdit(), onDelete()             │
└─────────────────────────────────────────────────────────┘
```

### 数据加载流程

```
用户操作: 点击任务卡片
    │
    ▼
打开 TaskDetailDialog (open=true)
    │
    ├─ useTaskDetail 触发
    │    ├─ loadTask()
    │    │    ├─ taskService.getTask(taskId)
    │    │    ├─ setTask(taskData)
    │    │    └─ setFormData(...)
    │    │
    │    └─ 检测 editMode URL 参数
    │
    ├─ useSubtaskManagement 触发
    │    ├─ loadSubtasks()
    │    │    ├─ subtaskService.getTaskSubtasks(taskId)
    │    │    └─ setSubtasks(data)
    │    │
    │    └─ 等待用户操作
    │
    └─ useNotebookManagement 触发
         ├─ loadNotebooks()
         │    ├─ fetch(`/api/notebooks?task_id=${taskId}`)
         │    └─ setNotebooks(data)
         │
         └─ 等待用户操作
```

### 数据更新流程

#### 场景 1: 编辑模式保存

```
用户操作: 点击"编辑"按钮
    │
    ▼
setIsEditing(true)
    │
    ▼
TaskHeader 显示表单
    │
    ▼
用户修改字段
    │
    ▼
updateFormField('name', '新任务名')
    │
    ▼
用户点击"保存"
    │
    ▼
handleSave()
    ├─ formDataToTaskUpdate(formData)
    ├─ fetch(`/api/tasks/${taskId}`, PUT, updates)
    ├─ toast.success('任务更新成功')
    ├─ onUpdate?.()  // 通知父组件刷新
    ├─ setIsEditing(false)
    └─ loadTask()  // 重新加载最新数据
```

#### 场景 2: 只读模式快速更新

```
用户操作: 修改负责人选择器
    │
    ▼
SimpleAssigneeSelector onChange 触发
    │
    ▼
handleQuickUpdate({ assigned_to: userId })
    ├─ 乐观更新: setTask({ ...task, assigned_to: userId })
    ├─ fetch(`/api/tasks/${taskId}`, PUT, updates)
    ├─ 如果失败: 回滚到 oldTask
    ├─ toast.success('任务更新成功')
    ├─ loadTask()  // 同步最新数据
    └─ onUpdate?.()  // 通知父组件刷新
```

#### 场景 3: 创建子任务

```
用户操作: 点击"添加子任务"
    │
    ▼
setIsCreating(true)
    │
    ▼
SubtaskForm 显示
    │
    ▼
用户填写表单
    │
    ▼
用户点击"创建"
    │
    ▼
handleCreateSubtask(formData)
    ├─ 验证: if (!formData.name.trim()) return
    ├─ subtaskService.createSubtask(data)
    ├─ toast.success('子任务创建成功')
    ├─ loadSubtasks()  // 刷新子任务列表
    └─ setIsCreating(false)
```

---

## 性能优化方案

### 1. 组件渲染优化

#### React.memo 包裹子组件

```typescript
// components/task/task-detail/TaskHeader.tsx
export const TaskHeader = React.memo(function TaskHeader({ ... }) {
  // ...
}, (prevProps, nextProps) => {
  // 自定义比较函数
  return (
    prevProps.task?.id === nextProps.task?.id &&
    prevProps.task?.name === nextProps.task?.name &&
    prevProps.isEditing === nextProps.isEditing
  );
});

// components/task/task-detail/SubtaskList.tsx
export const SubtaskList = React.memo(function SubtaskList({ ... }) {
  // ...
}, (prevProps, nextProps) => {
  return (
    prevProps.subtasks.length === nextProps.subtasks.length &&
    prevProps.subtasks.every((s, i) => s.id === nextProps.subtasks[i].id) &&
    prevProps.editingId === nextProps.editingId
  );
});
```

#### useMemo 缓存计算结果

```typescript
// components/task/task-detail/SubtaskPanel.tsx
export function SubtaskPanel({ subtasks, ... }) {
  // ✅ 缓存子任务统计计算
  const { completedCount, progress } = useMemo(() => {
    const completed = subtasks.filter(s => s.status === 'done').length;
    return {
      completedCount: completed,
      progress: subtasks.length > 0 ? (completed / subtasks.length) * 100 : 0,
    };
  }, [subtasks]);

  // ...
}
```

#### useCallback 缓存回调函数

```typescript
// components/task/hooks/useTaskDetail.ts
export function useTaskDetail(...) {
  // ✅ 缓存回调函数，避免子组件重新渲染
  const handleSave = useCallback(async () => {
    // ...
  }, [formData, taskId, onUpdate, loadTask]);

  const handleQuickUpdate = useCallback(async (updates) => {
    // ...
  }, [task, taskId, formData, loadTask, onUpdate]);

  return { handleSave, handleQuickUpdate, ... };
}
```

### 2. 数据加载优化

#### 并行加载

```typescript
// components/task/hooks/useTaskDetail.ts
const loadTask = useCallback(async () => {
  setLoading(true);
  try {
    // ✅ 并行加载任务详情和依赖数据
    const [taskData, dependencies] = await Promise.all([
      taskService.getTask(taskId),
      taskService.getTaskDependencies(taskId),
    ]);

    setTask(taskData);
    setDependencies(dependencies);
  } catch (error) {
    // ...
  } finally {
    setLoading(false);
  }
}, [taskId]);
```

#### 避免重复加载

```typescript
// components/task/hooks/useSubtaskManagement.ts
export function useSubtaskManagement(taskId: string, open: boolean) {
  const [subtasks, setSubtasks] = useState<Subtask[]>([]);
  const [loading, setLoading] = useState(false);
  const loadedRef = useRef(false);

  const loadSubtasks = useCallback(async () => {
    // ✅ 避免重复加载
    if (loadedRef.current) return;

    setLoading(true);
    try {
      const data = await subtaskService.getTaskSubtasks(taskId);
      setSubtasks(data);
      loadedRef.current = true;
    } finally {
      setLoading(false);
    }
  }, [taskId]);

  useEffect(() => {
    if (open && taskId) {
      loadSubtasks();
    }
    // 对话框关闭时重置加载标记
    if (!open) {
      loadedRef.current = false;
    }
  }, [open, taskId, loadSubtasks]);

  // ...
}
```

### 3. 列表渲染优化

#### 虚拟滚动（针对大量子任务）

```typescript
// components/task/task-detail/SubtaskList.tsx
import { useVirtualizer } from '@tanstack/react-virtual';

export function SubtaskList({ subtasks, ... }) {
  const parentRef = useRef<HTMLDivElement>(null);

  // ✅ 虚拟滚动（仅在 subtasks > 50 时启用）
  const rowVirtualizer = useVirtualizer({
    count: subtasks.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 80, // 估算每行高度
    overscan: 5, // 预渲染 5 行
  });

  if (subtasks.length < 50) {
    // 子任务数量少，使用普通渲染
    return (
      <div className="space-y-2">
        {subtasks.map(subtask => (
          <SubtaskItem key={subtask.id} subtask={subtask} />
        ))}
      </div>
    );
  }

  // 子任务数量多，使用虚拟滚动
  return (
    <div ref={parentRef} className="h-[400px] overflow-auto">
      <div
        style={{
          height: `${rowVirtualizer.getTotalSize()}px`,
          position: 'relative',
        }}
      >
        {rowVirtualizer.getVirtualItems().map(virtualRow => (
          <div
            key={virtualRow.key}
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              width: '100%',
              height: `${virtualRow.size}px`,
              transform: `translateY(${virtualRow.start}px)`,
            }}
          >
            <SubtaskItem subtask={subtasks[virtualRow.index]} />
          </div>
        ))}
      </div>
    </div>
  );
}
```

### 4. 表单性能优化

#### 防抖输入

```typescript
// components/task/task-detail/TaskFormView.tsx
import { useDebouncedCallback } from 'use-debounce';

export function TaskFormView({ formData, onChange, ... }) {
  // ✅ 防抖 500ms，减少状态更新频率
  const debouncedDescriptionChange = useDebouncedCallback(
    (value: string) => {
      onChange?.('description', value);
    },
    500
  );

  return (
    <Textarea
      defaultValue={formData.description || ''}
      onChange={(e) => debouncedDescriptionChange(e.target.value)}
      placeholder="任务描述（可选）"
      rows={3}
    />
  );
}
```

---

## 实施计划

### 阶段 1: 准备工作（第 1 天）

**任务清单:**
- [x] ✅ 生成优化规划文档
- [ ] 📝 创建新的目录结构
  - `components/task/task-detail/`
  - `components/task/hooks/`
  - `components/task/types/`
  - `components/task/utils/`
- [ ] 📝 创建类型定义文件
  - `types/task.types.ts`
  - `types/subtask.types.ts`
  - `types/index.ts`
- [ ] 📝 创建工具函数文件
  - `utils/task-helpers.ts`
  - `utils/priority-helpers.ts`

**预计时间:** 2-3 小时

### 阶段 2: 核心组件重构（第 2-3 天）

**Day 2 上午: 容器组件**
- [ ] 创建 `TaskDetailDialog.tsx`（容器组件）
- [ ] 创建自定义 Hooks
  - `useTaskDetail.ts`
  - `useSubtaskManagement.ts`
  - `useNotebookManagement.ts`

**Day 2 下午: 任务信息组件**
- [ ] 创建 `TaskHeader.tsx`
- [ ] 创建 `TaskInfoPanel.tsx`
- [ ] 创建 `TaskFormView.tsx`
- [ ] 创建 `TaskDisplayView.tsx`

**Day 3 上午: 子任务组件**
- [ ] 创建 `SubtaskPanel.tsx`
- [ ] 创建 `SubtaskList.tsx`
- [ ] 创建 `SubtaskForm.tsx`

**Day 3 下午: 记事本组件**
- [ ] 创建 `NotebookPanel.tsx`
- [ ] 移除时间跟踪相关代码
  - 删除 `TimeTracker` 引用
  - 删除 `TimeEntriesList` 引用
  - 删除时间跟踪标签页
  - 删除时间跟踪按钮

**预计时间:** 2 天（16 小时）

### 阶段 3: unified-task-card 重构（第 4 天）

**任务清单:**
- [ ] 修改 `unified-task-card.tsx` 使用新类型
  - 移除 `StandardTask` 定义
  - 使用 `TaskCardData` 类型
  - 使用 `taskToCardData()` 转换函数
- [ ] 更新所有使用 `unified-task-card` 的地方
  - 艾森豪威尔矩阵
  - 看板视图
  - 周任务矩阵

**预计时间:** 1 天（8 小时）

### 阶段 4: 集成测试和优化（第 5 天）

**任务清单:**
- [ ] 功能测试
  - 任务查看和编辑
  - 子任务 CRUD
  - 记事本关联
  - 协作状态显示
  - 任务转移
- [ ] 性能优化
  - 添加 `React.memo`
  - 添加 `useMemo` / `useCallback`
  - 验证渲染次数
- [ ] 样式调整
  - 确保暗色主题一致
  - 检查响应式布局
  - 优化间距和对齐

**预计时间:** 1 天（8 小时）

### 阶段 5: 代码审查和文档更新（半天）

**任务清单:**
- [ ] 代码审查
  - 使用 `code-reviewer` 子代理审查所有新代码
  - 修复审查发现的问题
- [ ] 文档更新
  - 更新 `CLAUDE.md` 项目文档
  - 添加新组件使用说明
  - 更新类型系统说明
- [ ] 清理工作
  - 删除旧的 `task-detail-dialog.tsx`（备份后）
  - 删除不再使用的时间跟踪组件引用
  - 更新导出索引文件

**预计时间:** 4 小时

---

## 测试策略

### 单元测试

**测试文件结构:**
```
components/task/__tests__/
├── hooks/
│   ├── useTaskDetail.test.ts
│   ├── useSubtaskManagement.test.ts
│   └── useNotebookManagement.test.ts
├── TaskDetailDialog.test.tsx
├── TaskHeader.test.tsx
├── SubtaskPanel.test.tsx
└── utils/
    ├── task-helpers.test.ts
    └── priority-helpers.test.ts
```

**测试覆盖目标:**
- Hooks: 80%+ 覆盖率
- 组件: 70%+ 覆盖率
- 工具函数: 100% 覆盖率

### 集成测试

**测试场景:**
1. **任务详情加载**
   - 打开对话框后成功加载任务数据
   - 加载失败时显示错误提示
   - 加载状态正确显示

2. **任务编辑流程**
   - 点击编辑按钮进入编辑模式
   - 修改表单字段
   - 保存成功并刷新数据
   - 取消编辑恢复原始数据

3. **子任务管理**
   - 创建子任务成功
   - 编辑子任务成功
   - 删除子任务成功（带确认）
   - 切换子任务状态成功

4. **记事本关联**
   - 显示关联的记事本列表
   - 点击创建按钮打开模板选择器
   - 点击记事本跳转到详情页

5. **协作功能**
   - 显示活跃用户指示器
   - 其他用户编辑时显示警告

### 手动测试检查清单

#### 基础功能测试
- [ ] 打开任务详情对话框
- [ ] 查看任务基本信息
- [ ] 进入编辑模式
- [ ] 修改任务信息并保存
- [ ] 取消编辑恢复原始值
- [ ] 只读模式下快速修改负责人

#### 子任务测试
- [ ] 查看子任务列表
- [ ] 创建新子任务
- [ ] 编辑已有子任务
- [ ] 删除子任务（带确认）
- [ ] 点击状态图标切换状态
- [ ] 展开/收起子任务详情

#### 记事本测试
- [ ] 查看关联的记事本列表
- [ ] 点击创建记事本按钮
- [ ] 选择模板创建记事本
- [ ] 点击记事本跳转到详情页

#### 协作功能测试
- [ ] 多用户同时打开同一任务
- [ ] 显示活跃用户指示器
- [ ] 其他用户编辑时显示警告

#### 响应式测试
- [ ] 桌面端（1920x1080）
- [ ] 平板端（768x1024）
- [ ] 移动端（375x667）

#### 浏览器兼容性
- [ ] Chrome (最新版)
- [ ] Firefox (最新版)
- [ ] Safari (最新版)
- [ ] Edge (最新版)

---

## 风险评估与回滚方案

### 风险等级评估

| 风险项 | 等级 | 概率 | 影响 | 缓解措施 |
|--------|------|------|------|----------|
| 数据加载失败 | 🟡 中 | 低 | 高 | 添加错误边界、友好错误提示 |
| 类型转换错误 | 🟡 中 | 中 | 中 | 严格类型检查、运行时验证 |
| 性能下降 | 🟢 低 | 低 | 中 | 性能监控、React DevTools 分析 |
| 功能遗漏 | 🟡 中 | 中 | 高 | 详细的功能对比清单、人工测试 |
| 旧代码依赖 | 🟢 低 | 低 | 低 | 全局搜索引用、逐步迁移 |

### 回滚方案

#### 分支策略
```bash
# 主分支保护
main (protected)
  └─ feature/task-refactor-2025-10-20
       ├─ backup/task-detail-dialog-old (旧代码备份)
       └─ feature/task-refactor (重构代码)
```

#### 回滚步骤

**情况 1: 发现严重 Bug，需要立即回滚**

```bash
# Step 1: 切换到旧代码备份分支
git checkout backup/task-detail-dialog-old

# Step 2: 创建紧急修复分支
git checkout -b hotfix/task-dialog-rollback

# Step 3: 恢复旧文件
cp backup/task-detail-dialog.tsx.old components/task/task-detail-dialog.tsx

# Step 4: 提交并推送
git add .
git commit -m "hotfix: 回滚 task-detail-dialog 重构（发现严重 Bug）"
git push origin hotfix/task-dialog-rollback

# Step 5: 创建 PR 合并到 main
```

**情况 2: 部分功能有问题，需要暂时禁用新代码**

```typescript
// components/task/task-detail/TaskDetailDialog.tsx
export function TaskDetailDialog(props: TaskDetailDialogProps) {
  // 🚨 紧急回滚开关
  const USE_OLD_DIALOG = process.env.NEXT_PUBLIC_USE_OLD_TASK_DIALOG === 'true';

  if (USE_OLD_DIALOG) {
    // 动态导入旧组件
    const OldTaskDetailDialog = lazy(() => import('./TaskDetailDialog.old'));
    return <OldTaskDetailDialog {...props} />;
  }

  // 新代码
  return (
    <Dialog open={props.open} onOpenChange={props.onOpenChange}>
      {/* ... */}
    </Dialog>
  );
}
```

然后在 `.env.local` 中设置：
```bash
NEXT_PUBLIC_USE_OLD_TASK_DIALOG=true  # 启用旧版本
```

#### 文件备份策略

**重构前备份:**
```bash
# 创建备份目录
mkdir -p backup/task-refactor-2025-10-20

# 备份旧文件
cp components/task/task-detail-dialog.tsx \
   backup/task-refactor-2025-10-20/task-detail-dialog.tsx.old

cp components/task/unified-task-card.tsx \
   backup/task-refactor-2025-10-20/unified-task-card.tsx.old

cp components/kanban/TaskEditDialog.tsx \
   backup/task-refactor-2025-10-20/TaskEditDialog.tsx.old
```

**Git Tag 标记:**
```bash
# 重构前打标签
git tag -a task-refactor-before-v1 -m "重构前的稳定版本"

# 重构后打标签
git tag -a task-refactor-after-v1 -m "重构后的版本"

# 推送标签
git push origin --tags
```

### 数据迁移和兼容性

**类型兼容性检查:**
```typescript
// components/task/types/task.types.ts

/**
 * 验证 Task 数据结构的完整性
 */
export function validateTask(task: unknown): task is Task {
  if (!task || typeof task !== 'object') return false;

  const t = task as Record<string, unknown>;

  return (
    typeof t.id === 'string' &&
    typeof t.name === 'string' &&
    (t.status === 'planning' || t.status === 'todo' ||
     t.status === 'in_progress' || t.status === 'done') &&
    (t.priority === 'low' || t.priority === 'medium' ||
     t.priority === 'high' || t.priority === 'urgent')
  );
}

/**
 * 安全的 Task 数据转换（带降级处理）
 */
export function safeTaskToCardData(task: unknown): TaskCardData | null {
  if (!validateTask(task)) {
    console.error('Invalid task data:', task);
    return null;
  }

  try {
    return taskToCardData(task);
  } catch (error) {
    console.error('Task conversion failed:', error);
    return null;
  }
}
```

---

## 成功指标

### 代码质量指标

| 指标 | 当前值 | 目标值 | 达成标准 |
|------|--------|--------|----------|
| task-detail-dialog.tsx 行数 | 1103 | < 300 | ✅ 减少 73% |
| 单文件 useState 数量 | 15 | < 5 | ✅ 减少 67% |
| 组件嵌套层级 | 6 | < 4 | ✅ 减少 33% |
| TypeScript 错误数量 | 未知 | 0 | ✅ 零错误 |
| ESLint 警告数量 | 未知 | < 5 | ✅ 几乎无警告 |

### 性能指标

| 指标 | 当前值 | 目标值 | 测量方法 |
|------|--------|--------|----------|
| 对话框首次渲染时间 | 未测 | < 200ms | React DevTools Profiler |
| 子任务列表渲染时间 | 未测 | < 100ms | Performance API |
| 表单输入响应时间 | 未测 | < 50ms | 用户感知 |
| 内存占用 | 未测 | 无明显增长 | Chrome DevTools Memory |

### 用户体验指标

| 指标 | 评估方式 | 目标 |
|------|----------|------|
| 功能完整性 | 手动测试清单 | 100% 保留 |
| 交互流畅度 | 手动操作体验 | 无卡顿 |
| 错误处理友好性 | 边界情况测试 | 友好提示 |
| 协作功能正常性 | 多用户测试 | 正常运行 |

### 可维护性指标

| 指标 | 评估方式 | 目标 |
|------|----------|------|
| 组件职责单一性 | Code Review | 每个组件 ≤ 2 个职责 |
| 代码复用率 | 静态分析 | > 80% |
| 类型覆盖率 | TypeScript 编译 | 100% |
| 文档完整性 | 人工检查 | 所有组件有 JSDoc |

---

## 附录

### A. 组件 Props 接口完整定义

详见各组件源码中的 TypeScript 接口定义。

### B. 工具函数完整实现

**文件:** `components/task/utils/priority-helpers.ts`

```typescript
import type { Priority, TaskStatus } from '../types';

/**
 * 优先级配置
 */
interface PriorityConfig {
  dot: string;       // Tailwind 类名：圆点颜色
  text: string;      // Tailwind 类名：文本颜色
  label: string;     // 中文标签
  badge: string;     // Tailwind 类名：徽章背景色
}

/**
 * 获取优先级配置
 */
export function getPriorityConfig(priority: Priority | string | null): PriorityConfig {
  const configs: Record<string, PriorityConfig> = {
    urgent: {
      dot: 'bg-red-500',
      text: 'text-red-400',
      label: '紧急',
      badge: 'bg-red-600 text-white',
    },
    high: {
      dot: 'bg-orange-500',
      text: 'text-orange-400',
      label: '高',
      badge: 'bg-orange-600 text-white',
    },
    medium: {
      dot: 'bg-yellow-500',
      text: 'text-yellow-400',
      label: '中',
      badge: 'bg-yellow-600 text-white',
    },
    low: {
      dot: 'bg-green-500',
      text: 'text-green-400',
      label: '低',
      badge: 'bg-gray-600 text-white',
    },
  };

  if (!priority) {
    return configs.medium;
  }

  return configs[priority] || configs.medium;
}

/**
 * 获取优先级颜色（用于 Badge）
 */
export function getPriorityColor(priority: Priority | string | null): string {
  const config = getPriorityConfig(priority);
  return config.badge;
}

/**
 * 获取优先级名称
 */
export function getPriorityName(priority: Priority | string | null): string {
  const config = getPriorityConfig(priority);
  return config.label;
}

/**
 * 获取状态名称
 */
export function getStatusName(status: TaskStatus | string | null): string {
  if (!status) return '未设置';

  const names: Record<string, string> = {
    planning: '规划中',
    todo: '待办',
    in_progress: '进行中',
    done: '已完成',
  };

  return names[status] || status;
}

/**
 * 获取状态颜色
 */
export function getStatusColor(status: TaskStatus | string | null): string {
  if (!status) return 'text-gray-400';

  const colors: Record<string, string> = {
    planning: 'text-purple-400',
    todo: 'text-blue-400',
    in_progress: 'text-yellow-400',
    done: 'text-green-400',
  };

  return colors[status] || 'text-gray-400';
}
```

**文件:** `components/task/utils/task-helpers.ts`

```typescript
/**
 * 格式化预算显示
 */
export function formatBudget(amount?: number | null): string {
  if (!amount) return '0';
  if (amount >= 10000) return `${(amount / 10000).toFixed(1)}W`;
  if (amount >= 1000) return `${(amount / 1000).toFixed(1)}K`;
  return amount.toString();
}

/**
 * 计算子任务进度百分比
 */
export function calculateSubtaskProgress(
  completedCount: number,
  totalCount: number
): number {
  if (totalCount === 0) return 0;
  return Math.round((completedCount / totalCount) * 100);
}

/**
 * 判断任务是否逾期
 */
export function isTaskOverdue(dueDate: string | null, timezone: string = 'Asia/Shanghai'): boolean {
  if (!dueDate) return false;

  const now = new Date(new Date().toLocaleString('en-US', { timeZone: timezone }));
  const due = new Date(new Date(dueDate).toLocaleString('en-US', { timeZone: timezone }));

  return due < now;
}

/**
 * 获取紧急度标签
 */
export function getUrgencyLabel(
  dueDate?: string | null,
  timezone: string = 'Asia/Shanghai'
): { text: string; color: string } {
  if (!dueDate) return { text: '无截止', color: 'text-gray-500' };

  const tz = timezone;

  // 获取当前日期的午夜时间(自然日开始)
  const nowInTz = new Date(new Date().toLocaleString('en-US', { timeZone: tz }));
  const todayStart = new Date(nowInTz.getFullYear(), nowInTz.getMonth(), nowInTz.getDate());

  // 获取截止日期的午夜时间(自然日开始)
  const dueInTz = new Date(new Date(dueDate).toLocaleString('en-US', { timeZone: tz }));
  const dueStart = new Date(dueInTz.getFullYear(), dueInTz.getMonth(), dueInTz.getDate());

  // 计算自然日差值
  const diff = Math.floor((dueStart.getTime() - todayStart.getTime()) / (1000 * 60 * 60 * 24));

  if (diff < 0) return { text: '已逾期', color: 'text-red-400' };
  if (diff === 0) return { text: '今天', color: 'text-red-400' };
  if (diff === 1) return { text: '明天', color: 'text-orange-400' };
  if (diff <= 3) return { text: `${diff}天后`, color: 'text-yellow-400' };
  if (diff <= 7) return { text: '本周', color: 'text-blue-400' };
  return { text: '较远', color: 'text-gray-400' };
}
```

### C. 迁移检查清单

**重构前检查:**
- [ ] 确认 Git 仓库干净（无未提交更改）
- [ ] 创建备份分支
- [ ] 备份旧文件到 `backup/` 目录
- [ ] 打 Git 标签标记当前版本

**重构中检查:**
- [ ] 每个组件创建后立即进行 Code Review
- [ ] 每个 Hook 创建后编写单元测试
- [ ] 类型定义完成后进行类型检查
- [ ] 工具函数完成后编写测试

**重构后检查:**
- [ ] 运行完整的功能测试清单
- [ ] 运行性能分析
- [ ] 检查是否有 TypeScript 错误
- [ ] 检查是否有 ESLint 警告
- [ ] 检查是否有控制台错误
- [ ] 多浏览器兼容性测试
- [ ] 响应式布局测试

**发布前检查:**
- [ ] 代码审查通过
- [ ] 所有测试通过
- [ ] 性能指标达标
- [ ] 文档更新完成
- [ ] 备份和回滚方案就绪

---

## 总结

本次 Task 组件重构旨在解决当前代码库中的 **单一职责违反**、**状态管理混乱**、**类型系统不统一**、**UI 模式切换逻辑重复** 等核心问题。

通过 **渐进式重构** 的方式，将臃肿的 `task-detail-dialog.tsx`（1103 行）拆分为 **9 个职责单一的子组件**（每个 < 200 行），并使用 **3 个自定义 Hooks** 进行状态管理，最终实现：

✅ **代码量减少 73%**（1103 行 → < 300 行）
✅ **状态管理简化 67%**（15 个 useState → < 5 个）
✅ **类型系统 100% 统一**（移除 `StandardTask`，统一使用 `Task` 类型）
✅ **可复用性提升 100%**（80%+ 组件可复用）
✅ **可维护性大幅提升**（单一职责、清晰数据流、完整类型安全）

**预计工期:** 3-5 个工作日
**风险等级:** 🟢 低（渐进式重构 + 完善的回滚方案）

---

**文档版本:** v1.0
**最后更新:** 2025-10-20
**作者:** Claude (Sonnet 4.5)
**审阅者:** 待定
