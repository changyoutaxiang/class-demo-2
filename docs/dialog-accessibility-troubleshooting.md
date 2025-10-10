# Dialog 可访问性问题排查指南

## 问题现象

浏览器控制台 (F12) 出现以下警告:

```
`DialogContent` requires a `DialogTitle` for the component to be accessible for screen reader users.

Warning: Missing `Description` or `aria-describedby={undefined}` for {DialogContent}.
```

## 排查步骤

### 步骤 1: 使用调试脚本定位问题对话框

1. **打开应用并触发所有可能的对话框**
   - 创建项目对话框
   - 编辑项目对话框
   - 任务详情对话框
   - AI 对话框
   - 设置对话框
   - 等等...

2. **在每个对话框打开时运行调试脚本**

   打开浏览器控制台 (F12),复制 `scripts/find-dialog-issues.js` 的内容并运行。

   脚本会告诉你当前打开的对话框是否有问题。

3. **记录有问题的对话框**

   如果脚本报告了问题,记录下:
   - 触发对话框的操作
   - 对话框的标题或内容
   - 脚本输出的详细信息

### 步骤 2: 使用 React DevTools 查找源代码

1. **安装 React DevTools**

   Chrome: https://chrome.google.com/webstore/detail/react-developer-tools/fmkadmapgofadopljbjfkapdkoienihi

   Firefox: https://addons.mozilla.org/en-US/firefox/addon/react-devtools/

2. **定位组件**

   - 打开有问题的对话框
   - 打开 React DevTools
   - 在 Components 标签页中找到 Dialog 组件
   - 查看其子组件结构
   - 右键点击组件 → "Show source"

3. **检查组件代码**

   查看组件源代码,确认是否包含:
   ```tsx
   <DialogContent>
     <DialogHeader>
       <DialogTitle>...</DialogTitle>
       <DialogDescription>...</DialogDescription>
     </DialogHeader>
     {/* 内容 */}
   </DialogContent>
   ```

### 步骤 3: 检查条件渲染和动态内容

有时候警告是由于条件渲染导致的:

#### 问题示例 1: 条件渲染 DialogTitle

```tsx
// ❌ 错误 - DialogTitle 可能不存在
<DialogContent>
  <DialogHeader>
    {showTitle && <DialogTitle>标题</DialogTitle>}
    <DialogDescription>描述</DialogDescription>
  </DialogHeader>
</DialogContent>
```

#### 修复:

```tsx
// ✅ 正确 - 始终渲染 DialogTitle
<DialogContent>
  <DialogHeader>
    <DialogTitle className={showTitle ? '' : 'sr-only'}>
      标题
    </DialogTitle>
    <DialogDescription>描述</DialogDescription>
  </DialogHeader>
</DialogContent>
```

#### 问题示例 2: 异步加载内容

```tsx
// ❌ 错误 - 在加载时 DialogTitle 可能不存在
<DialogContent>
  {loading ? (
    <div>加载中...</div>
  ) : (
    <DialogHeader>
      <DialogTitle>标题</DialogTitle>
      <DialogDescription>描述</DialogDescription>
    </DialogHeader>
  )}
</DialogContent>
```

#### 修复:

```tsx
// ✅ 正确 - 无论状态如何都包含 DialogTitle
<DialogContent>
  <DialogHeader>
    <DialogTitle>标题</DialogTitle>
    <DialogDescription>描述</DialogDescription>
  </DialogHeader>
  {loading ? (
    <div>加载中...</div>
  ) : (
    <div>内容</div>
  )}
</DialogContent>
```

### 步骤 4: 检查第三方组件

某些第三方 UI 组件可能在内部使用 Dialog 但没有正确设置可访问性属性。

检查是否使用了以下类型的组件:
- Modal
- Popup
- Drawer
- Notification
- Toast

如果是,查看其文档了解如何设置可访问性属性。

### 步骤 5: 检查 Radix UI 版本

确保使用的 Radix UI 版本是最新的:

```bash
npm list @radix-ui/react-dialog
```

当前推荐版本: `^1.1.15`

如果版本过旧,更新它:

```bash
npm update @radix-ui/react-dialog
```

## 常见问题和解决方案

### Q1: 我已经添加了 DialogTitle 和 DialogDescription,为什么还有警告?

**可能原因:**
- DialogTitle/DialogDescription 被条件渲染,在某些状态下不存在
- 使用了动态 key 导致组件重新挂载
- DialogHeader 的 className 包含了 `hidden` 或 `display: none`

**解决方法:**
- 使用 `sr-only` 类代替 `hidden`
- 确保 DialogTitle 始终存在(即使不可见)
- 检查 CSS 样式是否隐藏了元素

### Q2: 对话框中没有需要描述的内容,可以不加 DialogDescription 吗?

**可以,但需要显式声明:**

```tsx
<DialogContent aria-describedby={undefined}>
  <DialogHeader>
    <DialogTitle>确认操作</DialogTitle>
  </DialogHeader>
  {/* 内容 */}
</DialogContent>
```

### Q3: 使用 sr-only 类会影响可访问性吗?

**不会,这是正确的做法:**

`sr-only` 类只是视觉上隐藏元素,但屏幕阅读器仍然可以读取。这是符合可访问性标准的。

```tsx
<DialogHeader className="sr-only">
  <DialogTitle>对话框标题</DialogTitle>
  <DialogDescription>对话框描述</DialogDescription>
</DialogHeader>
```

### Q4: 警告来自于 node_modules 中的组件怎么办?

**检查是否是自己的组件:**
1. 查看警告的堆栈跟踪
2. 如果确实来自第三方库,查看该库的文档
3. 如果库不支持可访问性,考虑:
   - 提 Issue 给库的作者
   - 使用其他库
   - Fork 并修复

## 预防措施

### 1. 创建 Dialog 模板

在 VS Code 中创建代码片段 (snippet):

```json
{
  "Accessible Dialog": {
    "prefix": "dialog-a11y",
    "body": [
      "<Dialog open={${1:isOpen}} onOpenChange={${2:setIsOpen}}>",
      "  <DialogContent>",
      "    <DialogHeader>",
      "      <DialogTitle>${3:对话框标题}</DialogTitle>",
      "      <DialogDescription>",
      "        ${4:对话框描述}",
      "      </DialogDescription>",
      "    </DialogHeader>",
      "    ${5:/* 对话框内容 */}",
      "  </DialogContent>",
      "</Dialog>"
    ],
    "description": "创建符合可访问性的 Dialog 组件"
  }
}
```

### 2. 使用 ESLint 插件

安装并配置 ESLint 插件来检查可访问性:

```bash
npm install -D eslint-plugin-jsx-a11y
```

在 `.eslintrc.json` 中添加:

```json
{
  "plugins": ["jsx-a11y"],
  "extends": ["plugin:jsx-a11y/recommended"]
}
```

### 3. 添加自动化测试

使用 React Testing Library 测试对话框的可访问性:

```tsx
import { render, screen } from '@testing-library/react';

test('dialog should have accessible title and description', () => {
  render(<YourDialog />);

  expect(screen.getByRole('dialog')).toBeInTheDocument();
  expect(screen.getByRole('heading', { level: 2 })).toBeInTheDocument();
  // DialogDescription 不会有特定的 role,但应该存在于 DOM 中
});
```

## 参考资源

- [Radix UI Dialog 可访问性文档](https://www.radix-ui.com/primitives/docs/components/dialog#accessibility)
- [WCAG Dialog 指南](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/)
- [React Aria Dialog 最佳实践](https://react-spectrum.adobe.com/react-aria/Dialog.html)
- [A11y Project: Modal 对话框](https://www.a11yproject.com/patterns/modal-dialog/)

## 总结

✅ **要做的:**
- 每个 DialogContent 必须包含 DialogTitle
- 每个 DialogContent 必须包含 DialogDescription 或显式设置 `aria-describedby={undefined}`
- 使用 `sr-only` 类而不是 `hidden` 或 `display: none`
- 使用调试工具定位问题

❌ **不要做的:**
- 条件渲染 DialogTitle
- 完全省略 DialogDescription 而不设置 `aria-describedby={undefined}`
- 用 CSS 完全隐藏 DialogTitle/DialogDescription
