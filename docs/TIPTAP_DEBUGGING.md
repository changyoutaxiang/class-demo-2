# Tiptap 编辑器故障诊断指南

## 🔍 部署后检查清单

当您在部署后的应用中发现工具栏按钮无法使用时，请按以下步骤进行诊断：

### 步骤 1：打开浏览器开发者工具

1. 按 **F12** 或右键点击页面选择"检查"
2. 切换到 **Console（控制台）** 标签页

### 步骤 2：查看初始化日志

您应该能看到以下日志消息：

```
Tiptap 编辑器初始化完成 {editable: true, content: "..."}
EditorToolbar 渲染 {editorExists: true, isEditable: true, canUndo: false, canRedo: false, isFocused: false}
```

#### ✅ 正常状态：
```javascript
{
  editorExists: true,
  isEditable: true,
  canUndo: false,    // 新建时为 false 是正常的
  canRedo: false,
  isFocused: true    // 最好是 true
}
```

#### ❌ 异常状态：
```javascript
{
  editorExists: false,  // 编辑器未初始化
  isEditable: false,    // 编辑器不可编辑
  isFocused: false      // 编辑器未获得焦点
}
```

### 步骤 3：手动测试编辑器功能

在控制台中输入以下命令进行测试：

```javascript
// 1. 检查编辑器是否存在
// 在笔记本编辑页面，编辑器实例应该已经初始化
console.log('Editor exists:', window.editorInstance !== undefined);

// 2. 测试基本编辑功能
// 直接点击编辑区域，输入一些文字
// 然后检查是否能看到输入的内容

// 3. 测试工具栏按钮（如果编辑器可用）
// 选中一些文字，点击 [B] 粗体按钮
// 文字应该变成粗体
```

### 步骤 4：常见问题排查

#### 问题 1：工具栏显示但编辑器区域不可见

**症状**：
- 工具栏完整显示
- 但看不到编辑区域或占位符文本

**解决方案**：
1. 检查 CSS 是否加载
2. 在控制台运行：
   ```javascript
   document.querySelector('.ProseMirror')
   ```
3. 如果返回 `null`，说明编辑器 DOM 未渲染

**临时解决**：刷新页面

#### 问题 2：工具栏按钮点击无反应

**症状**：
- 点击任何工具栏按钮都没有反应
- 编辑区域不响应输入

**可能原因**：
1. 编辑器未正确初始化
2. 编辑器设置为 `editable: false`
3. 编辑器未获得焦点

**解决方案**：
1. 点击编辑区域（标题下方）
2. 尝试直接输入文字
3. 如果仍无法输入，检查控制台错误

#### 问题 3：内容无法保存

**症状**：
- 可以编辑内容
- 但刷新后内容丢失

**解决方案**：
1. 检查网络请求（Network 标签页）
2. 查找保存笔记本的 API 调用
3. 检查是否有错误响应

### 步骤 5：强制重新初始化

如果上述方法都不行，尝试强制重新初始化：

```javascript
// 方法 1：临时禁用 Tiptap
localStorage.setItem('enableTiptapEditor', 'false');
location.reload();

// 方法 2：清除本地存储
localStorage.clear();
location.reload();
```

---

## 🐛 调试技巧

### 查看编辑器实例状态

如果您能访问编辑器实例，可以运行：

```javascript
// 假设编辑器实例存储在某个变量中
const editor = window.editorInstance;

if (editor) {
  console.log({
    isEditable: editor.isEditable,
    isFocused: editor.isFocused,
    isEmpty: editor.isEmpty,
    canUndo: editor.can().undo(),
    canRedo: editor.can().redo(),
    content: editor.getHTML(),
    text: editor.getText(),
  });
}
```

### 检查扩展是否加载

```javascript
const editor = window.editorInstance;
if (editor) {
  console.log('已加载的扩展:', editor.extensionManager.extensions.map(e => e.name));
}
```

### 测试特定格式化命令

```javascript
const editor = window.editorInstance;
if (editor) {
  // 测试粗体
  editor.chain().focus().toggleBold().run();
  
  // 测试斜体
  editor.chain().focus().toggleItalic().run();
  
  // 插入标题
  editor.chain().focus().toggleHeading({ level: 2 }).run();
}
```

---

## 📋 收集诊断信息

如果问题持续存在，请收集以下信息并报告：

### 1. 浏览器信息
```javascript
console.log({
  userAgent: navigator.userAgent,
  platform: navigator.platform,
  language: navigator.language,
});
```

### 2. 编辑器状态
```javascript
// 复制控制台中的所有 "Tiptap" 和 "EditorToolbar" 相关日志
```

### 3. 控制台错误
```
// 查看 Console 标签页中的所有红色错误消息
// 截图或复制错误内容
```

### 4. 网络请求
```
// 切换到 Network 标签页
// 过滤：api/notebooks
// 查看是否有失败的请求（红色）
```

---

## 🔧 快速修复尝试

### 修复 1：手动聚焦编辑器

如果编辑器看起来正常但无法输入：

1. 点击编辑区域（黑色背景部分）
2. 按任意键开始输入
3. 如果仍然无法输入，尝试：
   ```javascript
   document.querySelector('.ProseMirror')?.focus();
   ```

### 修复 2：重置编辑器状态

```javascript
// 清除所有编辑器相关的本地存储
Object.keys(localStorage)
  .filter(key => key.includes('tiptap') || key.includes('editor'))
  .forEach(key => localStorage.removeItem(key));
  
location.reload();
```

### 修复 3：切换回传统编辑器

如果 Tiptap 完全无法使用，临时切换回传统编辑器：

```javascript
// 开发环境
disableTiptap();

// 或手动设置
localStorage.setItem('enableTiptapEditor', 'false');
location.reload();
```

---

## 📞 获取帮助

如果以上方法都无法解决问题，请：

1. **创建 GitHub Issue**
   - 标题：`[Tiptap] 工具栏按钮无法使用`
   - 包含：浏览器信息、控制台日志、截图

2. **提供详细信息**
   - 操作系统和浏览器版本
   - 问题发生的具体步骤
   - 控制台的完整错误日志
   - 网络请求的截图

3. **临时解决方案**
   - 使用传统编辑器：`disableTiptap()`
   - 或等待修复后重新启用

---

**最后更新**: 2025-01-08  
**相关提交**: 6024ee2 - fix: 改进 Tiptap 编辑器的初始化和交互
