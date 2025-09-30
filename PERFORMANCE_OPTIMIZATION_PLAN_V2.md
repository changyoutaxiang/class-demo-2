# 🚀 项目管理系统 - 性能优化实施方案 V2.0 (精简版)

> **文档版本**: v2.0 (精简版)
> **创建日期**: 2025-09-30
> **基于**: 模块大幅精简后的实际状况
> **预计完成**: 1.5周
> **目标**: 首屏加载提升50%,Dashboard响应提升70%

---

## 📋 执行摘要

### 当前项目状况

#### 已保留的核心模块
- ✅ **Dashboard** (仪表盘) - 主要性能瓶颈
- ✅ **Kanban** (看板视图) - 拖拽交互
- ✅ **Projects** (项目管理)
- ✅ **Notebooks** (笔记本) - Monaco/MD编辑器
- ✅ **AI功能** (对话、预览)
- ✅ **Templates** (模板管理)
- ✅ **Budgets** (预算管理)
- ✅ **Files** (文件管理)
- ✅ **Settings** (系统设置)

#### 已移除的模块 (减少约40%复杂度)
- ❌ Gantt (甘特图视图)
- ❌ Calendar (日历视图)
- ❌ Reports (报表统计)
- ❌ 独立的时间跟踪页面
- ❌ 资源管理模块
- ❌ 风险管理模块

#### 已完成的优化 (原方案阶段一)
- ✅ **Task 1.1**: Next.js包优化配置已启用
- ⚠️ **Task 1.2**: 动态导入配置已创建,但未完全实现
- ⚠️ **Task 1.3**: react-hot-toast可能已移除,需验证

### 当前性能问题

1. **Dashboard性能瓶颈** ⚠️
   - 客户端执行多个深度嵌套Supabase查询
   - 无API路由统一管理
   - 无缓存机制,每次访问都重新查询
   - 数据组装在客户端完成

2. **动态导入未完全实施** ⚠️
   - Monaco Editor (~500KB) 和 MD Editor (~100KB) 配置已创建但被注释
   - 可能在笔记本页面直接导入,影响首屏加载

3. **依赖优化未完成** ⚠️
   - 需验证 react-hot-toast 是否完全移除
   - 可能存在其他冗余依赖

### 预期收益

| 指标 | 当前预估 | 目标 | 提升 |
|------|---------|------|------|
| 首屏加载 (FCP) | ~2.0s | 1.0s | 50% ↓ |
| Dashboard加载 | ~2.0s | 0.6s | 70% ↓ |
| 页面切换 | ~1.2s | 0.3s | 75% ↓ |
| 初始Bundle | ~180KB | 120KB | 33% ↓ |

---

## 🎯 优化阶段规划

### 阶段一: 快速验证与修复 (Week 1, Day 1-2) ⚡

**目标**: 完成已启动但未完成的优化,快速见效
**预期收益**: 首屏加载提升20-30%

#### Task 1.1: 验证并清理冗余依赖 ✓ (1小时)

**问题**:
- package.json 中仍有 `react-hot-toast` 依赖
- 需确认是否已完全使用 `sonner` 替代
- 可能存在其他未使用的依赖

**验证步骤**:

```bash
# 1. 检查 react-hot-toast 使用情况
grep -r "react-hot-toast" --include="*.ts" --include="*.tsx" .

# 2. 检查 sonner 使用情况
grep -r "from 'sonner'" --include="*.ts" --include="*.tsx" . | wc -l

# 3. 检查未使用的依赖
npx depcheck

# 4. 如果确认未使用,卸载
npm uninstall react-hot-toast

# 5. 重新构建测试
npm run build
```

**验收标准**:
- ✅ 代码中无 react-hot-toast 引用
- ✅ 所有通知功能使用 sonner
- ✅ 构建成功,无错误
- ✅ bundle 减少 ~20KB

---

#### Task 1.2: 完成重度组件动态导入 ✓ (2小时)

**问题**:
- `lib/dynamic-imports.tsx` 中的组件导入都被注释掉
- Monaco Editor 和 MD Editor 可能直接导入,拖慢首屏加载
- 笔记本页面需要优化

**实施步骤**:

**Step 1: 启用 Monaco/MD 编辑器动态导入**

修改 `lib/dynamic-imports.tsx`:

```typescript
import dynamic from 'next/dynamic';

// ✅ 启用 Monaco 编辑器动态导入 (~500KB)
export const MonacoEditor = dynamic(
  () => import('@monaco-editor/react'),
  {
    loading: () => (
      <div className="flex items-center justify-center h-[500px] bg-[#1e293b] rounded-lg">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto mb-4"></div>
          <p className="text-gray-400">加载编辑器中...</p>
        </div>
      </div>
    ),
    ssr: false,
  }
);

// ✅ 启用 Markdown 编辑器动态导入 (~100KB)
export const MDEditor = dynamic(
  () => import('@uiw/react-md-editor').then(mod => mod.default),
  {
    loading: () => (
      <div className="flex items-center justify-center h-[400px] bg-[#1e293b] rounded-lg">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
      </div>
    ),
    ssr: false,
  }
);

// 保留已有的工具函数
export const loadExcelExport = async () => {
  const XLSX = await import('xlsx');
  return XLSX;
};

export const loadScreenshotCapture = async () => {
  const html2canvas = await import('html2canvas');
  return html2canvas.default;
};

export const loadPDFExport = async () => {
  const jsPDF = await import('jspdf');
  return jsPDF.jsPDF;
};
```

**Step 2: 更新笔记本页面使用动态导入**

检查并更新 `app/(dashboard)/notebooks/[id]/page.tsx`:

```typescript
// ❌ 如果是这样直接导入,需要修改
// import { Editor } from '@monaco-editor/react';
// import MDEditor from '@uiw/react-md-editor';

// ✅ 改为使用动态导入
import { MonacoEditor, MDEditor } from '@/lib/dynamic-imports';

// 然后正常使用这些组件
```

**验收标准**:
- ✅ 动态导入配置正确启用
- ✅ 笔记本页面使用动态导入的编辑器
- ✅ 首屏不再加载 Monaco/MDEditor
- ✅ 编辑器页面有 loading 提示
- ✅ 首屏 bundle 减少 ~40%

---

### 阶段二: Dashboard性能优化 (Week 1, Day 3-5) 🚀

**目标**: 解决最大性能瓶颈 - Dashboard数据加载
**预期收益**: Dashboard加载提升70%

#### Task 2.1: 创建Dashboard统一API路由 ✓ (4小时)

**问题分析**:
当前 Dashboard (`app/(dashboard)/page.tsx`) 存在严重性能问题:
- 客户端执行4个独立的 Supabase 查询
- 使用深度嵌套查询(虽然有所优化)
- 数据组装在客户端完成
- 无缓存机制

**优化方案**:
创建统一的 Dashboard API 路由,整合所有数据查询

**Step 1: 创建 Dashboard API 路由**

文件: `app/api/dashboard/route.ts`

```typescript
import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import {
  startOfWeek,
  endOfWeek,
  subDays,
  startOfDay
} from 'date-fns';

/**
 * Dashboard 数据API - 统一入口
 *
 * 优化策略:
 * 1. 并行查询,避免串行等待
 * 2. 浅层查询,客户端组装(比深度join更快)
 * 3. 使用 Promise.allSettled 避免单点失败
 * 4. 服务端缓存响应头
 */
export async function GET(request: NextRequest) {
  try {
    const startTime = Date.now();
    const supabase = await createClient();

    // 计算时间范围
    const now = new Date();
    const today = startOfDay(now);
    const weekStart = startOfWeek(now, { weekStartsOn: 1 });
    const weekEnd = endOfWeek(now, { weekStartsOn: 1 });
    const threeDaysAgo = subDays(now, 3);

    // ✅ 并行批量查询 - 浅层查询,避免深度嵌套
    const [
      projectGroupsResult,
      projectsResult,
      allTasksResult,
      weekTasksResult,
      recentProjectsResult,
      recentTasksResult,
    ] = await Promise.allSettled([
      // 1. 项目组
      supabase
        .from('project_groups')
        .select('id, name, description, display_order')
        .order('display_order'),

      // 2. 所有项目
      supabase
        .from('projects')
        .select('id, name, status, progress_percentage, estimated_end_date, project_group_id')
        .order('name'),

      // 3. 所有任务(用于计算进度)
      supabase
        .from('tasks')
        .select('id, project_id, status'),

      // 4. 本周任务(详细信息)
      supabase
        .from('tasks')
        .select(`
          id, name, status, priority, due_date, estimated_hours, project_id
        `)
        .in('status', ['todo', 'in_progress'])
        .gte('due_date', today.toISOString())
        .lte('due_date', weekEnd.toISOString())
        .order('priority', { ascending: false })
        .order('due_date', { ascending: true }),

      // 5. 最近新增项目
      supabase
        .from('projects')
        .select('id, name, status, created_at, created_by, project_group_id')
        .gte('created_at', threeDaysAgo.toISOString())
        .order('created_at', { ascending: false })
        .limit(10),

      // 6. 最近新增任务
      supabase
        .from('tasks')
        .select('id, name, status, priority, created_at, created_by, project_id')
        .gte('created_at', threeDaysAgo.toISOString())
        .order('created_at', { ascending: false })
        .limit(10),
    ]);

    // 提取数据,处理失败情况
    const projectGroups = projectGroupsResult.status === 'fulfilled' ? projectGroupsResult.value.data || [] : [];
    const projects = projectsResult.status === 'fulfilled' ? projectsResult.value.data || [] : [];
    const allTasks = allTasksResult.status === 'fulfilled' ? allTasksResult.value.data || [] : [];
    const weekTasks = weekTasksResult.status === 'fulfilled' ? weekTasksResult.value.data || [] : [];
    const recentProjects = recentProjectsResult.status === 'fulfilled' ? recentProjectsResult.value.data || [] : [];
    const recentTasks = recentTasksResult.status === 'fulfilled' ? recentTasksResult.value.data || [] : [];

    // ✅ 在服务端内存组装数据(比数据库join更快)
    const tasksByProject = new Map<string, any[]>();
    allTasks.forEach(task => {
      if (!tasksByProject.has(task.project_id)) {
        tasksByProject.set(task.project_id, []);
      }
      tasksByProject.get(task.project_id)!.push(task);
    });

    // 增强项目数据
    const enrichedProjects = projects.map(project => {
      const tasks = tasksByProject.get(project.id) || [];
      const totalTasks = tasks.length;
      const completedTasks = tasks.filter(t => t.status === 'done').length;
      const blockedTasks = tasks.filter(t => t.status === 'blocked').length;
      const planningTasks = tasks.filter(t => t.status === 'planning').length;
      const pendingTasks = tasks.filter(t => t.status === 'pending').length;

      const actualTasks = totalTasks - planningTasks - pendingTasks;
      const calculatedProgress = actualTasks > 0
        ? Math.round((completedTasks / actualTasks) * 100)
        : 0;

      let healthStatus = 'good';
      if (blockedTasks > totalTasks * 0.3) {
        healthStatus = 'danger';
      } else if (blockedTasks > 0 || calculatedProgress < 50) {
        healthStatus = 'warning';
      }

      return {
        ...project,
        totalTasks,
        actualTasks,
        completedTasks,
        blockedTasks,
        healthStatus,
        progress_percentage: calculatedProgress,
      };
    });

    // 按项目组分组
    const projectsByGroup = new Map<string, any[]>();
    enrichedProjects.forEach(project => {
      if (!projectsByGroup.has(project.project_group_id)) {
        projectsByGroup.set(project.project_group_id, []);
      }
      projectsByGroup.get(project.project_group_id)!.push(project);
    });

    const enrichedProjectGroups = projectGroups.map(group => ({
      ...group,
      projects: projectsByGroup.get(group.id) || [],
    }));

    // 构建映射表用于增强任务数据
    const projectMap = new Map(projects.map(p => [p.id, p]));
    const groupMap = new Map(projectGroups.map(g => [g.id, g]));

    // 增强本周任务
    const enrichedWeekTasks = weekTasks.map(task => {
      const project = projectMap.get(task.project_id);
      const group = project ? groupMap.get(project.project_group_id) : null;
      return {
        ...task,
        project: project ? {
          id: project.id,
          name: project.name,
          project_group: group ? { name: group.name } : null
        } : null
      };
    });

    // 计算超期任务
    const overdueTasks = allTasks
      .filter(task => {
        if (task.status === 'done' || !task.due_date) return false;
        const dueDate = new Date(task.due_date);
        return dueDate < today;
      })
      .slice(0, 20);

    // 合并最近新增
    const recentAdditions = [
      ...recentProjects.map(p => ({
        ...p,
        type: 'project',
        project_group: groupMap.get(p.project_group_id)
      })),
      ...recentTasks.map(t => {
        const project = projectMap.get(t.project_id);
        const group = project ? groupMap.get(project.project_group_id) : null;
        return {
          ...t,
          type: 'task',
          project: project ? {
            id: project.id,
            name: project.name,
            project_group: group ? { name: group.name } : null
          } : null
        };
      })
    ].sort((a, b) =>
      new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    ).slice(0, 10);

    const endTime = Date.now();

    const responseData = {
      success: true,
      data: {
        projectGroups: enrichedProjectGroups,
        weekTasks: enrichedWeekTasks,
        overdueTasks,
        recentAdditions,
      },
      meta: {
        timestamp: now.toISOString(),
        queryTime: endTime - startTime,
        projectsCount: projects.length,
        tasksCount: allTasks.length,
      }
    };

    // ✅ 设置缓存头 - 5分钟缓存
    return NextResponse.json(responseData, {
      headers: {
        'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600',
        'Content-Type': 'application/json',
      }
    });

  } catch (error) {
    console.error('Dashboard API error:', error);
    return NextResponse.json(
      {
        success: false,
        error: 'Internal server error',
        message: process.env.NODE_ENV === 'development'
          ? (error as Error).message
          : 'Failed to load dashboard data'
      },
      { status: 500 }
    );
  }
}
```

**Step 2: 重构 Dashboard 页面使用 API**

修改 `app/(dashboard)/page.tsx`:

```typescript
"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
// ... 其他导入保持不变

export default function DashboardPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [projectGroups, setProjectGroups] = useState<any[]>([]);
  const [weekTasks, setWeekTasks] = useState<any[]>([]);
  const [overdueTasks, setOverdueTasks] = useState<any[]>([]);
  const [recentAdditions, setRecentAdditions] = useState<any[]>([]);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);

  // ✅ 新的数据加载方法 - 使用API路由
  const fetchDashboardData = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/dashboard');
      if (!response.ok) {
        throw new Error('Failed to fetch dashboard data');
      }

      const result = await response.json();

      if (result.success) {
        const { projectGroups, weekTasks, overdueTasks, recentAdditions } = result.data;

        setProjectGroups(projectGroups);
        setWeekTasks(weekTasks);
        setOverdueTasks(overdueTasks);
        setRecentAdditions(recentAdditions);

        // 打印性能指标(开发环境)
        if (process.env.NODE_ENV === 'development' && result.meta) {
          console.log('📊 Dashboard数据加载完成:', {
            查询耗时: `${result.meta.queryTime}ms`,
            项目数: result.meta.projectsCount,
            任务数: result.meta.tasksCount,
          });
        }
      } else {
        toast.error('加载仪表盘数据失败');
      }
    } catch (error) {
      console.error("Error fetching dashboard data:", error);
      toast.error('加载仪表盘数据失败，请刷新重试');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // 获取当前用户
    const getCurrentUser = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        setCurrentUserId(user.id);
      }
    };

    getCurrentUser();
    fetchDashboardData();

    // ✅ 优化：降低自动刷新频率,减少服务器压力(利用缓存)
    const interval = setInterval(fetchDashboardData, 10 * 60 * 1000); // 10分钟刷新
    return () => clearInterval(interval);
  }, [fetchDashboardData]);

  // ⚠️ 删除以下客户端查询函数:
  // - fetchProjectsWithProgress
  // - fetchCurrentWeekTasks
  // - fetchOverdueAndRiskTasks
  // - fetchRecentAdditions

  // 其余组件代码保持不变...
  return (
    // ... UI代码不变
  );
}
```

**验收标准**:
- ✅ API 路由创建成功,响应正常
- ✅ Dashboard 页面使用API路由获取数据
- ✅ API响应时间 < 500ms (首次),< 100ms (缓存命中)
- ✅ Dashboard 加载时间从 ~2.0s 降至 ~0.6s
- ✅ 数据结构正确,前端展示正常
- ✅ 开发环境控制台输出性能指标

---

### 阶段三: 组件渲染优化 (Week 2, Day 1-3) 💨

**目标**: 优化关键组件渲染性能
**预期收益**: 列表操作和页面切换提升80%

#### Task 3.1: 优化 Dashboard 组件 memo ✓ (2小时)

**问题**:
Dashboard 页面使用了 useCallback,但子组件没有使用 React.memo,导致仍有不必要的重渲染

**优化步骤**:

**Step 1: 优化 TaskCard 组件**

文件: `components/dashboard/task-card.tsx`

```typescript
import { memo } from 'react';

// ✅ 使用 memo 包裹组件
export const TaskCard = memo(function TaskCard({
  task,
  onTaskClick,
  onTaskUpdate,
  onTaskEdit,
}: TaskCardProps) {
  // ... 组件代码
});

// ✅ 导出 memo 化的组件
export default TaskCard;
```

**Step 2: 优化 CollapsibleProjectProgress 组件**

文件: `components/dashboard/collapsible-project-progress.tsx`

```typescript
import { memo } from 'react';

export const CollapsibleProjectProgress = memo(function CollapsibleProjectProgress({
  projectGroups,
  onProjectClick,
}: CollapsibleProjectProgressProps) {
  // ... 组件代码
});

export default CollapsibleProjectProgress;
```

**验收标准**:
- ✅ 关键子组件使用 React.memo
- ✅ 配合 useCallback 避免不必要重渲染
- ✅ React DevTools Profiler 确认优化效果
- ✅ 交互响应更流畅

---

#### Task 3.2: 优化 Kanban 组件渲染 ✓ (3小时)

**问题**:
看板组件涉及拖拽,渲染频繁,需要优化

**优化步骤**:

**Step 1: 检查并优化 KanbanBoard 组件**

文件: `components/kanban/KanbanBoard.tsx` (需要找到实际文件)

```typescript
import { memo, useMemo, useCallback } from 'react';

// ✅ 使用 memo
export const KanbanBoard = memo(function KanbanBoard(props) {
  // ✅ 使用 useMemo 缓存计算结果
  const sortedColumns = useMemo(() => {
    return props.columns.sort((a, b) => a.order - b.order);
  }, [props.columns]);

  // ✅ 使用 useCallback 缓存回调
  const handleDragEnd = useCallback((event) => {
    // ... 拖拽处理逻辑
  }, [/* 依赖项 */]);

  return (
    // ... 组件代码
  );
});
```

**Step 2: 优化任务卡片组件**

确保看板中的任务卡片也使用 memo:

```typescript
import { memo } from 'react';

const TaskItem = memo(function TaskItem({ task, onEdit, onDelete }) {
  // ... 组件代码
});
```

**验收标准**:
- ✅ KanbanBoard 组件使用 memo
- ✅ 拖拽回调使用 useCallback
- ✅ 计算逻辑使用 useMemo
- ✅ 拖拽操作流畅无卡顿
- ✅ React DevTools Profiler 确认优化

---

### 阶段四: 高级优化 (Week 2, Day 4-5, 可选) 🎨

**目标**: 进一步提升用户体验
**预期收益**: 支持更大规模数据,更流畅的交互

#### Task 4.1: 实现路由预加载 ✓ (2小时)

**优化**: 预加载用户可能访问的页面

```typescript
// 在 Dashboard 中预加载常用页面
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function DashboardPage() {
  const router = useRouter();

  useEffect(() => {
    // ✅ 预加载常用路由
    router.prefetch('/kanban');
    router.prefetch('/projects');
    router.prefetch('/notebooks');
  }, [router]);

  // ... 其他代码
}
```

#### Task 4.2: 添加性能监控 ✓ (1小时)

**优化**: 监控应用性能指标

文件: `app/layout.tsx`

```typescript
'use client';

import { useEffect } from 'react';
import { useReportWebVitals } from 'next/web-vitals';

export function WebVitals() {
  useReportWebVitals((metric) => {
    // 仅在开发环境输出
    if (process.env.NODE_ENV === 'development') {
      console.log('📊 Web Vitals:', {
        名称: metric.name,
        值: metric.value,
        评级: metric.rating,
      });
    }

    // 生产环境可以发送到分析服务
    // sendToAnalytics(metric);
  });

  return null;
}
```

---

## 📊 性能监控与验证

### 监控方法

#### 1. 构建大小检查

```bash
npm run build
# 记录 First Load JS 大小
```

#### 2. Lighthouse评分 (Chrome DevTools)

```bash
# 打开 Chrome DevTools
# 切换到 Lighthouse 标签
# 运行性能测试
# 记录 Performance 分数
```

#### 3. 本地加载时间测试

```bash
# 使用 Chrome DevTools Network 面板
# 记录:
# - DOMContentLoaded 时间
# - Load 时间
# - Largest Contentful Paint (LCP)
```

### 进度追踪表

| Task | 状态 | 预估Bundle | 预估加载时间 | Code Review |
|------|------|-----------|------------|-------------|
| 1.1 清理冗余依赖 | ⏳ | -20KB | - | ❌ |
| 1.2 动态导入编辑器 | ⏳ | -600KB | -0.3s | ❌ |
| 2.1 Dashboard API | ⏳ | - | -1.4s | ❌ |
| 3.1 Dashboard memo | ⏳ | - | -0.2s | ❌ |
| 3.2 Kanban 优化 | ⏳ | - | -0.1s | ❌ |
| 4.1 路由预加载 | ⏳ | - | -0.3s | ❌ |
| 4.2 性能监控 | ⏳ | +5KB | - | ❌ |

---

## 🔄 回滚计划

每个 Task 完成后创建 git commit:

```bash
git add .
git commit -m "perf(task-id): 描述"
```

如果出现问题,可以回滚:

```bash
git revert HEAD
# 或
git reset --hard HEAD~1
```

---

## 📝 实施注意事项

### 优先级

1. **P0 (必须)**: Task 1.1, 1.2, 2.1
   - 直接影响首屏加载和核心功能性能

2. **P1 (重要)**: Task 3.1, 3.2
   - 显著改善用户交互体验

3. **P2 (可选)**: Task 4.1, 4.2
   - 锦上添花,时间充裕时实施

### 开发原则

1. **渐进式优化**: 一次只优化一个点
2. **测量先行**: 优化前后都要测量
3. **保持功能完整**: 优化不能破坏现有功能
4. **代码审查**: 每个 Task 完成后进行 Code Review

### 风险控制

1. **备份数据**: 优化前确保数据有备份
2. **分支开发**: 在 feature 分支进行优化
3. **充分测试**: 每个 Task 完成后测试相关功能
4. **监控回退**: 如果性能下降,立即回滚

---

## ✅ 最终验收标准

### 性能指标
- [ ] Lighthouse Performance > 85分
- [ ] 首屏加载 (FCP) < 1.2秒
- [ ] Dashboard 加载 < 0.8秒
- [ ] 页面切换 < 0.5秒
- [ ] 初始 Bundle < 150KB

### 功能完整性
- [ ] 所有页面正常访问
- [ ] Dashboard 数据正确显示
- [ ] 看板拖拽功能正常
- [ ] 笔记本编辑器正常工作
- [ ] AI功能正常响应

### 代码质量
- [ ] 无 TypeScript 错误
- [ ] 无 ESLint 警告
- [ ] 通过所有 Code Review
- [ ] 无控制台错误或警告

---

## 🎯 与原方案的差异

### 简化的部分

1. **移除的优化任务**:
   - ❌ 甘特图优化 (模块已移除)
   - ❌ 日历视图优化 (模块已移除)
   - ❌ 报表优化 (模块已移除)
   - ❌ React Query 全局缓存 (使用更简单的 HTTP 缓存)
   - ❌ 虚拟滚动 (当前数据量暂不需要)

2. **保留并强化的部分**:
   - ✅ Dashboard 数据层优化 (最大性能瓶颈)
   - ✅ 动态导入 (影响首屏加载)
   - ✅ 组件渲染优化 (影响交互体验)
   - ✅ Next.js 配置优化 (已完成)

### 预期时间节省

- **原计划**: 3周
- **新计划**: 1.5周
- **节省**: ~50% 时间

---

**文档维护**: 实施过程中持续更新此文档
**负责人**: Claude Code AI Assistant
**审核人**: 项目负责人

---

**最后更新**: 2025-09-30 (V2.0 精简版)