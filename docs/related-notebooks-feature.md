# 相关笔记推荐功能

## 功能概述

基于向量相似度的智能笔记推荐系统，使用 1024 维 embedding 向量来查找相关笔记。

## 技术实现

### 1. API 端点
- **路径**: `/api/ai/recommendations/notebooks/[id]`
- **方法**: GET
- **功能**: 根据笔记 ID 获取相关笔记列表

### 2. 查询参数
- `limit`: 返回结果数量限制（默认: 10）
- `threshold`: 相似度阈值（0-1，默认: 0.7）
- `projectId`: 项目过滤（可选）
- `excludeArchived`: 排除已归档笔记（默认: true）

### 3. 数据库函数
使用 `get_related_notebooks_v4` 函数进行向量相似度搜索：
```sql
SELECT * FROM get_related_notebooks_v4(
  p_notebook_id UUID,
  p_limit INTEGER DEFAULT 10,
  p_similarity_threshold FLOAT DEFAULT 0.7
);
```

## UI 组件

### RelatedNotebooks 组件
位置: `components/notebook/RelatedNotebooks.tsx`

**功能特性**:
- 自动加载相关笔记
- 显示相似度分数
- 笔记类型标签
- 内容摘要预览
- 点击跳转到相关笔记

**Props**:
```typescript
interface RelatedNotebooksProps {
  notebookId: string;           // 当前笔记 ID
  limit?: number;               // 返回数量（默认 5）
  similarityThreshold?: number; // 相似度阈值（默认 0.7）
  className?: string;           // 自定义样式
}
```

## 集成位置

相关笔记推荐组件已集成在笔记详情页面：
- **路径**: `app/(dashboard)/notebooks/[id]/page.tsx`
- **位置**: 编辑器下方，底部提示上方
- **布局**: 全宽卡片样式

## 使用场景

1. **知识关联**: 查看与当前笔记相关的其他笔记
2. **上下文发现**: 发现项目中的相关内容
3. **知识图谱**: 建立笔记之间的语义连接
4. **快速导航**: 在相关笔记之间快速跳转

## 性能优化

- 使用 pgvector 扩展进行高效向量搜索
- 只在需要时加载推荐内容
- 支持客户端缓存
- 可配置的相似度阈值和结果数量

## 未来改进

- [ ] 添加手动刷新按钮
- [ ] 支持按类型过滤相关笔记
- [ ] 显示关联原因（共同标签、项目等）
- [ ] 相似度可视化
- [ ] 批量导出相关笔记
