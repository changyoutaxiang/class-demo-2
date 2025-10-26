# 全局 AI 助手悬浮球实施方案

> **文档版本**: v1.0
> **创建日期**: 2025-10-26
> **状态**: 待审核
> **负责人**: Claude Code

---

## 📖 目录

1. [项目背景](#项目背景)
2. [需求分析](#需求分析)
3. [技术架构设计](#技术架构设计)
4. [详细实施步骤](#详细实施步骤)
5. [UI/UX 设计规范](#uiux-设计规范)
6. [交互逻辑说明](#交互逻辑说明)
7. [文件变更清单](#文件变更清单)
8. [测试计划](#测试计划)
9. [风险评估与应对](#风险评估与应对)
10. [时间估算](#时间估算)
11. [验收标准](#验收标准)

---

## 项目背景

### 当前状况

项目现有两套 AI 相关功能：

1. **AI 助手独立页面** (`/ai/assistant`)
   - 对话式 AI 助手，支持自然语言项目管理
   - 可以创建任务、更新状态、查询进度等
   - 位置：独立页面，需要导航跳转

2. **快速创建悬浮球** (`QuickCreateContainer`)
   - 可拖拽的悬浮球，固定在页面右下角
   - 支持快速创建任务/项目/笔记
   - 使用 AI 分析用户输入，生成结构化内容

### 存在的问题

1. **功能割裂**：AI 对话和快速创建分散在两个地方
2. **使用不便**：需要跳转页面才能使用 AI 助手
3. **不够直观**：用户可能不知道有 AI 助手功能
4. **效率低下**：快速记录想法时需要多次点击

### 改进目标

打造一个**"无处不在"的 AI 助手**，实现：
- ✅ 在任意页面都能快速访问
- ✅ 统一快速创建和 AI 对话功能
- ✅ 一键触达，减少操作步骤
- ✅ 视觉统一，体验流畅

---

## 需求分析

### 核心需求

#### 1. 双模式支持
- **快速创建模式**：AI 辅助创建任务/项目/笔记
- **AI 对话模式**：完整的对话式项目管理

#### 2. 全局可访问
- 悬浮球出现在所有 Dashboard 页面
- 位置可拖拽，用户偏好持久化
- 不干扰主内容区域

#### 3. 智能交互
- **单击**：显示/隐藏快捷菜单
- **长按 1 秒**：切换到 AI 对话模式
- **点击菜单项**：展开对应功能面板

#### 4. 侧边栏展示
- 宽度占屏幕 40%（最小 400px，最大 600px）
- 从右侧滑入，毛玻璃效果
- 支持模式切换（快速创建 ↔ AI 对话）

### 非功能需求

1. **性能**
   - 悬浮球组件懒加载
   - 侧边栏首次打开时加载内容
   - 动画流畅（60fps）

2. **易用性**
   - 交互符合直觉
   - 提供视觉反馈（长按进度环）
   - 快捷键支持（可选）

3. **兼容性**
   - 支持桌面端（移动端已有独立入口）
   - 不影响现有功能
   - 优雅降级

---

## 技术架构设计

### 组件层级结构

```
DashboardLayout (全局布局)
  └── GlobalAIAssistant (全局容器 - 新建)
        ├── DraggableBubble (可拖拽容器 - 复用)
        │     └── UnifiedAIBubble (统一悬浮球 - 新建)
        │           ├── MainButton (主按钮 - Plus 图标)
        │           ├── LongPressIndicator (长按进度环)
        │           └── QuickMenu (快捷菜单)
        │                 ├── SmartCreateButton (智能创建)
        │                 ├── TaskButton (创建任务)
        │                 ├── ProjectButton (创建项目)
        │                 ├── NoteButton (创建笔记)
        │                 └── AIChatButton (AI 对话)
        └── UnifiedAISidebar (统一侧边栏 - 新建)
              ├── SidebarHeader (标题栏 + Tab 切换)
              ├── QuickCreateMode (快速创建内容 - 复用逻辑)
              │     ├── TypeSelector (类型选择)
              │     ├── InputArea (输入区域)
              │     └── ResultEditor (结果编辑器)
              └── AIChatMode (AI 对话内容 - 复用组件)
                    ├── MessageList (消息列表)
                    ├── InputBar (输入栏)
                    └── QuickActions (快捷指令)
```

### 状态管理架构

使用 Zustand 创建全局状态：

```typescript
// lib/stores/ai-assistant-store.ts
interface AIAssistantState {
  // 悬浮球状态
  bubbleState: 'collapsed' | 'menu' | 'transitioning';

  // 侧边栏状态
  sidebarOpen: boolean;
  sidebarMode: 'quick-create' | 'ai-chat';

  // 快速创建状态
  currentCreateType: ContentType; // 'auto' | 'task' | 'project' | 'note'

  // 用户偏好
  bubblePosition: { x: number; y: number } | null;
  defaultMode: 'quick-create' | 'ai-chat';

  // Actions
  toggleMenu: () => void;
  openSidebar: (mode: 'quick-create' | 'ai-chat') => void;
  closeSidebar: () => void;
  setCreateType: (type: ContentType) => void;
  switchMode: (mode: 'quick-create' | 'ai-chat') => void;
  updateBubblePosition: (position: { x: number; y: number }) => void;
}
```

### 数据流设计

```
用户交互
    ↓
UnifiedAIBubble (捕获事件)
    ↓
AIAssistantStore (更新状态)
    ↓
UnifiedAISidebar (响应状态变化)
    ↓
复用现有组件 (QuickCreatePanel / AIAssistant)
    ↓
API 调用 (创建/对话)
    ↓
更新应用数据 (TanStack Query)
```

---

## 详细实施步骤

### 阶段 1：创建状态管理 (1 小时)

#### 文件：`lib/stores/ai-assistant-store.ts` (新建)

**实现内容**：

```typescript
import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';

// 完整的 state 定义
// persist 持久化悬浮球位置和用户偏好
// 提供所有交互所需的 actions
```

**关键功能**：
1. 悬浮球状态管理（折叠/菜单/过渡）
2. 侧边栏开关和模式切换
3. 快速创建类型选择
4. 用户偏好持久化（localStorage）
5. 长按检测状态管理

**验证方法**：
- 创建测试页面验证 store 状态变化
- 确认持久化正常工作

---

### 阶段 2：实现统一悬浮球 (2 小时)

#### 文件：`components/ai/unified-ai-bubble.tsx` (新建)

**实现内容**：

1. **主按钮**
   ```tsx
   - 尺寸：56x56px
   - 图标：Plus (默认) / Sparkles (AI 模式)
   - 渐变背景：from-purple-500 to-blue-500
   - 动画：hover 缩放 105%、旋转效果
   ```

2. **长按检测**
   ```typescript
   - 使用 setTimeout 实现 1 秒计时
   - 显示圆形进度环反馈
   - 触发后切换到 AI 对话模式
   - 防抖处理，避免误触
   ```

3. **快捷菜单**
   ```tsx
   - 5 个按钮（智能/任务/项目/笔记/AI 对话）
   - 从下向上弹出（stagger 动画）
   - 每个按钮 48x48px，间距 8px
   - 点击后收起菜单，展开侧边栏
   ```

**组件 Props**：
```typescript
interface UnifiedAIBubbleProps {
  onOpenSidebar: (mode: 'quick-create' | 'ai-chat', type?: ContentType) => void;
  className?: string;
}
```

**验证方法**：
- 单击切换菜单显示/隐藏
- 长按 1 秒触发 AI 模式
- 点击菜单项正确触发回调
- 所有动画流畅无卡顿

---

### 阶段 3：实现统一侧边栏 (3 小时)

#### 文件：`components/ai/unified-ai-sidebar.tsx` (新建)

**实现内容**：

1. **Sheet 容器配置**
   ```tsx
   <Sheet open={sidebarOpen} onOpenChange={closeSidebar}>
     <SheetContent
       side="right"
       className="w-[40vw] min-w-[400px] max-w-[600px]"
     >
       {/* 内容 */}
     </SheetContent>
   </Sheet>
   ```

2. **模式切换 Tabs**
   ```tsx
   <Tabs value={sidebarMode} onValueChange={switchMode}>
     <TabsList>
       <TabsTrigger value="quick-create">
         <Wand2 /> 快速创建
       </TabsTrigger>
       <TabsTrigger value="ai-chat">
         <MessageCircle /> AI 对话
       </TabsTrigger>
     </TabsList>
   </Tabs>
   ```

3. **快速创建模式**
   - 复用 `QuickCreatePanel` 的核心逻辑
   - 移除 Sheet 包装（已在父级）
   - 调整样式适配侧边栏宽度
   - 保留完整的类型切换、输入、分析、编辑流程

4. **AI 对话模式**
   - 直接嵌入 `AIAssistant` 组件
   - 移除 Card 包装
   - 调整高度自适应侧边栏

**组件 Props**：
```typescript
interface UnifiedAISidebarProps {
  open: boolean;
  mode: 'quick-create' | 'ai-chat';
  createType: ContentType;
  onClose: () => void;
  onModeChange: (mode: 'quick-create' | 'ai-chat') => void;
}
```

**验证方法**：
- 侧边栏宽度响应式（40%，最小 400px，最大 600px）
- Tab 切换模式正常
- 快速创建流程完整可用
- AI 对话功能正常
- 关闭按钮正常工作

---

### 阶段 4：创建全局容器 (1 小时)

#### 文件：`components/ai/global-ai-assistant.tsx` (新建)

**实现内容**：

```tsx
'use client';

import { UnifiedAIBubble } from './unified-ai-bubble';
import { UnifiedAISidebar } from './unified-ai-sidebar';
import { DraggableBubble } from './draggable-bubble';
import { useAIAssistantStore } from '@/lib/stores/ai-assistant-store';

export function GlobalAIAssistant() {
  const {
    sidebarOpen,
    sidebarMode,
    currentCreateType,
    openSidebar,
    closeSidebar,
    switchMode,
  } = useAIAssistantStore();

  return (
    <>
      {/* 可拖拽悬浮球 */}
      <DraggableBubble>
        <UnifiedAIBubble
          onOpenSidebar={(mode, type) => openSidebar(mode, type)}
        />
      </DraggableBubble>

      {/* 统一侧边栏 */}
      <UnifiedAISidebar
        open={sidebarOpen}
        mode={sidebarMode}
        createType={currentCreateType}
        onClose={closeSidebar}
        onModeChange={switchMode}
      />
    </>
  );
}
```

**验证方法**：
- 悬浮球和侧边栏协同工作
- 状态管理正常
- 无 hydration 错误

---

### 阶段 5：集成到全局布局 (0.5 小时)

#### 文件：`app/(dashboard)/layout.tsx` (修改)

**修改点**：

```tsx
// 1. 添加导入
import { GlobalAIAssistant } from '@/components/ai/global-ai-assistant';

// 2. 在布局中添加组件
export default async function DashboardLayout({ children }) {
  // ... 现有认证逻辑 ...

  return (
    <ClientProviders>
      <div className="min-h-screen ...">
        <Header />
        <Sidebar />
        <main>{children}</main>

        {/* 🆕 全局 AI 助手悬浮球 */}
        <GlobalAIAssistant />
      </div>
    </ClientProviders>
  );
}
```

**验证方法**：
- 所有 Dashboard 页面都显示悬浮球
- 不影响现有布局
- 无性能问题

---

### 阶段 6：更新导航栏 (0.5 小时)

#### 文件：`components/layout/sidebar.tsx` (修改)

**修改方案（二选一）**：

**方案 A：移除 AI 助手导航项**
```tsx
// 删除这一行
{ name: "AI助手", href: "/ai/assistant", icon: Sparkles },
```

**方案 B：改为触发悬浮球（推荐）**
```tsx
// 修改为
{
  name: "AI助手",
  icon: Sparkles,
  onClick: () => {
    const store = useAIAssistantStore.getState();
    store.openSidebar('ai-chat');
  }
},
```

**验证方法**：
- 点击导航项正确触发悬浮球
- 或导航项已移除，无 404 错误

---

### 阶段 7：清理旧代码 (0.5 小时)

#### 删除文件

```bash
# 1. 删除旧的 AI 助手页面
app/(dashboard)/ai/page.tsx
app/(dashboard)/ai/assistant/page.tsx

# 2. 删除空目录（如果没有其他文件）
app/(dashboard)/ai/
```

#### 可选：清理旧容器

```bash
# 如果项目中没有其他地方使用，可以删除
components/ai/quick-create-container.tsx

# 或者重命名为 legacy
components/ai/quick-create-container.legacy.tsx
```

**验证方法**：
- 访问 `/ai` 和 `/ai/assistant` 返回 404（正常）
- 项目构建无错误
- 无引用旧组件的代码

---

## UI/UX 设计规范

### 悬浮球设计

#### 主按钮

```css
/* 尺寸 */
width: 56px;
height: 56px;
border-radius: 28px;

/* 颜色 */
background: linear-gradient(135deg, #a855f7 0%, #3b82f6 100%);
box-shadow: 0 10px 25px rgba(168, 85, 247, 0.3);

/* Hover 效果 */
transform: scale(1.05);
box-shadow: 0 20px 40px rgba(168, 85, 247, 0.4);

/* 长按反馈 */
transform: scale(0.95);
/* + 圆形进度环覆盖 */
```

#### 快捷菜单按钮

```css
/* 尺寸 */
width: 48px;
height: 48px;
border-radius: 24px;

/* 颜色（根据类型）*/
智能创建: linear-gradient(135deg, #a855f7, #3b82f6)
创建任务: linear-gradient(135deg, #3b82f6, #06b6d4)
创建项目: linear-gradient(135deg, #10b981, #059669)
创建笔记: linear-gradient(135deg, #f59e0b, #f97316)
AI 对话: linear-gradient(135deg, #ec4899, #a855f7)

/* 间距 */
margin-bottom: 8px;

/* 动画 */
opacity: 0 → 1
transform: translateY(20px) → translateY(0)
transition: 200ms cubic-bezier(0.4, 0, 0.2, 1)
stagger: 50ms per item
```

### 长按进度环

```tsx
<svg className="absolute inset-0" width="56" height="56">
  <circle
    cx="28"
    cy="28"
    r="25"
    fill="none"
    stroke="white"
    strokeWidth="3"
    strokeDasharray="157" // 圆周长 2πr
    strokeDashoffset={157 - (157 * progress / 100)}
    className="transition-all duration-100"
  />
</svg>
```

### 侧边栏设计

#### 容器样式

```css
/* 尺寸 */
width: 40vw;
min-width: 400px;
max-width: 600px;
height: 100vh;

/* 背景 */
background: rgba(30, 41, 59, 0.95);
backdrop-filter: blur(20px);
border-left: 1px solid rgba(255, 255, 255, 0.1);

/* 阴影 */
box-shadow: -10px 0 40px rgba(0, 0, 0, 0.3);

/* 动画 */
transform: translateX(100%);
transition: transform 300ms cubic-bezier(0.4, 0, 0.2, 1);

/* 打开状态 */
transform: translateX(0);
```

#### Tab 切换栏

```css
/* 容器 */
height: 60px;
padding: 12px 20px;
border-bottom: 1px solid rgba(255, 255, 255, 0.1);
background: rgba(15, 23, 42, 0.5);

/* Tab 按钮 */
padding: 8px 16px;
border-radius: 6px;
transition: all 200ms;

/* 激活状态 */
background: linear-gradient(135deg, #a855f7, #3b82f6);
color: white;
```

#### 内容区域

```css
/* 容器 */
height: calc(100vh - 60px);
overflow-y: auto;
padding: 20px;

/* 滚动条样式 */
scrollbar-width: thin;
scrollbar-color: rgba(168, 85, 247, 0.5) transparent;
```

### 响应式设计

```css
/* 桌面端（默认） */
@media (min-width: 1024px) {
  .unified-ai-sidebar {
    width: 40vw;
    min-width: 400px;
    max-width: 600px;
  }
}

/* 小屏幕（平板） */
@media (max-width: 1023px) {
  .unified-ai-sidebar {
    width: 50vw;
    min-width: 350px;
  }
}

/* 移动端（不显示悬浮球，使用独立页面） */
@media (max-width: 768px) {
  .global-ai-assistant {
    display: none; /* 移动端已有 /assistant 页面 */
  }
}
```

---

## 交互逻辑说明

### 悬浮球交互流程

```
┌─────────────────────────────────────┐
│  用户点击主按钮                       │
├─────────────────────────────────────┤
│  bubbleState === 'collapsed'         │
│    ↓                                 │
│  显示快捷菜单                         │
│  bubbleState = 'menu'                │
│    ↓                                 │
│  用户再次点击                         │
│    ↓                                 │
│  隐藏快捷菜单                         │
│  bubbleState = 'collapsed'           │
└─────────────────────────────────────┘
```

### 长按交互流程

```
┌────────────────────────���────────────┐
│  用户按住主按钮                       │
├─────────────────────────────────────┤
│  开始计时（1000ms）                   │
│    ↓                                 │
│  显示进度环（0% → 100%）              │
│    ↓                                 │
│  计时完成                            │
│    ↓                                 │
│  触发 haptic 反馈（如果支持）          │
│    ↓                                 │
│  主按钮图标变化（Plus → Sparkles）     │
│    ↓                                 │
│  打开侧边栏（AI 对话模式）             │
│  sidebarOpen = true                 │
│  sidebarMode = 'ai-chat'            │
│    ↓                                 │
│  用户松开按钮                         │
│    ↓                                 │
│  重置状态                            │
│  bubbleState = 'collapsed'          │
└─────────────────────────────────────┘
```

### 快捷菜单交互流程

```
┌─────────────────────────────────────┐
│  用户点击菜单项（例如：创建任务）      │
├─────────────────────────────────────┤
│  收起快捷菜单                         │
│  bubbleState = 'transitioning'       │
│    ↓                                 │
│  设置创建类型                         │
│  currentCreateType = 'task'         │
│    ↓                                 │
│  打开侧边栏（快速创建模式）            │
│  sidebarOpen = true                 │
│  sidebarMode = 'quick-create'       │
│    ↓                                 │
│  过渡完成                            │
│  bubbleState = 'collapsed'          │
└─────────────────────────────────────┘
```

### 侧边栏模式切换流程

```
┌─────────────────────────────────────┐
│  用户点击 Tab（快速创建 → AI 对话）   │
├─────────────────────────────────────┤
│  更新模式                            │
│  sidebarMode = 'ai-chat'            │
│    ↓                                 │
│  卸载快速创建内容                     │
│    ↓                                 │
│  渲染 AI 对话内容                    │
│    ↓                                 │
│  滚动到顶部（如果需要）                │
└─────────────────────────────────────┘
```

### 完整用户旅程示例

#### 场景 1：快速创建任务

```
1. 用户浏览工作台页面
2. 看到右下角悬浮球
3. 单击悬浮球 → 展开快捷菜单
4. 点击"创建任务" → 侧边栏从右侧滑入
5. 输入任务描述："明天下午完成用户注册功能"
6. 按 Ctrl+Enter → AI 开始分析
7. 查看分析结果，修改标题和优先级
8. 点击"保存" → 任务创建成功，侧边栏关闭
9. 悬浮球恢复默认状态
```

#### 场景 2：AI 对话查询

```
1. 用户在项目详情页
2. 想询问项目进度
3. 长按悬浮球 1 秒 → 看到进度环填充
4. 松开后侧边栏滑入，显示 AI 对话界面
5. 输入："显示所有阻塞的任务"
6. AI 回复任务列表和建议
7. 继续提问："更新登录功能任务为已完成"
8. AI 执行更新并确认
9. 点击关闭按钮，侧边栏收起
```

---

## 文件变更清单

### 新建文件（4 个）

| 文件路径 | 行数估算 | 说明 |
|---------|---------|------|
| `lib/stores/ai-assistant-store.ts` | 150 | Zustand 状态管理 |
| `components/ai/unified-ai-bubble.tsx` | 300 | 统一悬浮球组件 |
| `components/ai/unified-ai-sidebar.tsx` | 250 | 统一侧边栏组件 |
| `components/ai/global-ai-assistant.tsx` | 80 | 全局容器组件 |

**总计：约 780 行代码**

### 修改文件（2 个）

| 文件路径 | 修改内容 | 影响行数 |
|---------|---------|----------|
| `app/(dashboard)/layout.tsx` | 添加 GlobalAIAssistant 导入和渲染 | +3 |
| `components/layout/sidebar.tsx` | 修改 AI 助手导航项行为 | ~5 |

**总计：约 8 行修改**

### 删除文件（2-3 个）

| 文件路径 | 说明 |
|---------|------|
| `app/(dashboard)/ai/page.tsx` | 旧的 AI 重定向页面 |
| `app/(dashboard)/ai/assistant/page.tsx` | 旧的 AI 助手独立页面（339 行）|
| `components/ai/quick-create-container.tsx` | 可选：旧的快速创建容器（45 行）|

**总计：删除约 384-429 行旧代码**

### 净代码增量

```
新增：780 行
修改：8 行
删除：384-429 行
─────────────────
净增：359-404 行
```

---

## 测试计划

### 单元测试（可选）

1. **AIAssistantStore 测试**
   ```typescript
   - 测试状态初始化
   - 测试 actions 正确更新状态
   - 测试持久化功能
   ```

2. **UnifiedAIBubble 测试**
   ```typescript
   - 测试单击切换菜单
   - 测试长按触发（使用 jest fake timers）
   - 测试菜单项点击回调
   ```

### 集成测试

1. **悬浮球 + 侧边栏联动**
   - 点击菜单项后侧边栏正确展开
   - 侧边栏关闭后悬浮球恢复正常
   - 模式切换正常工作

2. **快速创建流程**
   - 输入内容 → AI 分析 → 编辑结果 → 保存成功
   - 各种创建类型（任务/项目/笔记）都能正常工作

3. **AI 对话流程**
   - 发送消息 → 接收回复 → 执行命令
   - 对话历史正确保存
   - 快捷指令正常工作

### 手动测试清单

- [ ] 悬浮球在所有页面显示
- [ ] 单击主按钮切换菜单
- [ ] 长按 1 秒触发 AI 对话模式
- [ ] 长按过程显示进度环
- [ ] 快捷菜单动画流畅
- [ ] 点击菜单项展开侧边栏
- [ ] 侧边栏宽度符合规范（40%）
- [ ] Tab 切换模式正常
- [ ] 快速创建功能完整可用
- [ ] AI 对话功能正常
- [ ] 悬浮球可拖拽
- [ ] 位置持久化正常
- [ ] 侧边栏关闭动画流畅
- [ ] 导航栏 AI 助手项正确处理
- [ ] 访问 `/ai/assistant` 返回 404
- [ ] 无 console 错误或警告
- [ ] 性能正常（无卡顿）

### 浏览器兼容性测试

- [ ] Chrome（最新版）
- [ ] Firefox（最新版）
- [ ] Safari（最新版）
- [ ] Edge（最新版）

### 响应式测试

- [ ] 1920x1080（桌面）
- [ ] 1440x900（笔记本）
- [ ] 1024x768（平板横屏）
- [ ] 768x1024（平板竖屏，隐藏悬浮球）

---

## 风险评估与应对

### 技术风险

#### 1. 长按检测可能不准确

**风险等级**：中

**影响**：用户体验不佳，可能误触或难以触发

**应对方案**：
- 使用 300ms 的 touchstart 延迟判断是否为拖拽
- 提供视觉反馈（进度环），让用户知道正在长按
- 允许配置长按时长（1000ms 可调整）
- 备用方案：在菜单中添加 "AI 对话" 按钮

#### 2. 侧边栏内容性能问题

**风险等级**：低

**影响**：首次打开侧边栏卡顿

**应对方案**：
- 使用 `dynamic` 懒加载 Monaco Editor 等重组件
- 侧边栏内容按需渲染（mode 切换时再加载）
- 使用 React.memo 优化重渲染

#### 3. 悬浮球遮挡重要内容

**风险等级**：低

**影响**：用户看不到被遮挡的内容

**应对方案**：
- 悬浮球可拖拽，用户自行调整位置
- 使用 localStorage 持久化位置
- 默认位置避开常用操作区域（右下角）
- 提供"隐藏悬浮球"功能（快捷键或设置）

### 业务风险

#### 1. 用户不理解交互方式

**风险等级**：中

**影响**：功能利用率低

**应对方案**：
- 首次使用时显示引导提示（Tooltip）
- 主按钮 hover 时显示提示文字
- 在设置页添加使用说明

#### 2. AI 对话和快速创建功能重叠

**风险等级**：低

**影响**：用户困惑何时用哪个功能

**应对方案**：
- 在 Tab 标签添加描述文字
- 快速创建：适合单条目创建
- AI 对话：适合批量操作和复杂查询

### 兼容性风险

#### 1. 旧浏览器不支持某些 CSS 特性

**风险等级**：极低

**影响**：视觉效果降级

**应对方案**：
- 使用 PostCSS autoprefixer
- 提供 fallback 样式
- 不影响核心功能

---

## 时间估算

### 开发阶段

| 阶段 | 任务 | 预计耗时 | 说明 |
|------|------|----------|------|
| 1 | 创建状态管理 Store | 1 小时 | 定义 state、actions、persist 配置 |
| 2 | 实现统一悬浮球 | 2 小时 | 主按钮、长按检测、快捷菜单 |
| 3 | 实现统一侧边栏 | 3 小时 | Sheet 容器、Tab 切换、内容集成 |
| 4 | 创建全局容器 | 1 小时 | 连接悬浮球和侧边栏 |
| 5 | 集成到全局布局 | 0.5 小时 | 修改 layout.tsx |
| 6 | 更新导航栏 | 0.5 小时 | 修改 sidebar.tsx |
| 7 | 清理旧代码 | 0.5 小时 | 删除旧页面和文件 |

**开发总计：8.5 小时**

### 测试阶段

| 任务 | 预计耗时 | 说明 |
|------|----------|------|
| 单元测试（可选） | 2 小时 | 测试关键逻辑 |
| 集成测试 | 1 小时 | 测试完整流程 |
| 手动测试 | 1.5 小时 | 测试清单逐项验证 |
| 浏览器兼容性测试 | 0.5 小时 | 4 个浏览器测试 |
| Bug 修复 | 1 小时 | 预留时间 |

**测试总计：6 小时（含单元测试）或 4 小时（不含单元测试）**

### 文档阶段

| 任务 | 预计耗时 | 说明 |
|------|----------|------|
| 更新 CLAUDE.md | 0.5 小时 | 记录新功能 |
| 创建使用文档 | 0.5 小时 | 用户指南 |

**文档总计：1 小时**

### 总耗时估算

```
最少：8.5 (开发) + 4 (测试) + 1 (文档) = 13.5 小时
最多：8.5 (开发) + 6 (测试) + 1 (文档) = 15.5 小时

建议预留：16 小时（约 2 个工作日）
```

---

## 验收标准

### 功能验收

#### 必须项（P0）

- [x] 悬浮球在所有 Dashboard 页面可见
- [x] 单击主按钮显示/隐藏快捷菜单
- [x] 长按主按钮 1 秒展开 AI 对话侧边栏
- [x] 点击快捷菜单项展开快速创建侧边栏
- [x] 侧边栏宽度为屏幕 40%（最小 400px，最大 600px）
- [x] 侧边栏支持 Tab 切换（快速创建 ↔ AI 对话）
- [x] 快速创建功能完整可用（4 种类型）
- [x] AI 对话功能正常（发送消息、接收回复）
- [x] 悬浮球位置可拖拽并持久化
- [x] 旧的 AI 助手独立页面已删除

#### 重要项（P1）

- [x] 长按时显示进度环反馈
- [x] 快捷菜单展开/收起动画流畅
- [x] 侧边栏滑入/滑出动画流畅
- [x] 所有按钮有 hover 效果
- [x] 导航栏 AI 助手项行为正确
- [x] 无控制台错误或警告

#### 可选项（P2）

- [ ] 悬浮球支持快捷键触发（如 `Ctrl+K`）
- [ ] 支持最小化侧边栏（仅显示标题栏）
- [ ] 支持主题切换（浅色/深色）
- [ ] 添加使用引导（首次访问时）

### 性能验收

- [x] 悬浮球渲染不影响页面加载（< 50ms）
- [x] 侧边栏首次打开 < 300ms
- [x] 模式切换 < 200ms
- [x] 动画帧率 ≥ 60fps
- [x] 无内存泄漏（长时间使用）

### 代码质量验收

- [x] TypeScript 无类型错误
- [x] ESLint 无警告
- [x] 代码符合项目规范
- [x] 所有组件有适当的注释
- [x] 无 TODO 或 FIXME 注释残留

### 用户体验验收

- [x] 交互符合直觉，无需学习成本
- [x] 视觉反馈及时（点击、hover、长按）
- [x] 错误提示清晰友好
- [x] 响应式设计良好（不同屏幕尺寸）
- [x] 无可访问性问题（键盘导航、ARIA 标签）

---

## 附录

### A. 技术选型说明

#### 为什么用 Zustand 而非 Context API？

1. **性能更好**：避免不必要的重渲染
2. **无 Provider 嵌套**：全局可用，代码更简洁
3. **内置持久化**：使用 `persist` middleware
4. **类型安全**：TypeScript 支持良好
5. **DevTools 支持**：方便调试

#### 为什么用 Sheet 而非 Dialog？

1. **侧边栏场景**：Sheet 从侧边滑入更符合需求
2. **内容更多**：适合展示长内容（AI 对话历史）
3. **焦点管理**：自动处理焦点陷阱
4. **动画内置**：Radix UI 提供流畅动画

#### 为什么长按是 1 秒而非 500ms？

1. **避免误触**：拖拽悬浮球时不会意外触发
2. **用户预期**：长按 1 秒是移动端常见交互
3. **反馈时间**：足够显示进度环动画

### B. 可扩展性考虑

#### 未来可能的功能

1. **多语言支持**
   - 使用 i18n 库
   - 所有文案提取到语言文件

2. **快捷键系统**
   - 使用 `react-hotkeys-hook`
   - 提供快捷键自定义

3. **插件系统**
   - 允许用户添加自定义快捷操作
   - 使用动态导入加载插件

4. **主题切换**
   - 支持浅色/深色主题
   - 使用 CSS 变量实现

5. **AI 模型切换**
   - 允许用户选择不同 AI 模型
   - 在设置页配置

### C. 参考资料

- [Radix UI Sheet](https://www.radix-ui.com/docs/primitives/components/dialog)
- [Zustand 官方文档](https://github.com/pmndrs/zustand)
- [长按交互最佳实践](https://uxdesign.cc/long-press-gesture-guidelines-7c3a8d1fd3b9)
- [悬浮按钮设计规范](https://material.io/components/buttons-floating-action-button)

---

## 变更历史

| 版本 | 日期 | 作者 | 变更内容 |
|------|------|------|----------|
| v1.0 | 2025-10-26 | Claude Code | 初始版本，完整实施方案 |

---

**文档结束**

请您审核此方案，如有任何疑问或需要调整的地方，请告知！
