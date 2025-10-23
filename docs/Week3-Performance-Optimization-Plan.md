# Week 3 性能优化规划

**开始时间**: 2025-10-23
**基于**: Week 2 优化成果
**Git 分支**: `main` (继续使用主分支或创建新分支)

---

## 📊 Week 2 回顾

### 已完成优化
- ✅ InsightsPanel 懒加载 (-50~60KB)
- ✅ AIUsageStats 懒加载 (-30~50KB)
- ✅ TimezoneSettings 懒加载 (-10~15KB)
- ✅ **总计**: -90~125KB

### 性能改善
- ✅ **FID**: 19ms → 9ms (-54%)
- ✅ **INP**: 176ms → 120ms (-32%)
- ✅ **CLS**: 0.163 → 0.151 (-8%)

---

## 🎯 Week 3 优化目标

### 主要目标
1. **进一步减少 Bundle 体积**: 目标 -50~100KB
2. **优化资源加载**: 图片、字体、Markdown 渲染
3. **清理未使用依赖**: depcheck 审计
4. **生产环境验证**: 部署后性能监控

---

## 🔍 Bundle 分析遗留问题

根据 Week 2 的 Bundle 分析 (`vendor-f945abb9` chunk)，以下依赖仍有优化空间：

### 1. Markdown 相关 (~25KB)
**现状**:
- `react-markdown`: 78 modules (~25KB)
- `remark-gfm`: GitHub Flavored Markdown
- `rehype-highlight`: 代码高亮

**使用位置**:
- `components/notebook/MarkdownPreview.tsx`
- 已有 `LazyMarkdownPreview` 但未完全使用

**优化策略**:
- ✅ 已懒加载 `LazyTiptapEditor` 和 `LazyMarkdownPreview`
- 🔍 检查是否有遗漏的直接导入
- 📦 可能收益: **-15~25KB**

---

### 2. 图片优化 (估计 ~50-100KB)
**现状**:
- 项目中可能有未优化的图片
- 没有使用 Next.js Image 优化
- 没有 WebP/AVIF 格式支持

**优化策略**:
```typescript
// Before (普通 img 标签)
<img src="/logo.png" alt="Logo" />

// After (Next.js Image)
import Image from 'next/image';
<Image
  src="/logo.png"
  alt="Logo"
  width={200}
  height={50}
  quality={75}
  placeholder="blur"
/>
```

**可能收益**: **-50~100KB** (通过压缩和格式转换)

---

### 3. 依赖清理 (~10-30KB)
**工具**: `depcheck`

**操作步骤**:
```bash
# 安装 depcheck
npm install -g depcheck

# 运行检查
depcheck

# 查看未使用依赖
depcheck --ignore-dirs=".next,node_modules"
```

**可能发现**:
- 未使用的 npm 包
- 只在开发环境使用的包（应移到 devDependencies）
- 重复安装的依赖

**可能收益**: **-10~30KB**

---

### 4. 代码分割优化 (~20-40KB)
**现状**:
- 某些大型页面可能可以进一步拆分
- 路由级别的代码分割

**候选页面**:
- `/workspace` (最复杂的页面)
- `/projects` (项目列表)
- `/settings/ai-config` (AI 配置页面)

**优化策略**:
```typescript
// 路由级别懒加载
const WorkspacePage = dynamic(() => import('./workspace-page'), {
  loading: () => <PageSkeleton />,
  ssr: true
});
```

**可能收益**: **-20~40KB**

---

## 📋 Week 3 任务清单

### 优先级 1: Markdown 渲染检查 (30分钟)
- [ ] 检查所有 Markdown 渲染使用情况
- [ ] 确认所有使用都是懒加载
- [ ] 测试 Notebook 页面加载性能

**预计收益**: 0~25KB (如果发现遗漏)

---

### 优先级 2: 依赖清理 (1小时)
- [ ] 运行 `depcheck` 分析
- [ ] 识别未使用的依赖
- [ ] 清理并测试
- [ ] 重新 build 验证

**预计收益**: -10~30KB

---

### 优先级 3: 图片优化 (2小时)
- [ ] 审计项目中所有图片
- [ ] 转换为 Next.js Image 组件
- [ ] 使用 WebP 格式
- [ ] 实现图片懒加载

**预计收益**: -50~100KB

---

### 优先级 4: 代码分割优化 (1小时)
- [ ] 分析最大的页面组件
- [ ] 拆分为更小的懒加载模块
- [ ] 测试加载性能

**预计收益**: -20~40KB

---

### 优先级 5: 性能监控和验证 (30分钟)
- [ ] 收集 Week 3 优化后数据
- [ ] 生成 before/after 对比报告
- [ ] 部署到生产环境
- [ ] 持续监控性能指标

---

## 🔧 技术细节

### Next.js Image 优化最佳实践

```typescript
import Image from 'next/image';

// 1. 本地图片（自动优化）
import logo from '@/public/logo.png';
<Image src={logo} alt="Logo" placeholder="blur" />

// 2. 远程图片（需配置域名）
<Image
  src="https://example.com/image.jpg"
  alt="Remote"
  width={800}
  height={600}
  quality={75}  // 0-100，默认 75
  loading="lazy"  // 懒加载
/>

// 3. 响应式图片
<Image
  src="/hero.jpg"
  alt="Hero"
  fill
  sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
  className="object-cover"
/>
```

**配置 next.config.ts**:
```typescript
export default {
  images: {
    formats: ['image/avif', 'image/webp'],
    deviceSizes: [640, 750, 828, 1080, 1200, 1920, 2048, 3840],
    imageSizes: [16, 32, 48, 64, 96, 128, 256, 384],
    domains: ['example.com'], // 允许的远程图片域名
  }
}
```

---

### depcheck 使用指南

```bash
# 基础检查
depcheck

# 忽略特定目录
depcheck --ignore-dirs=".next,build,dist"

# 检查特定依赖
depcheck --specials=bin,eslint,babel

# 输出 JSON 格式
depcheck --json > deps-report.json
```

**常见未使用依赖类型**:
- 开发时工具（应移到 devDependencies）
- 过时的库（已被替代）
- 间接依赖（被其他包引入）
- 只在配置文件中使用的包

---

## 📈 预期成果

### Bundle 优化目标

| 优化项 | 预计收益 | 优先级 |
|--------|---------|--------|
| Markdown 检查 | 0~25KB | P1 |
| 依赖清理 | -10~30KB | P2 |
| 图片优化 | -50~100KB | P3 |
| 代码分割 | -20~40KB | P4 |
| **总计** | **-80~195KB** | - |

### 性能指标目标

基于 Week 2 成果，Week 3 目标：

| 指标 | Week 2 后 | Week 3 目标 | 改善幅度 |
|------|-----------|------------|---------|
| FID | 9ms | 5~8ms | -11~44% |
| INP | 120ms | 100~110ms | -8~17% |
| LCP | 2064ms | 1800~2000ms | -3~13% |
| FCP | 1576ms | 1300~1500ms | -5~18% |

---

## ⚠️ 注意事项

### 1. 图片优化风险
- Next.js Image 需要配置 `sharp` 依赖
- 远程图片需要在 `next.config.ts` 中配置域名
- 可能影响现有布局（需要指定宽高）

### 2. 依赖清理风险
- 某些依赖可能在运行时动态使用
- 清理前务必全面测试
- 建议一次清理一个依赖

### 3. 代码分割风险
- 过度拆分可能导致请求过多
- 需要平衡 bundle 大小和请求数量
- SSR 页面需要特别注意

---

## 🚀 Week 3 执行流程

### Day 1: 快速优化（优先级 1-2）
1. **上午**: Markdown 渲染检查 + 依赖清理
2. **下午**: Build 验证 + 性能测试

**预计收益**: -10~55KB

### Day 2: 深度优化（优先级 3-4）
1. **上午**: 图片优化
2. **下午**: 代码分割优化

**预计收益**: -70~140KB

### Day 3: 验证和部署
1. **上午**: 完整性能测试
2. **下午**: 生成报告 + 部署验证

---

## 📄 相关文档

- [Week 1 任务指南](./week1-performance-tasks.md)
- [Week 2 总结](./Week2-Performance-Optimization-Summary.md)
- [Bundle 分析报告](./week2-optimization-analysis.md)

---

## 🎯 成功标准

Week 3 完成的标准：

- ✅ Bundle 体积再减少 **50KB 以上**
- ✅ FID 降低到 **8ms 以下**
- ✅ INP 降低到 **110ms 以下**
- ✅ 用户反馈持续正面
- ✅ 完整的性能对比报告
- ✅ 生产环境验证通过

---

**创建时间**: 2025-10-23
**创建者**: Claude Code
**状态**: 待执行

---

🤖 Generated with [Claude Code](https://claude.com/claude-code)
