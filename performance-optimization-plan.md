# 性能优化实施方案

## 🚀 P0级优化 - 立即执行（预期提升50%+性能）

### 1. 扩展动态导入（1-2小时完成）

```typescript
// lib/dynamic-imports.tsx 需要添加：

// 重型图表组件
export const GanttChart = dynamic(
  () => import('gantt-task-react').then(mod => mod.Gantt),
  { loading: () => <LoadingSkeleton height={400} />, ssr: false }
);

export const Recharts = {
  LineChart: dynamic(() => import('recharts').then(mod => mod.LineChart)),
  BarChart: dynamic(() => import('recharts').then(mod => mod.BarChart)),
  PieChart: dynamic(() => import('recharts').then(mod => mod.PieChart)),
};

// Monaco编辑器
export const MonacoEditor = dynamic(
  () => import('@monaco-editor/react'),
  { loading: () => <LoadingSkeleton height={500} />, ssr: false }
);

// AI组件懒加载
export const SmartProjectCreator = dynamic(
  () => import('@/components/ai/SmartProjectCreator'),
  { loading: () => <LoadingSkeleton /> }
);
```

### 2. 页面级代码分割（2-3小时完成）

```typescript
// app/(dashboard)/notebooks/page.tsx 优化示例：

// 将重型组件改为动态导入
const NotebookHierarchyView = dynamic(
  () => import('@/components/notebook/NotebookHierarchyView'),
  { loading: () => <NotebookSkeleton /> }
);

const TemplateSelector = dynamic(
  () => import('@/components/notebook/template-selector'),
  { loading: () => <div>加载模板...</div> }
);
```

### 3. 实施服务端组件（3-4小时完成）

```typescript
// app/(dashboard)/projects/page.tsx 改造为混合渲染：

// 服务端组件（默认）
export default async function ProjectsPage() {
  // 服务端获取初始数据
  const projects = await getProjects();
  const projectGroups = await getProjectGroups();

  return (
    <div>
      {/* 静态内容服务端渲染 */}
      <ProjectsHeader />

      {/* 交互部分客户端渲染 */}
      <ProjectsClient
        initialProjects={projects}
        initialGroups={projectGroups}
      />
    </div>
  );
}

// 客户端组件（仅处理交互）
'use client';
function ProjectsClient({ initialProjects, initialGroups }) {
  // 交互逻辑...
}
```

## 🚀 P1级优化 - 本周完成（预期再提升30%性能）

### 4. 引入数据缓存层

```bash
npm install @tanstack/react-query
```

```typescript
// lib/api/queries.ts
import { useQuery, useMutation } from '@tanstack/react-query';

export function useProjects() {
  return useQuery({
    queryKey: ['projects'],
    queryFn: fetchProjects,
    staleTime: 5 * 60 * 1000, // 5分钟
    cacheTime: 10 * 60 * 1000, // 10分钟
  });
}
```

### 5. 优化Bundle配置

```typescript
// next.config.ts 添加：

experimental: {
  optimizePackageImports: [
    // 添加所有重型依赖
    'recharts',
    'gantt-task-react',
    '@monaco-editor/react',
    'xlsx',
    'html2canvas',
    'jspdf',
    'highlight.js',
    'tiktoken',
    // 补充更多radix-ui组件
    '@radix-ui/*',
  ],
}

// 启用SWC minifier
swcMinify: true,

// 配置分块策略
webpack: (config, { isServer }) => {
  if (!isServer) {
    config.optimization.splitChunks = {
      chunks: 'all',
      cacheGroups: {
        default: false,
        vendors: false,
        framework: {
          name: 'framework',
          chunks: 'all',
          test: /(?<!node_modules.*)[\\/]node_modules[\\/](react|react-dom|scheduler)[\\/]/,
          priority: 40,
          enforce: true,
        },
        lib: {
          test(module) {
            return module.size() > 160000;
          },
          name(module) {
            const hash = crypto.createHash('sha1');
            hash.update(module.libIdent({ context: dir }));
            return hash.digest('hex').substring(0, 8);
          },
          priority: 30,
          minChunks: 1,
          reuseExistingChunk: true,
        },
        commons: {
          name: 'commons',
          chunks: 'all',
          minChunks: 2,
          priority: 20,
        },
        shared: {
          name(module, chunks) {
            return crypto
              .createHash('sha1')
              .update(chunks.reduce((acc, chunk) => acc + chunk.name, ''))
              .digest('hex');
          },
          priority: 10,
          minChunks: 2,
          reuseExistingChunk: true,
        },
      },
    };
  }
  return config;
}
```

### 6. 实施预加载策略

```typescript
// app/(dashboard)/layout.tsx 添加：

export default function DashboardLayout({ children }) {
  return (
    <>
      {/* 预加载关键路由 */}
      <link rel="prefetch" href="/api/projects" />
      <link rel="prefetch" href="/api/dashboard" />

      {/* 预连接外部资源 */}
      <link rel="preconnect" href="https://openrouter.ai" />
      <link rel="dns-prefetch" href="https://zdgszsstnijidrcmnoqj.supabase.co" />

      {children}
    </>
  );
}
```

## 🚀 P2级优化 - 下周完成（长期性能保障）

### 7. 实施边缘缓存

```typescript
// middleware.ts 添加缓存策略：

export function middleware(req: NextRequest) {
  const response = NextResponse.next();

  // 静态资源缓存1年
  if (req.nextUrl.pathname.startsWith('/_next/static')) {
    response.headers.set('Cache-Control', 'public, max-age=31536000, immutable');
  }

  // API缓存策略
  if (req.nextUrl.pathname.startsWith('/api/')) {
    // 读操作缓存
    if (req.method === 'GET') {
      response.headers.set('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=300');
    }
  }

  return response;
}
```

### 8. 实施PWA（离线支持）

```json
// public/manifest.json
{
  "name": "项目管理系统",
  "short_name": "PM System",
  "start_url": "/",
  "display": "standalone",
  "theme_color": "#000000",
  "background_color": "#ffffff"
}
```

```javascript
// public/sw.js
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open('v1').then((cache) => {
      return cache.addAll([
        '/',
        '/offline.html',
        '/_next/static/css/*.css',
        '/_next/static/js/*.js',
      ]);
    })
  );
});
```

### 9. 监控和分析

```typescript
// lib/analytics/performance.ts
export function reportWebVitals(metric: NextWebVitalsMetric) {
  const body = JSON.stringify({
    name: metric.name,
    value: metric.value,
    label: metric.label,
    id: metric.id,
  });

  // 发送到分析服务
  if (navigator.sendBeacon) {
    navigator.sendBeacon('/api/analytics', body);
  }
}
```

## 📊 预期效果

| 指标 | 当前值 | 优化后目标 | 提升幅度 |
|------|--------|------------|----------|
| 首屏加载时间 | ~3-4秒 | <1.5秒 | 60%+ |
| First Load JS | 255KB | <100KB | 60%+ |
| 交互响应时间 | ~500ms | <200ms | 60%+ |
| Lighthouse分数 | ~60 | 90+ | 50%+ |

## 🔧 实施顺序

1. **今天**: 完成P0级优化1-3项
2. **明天**: 测试并调整，开始P1级优化
3. **本周末**: 完成P1级优化，开始P2级规划
4. **下周**: 实施P2级优化，建立性能监控

## 💡 快速验证

完成每项优化后，运行以下命令验证效果：

```bash
# 构建并分析bundle大小
npm run build

# 使用Lighthouse检查性能
npx lighthouse http://localhost:3000 --view

# 检查首屏加载
npx web-vitals http://localhost:3000
```

## ⚠️ 注意事项

1. 每次优化后进行回归测试
2. 监控错误率变化
3. 保持代码可维护性
4. 文档化所有更改

---

通过以上优化方案，预计可将云端部署的加载速度提升**70%以上**，达到秒开效果。