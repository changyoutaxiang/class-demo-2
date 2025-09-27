# AI快思考 - 全局浮动气泡系统开发规划

## 📋 项目概述

**功能定位**: 轻量级、全局可用的AI快速创建系统,通过右下角浮动气泡提供即时的任务/项目/笔记创建能力。

**与慢思考对比**:
- **慢思考**: 侧边栏入口,沉浸式多轮对话,适合复杂项目规划
- **快思考**: 浮动气泡,单次交互,适合快速捕捉想法和日常任务

---

## 🎯 核心特性

### 1. 全局浮动气泡
- 右下角固定位置的浮动按钮
- 可拖拽调整位置
- 呼吸动画吸引注意
- 快捷键唤起 (Cmd/Ctrl + K)

### 2. 智能上下文感知
- 根据当前页面自动选择默认类型
  - `/projects` → 项目
  - `/kanban` → 任务
  - `/notebooks` → 笔记
- 自动关联当前项目上下文

### 3. 单次AI分析
- 用户输入 → AI分析 → 结果确认 → 创建完成
- 支持类型: 任务、项目、笔记
- Auto模式智能判断类型
- 智能项目匹配

### 4. 可编辑确认
- AI结果可手动调整
- 类型可切换
- 表单验证
- 快捷键操作

---

## 🏗️ 技术架构

### 前端组件层次
```
app/(dashboard)/layout.tsx
└── components/ai/quick-create/
    ├── QuickCreateBubble.tsx        # 主容器(气泡+面板)
    ├── BubbleButton.tsx             # 浮动按钮
    ├── CreatePanel.tsx              # 创建面板
    ├── TypeTabs.tsx                 # 类型切换
    ├── InputArea.tsx                # 输入区域
    ├── ResultEditor.tsx             # 结果编辑器
    └── SuccessToast.tsx             # 成功提示
```

### API层
```
app/api/ai/quick-analyze/route.ts   # AI分析接口
```

### 业务逻辑层
```
lib/ai/quick-create/
├── analyzer.ts                      # AI分析核心
├── context-detector.ts              # 上下文检测
├── project-matcher.ts               # 项目匹配
└── time-parser.ts                   # 时间解析
```

### 状态管理
```
store/quick-create-store.ts          # Zustand状态
```

---

## 📝 开发任务清单

### 阶段1: 后端API开发 ✅ **已完成** (2小时)

#### Task 1.1: 创建API Route ✅
- [x] 创建 `app/api/ai/quick-analyze/route.ts`
- [x] 定义Request/Response类型 (`types/quick-create.ts`)
- [x] 实现基本的错误处理(使用withValidation中间件)
- [x] 添加认证检查(Supabase auth)
- [x] 添加请求日志(requestId, duration)

**实际成果**:
- API使用withValidation中间件,统一验证和错误处理
- 响应格式: `{success, data: {type, content, smartMatching}, message}`
- 完整的错误分类日志(JSON_PARSE_ERROR, TYPE_ERROR等)

#### Task 1.2: AI分析核心逻辑 ✅
- [x] 创建 `lib/ai/quick-create/analyzer.ts`
- [x] 实现任务类型的prompt和解析(带当前日期上下文)
- [x] 实现项目类型的prompt和解析
- [x] 实现笔记类型的prompt和解析
- [x] 实现Auto模式的类型判断逻辑(置信度评分)
- [x] 使用OpenRouterClient调用Gemini 2.5 Flash
- [x] 代码复用优化(buildUserPrompt通用方法)

**实际成果**:
- QuickAnalyzer类支持4种类型(task/project/note/auto)
- 使用Discriminated Union Types确保类型安全
- 提示词包含详细的日期解析规则和当前日期
- 自动重试机制(maxRetries: 2)

#### Task 1.3: 智能项目匹配 ✅
- [x] 创建 `lib/ai/quick-create/project-matcher.ts`
- [x] 三层匹配策略: 精确匹配 → 项目组匹配 → AI语义匹配
- [x] 提供匹配置信度和原因
- [x] 集成到analyzer中(所有类型都支持smartMatching)
- [x] 类型安全改进(移除as any,使用ProjectWithGroup接口)
- [x] AI结果验证(检查返回的ID是否有效)

**实际成果**:
- 精确匹配(context.projectId): 置信度1.0
- 项目组单一项目: 置信度0.8
- AI语义匹配: 置信度0.5-1.0(可配置阈值)
- 详细的警告日志用于调试
- 支持Supabase RLS(个人项目管理系统)

#### Task 1.4: 相对时间解析 ✅
- [x] 在AI prompt中集成当前日期(`todayStr`, `tomorrowStr`)
- [x] 详细的时间解析规则说明
- [x] 返回标准ISO 8601格式

**实际成果**:
- 通过提示词优化实现,无需单独的parser
- 支持"今天"、"明天"、"3天后"、"下周一"等
- AI模型直接返回ISO格式日期

---

### 阶段2: 浮动气泡UI (2小时)

#### Task 2.1: 气泡按钮组件
- [ ] 创建 `components/ai/quick-create/BubbleButton.tsx`
- [ ] 实现圆形浮动按钮
- [ ] 添加渐变背景和图标
- [ ] 实现呼吸动画效果
- [ ] hover状态交互
- [ ] 添加tooltip提示

**验收标准**:
- 固定在右下角
- 动画流畅不卡顿
- hover有明显反馈
- z-index正确不被遮挡

#### Task 2.2: 拖拽功能
- [ ] 实现气泡按钮可拖拽
- [ ] 限制拖拽范围在视口内
- [ ] 记录位置到localStorage
- [ ] 页面刷新后恢复位置

**验收标准**:
- 拖拽手感流畅
- 不超出视口
- 位置持久化

#### Task 2.3: 主容器组件
- [ ] 创建 `components/ai/quick-create/QuickCreateBubble.tsx`
- [ ] 管理气泡按钮和面板的显示状态
- [ ] 实现点击展开/收起逻辑
- [ ] 处理全局事件(点击外部关闭)
- [ ] 集成到dashboard layout

**验收标准**:
- 状态切换流畅
- 点击外部正确关闭
- 与页面其他元素无冲突

---

### 阶段3: 创建面板UI (2.5小时)

#### Task 3.1: 上下文感知系统
- [ ] 创建 `lib/ai/quick-create/context-detector.ts`
- [ ] 检测当前路由
- [ ] 提取projectId、projectGroupId等上下文
- [ ] 定义各页面的默认类型映射
- [ ] 创建 `hooks/useContextAwareness.ts`

**验收标准**:
- 每个页面正确识别
- 上下文信息准确提取
- hook返回完整上下文

#### Task 3.2: 类型切换Tabs
- [ ] 创建 `components/ai/quick-create/TypeTabs.tsx`
- [ ] 实现任务/项目/笔记三个Tab
- [ ] 根据上下文高亮默认Tab
- [ ] 切换时更新placeholder
- [ ] 图标和颜色区分

**验收标准**:
- 视觉清晰易识别
- 切换动画流畅
- 默认选择正确

#### Task 3.3: 输入区域
- [ ] 创建 `components/ai/quick-create/InputArea.tsx`
- [ ] 自适应高度的Textarea
- [ ] 动态placeholder
- [ ] Auto模式开关
- [ ] 字符计数显示
- [ ] AI分析按钮

**验收标准**:
- 输入体验流畅
- placeholder提示清晰
- Auto开关状态正确
- 按钮状态管理准确

#### Task 3.4: 创建面板组件
- [ ] 创建 `components/ai/quick-create/CreatePanel.tsx`
- [ ] 整合TypeTabs和InputArea
- [ ] 实现面板布局和样式
- [ ] 添加展开/收起动画
- [ ] 响应式设计

**验收标准**:
- 尺寸和定位准确
- 动画效果优雅
- 移动端适配良好

---

### 阶段4: 结果编辑器 (2小时)

#### Task 4.1: 结果编辑表单
- [ ] 创建 `components/ai/quick-create/ResultEditor.tsx`
- [ ] 实现任务类型表单字段
- [ ] 实现项目类型表单字段
- [ ] 实现笔记类型表单字段
- [ ] 类型切换时动态更新表单

**验收标准**:
- 所有字段可编辑
- 表单验证正确
- 类型切换流畅

#### Task 4.2: 智能默认值填充
- [ ] 显示AI分析的置信度
- [ ] 填充AI解析的各字段
- [ ] 高亮智能匹配的项目
- [ ] 显示匹配原因提示

**验收标准**:
- AI结果正确展示
- 用户可清楚看到AI推理
- 视觉反馈明确

#### Task 4.3: 项目选择器
- [ ] 任务类型显示项目下拉框
- [ ] 加载用户所有项目
- [ ] 默认选中智能匹配的项目
- [ ] 支持搜索过滤

**验收标准**:
- 项目列表加载正常
- 搜索功能正常
- 默认值正确

#### Task 4.4: 确认创建逻辑
- [ ] 实现"确认创建"按钮
- [ ] 调用相应的create API
- [ ] 成功后显示toast
- [ ] 失败时显示错误信息
- [ ] 创建后重置表单

**验收标准**:
- 创建成功率100%
- 错误提示清晰
- 表单重置正确

---

### 阶段5: 状态管理和集成 (1小时)

#### Task 5.1: Zustand Store
- [ ] 创建 `store/quick-create-store.ts`
- [ ] 定义状态结构
- [ ] 实现actions
- [ ] 持久化关键配置

**验收标准**:
- 状态管理清晰
- 无不必要的re-render
- 持久化正常工作

#### Task 5.2: 快捷键集成
- [ ] 实现 Cmd/Ctrl + K 打开面板
- [ ] 实现 Esc 关闭面板
- [ ] 实现 Enter 触发分析
- [ ] 实现 Cmd/Ctrl + Enter 确认创建
- [ ] 集成到KeyboardShortcutsProvider

**验收标准**:
- 所有快捷键正常工作
- 不与现有快捷键冲突
- 有相应的键盘提示

#### Task 5.3: 全局集成
- [ ] 在dashboard layout中引入QuickCreateBubble
- [ ] 确保所有页面可用
- [ ] 测试路由切换时状态正确
- [ ] 测试与现有AI助手的共存

**验收标准**:
- 所有dashboard页面可用
- 页面切换无bug
- 与其他功能无冲突

---

### 阶段6: 优化和完善 (1.5小时)

#### Task 6.1: Loading状态
- [ ] AI分析时显示loading
- [ ] 骨架屏设计
- [ ] 创建时的loading状态
- [ ] 防止重复提交

**验收标准**:
- 所有异步操作有loading
- loading状态视觉清晰
- 交互被正确禁用

#### Task 6.2: 错误处理
- [ ] API错误的友好提示
- [ ] 网络错误的重试机制
- [ ] 表单验证错误提示
- [ ] 边界情况处理

**验收标准**:
- 错误提示清晰易懂
- 可恢复的错误有重试
- 边界情况不崩溃

#### Task 6.3: 动画优化
- [ ] 优化所有过渡动画
- [ ] 使用spring物理动画
- [ ] 添加微交互反馈
- [ ] 性能优化

**验收标准**:
- 动画流畅自然
- 60fps无掉帧
- 动画曲线舒适

#### Task 6.4: 移动端适配
- [ ] 响应式布局调整
- [ ] 触摸手势支持
- [ ] 移动端输入优化
- [ ] 小屏幕下的体验

**验收标准**:
- 移动端可用性良好
- 手势操作流畅
- 布局不错乱

---

### 阶段7: 测试和文档 (1小时)

#### Task 7.1: 功能测试
- [ ] 任务创建完整流程测试
- [ ] 项目创建完整流程测试
- [ ] Auto模式测试
- [ ] 上下文感知测试
- [ ] 项目匹配测试
- [ ] 边界情况测试

**测试用例**:
- "明天下午3点和张经理开会"
- "创建FSD原子场景的登录功能任务"
- "新建一个电商平台项目"
- "学习了React Hooks的使用"
- 空输入
- 超长输入
- 特殊字符

#### Task 7.2: 性能测试
- [ ] 气泡渲染性能
- [ ] AI分析响应时间
- [ ] 内存泄漏检查
- [ ] 长时间使用稳定性

**性能目标**:
- 气泡渲染 < 16ms
- AI分析 < 5秒
- 内存增长 < 10MB/小时

#### Task 7.3: 更新文档
- [ ] 更新CLAUDE.md
- [ ] 创建用户使用指南
- [ ] API文档
- [ ] 组件文档

---

## 🎨 设计规范

### 颜色系统
```typescript
const colors = {
  bubble: {
    gradient: 'from-purple-500 to-blue-500',
    shadow: 'shadow-purple-500/50'
  },
  tabs: {
    task: 'text-blue-400',
    project: 'text-purple-400',
    note: 'text-yellow-400'
  },
  panel: {
    background: 'bg-gray-900/95 backdrop-blur-xl',
    border: 'border-gray-700'
  }
}
```

### 尺寸规范
```typescript
const sizes = {
  bubble: {
    width: '60px',
    height: '60px',
    bottom: '24px',
    right: '24px'
  },
  panel: {
    width: '400px',
    minHeight: '300px',
    maxHeight: '600px'
  }
}
```

### 动画参数
```typescript
const animations = {
  breath: {
    duration: '3s',
    easing: 'ease-in-out',
    scale: [1, 1.05, 1]
  },
  expand: {
    type: 'spring',
    stiffness: 300,
    damping: 30
  }
}
```

---

## 🔍 代码审查要点

每个任务完成后,使用code-reviewer agent审查以下方面:

### 1. 代码质量
- TypeScript类型定义完整
- 没有any类型滥用
- 函数职责单一
- 命名清晰易懂
- 注释充分

### 2. 性能
- 避免不必要的re-render
- 使用useMemo/useCallback
- 懒加载和代码分割
- 事件处理防抖/节流

### 3. 安全
- API调用有认证
- 输入有验证和清理
- XSS防护
- 敏感信息不暴露

### 4. 用户体验
- Loading状态完整
- 错误提示友好
- 交互反馈及时
- 无障碍支持

### 5. 测试覆盖
- 关键逻辑有测试
- 边界情况考虑
- 错误场景覆盖

---

## 📊 成功指标

### 功能指标
- ✅ 任意dashboard页面可用
- ✅ 类型识别准确率 > 80%
- ✅ 项目匹配准确率 > 75%
- ✅ 创建成功率 > 95%

### 性能指标
- ✅ 气泡打开 < 100ms
- ✅ AI分析 < 5秒
- ✅ 创建提交 < 1秒
- ✅ 动画 60fps

### 用户体验指标
- ✅ 操作流程 < 3步
- ✅ 键盘可全流程操作
- ✅ 错误恢复容易
- ✅ 移动端可用

---

## 🚀 后续扩展计划

### V1.1: 历史记录
- 显示最近10条创建记录
- 点击快速复用
- 搜索历史记录

### V1.2: 模板系统
- 预设常用模板
- 自定义模板
- 模板市场

### V1.3: 批量创建
- 识别多任务输入
- 批量确认创建
- 进度显示

### V1.4: 高级功能
- 语音输入
- Markdown解析
- 拖拽文本创建
- 自然语言查询

---

## 📅 时间规划

| 阶段 | 预估时间 | 关键里程碑 |
|------|----------|-----------|
| 阶段1: 后端API | 2小时 | API可用,AI分析准确 |
| 阶段2: 浮动气泡 | 2小时 | 气泡显示,可拖拽 |
| 阶段3: 创建面板 | 2.5小时 | 输入交互完整 |
| 阶段4: 结果编辑 | 2小时 | 编辑和创建功能完整 |
| 阶段5: 集成 | 1小时 | 全局可用 |
| 阶段6: 优化 | 1.5小时 | 体验流畅 |
| 阶段7: 测试 | 1小时 | 质量达标 |
| **总计** | **12小时** | **功能上线** |

---

## 📝 开发流程

每个任务的标准流程:
1. **开发**: 实现功能代码
2. **自测**: 本地验证功能
3. **审查**: 使用code-reviewer agent审查
4. **修复**: 根据审查意见改进
5. **提交**: 确认无误后提交

---

最后更新: 2025-09-27
版本: v1.0
负责人: Claude Code + 用户