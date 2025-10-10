# RelatedNotebooks 组件使用指南

## 📖 简介

`RelatedNotebooks` 组件用于在笔记详情页显示基于 AI 向量相似度的相关笔记推荐。

## 🚀 快速开始

### 基础用法

```tsx
import { RelatedNotebooks } from '@/components/notebook';

function NotebookDetailPage({ notebookId }: { notebookId: string }) {
  return (
    <div className="grid grid-cols-3 gap-4">
      {/* 主内容区 */}
      <div className="col-span-2">
        <NotebookContent id={notebookId} />
      </div>
      
      {/* 侧边栏 - 相关笔记 */}
      <div className="col-span-1">
        <RelatedNotebooks notebookId={notebookId} />
      </div>
    </div>
  );
}
```

### 自定义配置

```tsx
<RelatedNotebooks
  notebookId={notebookId}
  limit={10}              // 最多显示 10 条推荐
  threshold={0.75}        // 相似度阈值 75%
  className="sticky top-4" // 粘性定位
  onNotebookClick={(id) => {
    // 自定义点击行为
    console.log('Clicked notebook:', id);
  }}
/>
```

## 📋 Props

| 属性 | 类型 | 默认值 | 描述 |
|------|------|--------|------|
| `notebookId` | `string` | **必填** | 当前笔记的 ID |
| `limit` | `number` | `5` | 推荐数量限制 (1-50) |
| `threshold` | `number` | `0.7` | 相似度阈值 (0-1) |
| `className` | `string` | `''` | 自定义 CSS 类名 |
| `onNotebookClick` | `(id: string) => void` | `undefined` | 点击笔记时的回调函数 |

## 🎨 功能特性

### 1. 相似度可视化
- ✅ 百分比显示 (0-100%)
- ✅ 颜色编码
  - 🟢 绿色 (≥90%): 非常相关
  - 🔵 蓝色 (≥80%): 高度相关
  - 🟡 黄色 (≥70%): 相关
  - ⚫ 灰色 (<70%): 可能相关
- ✅ 进度条可视化

### 2. 加载状态
- ✅ 骨架屏加载效果
- ✅ 优雅的错误处理
- ✅ 空状态提示

### 3. 交互功能
- ✅ 点击跳转到相关笔记
- ✅ 刷新按钮
- ✅ Hover 悬停效果
- ✅ 响应式设计

### 4. 元数据显示
- ✅ 笔记标题
- ✅ 内容摘要 (自动生成)
- ✅ 标签展示
- ✅ 平均相似度统计

## 🔧 集成示例

### 在笔记详情页中集成

```tsx
// app/(authenticated)/notebooks/[id]/page.tsx

import { RelatedNotebooks } from '@/components/notebook';

export default function NotebookPage({ 
  params 
}: { 
  params: { id: string } 
}) {
  return (
    <div className="container mx-auto p-6">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* 主内容 */}
        <div className="lg:col-span-2 space-y-6">
          <NotebookHeader id={params.id} />
          <NotebookEditor id={params.id} />
        </div>
        
        {/* 侧边栏 */}
        <div className="lg:col-span-1 space-y-6">
          {/* 相关笔记 */}
          <RelatedNotebooks 
            notebookId={params.id}
            threshold={0.7}
          />
          
          {/* 其他侧边栏内容 */}
          <NotebookMetadata id={params.id} />
          <VersionHistory id={params.id} />
        </div>
      </div>
    </div>
  );
}
```

### 在三列布局中集成

```tsx
// 三列布局示例
import { RelatedNotebooks } from '@/components/notebook';

export default function ThreeColumnNotebook() {
  const [selectedNotebookId, setSelectedNotebookId] = useState<string>();

  return (
    <div className="grid grid-cols-12 gap-4 h-screen">
      {/* 左侧：项目树 */}
      <div className="col-span-2">
        <ProjectTree onSelect={setSelectedNotebookId} />
      </div>
      
      {/* 中间：笔记列表 */}
      <div className="col-span-4">
        <NotebookList 
          onSelect={setSelectedNotebookId}
          selectedId={selectedNotebookId}
        />
      </div>
      
      {/* 右侧：笔记详情 + 相关笔记 */}
      <div className="col-span-6 space-y-4">
        {selectedNotebookId && (
          <>
            <NotebookEditor id={selectedNotebookId} />
            <RelatedNotebooks 
              notebookId={selectedNotebookId}
              limit={3}
              threshold={0.8}
            />
          </>
        )}
      </div>
    </div>
  );
}
```

## 💡 最佳实践

### 1. 相似度阈值设置

```tsx
// 高质量推荐（更严格）
<RelatedNotebooks threshold={0.8} limit={3} />

// 更多推荐选项（更宽松）
<RelatedNotebooks threshold={0.6} limit={10} />

// 平衡设置（推荐）
<RelatedNotebooks threshold={0.7} limit={5} />
```

### 2. 响应式布局

```tsx
// 移动端隐藏，桌面端显示
<div className="hidden lg:block">
  <RelatedNotebooks notebookId={id} />
</div>

// 移动端折叠展开
<Collapsible>
  <CollapsibleTrigger>查看相关笔记</CollapsibleTrigger>
  <CollapsibleContent>
    <RelatedNotebooks notebookId={id} />
  </CollapsibleContent>
</Collapsible>
```

### 3. 性能优化

```tsx
// 使用 React.memo 避免不必要的重渲染
const MemoizedRelatedNotebooks = React.memo(RelatedNotebooks);

// 在大型页面中使用
<MemoizedRelatedNotebooks notebookId={id} />
```

## 🎯 使用场景

1. **笔记详情页** - 主要使用场景
2. **知识图谱** - 展示笔记关联关系
3. **学习路径** - 推荐相关学习内容
4. **内容发现** - 帮助用户发现相关内容

## 🐛 故障排除

### 问题：没有显示推荐

**可能原因**：
1. 笔记还没有生成 embedding
2. 相似度阈值设置过高
3. 数据库中笔记数量太少

**解决方案**：
```bash
# 1. 确认笔记有 embedding
SELECT id, title, content_embedding_v4 IS NOT NULL as has_embedding 
FROM notebooks WHERE id = 'your-notebook-id';

# 2. 运行批量生成脚本
npx tsx scripts/batch-migrate-embeddings.ts

# 3. 降低相似度阈值
<RelatedNotebooks threshold={0.5} />
```

### 问题：加载很慢

**可能原因**：
- 数据库查询未优化
- 笔记数量很多

**解决方案**：
- 减少 `limit` 数量
- 使用缓存策略
- 考虑添加向量索引（需要 pgvector 版本支持）

## 📊 数据要求

### 必需条件
- ✅ 笔记必须已生成 `content_embedding_v4` (1024维向量)
- ✅ 用户必须登录
- ✅ 数据库函数 `get_related_notebooks_v4` 已创建

### 运行迁移
```bash
# 为所有笔记生成 embedding
npx tsx scripts/batch-migrate-embeddings.ts
```

## 🔗 相关链接

- [开发路线图](../../docs/3072D_VECTOR_DEVELOPMENT_ROADMAP.md)
- [API 文档](../../app/api/ai/recommendations/notebooks/[id]/route.ts)
- [批量迁移脚本](../../scripts/batch-migrate-embeddings.ts)

## 📝 更新日志

### v1.0.0 (2025-10-10)
- ✨ 初始版本发布
- ✅ 基于 1024D 向量相似度推荐
- ✅ 完整的 UI 交互
- ✅ 响应式设计
- ✅ 错误处理和加载状态

---

**需要帮助？** 查看[开发文档](../../docs/)或联系开发团队。
