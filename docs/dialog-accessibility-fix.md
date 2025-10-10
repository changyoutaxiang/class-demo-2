# Dialog 可访问性修复指南

## 问题说明

浏览器控制台出现两个 Radix UI Dialog 可访问性警告:

1. **警告 1**: `DialogContent` requires a `DialogTitle` for the component to be accessible for screen reader users.
2. **警告 2**: Missing `Description` or `aria-describedby={undefined}` for {DialogContent}.

## 原因分析

Radix UI 的 `@radix-ui/react-dialog` 组件对可访问性有严格要求:
- 每个 `DialogContent` **必须**包含 `DialogTitle` 组件
- 每个 `DialogContent` **必须**包含 `DialogDescription` 组件,或者显式设置 `aria-describedby={undefined}`

即使这些组件被 `sr-only` 类隐藏(仅屏幕阅读器可见),Radix 仍然会检查它们的存在。

## 解决方案

### 方案 1: 添加完整的 DialogTitle 和 DialogDescription

对于所有对话框,确保包含这两个组件:

```tsx
<Dialog open={isOpen} onOpenChange={setIsOpen}>
  <DialogContent>
    <DialogHeader>
      <DialogTitle>对话框标题</DialogTitle>
      <DialogDescription>
        对话框描述文本
      </DialogDescription>
    </DialogHeader>
    {/* 对话框内容 */}
  </DialogContent>
</Dialog>
```

### 方案 2: 使用 sr-only 类隐藏 (针对视觉上不需要标题的对话框)

如果对话框在视觉上不需要显示标题和描述,可以使用 `sr-only` 类隐藏它们,但仍然保留给屏幕阅读器:

```tsx
<Dialog open={isOpen} onOpenChange={setIsOpen}>
  <DialogContent>
    <DialogHeader className="sr-only">
      <DialogTitle>对话框标题(仅屏幕阅读器)</DialogTitle>
      <DialogDescription>
        对话框描述(仅屏幕阅读器)
      </DialogDescription>
    </DialogHeader>
    {/* 对话框内容 */}
  </DialogContent>
</Dialog>
```

**示例**: `components/layout/global-search.tsx` 已经正确实现了这种模式。

### 方案 3: 显式禁用描述 (不推荐,除非确实不需要)

如果确实不需要描述,可以显式设置 `aria-describedby={undefined}`:

```tsx
<DialogContent aria-describedby={undefined}>
  <DialogHeader>
    <DialogTitle>仅标题对话框</DialogTitle>
  </DialogHeader>
  {/* 对话框内容 */}
</DialogContent>
```

## 需要修复的文件

通过检查,以下文件可能需要审查和修复:

1. `app/(dashboard)/projects/page.tsx` - 3 个对话框
2. `app/(dashboard)/workspace/components/featured-projects/index.tsx` - 1 个对话框
3. `app/(dashboard)/budgets/page.tsx` - 1 个对话框
4. `components/ai/*.tsx` - AI 相关对话框
5. `components/kanban/*.tsx` - 看板相关对话框
6. `components/task/*.tsx` - 任务相关对话框
7. `components/notebook/*.tsx` - 笔记本相关对话框

## 验证方法

### 方法 1: 使用调试脚本(推荐)

1. 打开应用并触发一个对话框
2. 打开浏览器控制台 (F12)
3. 复制并运行 `scripts/find-dialog-issues.js` 中的脚本
4. 查看检测结果,它会告诉你哪些对话框有问题

### 方法 2: 手动检查控制台

修复后,打开浏览器控制台 (F12),检查是否还有以下警告:
- ❌ `DialogContent` requires a `DialogTitle`
- ❌ Missing `Description` or `aria-describedby`

如果警告消失,说明修复成功。

### 方法 3: React DevTools

1. 安装 React DevTools 浏览器扩展
2. 打开对话框
3. 在 React DevTools 的 Components 标签页中找到 Dialog 组件
4. 检查其子组件是否包含 DialogTitle 和 DialogDescription
5. 查看组件的源代码位置,找到需要修复的文件

## 最佳实践

1. **始终包含 DialogTitle**: 即使视觉上不需要,也应该为屏幕阅读器用户提供
2. **提供有意义的 DialogDescription**: 描述对话框的目的和操作
3. **使用 sr-only 类**: 对于视觉上不需要显示的无障碍元素
4. **测试屏幕阅读器**: 使用屏幕阅读器 (如 NVDA, JAWS) 测试对话框的可访问性

## 参考资源

- [Radix UI Dialog 文档](https://www.radix-ui.com/primitives/docs/components/dialog)
- [WCAG 对话框可访问性指南](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/)
- [shadcn/ui Dialog 组件](https://ui.shadcn.com/docs/components/dialog)
