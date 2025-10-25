# Notebooks API 性能优化上线前检查清单

**版本**: 0.2.0
**检查日期**: 2025-10-25
**负责人**: _________

---

## 📋 代码审查检查

### ✅ 核心功能
- [ ] **向后兼容性**: 默认 `include_content=true`（验证 schema）
- [ ] **搜索强制包含**: 有 `search` 参数时强制 `actuallyIncludeContent=true`
- [ ] **字段构建逻辑**: 类型安全，无 `filter(Boolean)` 隐患
- [ ] **性能日志**: 使用估算而非完整序列化
- [ ] **响应元数据**: 包含 `meta.includesContent` 和 `meta.appliedFilters`

### ✅ 代码质量
- [ ] **TypeScript 类型**: 无 `any` 类型，无类型错误
- [ ] **错误处理**: try-catch 覆盖完整，错误信息友好
- [ ] **代码注释**: 关键逻辑有中文注释
- [ ] **代码风格**: 符合项目规范（ESLint 无警告）
- [ ] **导入顺序**: React/Next → 第三方 → 本地组件 → 工具 → 类型

---

## 🧪 功能测试检查

### 测试环境准备
- [ ] **开发服务器**: `npm run dev` 正常启动
- [ ] **数据库连接**: Supabase 连接正常
- [ ] **测试数据**: 数据库中至少有 10 条 notebooks 记录
- [ ] **认证状态**: 已登录测试账户

### 手动测试场景

#### Scenario 1: 默认行为（向后兼容）
```bash
curl -X GET "http://localhost:3000/api/notebooks?limit=5" \
  -H "Cookie: sb-access-token=YOUR_TOKEN"
```

**预期结果**:
- [ ] HTTP 状态码 200
- [ ] 响应包含 `data.notebooks` 数组
- [ ] 响应包含 `data.meta.includesContent: true`
- [ ] 第一条记录包含 `content` 字段
- [ ] 开发环境控制台显示性能日志

---

#### Scenario 2: 显式不包含 content
```bash
curl -X GET "http://localhost:3000/api/notebooks?limit=5&include_content=false" \
  -H "Cookie: sb-access-token=YOUR_TOKEN"
```

**预期结果**:
- [ ] HTTP 状态码 200
- [ ] 响应包含 `data.meta.includesContent: false`
- [ ] 第一条记录**不**包含 `content` 字段
- [ ] 数据大小明显小于 Scenario 1（应减少 80-90%）
- [ ] 开发环境日志显示 `optimizationSavings: ~90%`

---

#### Scenario 3: 搜索强制包含 content
```bash
curl -X GET "http://localhost:3000/api/notebooks?limit=5&search=test&include_content=false" \
  -H "Cookie: sb-access-token=YOUR_TOKEN"
```

**预期结果**:
- [ ] HTTP 状态码 200
- [ ] 响应包含 `data.meta.includesContent: true`（即使传了 `false`）
- [ ] 响应包含 `data.meta.appliedFilters.search: true`
- [ ] 第一条记录包含 `content` 字段
- [ ] 开发环境日志显示 `forcedBySearch: true`

---

#### Scenario 4: meta.appliedFilters 正确性
```bash
curl -X GET "http://localhost:3000/api/notebooks?limit=5&is_favorite=true&is_archived=false&search=keyword" \
  -H "Cookie: sb-access-token=YOUR_TOKEN"
```

**预期结果**:
- [ ] HTTP 状态码 200
- [ ] `data.meta.appliedFilters.search: true`
- [ ] `data.meta.appliedFilters.isFavorite: true`
- [ ] `data.meta.appliedFilters.isArchived: false`
- [ ] `data.meta.appliedFilters.projectId: false`
- [ ] `data.meta.appliedFilters.taskId: false`

---

#### Scenario 5: 分页正常工作
```bash
# 第一页
curl -X GET "http://localhost:3000/api/notebooks?page=1&limit=10&include_content=false" \
  -H "Cookie: sb-access-token=YOUR_TOKEN"

# 第二页
curl -X GET "http://localhost:3000/api/notebooks?page=2&limit=10&include_content=false" \
  -H "Cookie: sb-access-token=YOUR_TOKEN"
```

**预期结果**:
- [ ] 两次请求都返回 200
- [ ] `pagination.page` 分别为 1 和 2
- [ ] `pagination.limit` 都为 10
- [ ] `pagination.total` 相同
- [ ] `pagination.pages` 正确计算（total / limit 向上取整）
- [ ] 两次返回的记录 ID 不重复

---

### 自动化测试

#### 运行测试脚本
```bash
# 确保开发服务器已启动
npm run dev

# 在另一个终端运行测试
npx tsx scripts/test-notebooks-api.ts
```

**预期结果**:
- [ ] 所有测试通过（5/5）
- [ ] 性能对比显示数据量减少 ≥ 30%
- [ ] 无运行时错误或警告

---

## 🔍 前端集成检查

### 检查前端调用点
- [ ] `hooks/useNotebooks.ts` - 确认 `fetchNotebooks` 函数签名更新
- [ ] `components/notebook/NotebookList.tsx` - 确认列表页使用 `include_content=false`
- [ ] `components/notebook/SearchAndFilter.tsx` - 确认搜索不传 `include_content`
- [ ] `app/(dashboard)/notebooks/page.tsx` - 确认页面级调用正确

### 浏览器测试
- [ ] **列表页加载**: 访问 `/notebooks`，确认列表快速加载
- [ ] **搜索功能**: 输入关键词，确认能搜索到内容中的匹配
- [ ] **详情页**: 点击笔记，确认能看到完整内容
- [ ] **网络面板**: 检查请求参数和响应大小

**网络面板检查点**:
```
请求 1（列表页）:
  URL: /api/notebooks?include_content=false&limit=20
  响应大小: ~20-50 KB (取决于记录数)
  响应时间: < 500ms

请求 2（搜索页）:
  URL: /api/notebooks?search=keyword&limit=20
  响应大小: 比请求 1 大 8-10 倍（包含 content）
  响应时间: < 1000ms

请求 3（详情页）:
  URL: /api/notebooks/[id]
  响应大小: ~5-10 KB (单条记录)
  响应时间: < 300ms
```

---

## 📊 性能验证

### 开发环境性能日志
- [ ] 启动开发服务器后，访问 `/notebooks`
- [ ] 检查控制台日志，确认输出如下格式：

```
[Notebooks API] Performance metrics: {
  recordCount: 20,
  includesContent: false,
  forcedBySearch: false,
  estimatedDataSize: '~10.00 KB',
  optimizationSavings: '~90%'
}
```

### 性能对比测试
使用浏览器开发者工具（Network 面板）：

| 场景 | include_content | 响应大小 | 加载时间 | 备注 |
|------|-----------------|----------|----------|------|
| 列表页（优化前） | true (默认) | _____ KB | _____ ms | 基准 |
| 列表页（优化后） | false | _____ KB | _____ ms | 应减少 80-90% |
| 搜索页 | 自动 true | _____ KB | _____ ms | 与优化前相当 |
| 详情页 | true (默认) | _____ KB | _____ ms | 单条记录 |

**验收标准**:
- [ ] 列表页数据量减少 ≥ 70%
- [ ] 列表页加载时间减少 ≥ 50%
- [ ] 搜索功能正常，无性能退化
- [ ] 详情页功能不受影响

---

## 🔐 安全检查

### 认证和授权
- [ ] **未登录访问**: 返回 401 Unauthorized
- [ ] **跨用户数据**: 无法访问其他用户的 notebooks
- [ ] **RLS 策略**: 数据库级别正确过滤用户数据

### 输入验证
- [ ] **SQL 注入**: 搜索参数包含特殊字符（`'; DROP TABLE--`）不导致错误
- [ ] **XSS 防护**: 返回的 content 字段不执行脚本
- [ ] **参数验证**: 传入无效的 `page`、`limit` 等参数时返回友好错误

### 测试用例
```bash
# SQL 注入测试
curl -X GET "http://localhost:3000/api/notebooks?search=%27%3B%20DROP%20TABLE--" \
  -H "Cookie: sb-access-token=YOUR_TOKEN"
# 预期: 200，返回空结果或正常搜索结果，无数据库错误

# 非法分页参数
curl -X GET "http://localhost:3000/api/notebooks?page=-1&limit=999999" \
  -H "Cookie: sb-access-token=YOUR_TOKEN"
# 预期: 400 Bad Request，错误信息友好

# 未认证请求
curl -X GET "http://localhost:3000/api/notebooks"
# 预期: 401 Unauthorized
```

---

## 📝 文档检查

### 文档完整性
- [ ] **代码审查报告**: `/docs/code-reviews/notebooks-api-optimization-review.md` 存在且完整
- [ ] **迁移指南**: `/docs/migrations/notebooks-api-optimization.md` 存在且完整
- [ ] **检查清单**: `/docs/checklists/notebooks-api-pre-launch.md` (本文件) 存在

### 文档准确性
- [ ] API 参数说明正确
- [ ] 示例代码可运行
- [ ] 性能数据真实（基于实际测试）
- [ ] 常见问题解答完整

---

## 🚀 部署准备

### 代码提交
- [ ] **Git 状态**: 所有改动已提交
- [ ] **Commit 信息**: 清晰描述了改动内容
  ```
  feat(api): add include_content parameter to notebooks API for performance optimization

  - Add include_content parameter (default: true) for backward compatibility
  - Force include content when searching (for content matching)
  - Add meta object with includesContent and appliedFilters
  - Optimize performance logging (use estimation instead of serialization)
  - Add comprehensive documentation and migration guide

  Performance improvement:
  - List page: 80-90% data size reduction
  - Load time: 6x faster on 4G network

  Breaking changes: None (backward compatible)

  Refs: #XXX
  ```
- [ ] **分支**: 在 feature 分支上，准备合并到 main

### 环境变量
- [ ] **开发环境**: `.env.local` 配置正确
- [ ] **生产环境**: Vercel/Supabase 环境变量已设置
- [ ] **数据库**: RLS 策略已启用

### 回滚计划
- [ ] **Git Tag**: 当前稳定版本已打 tag（如 `v0.1.9`）
- [ ] **回滚步骤**: 文档化回滚流程
  ```bash
  # 如果上线后发现问题，快速回滚：
  git revert <commit-hash>
  git push origin main
  ```

---

## ✅ 上线批准

### 最终确认
- [ ] 所有测试通过（手动 + 自动）
- [ ] 性能提升达到预期（≥ 70% 数据量减少）
- [ ] 向后兼容性验证通过
- [ ] 安全检查无问题
- [ ] 文档完整且准确
- [ ] 团队成员已 Review 代码

### 签字批准

| 角色 | 姓名 | 签字 | 日期 |
|------|------|------|------|
| 开发工程师 | _________ | _________ | _________ |
| 代码审查员 | _________ | _________ | _________ |
| QA 测试员 | _________ | _________ | _________ |
| 产品负责人 | _________ | _________ | _________ |

---

## 📞 上线后监控

### 关键指标监控（上线后 24 小时）

#### 应用性能
- [ ] **API 响应时间**: P50 < 200ms, P95 < 500ms
- [ ] **错误率**: < 1%
- [ ] **成功率**: > 99%

#### 用户体验
- [ ] **列表页加载时间**: 比优化前快 50%+
- [ ] **搜索功能**: 无用户反馈失效
- [ ] **详情页**: 功能正常

#### 数据观测
- [ ] **带宽节省**: 预期 60-70%（可通过 CDN 日志查看）
- [ ] **数据库负载**: 无明显增加（CPU、内存、连接数）

### 异常响应流程
如果发现以下问题，立即回滚：
- [ ] 错误率超过 5%
- [ ] API 响应时间超过 2s
- [ ] 用户反馈搜索功能失效
- [ ] 出现数据不一致问题

---

## 📋 检查清单完成状态

**总进度**: ___ / 100 项

**检查日期**: __________
**检查人**: __________
**批准上线**: ☐ 是  ☐ 否

**备注**:
_______________________________________________________________________________
_______________________________________________________________________________
_______________________________________________________________________________

---

**文档版本**: 1.0
**最后更新**: 2025-10-25
**维护者**: 项目管理系统团队
