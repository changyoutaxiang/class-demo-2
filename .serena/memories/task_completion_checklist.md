# 任务完成检查清单

## 代码完成后必须执行

### 1. 类型检查 ✅
```bash
# 检查 TypeScript 错误
npx tsc --noEmit

# 目标: 0 个错误
```

### 2. 代码检查 ✅
```bash
# 运行 ESLint
npm run lint

# 自动修复 (如果可能)
npm run lint -- --fix
```

### 3. 构建验证 ✅
```bash
# 完整构建测试
npm run build

# 目标: 构建成功,无错误
```

### 4. 开发服务器测试 ✅
```bash
# 启动开发服务器
npm run dev

# 手动测试修改的功能
# 检查浏览器控制台无错误
```

### 5. 代码审查 (Code Review) ✅
- 使用 code-reviewer 子代理审查代码
- 检查是否遵循项目约定
- 验证类型安全
- 确认无 `as any` 滥用

### 6. Git 提交检查 ✅
```bash
# 查看更改
git diff

# 确认只提交相关文件
git status

# 有意义的提交信息
git commit -m "feat: 添加 XXX 功能"
# 或
git commit -m "fix: 修复 XXX 问题"
# 或
git commit -m "refactor: 重构 XXX 模块"
```

## 特定场景检查

### API 路由修改
- ✅ 验证认证逻辑
- ✅ 测试错误处理
- ✅ 确认类型安全
- ✅ 验证 RLS 策略生效

### 组件修改
- ✅ 测试响应式布局
- ✅ 验证深色主题兼容
- ✅ 检查可访问性 (a11y)
- ✅ 测试边缘情况

### 数据库 schema 修改
- ✅ 创建迁移文件
- ✅ 更新类型定义
- ✅ 测试级联删除
- ✅ 验证 RLS 策略

### AI 功能修改
- ✅ 测试 API 调用
- ✅ 验证错误重试逻辑
- ✅ 检查成本估算
- ✅ 测试响应解析

## 文档更新

### 重大修改需要更新
- [ ] CLAUDE.md (如果架构/约定改变)
- [ ] README.md (如果使用方式改变)
- [ ] claudedocs/ 下的相关文档
- [ ] 代码注释 (复杂逻辑)