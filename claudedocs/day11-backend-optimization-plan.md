# Day 11: 后端优化计划

## 分析发现

### 1. API 响应优化需求

#### 当前问题
1. **冗余关联数据**：
   - `/api/tasks` 查询包含完整的 subtasks、attachments、time_entries
   - `/api/projects` 查询包含所有 tasks 的完整信息
   - 即使前端只需要统计数据，也返回了完整的关联对象

2. **重复计算**：
   - `enrichedTasks` 在每次请求时计算 subtaskCount、completedSubtasks、totalTimeMinutes
   - `enrichedProjects` 在每次请求时计算 taskCount、completedTasks、progress
   - 这些数据应该在数据库层或缓存层预计算

3. **缺少字段选择**：
   - API 不支持客户端指定需要的字段（如 GraphQL 的 fields 参数）
   - 总是返回所有字段，即使前端只需要部分数据

### 2. 数据库查询优化需求

#### 缺失的索引
```sql
-- projects 表
CREATE INDEX IF NOT EXISTS idx_projects_created_by ON projects(created_by);
CREATE INDEX IF NOT EXISTS idx_projects_group_id ON projects(project_group_id);
CREATE INDEX IF NOT EXISTS idx_projects_status ON projects(status);
CREATE INDEX IF NOT EXISTS idx_projects_priority ON projects(priority);
CREATE INDEX IF NOT EXISTS idx_projects_created_at ON projects(created_at DESC);

-- tasks 表
CREATE INDEX IF NOT EXISTS idx_tasks_project_id ON tasks(project_id);
CREATE INDEX IF NOT EXISTS idx_tasks_created_by ON tasks(created_by);
CREATE INDEX IF NOT EXISTS idx_tasks_status ON tasks(status);
CREATE INDEX IF NOT EXISTS idx_tasks_priority ON tasks(priority);
CREATE INDEX IF NOT EXISTS idx_tasks_assigned_to ON tasks(assigned_to);
CREATE INDEX IF NOT EXISTS idx_tasks_due_date ON tasks(due_date);

-- notebooks 表
CREATE INDEX IF NOT EXISTS idx_notebooks_created_by ON notebooks(created_by);
CREATE INDEX IF NOT EXISTS idx_notebooks_project_id ON notebooks(project_id);
CREATE INDEX IF NOT EXISTS idx_notebooks_task_id ON notebooks(task_id);
CREATE INDEX IF NOT EXISTS idx_notebooks_is_archived ON notebooks(is_archived);
CREATE INDEX IF NOT EXISTS idx_notebooks_updated_at ON notebooks(updated_at DESC);

-- 全文搜索索引
CREATE INDEX IF NOT EXISTS idx_notebooks_search ON notebooks
  USING gin(to_tsvector('english', title || ' ' || content));
```

#### 复杂查询优化
1. **关联查询优化**：
   - 使用 `select('id, name, status')` 而不是 `select('*')`
   - 避免 N+1 查询问题
   - 使用 Postgres 的 `json_agg` 进行聚合统计

2. **统计数据预计算**：
   - 在 projects 表添加 `task_count`、`completed_task_count` 字段
   - 使用数据库触发器自动更新统计数据
   - 或使用物化视图（Materialized Views）

### 3. 缓存策略

#### 三层缓存架构

1. **客户端缓存（TanStack Query）** ✅ 已实现
   - staleTime: 5 分钟
   - cacheTime: 30 分钟
   - 自动失效和重新验证

2. **服务端内存缓存（未实现）**
   ```typescript
   // 使用 Node.js 内存缓存
   import NodeCache from 'node-cache';

   const cache = new NodeCache({ stdTTL: 300 }); // 5分钟TTL

   // 在 API 路由中使用
   const cacheKey = `projects:${userId}:${groupId}`;
   const cached = cache.get(cacheKey);
   if (cached) return cached;
   ```

3. **Redis 缓存（长期方案）**
   - 分布式缓存，支持多实例部署
   - 支持 TTL、LRU 淘汰策略
   - 支持 Pub/Sub 实现实时失效

#### 缓存失效策略
- **创建/更新/删除**：立即失效相关缓存
- **TTL 过期**：自动失效，下次请求重新生成
- **手动失效**：提供 `/api/cache/invalidate` 端点

### 4. 错误处理统一

#### 当前问题
- 错误响应格式不一致
- 缺少错误码标准化
- 没有错误追踪和日志系统

#### 标准错误响应格式
```typescript
{
  "success": false,
  "error": {
    "code": "PROJECT_NOT_FOUND",
    "message": "项目不存在",
    "details": {
      "projectId": "123"
    },
    "timestamp": "2025-10-07T12:00:00Z",
    "requestId": "req_abc123"
  }
}
```

#### 错误码标准
```typescript
enum ErrorCode {
  // 认证错误 (401)
  UNAUTHORIZED = 'UNAUTHORIZED',
  INVALID_TOKEN = 'INVALID_TOKEN',
  SESSION_EXPIRED = 'SESSION_EXPIRED',

  // 权限错误 (403)
  FORBIDDEN = 'FORBIDDEN',
  INSUFFICIENT_PERMISSIONS = 'INSUFFICIENT_PERMISSIONS',

  // 资源错误 (404)
  RESOURCE_NOT_FOUND = 'RESOURCE_NOT_FOUND',
  PROJECT_NOT_FOUND = 'PROJECT_NOT_FOUND',
  TASK_NOT_FOUND = 'TASK_NOT_FOUND',

  // 验证错误 (400)
  VALIDATION_ERROR = 'VALIDATION_ERROR',
  INVALID_INPUT = 'INVALID_INPUT',
  MISSING_REQUIRED_FIELD = 'MISSING_REQUIRED_FIELD',

  // 业务逻辑错误 (422)
  DUPLICATE_RESOURCE = 'DUPLICATE_RESOURCE',
  CONSTRAINT_VIOLATION = 'CONSTRAINT_VIOLATION',

  // 服务器错误 (500)
  INTERNAL_SERVER_ERROR = 'INTERNAL_SERVER_ERROR',
  DATABASE_ERROR = 'DATABASE_ERROR',
  EXTERNAL_API_ERROR = 'EXTERNAL_API_ERROR'
}
```

## 优化实施计划

### Phase 1: 数据库优化（2h）
1. ✅ 创建索引迁移文件
2. ✅ 添加统计字段和触发器
3. ✅ 优化复杂查询
4. ✅ 测试性能改进

### Phase 2: API 响应优化（2h）
1. ✅ 实现字段选择功能
2. ✅ 优化关联查询
3. ✅ 移除冗余数据
4. ✅ 添加响应压缩

### Phase 3: 缓存实现（2h）
1. ✅ 实现服务端内存缓存
2. ✅ 添加缓存失效逻辑
3. ✅ 实现缓存预热
4. ⏳ Redis 集成（可选）

### Phase 4: 错误处理（1h）
1. ✅ 标准化错误响应格式
2. ✅ 实现错误码系统
3. ✅ 添加请求 ID 追踪
4. ✅ 改进错误日志

### Phase 5: API 文档（1h）
1. ✅ 补充缺失的 API 文档
2. ✅ 添加错误码文档
3. ✅ 更新性能指标
4. ✅ 添加缓存说明

## 预期效果

### 性能指标
- ⚡ API 响应时间：减少 30-50%
- 📦 数据传输量：减少 40-60%
- 🗄️ 数据库查询：减少 20-30%
- 💾 缓存命中率：目标 >70%

### 用户体验
- ⚡ 页面加载速度提升
- 🔄 更流畅的交互体验
- 📱 更低的流量消耗
- 🔋 更长的电池续航

## 监控指标

### 需要追踪的指标
1. **响应时间**：P50、P95、P99
2. **缓存命中率**：整体和分端点
3. **数据库查询时间**：慢查询日志
4. **错误率**：按错误码分类统计
5. **资源使用**：内存、CPU、数据库连接数

### 监控工具
- Vercel Analytics（已集成）
- Supabase Dashboard（数据库监控）
- 自定义日志系统（待实现）

## 后续优化方向

### 短期（1-2周）
- 实现 Redis 缓存
- 添加 APM 监控
- 实现慢查询告警

### 中期（1-2月）
- 实现 GraphQL API
- 添加 API 限流
- 实现分布式追踪

### 长期（3-6月）
- 微服务架构重构
- 实现 CQRS 模式
- 添加读写分离
