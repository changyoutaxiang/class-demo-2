# 测试文档

本目录包含用户关系系统迁移验证测试的相关文件。

---

## 📁 目录结构

```
tests/
├── e2e/                              # E2E测试脚本
│   └── migration-validation.spec.ts # 迁移验证测试套件
├── reports/                          # 测试报告和截图
│   ├── screenshots/                  # 测试截图目录
│   ├── test-report-template.md      # 测试报告模板
│   └── test-report-YYYYMMDD.md      # 生成的测试报告
└── README.md                         # 本文档
```

---

## ⚠️ 前置条件

在执行测试前，请确保：

- ✅ **数据库迁移已完成**
  - 运行所有 `supabase/migrations/*.sql` 脚本
  - 特别是阶段0-3的迁移脚本已执行
  - 验证 `projects.owner`, `tasks.owner` 字段已删除

- ✅ **测试用户已创建**
  - 邮箱: `test@example.com`（或通过环境变量自定义）
  - 密码: `test123456`（或通过环境变量自定义）
  - 用户在 `auth.users` 表中存在有效记录

- ✅ **开发环境正常**
  - Node.js >= 18.0.0
  - npm >= 9.0.0
  - Supabase 连接正常

- ✅ **环境变量已配置**
  - `.env.local` 文件存在
  - `NEXT_PUBLIC_SUPABASE_URL` 已设置
  - `NEXT_PUBLIC_SUPABASE_ANON_KEY` 已设置

---

## 🚀 快速开始

### 方式一：使用测试脚本（推荐）

```bash
# 1. 确保开发服务器正在运行
npm run dev

# 2. 执行测试脚本（自动安装依赖、执行测试、生成报告）
./scripts/run-migration-tests.sh
```

### 方式二：手动执行

```bash
# 1. 安装 Playwright（首次执行）
npm install -D @playwright/test
npx playwright install chromium

# 2. 启动开发服务器
npm run dev

# 3. 执行测试
npx playwright test tests/e2e/migration-validation.spec.ts

# 4. 查看测试结果
npx playwright show-report
```

---

## 🧪 测试用例说明

### 测试套件：用户关系系统迁移验证

| 测试ID | 测试名称 | 测试目标 | 预计耗时 |
|--------|---------|---------|---------|
| 01 | 工作台页面加载 | 验证迁移后工作台正常显示 | 5秒 |
| 02 | 创建项目并验证负责人显示 | 验证项目负责人通过 project_members 显示 | 10秒 |
| 03 | 查看项目成员列表 | 验证成员管理和 owner 角色显示 | 8秒 |
| 04 | 创建任务并分配负责人 | 验证 assigned_to (UUID) 字段工作正常 | 12秒 |
| 05 | 编辑任务并修改负责人 | 验证负责人修改功能 | 10秒 |
| 06 | 验证看板页面任务卡片显示 | 验证任务卡片负责人信息显示 | 8秒 |
| 07 | 验证数据一致性（API响应） | 验证API返回数据结构符合迁移后schema | 10秒 |

**总计**：7个测试用例，预计总耗时约 **2-3分钟**（取决于网络和服务器性能）

**注意**：首次运行时需要安装 Playwright 浏览器，额外耗时约1-2分钟。

---

## ⚙️ 配置说明

### 环境变量

测试脚本支持以下环境变量配置：

```bash
# 测试用户凭据
export TEST_USER_EMAIL="your-test-user@example.com"
export TEST_USER_PASSWORD="your-password"

# 应用URL
export NEXT_PUBLIC_APP_URL="http://localhost:3000"
```

### Playwright 配置

如需自定义 Playwright 配置，创建 `playwright.config.ts`:

```typescript
import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: 1,
  reporter: [
    ['list'],
    ['html', { outputFolder: 'tests/reports/playwright-report' }]
  ],
  use: {
    baseURL: process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: {
    command: 'npm run dev',
    url: 'http://localhost:3000',
    reuseExistingServer: !process.env.CI,
  },
})
```

---

## 📊 测试报告

### 报告生成

测试脚本会自动生成测试报告：

```bash
tests/reports/test-report-YYYYMMDD-HHMMSS.md
```

### 报告内容

测试报告包含以下内容：

1. **测试元信息**
   - 测试日期、执行人、环境、版本
   - 测试耗时、工具版本

2. **执行摘要**
   - 测试用例总数、通过/失败数量
   - 通过率、阻塞性问题统计

3. **详细测试结果**
   - 每个测试用例的执行步骤
   - 验证点的通过/失败状态
   - 测试截图路径
   - 发现的问题描述

4. **发现的问题汇总**
   - 阻塞性问题 (Critical)
   - 非阻塞性问题 (Warning)
   - 建议改进 (Suggestion)

5. **性能数据**
   - 页面加载时间
   - API 响应时间

6. **迁移验证结论**
   - 核心功能验证结果
   - 迁移质量评估
   - 后续行动建议

### 查看报告

```bash
# 查看最新的测试报告
cat tests/reports/test-report-*.md | tail -n +1

# 查看测试截图
open tests/reports/screenshots/
```

---

## 🔍 测试截图

测试执行过程中会自动截图，截图保存在：

```
tests/reports/screenshots/
├── 01-workspace-loaded.png
├── 02-project-created.png
├── 03-project-members.png
├── 04-task-created.png
├── 05-task-edited.png
└── 06-kanban-board.png
```

---

## 🐛 故障排查

### 问题 1: 测试失败 - 元素未找到

**原因**: 页面DOM结构与测试脚本中的选择器不匹配

**解决方案**:
1. 检查页面是否正常加载
2. 更新测试脚本中的选择器
3. 查看测试截图确认页面状态

### 问题 2: Playwright 浏览器未安装

**错误信息**: `Executable doesn't exist`

**解决方案**:
```bash
npx playwright install chromium
```

### 问题 3: 开发服务器未运行

**错误信息**: `connect ECONNREFUSED`

**解决方案**:
```bash
# 先启动开发服务器
npm run dev

# 再执行测试
./scripts/run-migration-tests.sh
```

### 问题 4: 测试超时

**原因**: 页面加载缓慢或网络问题

**解决方案**:
1. 增加 Playwright 配置中的 timeout 值
2. 检查网络连接
3. 优化页面加载性能

---

## 📝 测试最佳实践

### 1. 测试前准备

- ✅ 确保数据库迁移已完成
- ✅ 确保开发服务器正常运行
- ✅ 创建测试用户账号
- ✅ 清理测试数据（避免干扰）

### 2. 测试执行

- ✅ 使用专用测试账号
- ✅ 记录测试时间和环境
- ✅ 保存测试截图和日志
- ✅ 填写完整的测试报告

### 3. 测试后处理

- ✅ 清理测试数据
- ✅ 归档测试报告
- ✅ 记录发现的问题
- ✅ 提交问题修复

---

## 🔄 持续集成

### GitHub Actions 配置示例

```yaml
# .github/workflows/e2e-tests.yml
name: E2E Tests

on:
  push:
    branches: [ main, develop ]
  pull_request:
    branches: [ main ]

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - uses: actions/setup-node@v3
        with:
          node-version: '20'

      - name: Install dependencies
        run: npm ci

      - name: Install Playwright
        run: npx playwright install --with-deps chromium

      - name: Run E2E tests
        run: npx playwright test tests/e2e/migration-validation.spec.ts
        env:
          TEST_USER_EMAIL: ${{ secrets.TEST_USER_EMAIL }}
          TEST_USER_PASSWORD: ${{ secrets.TEST_USER_PASSWORD }}

      - name: Upload test results
        if: always()
        uses: actions/upload-artifact@v3
        with:
          name: playwright-report
          path: playwright-report/
```

---

## 📚 相关文档

- [Playwright 官方文档](https://playwright.dev/)
- [用户关系系统架构梳理](../docs/用户关系系统架构梳理.md)
- [阶段三迁移完成总结](../docs/阶段三迁移完成总结.md)
- [项目 CLAUDE.md](../CLAUDE.md)

---

## 🤝 贡献指南

如需添加新的测试用例：

1. 在 `tests/e2e/` 目录下创建新的 `.spec.ts` 文件
2. 遵循现有测试的命名和结构规范
3. 添加必要的测试描述和注释
4. 更新本 README 文档
5. 提交 PR 并附上测试报告

---

## 📞 联系方式

如有问题或建议，请：
- 提交 GitHub Issue
- 联系项目维护者

---

**最后更新**: 2025-10-21
**维护者**: Claude Code
**测试版本**: v1.0
