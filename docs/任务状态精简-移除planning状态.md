# 任务状态精简 - 移除 planning 状态

**日期**: 2025-10-30
**分支**: `feature/remove-planning-task-status`
**目标**: 将任务看板从四栏（规划中、待办、进行中、已完成）精简为三栏（待办、进行中、已完成）

---

## 📋 修改背景

### 现状
- 任务状态包含：`planning`（规划中）、`todo`（待办）、`in_progress`（进行中）、`done`（已完成）、`blocked`（阻塞中）、`pending`（待定）
- 看板页面显示四栏：规划中、待办、进行中、已完成
- 项目进度计算公式：`已完成任务数 ÷ (总任务数 - 规划中任务数)`

### 目标
- 移除 `planning` 状态，简化为三栏看板
- 修改进度计算公式为：`已完成任务数 ÷ 总任务数`
- 数据迁移：将现有的 `planning` 任务自动转换为 `todo` 状态
- 向后兼容：API 接收到 `planning` 状态时自动转换为 `todo`

### 影响范围
- **数据库层**: Schema 约束、统计函数、视图
- **后端服务**: 进度计算逻辑、数据查询
- **前端组件**: 看板、任务表单、Project Card
- **AI 系统**: 提示词、默认状态
- **测试**: 单元测试、测试数据

---

## 🗂️ 详细修改清单

### 第一部分：数据库层（由用户手动执行）

#### ✅ 已准备 SQL 脚本

**脚本位置**: `supabase/migrations/20251030_remove_planning_task_status.sql`

**主要修改**:
1. 数据迁移：将所有 `planning` 任务转为 `todo`
2. 约束修改：更新 `CHECK` 约束，移除 `planning`
3. 默认值修改：将默认状态从 `planning` 改为 `todo`
4. 函数修改：更新 `get_project_task_stats` 函数的 `active_tasks` 计算逻辑
5. 视图清理：移除统计视图中的 `planning_tasks` 字段（注释说明）

**执行方式**: 用户在 Supabase Dashboard 执行 SQL 脚本

---

### 第二部分：TypeScript 类型定义

#### 2.1 核心类型定义
- [x] `types/index.ts` - 第12行：`TaskStatus` 类型
- [x] `types/quick-create.ts` - 第3行：`TaskStatus` 类型
- [x] `types/database.ts` - 第44行、第125行：状态类型和常量
- [x] `types/template.ts` - 第25行：模板任务状态
- [x] `types/workspace.ts` - 第126行、第253行：注释更新

#### 2.2 组件类型定义
- [x] `components/task/types/task.types.ts` - 第11行：`TaskStatus` 类型

#### 2.3 OpenRouter AI 类型
- [x] `lib/openrouter/types.ts` - 第14行：状态类型

#### 2.4 数据库生成类型
- [ ] 执行命令：`npx supabase gen types typescript --project-id zdgszsstnijidrcmnoqj > lib/supabase/database.types.ts`
  - ⚠️ **注意**：在所有数据库修改完成后执行

---

### 第三部分：看板相关组件

#### 3.1 看板核心组件
- [x] `components/kanban/KanbanBoard.tsx` - 第109-113行、第259行
- [x] `components/kanban/TaskCreateDialog.tsx` - 第94行
- [x] `components/kanban/TaskEditDialog.tsx` - 第110行

#### 3.2 任务工具函数
- [x] `components/task/utils/task-helpers.ts` - 第12行、第28行、第43行

---

### 第四部分：后端服务层

#### 4.1 项目服务（核心进度计算）
- [x] `lib/services/projects.ts` - 第159-160行、第811-812行、第1010-1011行
  - 修改逻辑：`const activeTasks = tasks.length`（移除 planning 过滤）

#### 4.2 任务服务
- [x] `lib/services/tasks.ts` - 第169行

#### 4.3 缓存服务
- [x] `lib/services/cached-data.ts` - 第153行
- [x] `lib/cache/prefetch.ts` - 第113行
- [x] `lib/cache/cache-warmup.ts` - 第84行（需确认是否为任务查询）

#### 4.4 工作台数据
- [x] `lib/data/workspace.ts` - 第235行注释更新

---

### 第五部分：API 端点

#### 5.1 看板 API
- [x] `app/api/kanban/route.ts` - 第17行

#### 5.2 任务 API
- [x] `app/api/tasks/route.ts` - 第14行（向后兼容：planning → todo）

#### 5.3 项目统计 API
- [x] `app/api/projects/[id]/stats/route.ts` - 第37行

#### 5.4 AI 相关 API
- [x] `app/api/ai/analyze-progress/route.ts` - 第49-50行
- [x] `app/api/ai/natural-language/route.ts` - 第416行

---

### 第六部分：Project Card 组件

#### 6.1 Project Card Neo
- [x] `components/projects/project-card-neo/index.tsx` - 第115行、第122行
- [x] `components/projects/project-card-neo/transformers.ts` - 验证 `taskStats.active` 逻辑

---

### 第七部分：AI 相关代码

#### 7.1 AI 提示词
- [x] `lib/ai/quick-create/analyzer.ts` - 第198行
- [x] `lib/ai/prompts/planner-system.ts` - 第54行
- [x] `lib/ai/conversation/context-builder.ts` - 第342行、第353行

#### 7.2 AI 组件
- [x] `components/ai/quick-create-result-editor.tsx` - 第246行、第569行
- [x] `components/ai/context/ContextSelectorDialog.tsx` - 第44行、第52行

#### 7.3 OpenRouter 服务
- [x] `lib/openrouter/service.ts` - 第358行

---

### 第八部分：模板和其他组件

#### 8.1 模板相关
- [x] `components/template/create-template-dialog.tsx` - 第50行、第324行
- [x] `components/template/template-manager.tsx` - 第136行

#### 8.2 项目沙盘
- [x] `components/project-sandbox/sections/ExecutionSection.tsx` - 第207行

#### 8.3 工具函数
- [x] `lib/utils.ts` - 第39行、第55行

#### 8.4 数据导入导出
- [x] `lib/export/data-export.ts` - 第324行（向后兼容）
- [x] `lib/import/data-import.ts` - 第426行（向后兼容）
- [x] `lib/data/project-sandbox.ts` - 第759行

---

### 第九部分：测试文件

#### 9.1 单元测试
- [x] `components/task/__tests__/utils/task-helpers.test.ts` - 移除 planning 相关测试用例
- [x] `lib/services/tasks.test.ts` - 移除 planning 相关断言
- [x] `lib/services/projects.test.ts` - 更新进度计算测试逻辑

#### 9.2 测试 Fixtures
- [x] `tests/fixtures/tasks.ts` - 第12行、第124-128行

---

### 第十部分：Hooks

- [x] `hooks/use-tasks.ts` - 第117行

---

### 第十一部分：其他页面组件

#### 11.1 项目页面
- [x] `app/(dashboard)/projects/page.tsx` - 默认状态、状态选择器

#### 11.2 项目编辑对话框
- [x] `components/projects/project-edit-dialog.tsx` - 默认状态、状态选择器

#### 11.3 项目模板选择器
- [x] `components/project/project-template-selector-new.tsx` - 默认状态、状态选择器

#### 11.4 统计页面
- [x] `app/(dashboard)/stats/page.tsx` - 状态筛选器
- [x] `app/(dashboard)/stats/components/group-project-table.tsx` - 状态显示

---

## ✅ 最终验证清单

### 代码验证
- [ ] 全局搜索 `'planning'`（任务相关），确保没有遗漏
- [ ] 搜索中文 `"规划中"`，确保所有标签已更新
- [ ] TypeScript 编译：`npm run build`
- [ ] ESLint 检查：`npm run lint`

### 功能测试
- [ ] **看板页面**：只显示"待办"、"进行中"、"已完成"三列
- [ ] **创建任务**：新建任务不出现"规划中"选项
- [ ] **编辑任务**：编辑任务状态下拉框正确
- [ ] **项目卡片**：进度条显示正确（已完成 ÷ 总任务）
- [ ] **API 兼容性**：旧客户端发送 `planning` 状态时自动转为 `todo`

### 数据库验证
- [ ] 执行迁移脚本
- [ ] 查询确认所有 `planning` 任务已转为 `todo`
- [ ] 尝试插入 `planning` 状态任务，应被约束拒绝

---

## 📊 修改统计

| 类别 | 文件数量 |
|------|---------|
| 数据库文件 | 1 个（新建迁移脚本） |
| TypeScript 类型 | 7 个 |
| React 组件 | 20 个 |
| 后端服务 | 8 个 |
| API 端点 | 5 个 |
| 测试文件 | 3 个 |
| Hooks | 1 个 |
| **总计** | **约 45 个文件** |

---

## 🚀 执行步骤

### Step 1: 数据库迁移（用户手动执行）
```sql
-- 在 Supabase Dashboard 执行
-- 脚本位置：supabase/migrations/20251030_remove_planning_task_status.sql
```

### Step 2: 代码修改（Claude 自动执行）
按照上述清单逐个文件修改

### Step 3: 类型重新生成（用户手动执行）
```bash
npx supabase gen types typescript --project-id zdgszsstnijidrcmnoqj > lib/supabase/database.types.ts
```

### Step 4: 编译和测试
```bash
npm run build
npm run lint
```

### Step 5: 功能验证
按照"最终验证清单"逐项测试

### Step 6: 合并分支
```bash
git add .
git commit -m "refactor: 移除任务 planning 状态，精简为三栏看板"
git checkout main
git merge feature/remove-planning-task-status
git push origin main
```

---

## ⚠️ 注意事项

1. **数据迁移顺序**：必须先执行数据库迁移，再修改代码
2. **类型重新生成**：数据库修改后需重新生成 TypeScript 类型文件
3. **向后兼容**：API 层保留对 `planning` 的处理，自动转为 `todo`
4. **测试覆盖**：修改完成后务必手动测试看板、任务创建、项目卡片等关键功能
5. **回滚方案**：如遇问题可快速回滚到分支创建前的状态

---

## 📝 变更日志

### 2025-10-30
- ✅ 创建分支 `feature/remove-planning-task-status`
- ✅ 制定完整修改清单
- ✅ 准备数据库迁移脚本
- ⏳ 开始代码修改...

---

**文档结束**
