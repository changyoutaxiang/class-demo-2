# 下次会话计划 - React Error #185 修复

> **创建时间**: 2025-10-28
> **上次会话**: Session 2 - 已完成 10 个组件
> **下次目标**: 完成剩余 7 个中优先级对话框组件

---

## 📊 当前进度

### 已完成（10个组件，35个内联函数）✅

**高优先级 - 笔记本核心（4个，23个）:**
- [x] NotebookList.tsx - 3个 (7299fa5)
- [x] NotebookFilters.tsx - 8个 (2dc4b9a, 63df5ca)
- [x] SearchAndFilter.tsx - 9个 (392289e, 63df5ca)
- [x] RelatedNotebooks.tsx - 3个 (5b50eca, 63df5ca)

**中优先级 - 对话框（2个，12个）:**
- [x] AIAssistant.tsx - 6个 (3bef857)
- [x] ImageDialog.tsx - 6个 (ef5d562)

---

## 🎯 下次会话任务清单

### 中优先级 - 对话框组件（7个，30个内联函数）

#### 第一批（高优先级对话框）
- [ ] **LinkDialog.tsx** - 4个内联函数
  - 路径: `components/notebook/LinkDialog.tsx`
  - 预计时间: 15分钟
  - 触发场景: 插入链接对话框

- [ ] **CodeBlockDialog.tsx** - 5个内联函数
  - 路径: `components/notebook/CodeBlockDialog.tsx`
  - 预计时间: 15分钟
  - 触发场景: 插入代码块对话框

#### 第二批（中优先级对话框）
- [ ] **template-selector.tsx** - 6个内联函数
  - 路径: `components/notebook/template-selector.tsx`
  - 预计时间: 20分钟
  - 触发场景: 选择笔记本模板

- [ ] **VersionHistory.tsx** - 3个内联函数
  - 路径: `components/notebook/VersionHistory.tsx`
  - 预计时间: 10分钟
  - 触发场景: 查看版本历史

#### 第三批（低优先级对话框）
- [ ] **CreateNotebookDialog.tsx** - 2个内联函数
  - 路径: `components/notebook/CreateNotebookDialog.tsx`
  - 预计时间: 10分钟
  - 触发场景: 创建新笔记本

- [ ] **TagsManager.tsx** - 5个内联函数
  - 路径: `components/notebook/TagsManager.tsx`
  - 预计时间: 15分钟
  - 触发场景: 管理标签

- [ ] **TagManager.tsx** - 4个内联函数
  - 路径: `components/notebook/TagManager.tsx`
  - 预计时间: 10分钟
  - 触发场景: 单个标签管理

- [ ] **PolishDialog.tsx** - 1个内联函数
  - 路径: `components/notebook/PolishDialog.tsx`
  - 预计时间: 5分钟
  - 触发场景: AI 润色对话框

**预计总时间**: 2-3 小时

---

## 🔧 快速操作步骤

### 开始修复前
```bash
# 1. 查看当前分支和状态
git status

# 2. 确保在 main 分支且最新
git checkout main
git pull origin main

# 3. 启动开发服务器（如果未运行）
npm run dev
```

### 标准修复流程

#### 1. 查找内联函数
```bash
# 在文件中查找内联函数
grep -n "onClick\|onChange" components/notebook/[文件名].tsx
```

#### 2. 应用修复模式
选择合适的模式（参考下方"修复模式速查"）

#### 3. 验证构建
```bash
npm run build
```

#### 4. 提交更改
```bash
git add components/notebook/[文件名].tsx
git commit -m "fix: 修复 [文件名] 的 X 个内联函数导致的无限循环

- 使用 useCallback/useMemo 创建稳定事件处理器
- 修复触发场景：[具体场景]

🤖 Generated with [Claude Code](https://claude.com/claude-code)

Co-Authored-By: Claude <noreply@anthropic.com>"
```

#### 5. 推送到远程
```bash
git push origin main
```

---

## 📖 修复模式速查

### 模式 1: Simple onClick/onChange
```typescript
// 1. 导入 hooks
import { useCallback } from 'react';

// 2. 创建稳定处理器
const handleClick = useCallback(() => {
  doSomething();
}, [dependencies]);

// 3. 替换 JSX
<Button onClick={handleClick} />  // was: onClick={() => doSomething()}
```

### 模式 2: Map 循环
```typescript
// 1. 导入 hooks
import { useMemo } from 'react';

// 2. 创建 Map
const clickHandlers = useMemo(() => {
  const handlers = new Map<string, () => void>();
  items.forEach(item => {
    handlers.set(item.id, () => onSelect(item.id));
  });
  return handlers;
}, [items, onSelect]);

// 3. 替换 JSX
{items.map(item => (
  <Component onClick={clickHandlers.get(item.id)} />
))}
```

### 模式 3: Memoized Sub-Component
```typescript
// 1. 导入 hooks
import { memo, useCallback } from 'react';

// 2. 创建 memoized 组件
const Item = memo(({ item, onSelect }: Props) => {
  const handleClick = useCallback(() => {
    onSelect(item.id);
  }, [item.id, onSelect]);

  return <div onClick={handleClick} />;
});

// 3. 使用组件
{items.map(item => <Item key={item.id} item={item} onSelect={onSelect} />)}
```

---

## ⚠️ 常见陷阱

### 1. React Hooks 规则 🚨
```typescript
// ❌ 错误：在条件语句之后调用 Hook
if (condition) {
  return <EarlyReturn />;
}
const handler = useCallback(() => {}, []); // 🚨 违反规则

// ✅ 正确：在所有条件之前调用 Hook
const handler = useCallback(() => {}, []);
if (condition) {
  return <EarlyReturn />;
}
```

### 2. 依赖项不完整
```typescript
// ❌ 错误：缺少依赖项
const handleClick = useCallback(() => {
  doSomething(value);
}, []); // 🚨 缺少 value

// ✅ 正确：包含所有依赖
const handleClick = useCallback(() => {
  doSomething(value);
}, [value]);
```

### 3. Map.get() 遗漏
```typescript
// ❌ 错误：忘记调用 .get()
<Component onClick={clickHandlers} /> // 🚨 传递了整个 Map

// ✅ 正确：使用 .get() 获取特定处理器
<Component onClick={clickHandlers.get(item.id)} />
```

---

## 📚 参考资料

### 内部文档
- [inline-functions-fix-session-2.md](./inline-functions-fix-session-2.md) - Session 2 完整总结
- [inline-functions-audit.md](./inline-functions-audit.md) - 完整审计报告

### 关键 Commits
- 7299fa5 - NotebookList.tsx (虚拟化列表 Map 模式)
- 63df5ca - React Hooks 规则修复（critical）
- 3bef857 - AIAssistant.tsx (嵌套下拉菜单)
- ef5d562 - ImageDialog.tsx (多个 input 事件)

### React 官方文档
- [Rules of Hooks](https://react.dev/reference/rules/rules-of-hooks)
- [useCallback](https://react.dev/reference/react/useCallback)
- [useMemo](https://react.dev/reference/react/useMemo)

---

## ✅ 完成标准

每个组件修复后需满足：
- [ ] 所有内联函数已替换为稳定引用
- [ ] 构建成功（`npm run build`）
- [ ] 无 React Hooks 规则违反
- [ ] 无 `react-hooks/exhaustive-deps` 警告
- [ ] Git commit 已创建
- [ ] 已推送到远程仓库

---

## 📈 进度追踪

**已完成**: 10/16 组件 (62.5%)
**剩余时间**: 2-3 小时（中优先级） + 4-5 小时（低优先级）

**下一个里程碑**: 完成所有中优先级对话框组件（7个）

---

## 💡 提示

1. **批量处理**: 建议按批次修复（第一批 → 第二批 → 第三批）
2. **模式识别**: 先看内联函数类型，选择合适的修复模式
3. **验证测试**: 每修复 2-3 个组件后构建一次
4. **提交频率**: 每个组件单独提交，便于回溯
5. **文档更新**: 修复完一批后更新审计文档

**祝修复顺利！** 🚀
