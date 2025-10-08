# Tiptap 富文本编辑器启用指南

## 概述

项目现在支持两种笔记本编辑器：
1. **传统 Textarea 编辑器**（默认）- 简单的文本框，支持基础 Markdown
2. **Tiptap 富文本编辑器**（可选）- 所见即所得，增强的 Markdown 支持，代码高亮，任务列表等

通过功能开关，您可以在两种编辑器之间平滑切换，不会影响现有数据。

## 启用方式

### 方式 1：环境变量（推荐用于生产环境）

在 `.env.local` 文件中添加：

```bash
NEXT_PUBLIC_ENABLE_TIPTAP_EDITOR=true
```

然后重启开发服务器或重新构建：

```bash
npm run dev  # 开发环境
# 或
npm run build && npm start  # 生产环境
```

### 方式 2：浏览器控制台（仅开发环境）

这种方式适合快速测试和调试：

1. 打开浏览器开发者工具（F12）
2. 在控制台中输入以下命令：

**启用 Tiptap 编辑器：**
```javascript
enableTiptap()
```

**禁用 Tiptap 编辑器（恢复传统编辑器）：**
```javascript
disableTiptap()
```

3. 页面会自动刷新并应用新设置

> 注意：这种方式的设置存储在 localStorage 中，仅在当前浏览器有效。

## Tiptap 编辑器特性

### 富文本格式化
- **粗体** (Cmd+B)
- *斜体* (Cmd+I)  
- `行内代码` (Cmd+`)
- H1、H2、H3 标题

### 列表支持
- 无序列表
- 有序列表
- ✅ 任务列表（支持嵌套）

### 插入元素
- 引用块
- 代码块（支持语法高亮）
  - TypeScript
  - JavaScript
  - Python
  - SQL
  - Bash
  - JSON
- 链接 (Cmd+K)
- 图片

### 编辑操作
- 撤销 (Cmd+Z)
- 重做 (Cmd+Shift+Z)

### AI 功能
- 🪄 AI 生成标题
- ✨ AI 文本润色

### 其他特性
- 自动保存（3秒防抖）
- Markdown 为底层存储格式
- 完全兼容现有数据
- 快捷键支持

## 工具栏说明

新的编辑器工具栏提供了更直观的格式化按钮：

```
[B] [I] [`] | [H1] [H2] [H3] | [•] [1.] [☑] | ["] [</>] [🔗] [🖼️] | [↶] [↷] | [🪄] [✨]
```

- **文本格式**：粗体、斜体、行内代码
- **标题级别**：H1、H2、H3
- **列表**：无序、有序、任务
- **插入**：引用、代码块、链接、图片
- **历史**：撤销、重做
- **AI 功能**：生成标题、文本润色

## 数据兼容性

### 现有数据
- ✅ 所有现有的 Markdown 笔记本都可以在新编辑器中正常打开和编辑
- ✅ 新编辑器存储的内容仍然是 Markdown 格式
- ✅ 可以随时在两种编辑器之间切换，不会丢失数据

### 新增功能
- 任务列表会被保存为标准 Markdown 任务列表格式：`- [ ] 未完成` 和 `- [x] 已完成`
- 代码块会保留语言标记：````typescript`
- 所有格式都符合 CommonMark/GFM 标准

## 回退方案

如果在使用过程中遇到问题，可以随时切换回传统编辑器：

### 方法 1：修改环境变量
```bash
# 在 .env.local 中
NEXT_PUBLIC_ENABLE_TIPTAP_EDITOR=false
```

### 方法 2：开发环境控制台
```javascript
disableTiptap()
```

### 方法 3：删除配置
```bash
# 从 .env.local 中删除该行
# NEXT_PUBLIC_ENABLE_TIPTAP_EDITOR=true
```

## 性能说明

- **首次加载**：Tiptap 编辑器会增加约 150KB 的 JavaScript 包大小
- **运行时性能**：与传统编辑器相当，支持大型文档（10000+ 字符）
- **懒加载**：编辑器组件按需加载，不影响其他页面性能

## 故障排除

### 问题 1：编辑器工具栏不显示
**解决方案**：确保功能开关已启用，刷新页面

### 问题 2：内容无法保存
**解决方案**：
1. 检查浏览器控制台是否有错误
2. 确认网络连接正常
3. 尝试刷新页面重新加载编辑器

### 问题 3：格式化按钮无响应
**解决方案**：
1. 确保光标在编辑器内
2. 尝试使用快捷键
3. 刷新页面

### 问题 4：代码高亮不工作
**解决方案**：
1. 确认代码块的语言标记正确
2. 支持的语言：typescript, javascript, python, sql, bash, json
3. 其他语言会使用默认样式

## 开发者说明

### 添加新功能

如果需要扩展编辑器功能，可以：

1. **添加新的 Tiptap 扩展**
   ```typescript
   // components/notebook/TiptapEditor.tsx
   import NewExtension from '@tiptap/extension-new-feature';
   
   extensions: [
     // ...existing extensions
     NewExtension.configure({
       // options
     }),
   ]
   ```

2. **添加新的工具栏按钮**
   ```typescript
   // components/notebook/EditorToolbar.tsx
   const newButtons = [
     {
       name: 'new-feature',
       icon: NewIcon,
       label: '新功能',
       onClick: () => editor.chain().focus().newCommand().run(),
       isActive: () => editor.isActive('newFeature'),
     },
   ];
   ```

3. **添加新的 AI 功能**
   ```typescript
   // 在 EditorToolbar 中添加新的 AI 动作
   onAIAction={(action) => {
     if (action === 'new-ai-feature') {
       // 处理新的 AI 功能
     }
   }}
   ```

### 测试

```bash
# 单元测试
npm run test

# E2E 测试
npm run test:e2e

# 本地测试编辑器
npm run dev
# 然后访问 http://localhost:3000/notebooks/[任意笔记本ID]
# 在控制台运行 enableTiptap()
```

## 反馈和问题

如果您在使用过程中遇到任何问题或有改进建议，请：

1. 在 GitHub Issues 中创建问题报告
2. 包含以下信息：
   - 浏览器类型和版本
   - 错误信息或截图
   - 重现步骤
   - 预期行为

## 路线图

未来计划的功能：

- [ ] 图片粘贴上传
- [ ] 表格支持
- [ ] 协作编辑（实时同步）
- [ ] 更多代码语言高亮
- [ ] 自定义快捷键
- [ ] 导出为 PDF/Word
- [ ] 版本历史

---

**文档版本**: 1.0  
**最后更新**: 2025-01-08  
**相关文件**: 
- `lib/feature-flags.ts` - 功能开关配置
- `components/notebook/TiptapEditor.tsx` - 编辑器组件
- `components/notebook/EditorToolbar.tsx` - 工具栏组件
- `app/(dashboard)/notebooks/[id]/page.tsx` - 笔记本编辑页面
