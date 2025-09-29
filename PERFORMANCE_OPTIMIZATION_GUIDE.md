# 🚀 性能优化指南 - 项目管理系统

> **优化分支**: `perf/comprehensive-optimization`
> **开始日期**: 2025-09-29
> **目标**: 提升50%性能，减少40%包体积

## 📋 优化清单 (Checklist)

### 第一阶段：依赖与构建优化 (Week 1)

#### 1.1 清理依赖包
- [ ] 移除未使用的依赖
  ```bash
  npm uninstall @hookform/resolvers @monaco-editor/react monaco-editor react-hot-toast
  ```
- [ ] 审查并合并重复功能的包
- [ ] 添加 bundle analyzer
  ```bash
  npm install --save-dev @next/bundle-analyzer
  ```

#### 1.2 Next.js 配置优化
- [ ] 启用 `optimizePackageImports`
- [ ] 配置 webpack 优化
- [ ] 启用 SWC 编译器优化
- [ ] 添加性能监控

**文件**: `next.config.ts`
```typescript
const nextConfig: NextConfig = {
  experimental: {
    optimizePackageImports: [
      'lucide-react',
      '@radix-ui/react-dialog',
      '@radix-ui/react-dropdown-menu',
      '@radix-ui/react-select',
      '@radix-ui/react-tabs',
      '@radix-ui/react-tooltip',
      'recharts',
      '@dnd-kit/core',
      '@dnd-kit/sortable',
      'date-fns',
      'zustand',
    ],
    webVitalsAttribution: ['CLS', 'LCP', 'FID', 'FCP', 'TTFB'],
  },
  compiler: {
    removeConsole: process.env.NODE_ENV === 'production' ? {
      exclude: ['error', 'warn']
    } : false,
  },
  images: {
    formats: ['image/avif', 'image/webp'],
    deviceSizes: [640, 750, 828, 1080, 1200, 1920],
    imageSizes: [16, 32, 48, 64, 96, 128, 256, 384],
    minimumCacheTTL: 60,
  },
  poweredByHeader: false,
  compress: true,
  productionBrowserSourceMaps: false,
};
```

### 第二阶段：数据层优化 (Week 1-2)

#### 2.1 数据库查询优化
- [ ] 消除 N+1 查询问题
- [ ] 实现批量查询
- [ ] 添加数据库索引
- [ ] 实现查询结果缓存

**优化示例**:
```typescript
// ❌ 之前：深层嵌套查询
const { data } = await supabase
  .from('projects')
  .select(`
    *,
    tasks(
      *,
      subtasks(*),
      time_entries(*)
    )
  `)

// ✅ 之后：并行批量查询
const fetchProjectOptimized = async (id: string) => {
  const [project, tasks] = await Promise.all([
    supabase.from('projects').select('*').eq('id', id).single(),
    supabase.from('tasks').select('*').eq('project_id', id)
  ]);

  if (tasks.data?.length) {
    const taskIds = tasks.data.map(t => t.id);
    const [subtasks, timeEntries] = await Promise.all([
      supabase.from('subtasks').select('*').in('task_id', taskIds),
      supabase.from('time_entries').select('*').in('task_id', taskIds)
    ]);

    return { project: project.data, tasks: tasks.data, subtasks: subtasks.data, timeEntries: timeEntries.data };
  }

  return { project: project.data, tasks: tasks.data, subtasks: [], timeEntries: [] };
};
```

#### 2.2 API 路由优化
- [ ] 实现 API 路由缓存
- [ ] 添加请求去重
- [ ] 实现分页和虚拟滚动
- [ ] 优化响应数据结构

**需要优化的 API 路由**:
- `/api/dashboard-data/route.ts` - 合并多个查询
- `/api/projects/route.ts` - 添加缓存和分页
- `/api/kanban/route.ts` - 优化数据传输量
- `/api/tasks/route.ts` - 实现增量更新

### 第三阶段：前端渲染优化 (Week 2)

#### 3.1 组件优化
- [ ] 添加 React.memo 到重型组件
- [ ] 使用 useMemo 缓存计算结果
- [ ] 使用 useCallback 缓存函数
- [ ] 实现虚拟列表

**需要优化的组件**:
```typescript
// 高优先级组件
- components/kanban/KanbanBoard.tsx
- app/(dashboard)/page.tsx
- components/gantt/GanttChart.tsx
- components/notebook/NotebookHierarchyView.tsx

// 中优先级组件
- components/project/ProjectList.tsx
- components/task/TaskList.tsx
- components/calendar/CalendarView.tsx
```

#### 3.2 代码分割与懒加载
- [ ] 实现路由级别代码分割
- [ ] 大组件动态导入
- [ ] 第三方库按需加载
- [ ] 实现预加载策略

**动态导入示例**:
```typescript
// components/dynamic-imports.ts
import dynamic from 'next/dynamic';

export const KanbanBoard = dynamic(
  () => import('@/components/kanban/KanbanBoard'),
  {
    loading: () => <KanbanSkeleton />,
    ssr: false
  }
);

export const GanttChart = dynamic(
  () => import('@/components/gantt/GanttChart'),
  {
    loading: () => <GanttSkeleton />,
    ssr: false
  }
);

export const MonacoEditor = dynamic(
  () => import('@monaco-editor/react'),
  {
    loading: () => <EditorSkeleton />,
    ssr: false
  }
);
```

### 第四阶段：状态管理优化 (Week 2-3)

#### 4.1 Zustand Store 优化
- [ ] 合并相关 store（16个 → 6个）
- [ ] 实现 persist 中间件
- [ ] 添加选择器优化
- [ ] 实现状态去重

**Store 合并计划**:
```typescript
// stores/index.ts
- projectStore (合并 project-store + task-store)
- uiStore (合并 ui-store + theme-store)
- userStore (合并 auth-store + collaboration-store)
- aiStore (保持独立)
- resourceStore (合并 resource + budget + time)
- notebookStore (保持独立)
```

#### 4.2 缓存策略
- [ ] 配置 React Query 缓存
- [ ] 实现本地存储缓存
- [ ] 添加 Service Worker
- [ ] 实现离线支持

**React Query 配置**:
```typescript
// lib/cache/query-client.ts
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 10,     // 10分钟
      gcTime: 1000 * 60 * 60,        // 1小时
      refetchOnWindowFocus: false,
      refetchOnMount: false,
      retry: (failureCount, error) => {
        if (error.status === 404) return false;
        return failureCount < 2;
      },
    },
  },
});
```

### 第五阶段：资源优化 (Week 3)

#### 5.1 图片优化
- [ ] 使用 Next.js Image 组件
- [ ] 实现响应式图片
- [ ] 添加懒加载
- [ ] 图片格式优化 (WebP/AVIF)

#### 5.2 字体与样式优化
- [ ] 优化字体加载策略
- [ ] 移除未使用的 CSS
- [ ] 实现 CSS Modules
- [ ] 优化 Tailwind 配置

### 第六阶段：监控与测试 (Week 3-4)

#### 6.1 性能监控
- [ ] 集成 Web Vitals
- [ ] 添加自定义性能指标
- [ ] 实现错误边界
- [ ] 添加性能预算

#### 6.2 性能测试
- [ ] Lighthouse CI 集成
- [ ] Bundle size 监控
- [ ] 加载时间测试
- [ ] 内存泄漏检测

## 📊 性能指标目标

| 指标 | 当前值 | 目标值 | 提升 |
|------|--------|--------|------|
| First Contentful Paint | 2.4s | 1.2s | 50% |
| Largest Contentful Paint | 4.2s | 2.1s | 50% |
| Time to Interactive | 5.8s | 3.0s | 48% |
| Total Blocking Time | 850ms | 300ms | 65% |
| Cumulative Layout Shift | 0.25 | 0.1 | 60% |
| Bundle Size (JS) | 245KB | 150KB | 39% |
| API Response Time | 800ms | 400ms | 50% |

## 🛠️ 工具与脚本

### 分析脚本
```json
// package.json scripts
{
  "scripts": {
    "analyze": "ANALYZE=true next build",
    "lighthouse": "lighthouse http://localhost:3000 --output html",
    "bundle-size": "size-limit",
    "perf:test": "npm run build && npm run lighthouse"
  }
}
```

### 性能监控代码
```typescript
// lib/performance/monitor.ts
export function reportWebVitals(metric: any) {
  if (metric.label === 'web-vital') {
    console.log(metric);
    // 发送到分析服务
    window.gtag?.('event', metric.name, {
      value: Math.round(metric.name === 'CLS' ? metric.value * 1000 : metric.value),
      event_label: metric.id,
      non_interaction: true,
    });
  }
}
```

## 📝 注意事项

1. **渐进式优化**: 每个优化都要测试，确保不破坏现有功能
2. **性能预算**: 设置性能预算，防止性能退化
3. **监控先行**: 先建立监控，再进行优化
4. **文档更新**: 每个优化都要更新相关文档
5. **回滚计划**: 准备好回滚策略以防出现问题

## 🎯 成功标准

- [ ] Lighthouse 得分 > 85
- [ ] 首屏加载时间 < 2秒
- [ ] API 响应时间 < 500ms
- [ ] 包体积减少 40%
- [ ] 内存使用减少 25%
- [ ] 用户体验明显改善

## 📅 时间线

- **Week 1**: 依赖清理 + Next.js 配置 + 数据查询优化
- **Week 2**: React 组件优化 + 代码分割 + 状态管理
- **Week 3**: 资源优化 + 缓存策略 + 性能监控
- **Week 4**: 测试验证 + 调优 + 文档完善

---

*最后更新: 2025-09-29*
*负责人: Performance Optimization Team*