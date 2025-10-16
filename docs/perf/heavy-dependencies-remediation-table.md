# 重依赖项处理表

## 概览

本文档记录所有识别出的重依赖项及其优化方案、实施进度和效果评估。

---

## 🔴 P0 - 必须立即处理

### 1. Monaco Editor

| 项目 | 详情 |
|-----|------|
| **依赖名称** | `monaco-editor`, `@monaco-editor/react` |
| **当前大小** | ~100-150 kB (估计) |
| **影响页面** | `/notebooks/*`, `/settings/ai-config` |
| **当前状态** | ❌ 同步加载,打包进初始bundle |
| **优化方案** | 使用 `next/dynamic` 懒加载 |
| **实施优先级** | P0 |
| **预期收益** | 每个受影响页面减少 100-150 kB |
| **实施进度** | 待开始 |
| **负责人** | - |
| **完成日期** | - |

**实施步骤**:
```typescript
// 1. 修改 components/notebook/NotebookEditor.tsx
import dynamic from 'next/dynamic'

const MonacoEditor = dynamic(
  () => import('@monaco-editor/react'),
  {
    ssr: false,
    loading: () => <div>Loading editor...</div>
  }
)

// 2. 修改 components/notebook/TiptapEditor.tsx (如果使用Monaco)
// 同样方式懒加载

// 3. 修改 settings/ai-config 中的编辑器组件
// 同样方式懒加载
```

**验证方法**:
1. 构建后检查 `/notebooks` 页面的 First Load JS
2. 应该减少约 100 kB
3. Chrome DevTools Network tab 确认 monaco 相关文件在交互时才加载

---

### 2. 验证 splitChunks 配置有效性

| 项目 | 详情 |
|-----|------|
| **问题描述** | Monaco Editor 和 @dnd-kit 未按配置独立分chunk |
| **当前状态** | ❌ 配置存在但未生效 |
| **优化方案** | 调试并修复 webpack splitChunks 配置 |
| **实施优先级** | P0 |
| **预期收益** | 改善代码分割,减少初始加载 |
| **实施进度** | 待开始 |
| **负责人** | - |
| **完成日期** | - |

**调查步骤**:
```bash
# 1. 检查生成的chunks
ls -lh .next/static/chunks/

# 2. 查找特定chunk是否存在
# 应该看到:
# - editor-*.js (Monaco)
# - dndkit-*.js (@dnd-kit)
# - ui-components-*.js (Radix UI)

# 3. 如果不存在,检查webpack配置
# 可能的问题:
# - 正则表达式不匹配
# - priority设置不当
# - 包名路径不正确
```

**可能的修复**:
```typescript
// next.config.ts 中调整 splitChunks
cacheGroups: {
  editor: {
    name: 'editor',
    test: /[\\/]node_modules[\\/](monaco-editor|@monaco-editor)[\\/]/, // 修改匹配规则
    priority: 28,
    reuseExistingChunk: true
  },
  // ...
}
```

---

## 🟡 P1 - 重要优化

### 3. Radix UI (vendor-8cbd2506)

| 项目 | 详情 |
|-----|------|
| **依赖名称** | `@radix-ui/*` |
| **当前大小** | 130 kB |
| **影响范围** | 全局共享 |
| **当前状态** | ⚠️ 可能包含未使用组件 |
| **优化方案** | 1. 验证tree-shaking 2. 检查未使用组件 |
| **实施优先级** | P1 |
| **预期收益** | 减少 20-40 kB |
| **实施进度** | 待开始 |
| **负责人** | - |
| **完成日期** | - |

**调查步骤**:
1. **使用 @next/bundle-analyzer 查看具体包含哪些 Radix 组件**
   ```bash
   ANALYZE=true npm run build
   ```
   在生成的可视化报告中查找 `@radix-ui` 相关包

2. **检查 next.config.ts 中的 optimizePackageImports**
   ```typescript
   // 确认包含所有使用的 Radix 包
   optimizePackageImports: [
     '@radix-ui/react-dialog',
     '@radix-ui/react-select',
     '@radix-ui/react-dropdown-menu',
     // ... 等等
   ]
   ```

3. **全局搜索未使用的导入**
   ```bash
   # 查找所有 Radix UI 导入
   grep -r "@radix-ui" components/ app/ --include="*.tsx" --include="*.ts"

   # 与 package.json 中的依赖对比
   # 移除未使用的包
   ```

**可能的优化**:
- 移除未使用的 Radix 包
- 确保所有 Radix 包都在 optimizePackageImports 列表中

---

### 4. 通用工具库 (vendor-f945abb9)

| 项目 | 详情 |
|-----|------|
| **依赖名称** | 待确定 (date-fns, zustand, react-markdown 等) |
| **当前大小** | 109 kB |
| **影响范围** | 全局共享 |
| **当前状态** | ❓ 需要分析具体内容 |
| **优化方案** | 1. 识别具体库 2. 评估懒加载机会 |
| **实施优先级** | P1 |
| **预期收益** | 取决于分析结果,预计 10-30 kB |
| **实施进度** | 待开始 |
| **负责人** | - |
| **完成日期** | - |

**调查步骤**:
1. **使用 @next/bundle-analyzer**
   ```bash
   ANALYZE=true npm run build
   ```
   在报告中找到 `vendor-f945abb9` chunk,查看包含的具体库

2. **推测内容验证**:
   - **date-fns**: 检查是否可以tree-shaking或使用更小的替代库
   - **zustand**: 状态管理库,应该保持共享
   - **react-markdown**: 仅在笔记本等特定页面使用,可考虑懒加载
   - **highlight.js**: 代码高亮,仅在笔记本使用,可懒加载

3. **懒加载候选**:
   ```typescript
   // react-markdown 懒加载
   const ReactMarkdown = dynamic(() => import('react-markdown'), {
     loading: () => <div>Loading preview...</div>
   })

   // highlight.js 懒加载
   const HighlightedCode = dynamic(() => import('@/components/code-highlight'), {
     loading: () => <code>...</code>
   })
   ```

---

### 5. 图表库 (vendor-c0d76f48 推测为 recharts)

| 项目 | 详情 |
|-----|------|
| **依赖名称** | recharts (推测) |
| **当前大小** | 47.5 kB |
| **影响页面** | `/budgets`, `/stats`, `/performance-test` |
| **当前状态** | ❌ 同步加载 |
| **优化方案** | 懒加载图表组件 |
| **实施优先级** | P1 |
| **预期收益** | 非图表页面减少 ~50 kB |
| **实施进度** | 待开始 |
| **负责人** | - |
| **完成日期** | - |

**实施步骤**:
```typescript
// 1. 修改 components/budget/BudgetChart.tsx
import dynamic from 'next/dynamic'

const BudgetChart = dynamic(
  () => import('./BudgetChartImpl'),
  {
    loading: () => <div className="h-64 animate-pulse bg-gray-100" />,
    ssr: false
  }
)

// 2. 修改 components/stats/StatsCharts.tsx
const StatsCharts = dynamic(
  () => import('./StatsChartsImpl'),
  {
    loading: () => <div>Loading charts...</div>,
    ssr: false
  }
)

// 3. 验证: /budgets 和 /stats 页面的 First Load JS 应该减少约 50 kB
```

---

## 🟢 P2 - 长期优化

### 6. @dnd-kit (拖拽库)

| 项目 | 详情 |
|-----|------|
| **依赖名称** | `@dnd-kit/*` |
| **当前大小** | ~40 kB (估计) |
| **影响页面** | `/kanban`, `/workspace` |
| **当前状态** | ⚠️ 未独立分chunk |
| **优化方案** | 1. 修复 splitChunks 配置 2. 懒加载看板组件 |
| **实施优先级** | P2 |
| **预期收益** | 非看板页面减少 ~40 kB |
| **实施进度** | 待开始 |
| **负责人** | - |
| **完成日期** | - |

**实施步骤**:
```typescript
// 1. 确保 next.config.ts 中 dndkit chunk 配置正确
dndkit: {
  name: 'dndkit',
  test: /[\\/]node_modules[\\/]@dnd-kit[\\/]/,
  priority: 22,
  reuseExistingChunk: true
}

// 2. 懒加载看板组件
const KanbanBoard = dynamic(
  () => import('@/components/kanban/KanbanBoard'),
  {
    loading: () => <div>Loading kanban...</div>,
    ssr: false
  }
)

// 3. workspace 页面中的看板视图也懒加载
```

---

### 7. Workspace 页面组件拆分

| 项目 | 详情 |
|-----|------|
| **页面路径** | `/workspace` |
| **当前大小** | 30.1 kB (页面代码) + 667 kB (First Load JS) |
| **问题** | 页面组件过大,包含过多功能 |
| **优化方案** | 拆分为多个懒加载子组件 |
| **实施优先级** | P2 |
| **预期收益** | 减少初始加载,改善性能感知 |
| **实施进度** | 待开始 |
| **负责人** | - |
| **完成日期** | - |

**实施步骤**:
```typescript
// app/(dashboard)/workspace/page.tsx

// 1. 识别独立功能模块
// - FeaturedProjects (特色项目)
// - WeekTaskMatrix (周任务矩阵)
// - KnowledgeGraph (知识图谱)
// - QuickActions (快捷操作)

// 2. 每个模块独立懒加载
const FeaturedProjects = dynamic(
  () => import('./components/featured-projects'),
  { loading: () => <ProjectsSkeleton /> }
)

const WeekTaskMatrix = dynamic(
  () => import('./components/week-task-matrix'),
  { loading: () => <MatrixSkeleton /> }
)

const KnowledgeGraph = dynamic(
  () => import('./components/knowledge-graph'),
  { loading: () => <GraphSkeleton />, ssr: false }
)

// 3. 使用 Suspense 边界包裹
<Suspense fallback={<LoadingState />}>
  <FeaturedProjects />
  <WeekTaskMatrix />
  <KnowledgeGraph />
</Suspense>
```

---

## 📊 优化效果追踪

### 预期总收益

| 优化项 | 预期减少 | 实际减少 | 状态 |
|-------|---------|---------|------|
| Monaco Editor 懒加载 | 100-150 kB | - | 待实施 |
| 图表库懒加载 | ~50 kB | - | 待实施 |
| Radix UI tree-shaking | 20-40 kB | - | 待实施 |
| vendor-f945abb9 优化 | 10-30 kB | - | 待分析 |
| @dnd-kit 懒加载 | ~40 kB | - | 待实施 |
| **总计** | **220-310 kB** | **0 kB** | **0%** |

### 关键指标

| 指标 | 当前值 | 目标值 | 完成状态 |
|-----|--------|--------|---------|
| **Shared Bundle Size** | 514 kB | < 400 kB | 0% |
| **/workspace First Load JS** | 667 kB | < 550 kB | 0% |
| **/notebooks First Load JS** | 656 kB | < 500 kB | 0% |
| **/projects First Load JS** | 655 kB | < 550 kB | 0% |
| **Lighthouse Performance Score** | ? | > 90 | 待测试 |
| **LCP (Largest Contentful Paint)** | ? | < 2.5s | 待测试 |
| **FID (First Input Delay)** | ? | < 100ms | 待测试 |

---

## 🔧 工具和验证方法

### 1. Bundle 分析工具

```bash
# 生成详细的 bundle 分析报告
ANALYZE=true npm run build

# 查看生成的 chunks
ls -lh .next/static/chunks/

# 分析特定 chunk 内容
npx webpack-bundle-analyzer .next/analyze/client.json
```

### 2. 性能测试

```bash
# Lighthouse 测试
npm run lighthouse

# 手动测试页面加载性能
# Chrome DevTools > Network > Disable cache > Reload
```

### 3. Tree-shaking 验证

```typescript
// 在开发环境检查导入
import { analyze } from '@next/bundle-analyzer'

// 确保导入是命名导入,而非默认导入
import { Dialog } from '@radix-ui/react-dialog' // ✅ 可 tree-shake
import Dialog from '@radix-ui/react-dialog' // ❌ 无法 tree-shake
```

---

## 📝 实施记录

### 实施日志

| 日期 | 优化项 | 实施人 | 效果 | 备注 |
|-----|--------|--------|------|------|
| - | - | - | - | - |

### 遇到的问题和解决方案

| 问题描述 | 解决方案 | 日期 | 负责人 |
|---------|---------|------|--------|
| - | - | - | - |

---

## 🎯 下一步行动

### 本周任务 (按优先级)

1. ✅ **完成Bundle分析** (已完成)
2. ⏳ **Monaco Editor 懒加载实施** (P0, 待开始)
3. ⏳ **验证 splitChunks 配置** (P0, 待开始)
4. ⏳ **运行 ANALYZE=true 构建,获取详细报告** (P1, 待开始)
5. ⏳ **Radix UI tree-shaking 验证** (P1, 待开始)

### 长期规划

- **第2周**: 完成 P0 优化,开始 P1 优化
- **第3周**: 完成 P1 优化,开始 P2 优化
- **第4周**: 性能测试和优化效果评估

---

**文档版本**: v1.0
**创建日期**: 2025-10-16
**最后更新**: 2025-10-16
**维护人**: -
