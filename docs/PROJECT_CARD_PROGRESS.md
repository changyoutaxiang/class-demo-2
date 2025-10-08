# 项目卡片重构进度说明

## 1. 背景与目标
- **统一体验**：用全新 `ProjectCardNeo` 组件替换原有桌面端项目卡片（项目列表、工作台重点项目），突出关键信息与关键操作。
- **信息升级**：在卡片上呈现 OKR、关键文档、时间/任务/预算多维进度、下一关键任务以及风险提示。
- **兼容发布**：引入 `NEXT_PUBLIC_USE_PROJECT_CARD_NEO` 环境开关，允许阶段性灰度与快速回退。

## 2. 功能设计概述
### 2.1 组件结构
- 头部区：名称、负责人、优先级、状态、快捷操作（添加任务/看板/AI/记事本/周报/重点标记/更多）。
- OKR & 文档区：O + KR 列表，最多 3 条；右侧预留重点文档图标列表（暂无真实数据）。
- 进度区：任务进度 vs 时间进度、预算对标、下一关键任务（进行中任务按截止时间排序）。
- 风险区：展示项目风险/阻塞信息，缺省时给出占位提示。

### 2.2 数据转换
- `projectToCardSummary`：把项目列表 page 的 `Project` 数据映射为卡片所需结构，内部计算时间/任务进度、预算、下一任务等。
- `featuredProjectToCardSummary`：把工作台 `FeaturedProject` 数据映射为卡片所需结构。

## 3. 当前开发进度
| 模块 | 状态 | 说明 |
| ---- | ---- | ---- |
| `ProjectCardNeo` 组件主体 | ✅ 完成 | 拆分头部、OKR、进度、风险区块；根据事件隐藏无用按钮。 |
| Transformer 层 | ✅ 完成 | 统一计算时间进度、任务进度、预算、下一关键任务等字段。 |
| 项目列表页接入 | ✅ 完成 | 通过环境变量开关，在 `app/(dashboard)/projects/page.tsx` 与旧卡片并行；自动映射 owner/快捷操作。 |
| 工作台重点项目接入 | ✅ 完成 | 通过同一开关加载新卡片，保留乐观更新、编辑弹窗逻辑。 |
| OKR / 风险字段读取 | ✅ 完成 | Supabase 服务层、store、类型已支持 JSONB 字段；转换时处理为空的情况。 |
| 编辑/创建表单支持 OKR/风险 | ⏳ 待完成 | 需在 `handleCreateProject`/`openEditDialog` 等处读取/写入 OKR、风险文本。 |
| 表单 UI（新增输入区） | ⏳ 待完成 | 在项目创建/编辑弹窗中新增目标、关键结果、风险输入。 |
| 测试 & 文档 | 🔄 进行中 | 尚未清理既有 TS/ESLint warning；Storybook/单测未更新。 |

## 4. 环境开关
- 环境变量：`NEXT_PUBLIC_USE_PROJECT_CARD_NEO`（默认 `false`）。
- 使用方式：
  ```bash
  export NEXT_PUBLIC_USE_PROJECT_CARD_NEO=true
  npm run dev
  ```
- 开关 `false` 时仍渲染旧卡片，便于回退。

## 5. 待办清单
1. **表单扩展**（优先）：
   - 在项目创建/编辑弹框中新增 O、KR（多行文本）、风险（多行文本）输入。
   - 将表单内容解析为结构化数组，提交给 `createProject` / `updateProject`。
   - 打开编辑弹窗时回填现有 OKR、风险信息。
2. **关键文档数据源**：
   - 规划项目关联 Notebook/文件的获取方案；当前占位为手动配置。
3. **视觉/交互验证**：
   - 补充 Storybook 或截图，校验 dark mode 下的对比度、空态。
4. **测试与代码清理**：
   - 解决现有 TS 诊断（例如 `__tests__/logger.test.ts` 中的 `NODE_ENV` 修改）、`TiptapEditor` 引用等历史问题。
   - 为转换逻辑编写单元测试。
5. **上线计划**：
   - 灰度发布策略（先开项目列表，再开工作台）。
   - 回滚方案：关闭环境开关即可返回旧卡片。

## 6. 参考文件
- 组件实现：`components/projects/project-card-neo/index.tsx`
- 数据转换：`components/projects/project-card-neo/transformers.ts`
- 页面接入：
  - 项目列表：`app/(dashboard)/projects/page.tsx`
  - 工作台重点项目：`app/(dashboard)/workspace/components/featured-projects/index.tsx`
- 服务层调整：`lib/services/projects.ts`
- 状态与类型：`store/project-store.ts`、`types/index.ts`

> **注意**：由于 CLI 对带括号目录有写入限制，部分修改需在本地编辑器中完成，尤其是 `app/(dashboard)/projects/page.tsx` 的表单扩展。完成后可继续在 CLI 中执行类型检查与后续工作。
