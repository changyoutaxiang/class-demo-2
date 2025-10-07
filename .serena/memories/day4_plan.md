# Day 4 执行计划

## 目标
- TypeScript 错误: 95 → < 50
- 构建成功: npm run build ✅
- 移除 ignoreBuildErrors 配置
- 创建统一认证中间件

## 预计时间: 4 小时

### Phase 1: 认证架构重构 (2小时)
1. 创建 `lib/middleware/with-auth.ts`
2. 重构 5 个关键 API 路由
3. 验证 user_id 注入

### Phase 2: 动态字段验证 (1小时)
1. 添加 Zod schema
2. 重构动态字段更新
3. 替换合理的 as any

### Phase 3: 构建验证 (30分钟)
1. 修复阻塞错误
2. 成功构建
3. 移除 ignoreBuildErrors

### Phase 4: 文档 (30分钟)
1. 更新 CLAUDE.md
2. 创建 Day 4 报告
3. 更新优化进度

**开始时间**: 2025-10-07
**当前状态**: 进行中
