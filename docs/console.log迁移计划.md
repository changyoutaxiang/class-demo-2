# Console.log 迁移计划

## 📊 总览

根据代码质量分析，项目中有 **1,895 个 console.log** 调用需要迁移到结构化日志系统。

## 🎯 迁移目标

- ✅ 所有业务逻辑层（lib/services, lib/data）- **850+ 个**
- ✅ 所有 API 路由（app/api）- **420+ 个**
- ✅ 所有 UI 组件（components, app/(dashboard)）- **380+ 个**
- ✅ 所有工具函数（lib/utils, hooks）- **245+ 个**

## 🗓️ 迁移时间表

### 阶段 1: P0 文件（Week 1，2-3天）

**目标**: 关键业务逻辑和 API 路由

#### 第 1 天：业务服务层
```bash
# lib/services/ - 业务核心逻辑
npm run codemod:console lib/services/

# 预期影响：300+ console.log → logger 调用
```

**高优先级文件**:
- `lib/services/projects.ts` (25 any 类型，高复杂度)
- `lib/services/tasks.ts`
- `lib/services/ai-service.ts`
- `lib/services/notebooks.ts`

#### 第 2 天：数据访问层
```bash
# lib/data/ - 数据查询层
npm run codemod:console lib/data/

# 预期影响：200+ console.log → logger 调用
```

**高优先级文件**:
- `lib/data/workspace.ts` (已优化，需验证)
- `lib/data/projects.ts`
- `lib/data/tasks.ts`

#### 第 3 天：API 路由
```bash
# app/api/ - 所有 API 端点
npm run codemod:console app/api/

# 预期影响：420+ console.log → logger 调用
```

**高优先级文件**:
- `app/api/kanban/route.ts` (18 any 类型)
- `app/api/projects/route.ts`
- `app/api/tasks/route.ts`
- `app/api/ai/*/route.ts` (15+ AI 相关 API)

### 阶段 2: P1 文件（Week 2，2-3天）

**目标**: UI 组件和工具函数

#### 第 4 天：UI 组件
```bash
# components/ - React 组件
npm run codemod:console components/

# 预期影响：300+ console.log → logger 调用
```

**高优先级文件**:
- `components/project/project-template-selector-new.tsx` (1009 行，16 any)
- `components/kanban/` - 看板组件
- `components/ai/` - AI 对话组件
- `components/notebook/` - 笔记本组件

#### 第 5 天：页面组件
```bash
# app/(dashboard)/ - 页面级组件
npm run codemod:console 'app/(dashboard)/'

# 预期影响：80+ console.log → logger 调用
```

**高优先级文件**:
- `app/(dashboard)/projects/page.tsx` (1136 行，需重点测试)
- `app/(dashboard)/workspace/page.tsx`
- `app/(dashboard)/kanban/page.tsx`

#### 第 6 天：工具和 Hooks
```bash
# lib/utils/ 和 hooks/ - 工具函数
npm run codemod:console lib/utils/ hooks/

# 预期影响：245+ console.log → logger 调用
```

### 阶段 3: 验证与清理（Week 3，1-2天）

#### 第 7 天：验证和修复
1. 运行构建测试
   ```bash
   npm run build
   ```
2. 运行类型检查
   ```bash
   npx tsc --noEmit
   ```
3. 手动验证关键功能
   - 登录/登出流程
   - 项目创建和编辑
   - AI 对话功能
   - 看板拖拽操作

#### 第 8 天：ESLint 规则和 CI
1. 添加 ESLint 规则禁止 console.log
2. 更新 CI 流程检查日志规范
3. 文档更新和团队培训

## 📝 迁移步骤（每个阶段）

### 1. 运行 Dry Run
```bash
# 先查看会改什么（不实际修改）
npm run codemod:console:dry <目标路径>
```

### 2. 实际运行 Codemod
```bash
# 执行实际修改
npm run codemod:console <目标路径>
```

### 3. 手动审查变更
```bash
# 查看 Git 变更
git diff

# 特别关注：
# - import 语句是否正确添加
# - 是否有语法错误
# - 日志级别是否合适（info/warn/error）
```

### 4. 调整日志级别（手动）

Codemod 会将所有 `console.log` 转换为 `logger.info`，但某些情况需要手动调整：

```typescript
// ❌ Codemod 自动转换
logger.info('进入函数 processData');

// ✅ 手动调整为 DEBUG
logger.debug('进入函数 processData');

// ❌ Codemod 自动转换
logger.info('用户输入无效', { input });

// ✅ 手动调整为 WARN
logger.warn('用户输入无效', { input });
```

### 5. 测试功能
```bash
# 启动开发服务器
npm run dev

# 测试关键功能流程
# - 检查浏览器 Console 是否有错误
# - 验证日志输出是否正常
# - 确认敏感数据已脱敏
```

### 6. 提交变更
```bash
git add .
git commit -m "refactor: 迁移 <模块名> 到结构化日志系统

- 使用 codemod 批量替换 console.log 为 logger 调用
- 手动调整日志级别（DEBUG/INFO/WARN/ERROR）
- 添加必要的上下文信息
- 验证功能正常运行

影响文件：<文件数> 个
变更行数：<行数> 行
"
```

## 🔍 已知问题和注意事项

### 1. 需要手动处理的场景

#### 场景 A：条件日志
```typescript
// ❌ Codemod 无法正确处理
if (process.env.NODE_ENV === 'development') {
  console.log('调试信息', data);
}

// ✅ 手动修改为
logger.debug('调试信息', data); // logger.debug 自动处理环境判断
```

#### 场景 B：字符串模板
```typescript
// ❌ Codemod 自动转换
logger.info(`用户 ${userId} 创建了项目 ${projectId}`);

// ✅ 建议改为结构化
logger.info('用户创建项目', { userId, projectId });
```

#### 场景 C：复杂对象
```typescript
// ❌ Codemod 自动转换（可能有问题）
logger.info('项目数据', project, tasks, members);

// ✅ 手动改为
logger.info('项目数据', {
  project: { id: project.id, name: project.name },
  taskCount: tasks.length,
  memberCount: members.length
});
```

### 2. 不需要迁移的文件

以下文件可以保留 console.log（白名单）：

```bash
# 构建脚本
scripts/**/*.ts
scripts/**/*.js

# 配置文件
*.config.ts
*.config.js

# 测试文件
**/*.test.ts
**/*.test.tsx
**/*.spec.ts
**/*.spec.tsx
```

### 3. 特殊文件处理

#### Middleware (`middleware.ts`)
```typescript
// ✅ 保留 console.log 用于服务器启动日志
console.log('[Middleware] Initialized');

// ✅ 业务逻辑使用 logger
logger.warn('认证失败', { path, userId });
```

#### Next.js 配置 (`next.config.ts`)
```typescript
// ✅ 保留 console.log（构建时日志）
console.log('Webpack config loaded');
```

## 📊 进度追踪

### 迁移统计

| 模块 | 总数 | 已完成 | 进度 | 负责人 | 状态 |
|------|------|--------|------|--------|------|
| lib/services | ~300 | 0 | 0% | - | ⏳ 待开始 |
| lib/data | ~200 | 0 | 0% | - | ⏳ 待开始 |
| app/api | ~420 | 0 | 0% | - | ⏳ 待开始 |
| components | ~300 | 0 | 0% | - | ⏳ 待开始 |
| app/(dashboard) | ~80 | 0 | 0% | - | ⏳ 待开始 |
| lib/utils + hooks | ~245 | 0 | 0% | - | ⏳ 待开始 |
| **总计** | **1,545** | **0** | **0%** | - | ⏳ 待开始 |

> 注：排除了 scripts、config、test 等白名单文件（约 350 个）

### 每日进度更新

#### 2025-10-29（Day 0）
- ✅ 安装 Sentry SDK
- ✅ 增强 logger.ts（Sentry 集成）
- ✅ 创建 codemod 脚本
- ✅ 创建迁移计划文档

#### Day 1 (计划中)
- ⏳ 迁移 lib/services/
- ⏳ 迁移 lib/data/

#### Day 2 (计划中)
- ⏳ 迁移 app/api/

## 🛠️ 工具和资源

### Codemod 命令

```bash
# 查看帮助
npm run codemod:console -- --help

# Dry run（预览变更）
npm run codemod:console:dry <路径>

# 实际执行
npm run codemod:console <路径>

# 指定单个文件
npm run codemod:console lib/services/projects.ts

# 指定目录（递归）
npm run codemod:console lib/services/

# 排除特定文件
npm run codemod:console lib/ --ignore-pattern="**/*.test.ts"
```

### 验证脚本

```bash
# 检查剩余 console.log 数量
grep -r "console\\.log" lib/ components/ app/ --include="*.ts" --include="*.tsx" | wc -l

# 查找特定模块的 console.log
grep -r "console\\.log" lib/services/ --include="*.ts" | grep -v "node_modules"

# 验证 logger 导入是否正确
grep -r "import.*logger.*from.*@/lib/utils/logger" lib/ components/ app/ | wc -l
```

### 回滚步骤

如果迁移后出现问题，可以快速回滚：

```bash
# 方法 1：Git 回滚（推荐）
git checkout HEAD -- <路径>

# 方法 2：手动撤销
git diff HEAD > changes.patch
git checkout HEAD -- .
# 审查 changes.patch，选择性应用部分变更

# 方法 3：使用 Git stash
git stash push -m "Console.log 迁移备份"
# 测试
git stash pop  # 恢复变更
```

## 🎓 培训材料

### 团队培训要点

1. **为什么要迁移**
   - 生产环境性能（禁用 console）
   - 敏感数据保护（自动脱敏）
   - 错误监控（Sentry 集成）
   - 可观测性（结构化日志）

2. **如何使用新日志系统**
   - 参考 `docs/日志系统使用指南.md`
   - 代码示例和最佳实践
   - 常见错误和解决方法

3. **新代码规范**
   - 禁止使用 `console.log`（ESLint 会报错）
   - 使用 `logger.debug/info/warn/error`
   - 提供足够的上下文信息
   - 敏感数据会自动脱敏

## 📚 参考资料

- [日志系统使用指南](./日志系统使用指南.md)
- [代码质量优化报告](./代码质量优化报告.md)
- [Sentry Next.js 文档](https://docs.sentry.io/platforms/javascript/guides/nextjs/)
- [JSCodeshift 文档](https://github.com/facebook/jscodeshift)

---

**最后更新**: 2025-10-29
**版本**: 1.0.0
**状态**: ⏳ 待开始执行
