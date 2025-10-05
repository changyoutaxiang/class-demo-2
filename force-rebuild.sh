#!/bin/bash
# 强制Vercel重新构建脚本

echo "🔨 强制触发Vercel重新构建..."

# 添加时间戳注释到next.config.ts
echo "" >> next.config.ts
echo "// Force rebuild: $(date)" >> next.config.ts

# 提交
git add next.config.ts
git commit -m "chore: force rebuild to clear Vercel cache - $(date +%H:%M:%S)"
git push origin main

echo "✅ 已推送,Vercel将自动重新部署"
echo "📍 请在Vercel Dashboard确认部署状态"
