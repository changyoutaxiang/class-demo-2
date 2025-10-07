# 优先修复清单

> **创建日期**: 2025-10-06
> **基于**: 项目健康体检报告
> **总问题数**: 1178个 (801 ESLint + 377 TypeScript)

---

## 🔴 紧急优先级 (P0 - 本周内完成)

### 1. 修复关键TypeScript错误 (预计: 4小时)

**影响**: 运行时崩溃风险

**问题列表**:
```typescript
// 1. API路由类型错误 (app/api/ai/chat/route.ts)
// 修复: body参数可选性问题
- 当前: { body: any }
+ 修复: { params?: any; body?: ChatRequest; query?: any }

// 2. Supabase类型错误 (app/api/ai-config/features/route.ts)
// 修复: ParserError类型问题
- 检查Supabase查询语法
- 重新生成database.types.ts

// 3. 文件类型缺失 (app/(dashboard)/files/page.tsx)
// 修复: 添加file_size和file_type到类型定义
+ interface FileRecord {
+   file_size: number;
+   file_type: string;
+ }
```

**执行步骤**:
```bash
# 1. 移除临时配置
# 编辑 next.config.ts，将以下设置改为false
typescript: { ignoreBuildErrors: false }
eslint: { ignoreDuringBuilds: false }

# 2. 重新生成Supabase类型
npx supabase gen types typescript \
  --project-id zdgszsstnijidrcmnoqj \
  > lib/supabase/database.types.ts

# 3. 运行类型检查
npx tsc --noEmit

# 4. 逐个修复报错的文件
```

---

### 2. 安全更新 (预计: 30分钟)

**影响**: 安全漏洞

**任务**:
```bash
# 更新有安全补丁的包
npm update next@15.5.4 typescript@5.9.3 tailwindcss@4.1.14

# 检查更新结果
npm audit
```

---

### 3. 评估xlsx库替代方案 (预计: 2小时)

**问题**: 高危安全漏洞 (原型污染 + ReDoS)

**影响范围**:
- Excel文件导入功能
- 预算导出功能

**替代方案评估**:
| 方案 | 优点 | 缺点 | 推荐度 |
|-----|------|------|--------|
| exceljs | 功能完整，无安全问题 | 体积较大 (1.5MB) | ⭐⭐⭐⭐ |
| xlsx-populate | 轻量，API友好 | 功能较少 | ⭐⭐⭐ |
| sheetjs-style | xlsx社区维护版本 | 可能仍有漏洞 | ⭐⭐ |

**推荐**: 使用 `exceljs`

**迁移步骤**:
```bash
# 1. 安装新库
npm install exceljs
npm uninstall xlsx

# 2. 更新代码（示例）
- import * as XLSX from 'xlsx'
+ import ExcelJS from 'exceljs'

# 3. 重写Excel导入/导出逻辑
# 4. 测试所有Excel相关功能
```

---

### 4. 清理未使用代码 (预计: 3小时)

**影响**: 代码可维护性

**清理目标**:
```typescript
// 清理未使用的导入 (约300个)
// 工具: eslint --fix

// 批量修复
npx eslint . --fix --ext .ts,.tsx

// 手动清理复杂情况
// 重点文件:
- app/(dashboard)/projects/[id]/page.tsx (30+未使用变量)
- app/(dashboard)/projects/page.tsx (15+未使用变量)
- app/(dashboard)/budgets/page.tsx (10+未使用变量)
```

**自动化脚本**:
```bash
#!/bin/bash
# clean-unused-imports.sh

echo "清理未使用的导入..."
npx eslint . --fix --ext .ts,.tsx \
  --rule '@typescript-eslint/no-unused-vars: error'

echo "检查结果..."
npm run lint | grep "no-unused-vars" | wc -l
```

---

## 🟡 高优先级 (P1 - 2周内完成)

### 5. 建立测试基础设施 (预计: 8小时)

**目标**: 从0到30%测试覆盖率

**阶段1: 框架搭建** (2小时)
```bash
# 安装测试依赖
npm install -D vitest @testing-library/react @testing-library/jest-dom
npm install -D @playwright/test
npm install -D msw  # API Mock

# 添加测试配置
touch vitest.config.ts
touch playwright.config.ts

# 添加测试脚本到package.json
"test": "vitest",
"test:e2e": "playwright test",
"test:coverage": "vitest --coverage"
```

**阶段2: 关键路径测试** (6小时)

优先测试顺序:
```
1. 认证系统 (2小时)
   ├─ middleware.ts JWT验证
   ├─ lib/supabase/client.ts 客户端初始化
   └─ app/api/auth/* 认证API

2. 核心API (2小时)
   ├─ app/api/projects/route.ts 项目CRUD
   ├─ app/api/tasks/route.ts 任务CRUD
   └─ app/api/ai/chat/route.ts AI聊天

3. 数据库操作 (2小时)
   ├─ RLS策略测试
   ├─ 级联删除测试
   └─ 数据完整性测试
```

**示例测试**:
```typescript
// tests/auth/middleware.test.ts
import { describe, it, expect } from 'vitest'
import { middleware } from '@/middleware'

describe('Middleware - JWT Validation', () => {
  it('should reject invalid JWT format', async () => {
    const req = new Request('http://localhost/api/projects', {
      headers: { 'Authorization': 'Bearer invalid.jwt' }
    })
    const res = await middleware(req)
    expect(res.status).toBe(401)
  })

  it('should allow public paths', async () => {
    const req = new Request('http://localhost/login')
    const res = await middleware(req)
    expect(res.status).toBe(200)
  })
})
```

---

### 6. 修复React Hooks依赖项 (预计: 6小时)

**影响**: 约150个警告

**问题模式**:
```typescript
// ❌ 错误: 缺少依赖项
useEffect(() => {
  fetchData()
}, [])

// ✅ 修复: 添加依赖项
useEffect(() => {
  fetchData()
}, [fetchData])

// ✅ 最佳: 使用useCallback
const fetchData = useCallback(() => {
  // 逻辑
}, [dependencies])
```

**批量修复策略**:
1. 使用ESLint自动修复简单情况
2. 手动review复杂依赖关系
3. 添加useCallback/useMemo优化

**工具辅助**:
```bash
# 找出所有react-hooks/exhaustive-deps警告
npm run lint | grep "react-hooks/exhaustive-deps" > hooks-warnings.txt

# 逐个文件修复
```

---

### 7. 消除any类型 (预计: 10小时)

**目标**: 减少any使用至<50个

**策略**:
```typescript
// 1. 使用具体类型
- const data: any = await supabase.from('projects').select()
+ const { data }: { data: Project[] | null } = await supabase...

// 2. 使用泛型
- function fetchData(url: string): Promise<any>
+ function fetchData<T>(url: string): Promise<T>

// 3. 使用unknown + 类型守卫
- const error: any = e
+ const error: unknown = e
+ if (error instanceof Error) { ... }

// 4. 定义接口
interface APIResponse {
  data: Project[]
  error: string | null
}
```

**重点文件**:
- app/api/* (API路由)
- components/*/index.tsx (复杂组件)
- lib/ai/* (AI集成)

---

### 8. API错误处理统一 (预计: 4小时)

**问题**: 58个API端点有重复的错误处理逻辑

**解决方案**: 创建错误处理工具函数

```typescript
// lib/utils/api-error-handler.ts
export async function withAuth<T>(
  handler: (user: User) => Promise<T>
): Promise<NextResponse<T>> {
  try {
    const supabase = await createClient()
    const { data: { user }, error } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      )
    }

    const result = await handler(user)
    return NextResponse.json({ data: result })
  } catch (error) {
    console.error('API Error:', error)
    return NextResponse.json(
      { error: 'Internal Server Error' },
      { status: 500 }
    )
  }
}

// 使用示例
export async function GET(req: NextRequest) {
  return withAuth(async (user) => {
    const { data } = await supabase
      .from('projects')
      .select('*')
      .eq('created_by', user.id)
    return data
  })
}
```

**重构步骤**:
1. 创建工具函数
2. 重构5个高频API端点（验证）
3. 批量重构剩余53个端点
4. 添加单元测试

---

## 🟢 中优先级 (P2 - 1个月内完成)

### 9. 添加Prettier和代码格式化 (预计: 2小时)

```bash
# 安装
npm install -D prettier

# 配置
cat > .prettierrc << EOF
{
  "semi": false,
  "singleQuote": true,
  "tabWidth": 2,
  "trailingComma": "es5"
}
EOF

# 格式化全部代码
npx prettier --write "**/*.{ts,tsx,js,jsx,json,md}"

# 添加pre-commit hook
npm install -D husky lint-staged
npx husky install
```

---

### 10. 性能优化 - 代码分割 (预计: 6小时)

**目标**: First Load JS < 1MB

**优化策略**:
```typescript
// 1. 延迟加载重型组件
const MonacoEditor = React.lazy(() =>
  import('@monaco-editor/react')
)
const GanttChart = React.lazy(() =>
  import('gantt-task-react')
)
const Recharts = React.lazy(() =>
  import('@/components/charts')
)

// 2. 路由级代码分割
// app/(dashboard)/ai/page.tsx
export default dynamic(() =>
  import('@/components/ai/ai-page'),
  { ssr: false, loading: () => <Loading /> }
)

// 3. 按需加载Radix UI
- import * as Dialog from '@radix-ui/react-dialog'
+ import { Dialog, DialogContent } from '@radix-ui/react-dialog'
```

---

### 11. 完善文档 (预计: 8小时)

**任务分解**:
```
1. API文档 (4小时)
   - 使用Swagger/OpenAPI
   - 或者创建Postman Collection

2. 组件文档 (2小时)
   - 考虑使用Storybook
   - 或者在CLAUDE.md中补充

3. 数据库文档 (2小时)
   - 绘制ER图
   - 说明表关系
   - 查询优化建议
```

---

### 12. 数据库优化 (预计: 6小时)

**任务**:
```sql
-- 1. 添加复合索引 (2小时)
CREATE INDEX idx_tasks_project_status
  ON tasks(project_id, status);

CREATE INDEX idx_notebooks_user_category
  ON notebooks(created_by, category);

-- 2. 分析慢查询 (2小时)
EXPLAIN ANALYZE
  SELECT * FROM projects
  WHERE created_by = 'uuid'
  AND status IN ('in_progress', 'planning');

-- 3. 清理迁移文件 (2小时)
-- 移除重复和过时的迁移
-- 统一命名规范
```

---

### 13. CI/CD流程建立 (预计: 4小时)

**GitHub Actions示例**:
```yaml
# .github/workflows/ci.yml
name: CI

on: [push, pull_request]

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - uses: actions/setup-node@v3
        with:
          node-version: '20'

      - run: npm ci
      - run: npm run lint
      - run: npm run test
      - run: npm run build

      - name: Upload coverage
        uses: codecov/codecov-action@v3
```

---

## ⏰ 低优先级 (P3 - 3个月内完成)

### 14. React 19升级评估
### 15. PWA实施
### 16. 性能监控接入 (Sentry/DataDog)
### 17. 日志系统优化
### 18. 数据库读写分离

---

## 📊 进度跟踪

**完成标准**:
- [ ] P0: 100%完成 (本周)
- [ ] P1: 100%完成 (2周)
- [ ] P2: 80%完成 (1个月)
- [ ] P3: 规划完成 (3个月)

**每周检查点**:
- 周一: 回顾上周进度，规划本周任务
- 周五: 检查完成情况，记录问题

**度量指标**:
- ESLint警告: 801 → <400 (2周) → <200 (1个月) → <100 (3个月)
- TypeScript错误: 377 → 0 (2周)
- 测试覆盖率: 0% → 30% (2周) → 70% (3个月)
- Bundle大小: 1.15MB → <1MB (1个月)

---

**下一步**: 查看 `improvement-roadmap.md` 了解长期改进计划
