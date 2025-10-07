# 建议命令

## 开发命令

### 启动开发
```bash
npm run dev              # 启动开发服务器 (端口 3000)
npm run build            # 生产构建
npm start                # 启动生产服务器
npm run lint             # 代码检查
```

### 数据库相关
```bash
# 生成 TypeScript 类型
npx supabase gen types typescript --project-id zdgszsstnijidrcmnoqj > lib/supabase/database.types.ts

# 设置存储桶
npm run setup-storage
```

### 测试和工具
```bash
npm run test:ai-api      # 测试 AI 对话 API
npm run create-test-user # 在数据库中创建测试用户
```

### TypeScript 类型检查
```bash
# 总错误数统计
npx tsc --noEmit 2>&1 | grep -c "error TS"

# 非测试文件错误
npx tsc --noEmit 2>&1 | grep -v "__tests__" | grep -c "error TS"

# 完整类型检查
npx tsc --noEmit
```

## 代码质量命令

### 查找问题
```bash
# 查找 as any 使用
grep -r " as any" --include="*.ts" --include="*.tsx" app/ components/ lib/

# 统计 as any 使用次数
grep -r " as any" --include="*.ts" --include="*.tsx" app/ components/ lib/ | wc -l

# 统计包含 as any 的文件数
grep -r " as any" --include="*.ts" --include="*.tsx" app/ components/ lib/ | cut -d':' -f1 | sort -u | wc -l
```

### Git 工作流
```bash
git status              # 检查状态
git branch              # 查看分支
git checkout -b feature/name  # 创建功能分支
git diff                # 查看更改
git add .               # 暂存所有更改
git commit -m "message" # 提交
```

## macOS 特定命令

### 文件操作
```bash
ls -la                  # 列出文件 (包括隐藏文件)
find . -name "*.ts"     # 查找文件
grep -r "pattern" .     # 递归搜索
open .                  # 在 Finder 中打开当前目录
```

### 进程管理
```bash
lsof -ti:3000           # 查找占用端口 3000 的进程
kill -9 $(lsof -ti:3000) # 杀死占用端口 3000 的进程
```

## 环境变量
确保 `.env.local` 包含:
```bash
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
OPENROUTER_API_KEY=
OPENROUTER_MODEL_PRIMARY=deepseek/deepseek-chat-v3.1
OPENROUTER_MODEL_BACKUP=anthropic/claude-sonnet-4
```