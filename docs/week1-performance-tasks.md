# Week 1 性能优化任务指南

**目标**: 建立性能监控基础设施，收集 3 天性能基线数据

**时间**: 2025-10-23 至 2025-10-26（3 天）

---

## ✅ 已完成任务

### 1. 修复性能监控系统 ✅

**成果**:
- 修复了 `usePerformanceDevTools` Hook 的性能问题
- 重新启用了 `WebVitalsMonitor` 组件
- 提交到 `performance-optimization` 分支

**技术细节**:
- 移除 useEffect 依赖数组中的频繁变化对象
- 使用 getter 函数确保全局对象访问最新数据
- 定时器只在组件挂载时设置一次，避免频繁重建

### 2. 创建性能数据收集工具 ✅

**脚本文件**:
- `scripts/collect-performance-data.ts` - 数据收集脚本
- `scripts/generate-baseline-report.ts` - 报告生成工具

**快捷命令**:
```bash
npm run perf:collect        # 手动收集一次
npm run perf:collect:watch  # 定时收集（每小时）
npm run perf:report         # 生成基线报告
npm run perf:list          # 列出所有快照
```

### 3. 增强性能监控 Dashboard ✅

**改进内容**:
- 导出完整性能快照（Web Vitals + Performance Monitor）
- 自动复制数据到剪贴板
- 添加 Week 1 任务提醒面板
- 显示环境信息（浏览器、分辨率、网络类型）

**访问地址**: http://localhost:3000/performance-dashboard

---

## 📊 Week 1 核心任务

### 任务 1: 收集 3 天性能基线数据

**操作步骤**:

#### 方法 A: 通过 Dashboard 手动收集（推荐）

1. **启动开发服务器**:
   ```bash
   npm run dev
   ```

2. **每天至少访问一次**:
   - 打开 http://localhost:3000/performance-dashboard
   - 正常使用应用（浏览项目、编辑任务、查看看板等）
   - 停留 5-10 分钟，让系统收集足够数据

3. **导出性能快照**:
   - 点击页面右上角"导出报告"按钮
   - 文件会自动下载并复制到剪贴板
   - 将下载的 JSON 文件保存到 `docs/performance-reports/` 目录

4. **建议收集时段**:
   - 早上（9:00-10:00）：冷启动状态
   - 下午（14:00-15:00）：正常使用状态
   - 晚上（20:00-21:00）：长时间运行状态

#### 方法 B: 通过浏览器控制台收集

1. **打开控制台**（F12 或 Cmd+Option+I）

2. **查看实时性能数据**:
   ```javascript
   // 查看所有指标
   window.__PERFORMANCE__.metrics

   // 打印完整报告
   window.__PERFORMANCE__.report()

   // 导出 JSON
   window.__PERFORMANCE__.export()
   ```

3. **手动保存数据**:
   - 复制 `window.__PERFORMANCE__.export()` 的输出
   - 保存为 `performance-snapshot-YYYY-MM-DD-timestamp.json`
   - 放入 `docs/performance-reports/` 目录

#### 数据收集检查清单

- [ ] Day 1 - 早上数据快照
- [ ] Day 1 - 下午数据快照
- [ ] Day 1 - 晚上数据快照
- [ ] Day 2 - 早上数据快照
- [ ] Day 2 - 下午数据快照
- [ ] Day 2 - 晚上数据快照
- [ ] Day 3 - 早上数据快照
- [ ] Day 3 - 下午数据快照
- [ ] Day 3 - 晚上数据快照

**目标**: 至少收集 9 个性能快照（3 天 × 3 次）

---

### 任务 2: 分析数据并生成基线报告

**时间**: Day 4（2025-10-26）

**操作步骤**:

1. **确认数据完整性**:
   ```bash
   npm run perf:list
   ```

   应该看到至少 9 个 JSON 文件。

2. **生成基线报告**:
   ```bash
   npm run perf:report
   ```

   报告会自动生成到 `docs/performance-baseline-report.md`

3. **审查报告内容**:
   - Web Vitals 核心指标统计
   - 性能目标达标情况
   - 最慢组件 Top 10
   - 性能优化建议

4. **识别关键问题**:
   - 哪些指标未达标？
   - 哪些组件渲染最慢？
   - 是否有明显的性能瓶颈？

---

### 任务 3: 准备 Week 2 的 RSC 改造

**调研内容**:

#### 3.1 了解 React Server Components (RSC)

**核心概念**:
- Server Components: 在服务器端渲染，不包含客户端 JavaScript
- Client Components: 使用 `"use client"` 标记，在客户端交互
- 混合策略: Server Components 包含 Client Components

**优势**:
- 减少客户端 JavaScript bundle 大小
- 服务器端直接访问数据库，无需 API 路由
- 改善首屏加载性能（LCP）
- 减少客户端水合成本

#### 3.2 识别候选组件

**优先级 1 - Dashboard Layout**:
```typescript
// 现状: app/(dashboard)/layout.tsx
// 当前是 Client Component（使用了 hooks）
// 目标: 拆分为 Server Layout + Client Sidebar

// 改造方案:
// - 将 Sidebar 数据获取移到服务器端
// - 只保留交互部分在客户端（折叠/展开）
// - 减少客户端 bundle 20-30 KB
```

**优先级 2 - 工作台页面**:
```typescript
// 现状: app/(dashboard)/workspace/page.tsx
// 大量数据获取逻辑在客户端（useQuery）
// 目标: 服务器端数据获取 + 流式渲染

// 改造方案:
// - 使用 Next.js 15 的 Server Components 直接查询数据
// - 使用 Suspense 实现流式渲染
// - 减少 TanStack Query 的客户端开销
```

**优先级 3 - Provider 链优化**:
```typescript
// 现状: 7 层嵌套 Provider
// <PerformanceMonitorProvider>
//   <TimezoneProvider>
//     <QueryProvider>
//       <ThemeProvider>
//         <ClientProviders>

// 目标: 拆分为服务器端和客户端 Provider
// 减少不必要的客户端 Context 重渲染
```

#### 3.3 性能收益预估

| 改造项 | Bundle 减少 | LCP 改善 | 预计工作量 |
|--------|-------------|----------|------------|
| Dashboard Layout RSC 化 | 20-30 KB | 10-15% | 2h |
| 工作台数据轻量化 | 40-50 KB | 15-20% | 3h |
| Provider 链优化 | 10-15 KB | 5-10% | 1h |
| **总计** | **70-95 KB** | **30-45%** | **6h** |

---

## 🔍 性能监控 API 参考

### 全局对象

```javascript
// 访问性能监控器
window.__PERFORMANCE__

// 属性和方法:
{
  metrics,           // getter: 获取最新性能指标
  report(),          // 打印完整报告
  reset(),           // 重置所有数据
  export(),          // 导出 JSON 格式
  monitor,           // 原始 performanceMonitor 实例
}
```

### 性能指标结构

```typescript
interface PerformanceMetrics {
  // 渲染性能
  renderTimes: number[]        // 所有渲染时间记录
  avgRenderTime: number        // 平均渲染时间
  maxRenderTime: number        // 最长渲染时间
  minRenderTime: number        // 最短渲染时间

  // 缓存性能
  cacheHits: number           // 缓存命中次数
  cacheMisses: number         // 缓存未命中次数
  cacheHitRate: number        // 缓存命中率（0-1）

  // 网络性能
  networkRequests: number     // 网络请求总数
  failedRequests: number      // 失败请求数
  avgRequestTime: number      // 平均请求时间

  // 组件性能
  componentMetrics: Map<string, ComponentMetrics>
}
```

### Web Vitals 阈值

| 指标 | 优秀 | 需改进 | 差 | 说明 |
|------|------|--------|-----|------|
| LCP | ≤ 2.5s | ≤ 4s | > 4s | 最大内容绘制 |
| CLS | ≤ 0.1 | ≤ 0.25 | > 0.25 | 累积布局偏移 |
| FID | ≤ 100ms | ≤ 300ms | > 300ms | 首次输入延迟 |
| FCP | ≤ 1.8s | ≤ 3s | > 3s | 首次内容绘制 |
| TTFB | ≤ 600ms | ≤ 1.5s | > 1.5s | 首字节时间 |
| INP | ≤ 200ms | ≤ 500ms | > 500ms | 交互到下次绘制 |

---

## 💡 常见问题

### Q1: 为什么导出的数据中 performanceMonitor 是 null？

**A**: 性能监控只在开发环境启用。确保：
- 运行的是 `npm run dev`（不是 `npm start`）
- 环境变量 `NODE_ENV=development`
- 或设置 `NEXT_PUBLIC_ENABLE_PERF_MONITOR=true`

### Q2: Web Vitals 数据太少怎么办？

**A**: Web Vitals 需要真实的页面加载和交互才能触发：
- 刷新页面（触发 LCP, FCP, TTFB）
- 点击按钮、输入文字（触发 FID, INP）
- 滚动页面（可能触发 CLS）

### Q3: 如何清空旧数据重新开始收集？

**A**: 两种方式：
1. Dashboard 右上角"清除数据"按钮
2. 浏览器控制台: `window.__PERFORMANCE__.reset()`

### Q4: 报告生成失败，提示"没有找到性能快照数据"？

**A**: 确保：
- JSON 文件保存在 `docs/performance-reports/` 目录
- 文件名以 `performance-snapshot-` 开头
- JSON 格式正确（使用导出功能生成）

---

## 📈 成功标准

Week 1 任务完成标准：

1. ✅ 性能监控系统正常运行
2. ✅ 收集至少 9 个性能快照（3 天数据）
3. ✅ 成功生成基线报告
4. ✅ 识别出 3-5 个性能瓶颈
5. ✅ 完成 Week 2 RSC 改造方案调研

---

## 🚀 Week 2 预告

**主题**: React Server Components 改造

**核心任务**:
1. Dashboard Layout RSC 化（收益最大）
2. 工作台数据轻量化
3. Provider 链优化
4. Bundle 大小分析和优化
5. 性能对比测试

**预期收益**:
- Bundle 减少 70-95 KB
- LCP 改善 30-45%
- 首屏加载时间减少 1-2 秒

---

**更新时间**: 2025-10-23
**维护者**: Performance Optimization Team
