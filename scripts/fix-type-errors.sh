#!/bin/bash

# 批量修复 TypeScript unknown 类型错误的脚本

PROJECT_ROOT="/Users/wangdong/Desktop/项目管理 new/project-manager"
cd "$PROJECT_ROOT"

echo "🔧 开始修复 TypeScript 类型错误..."

# 1. 在所有 API 路由文件中添加 type-guards 导入
echo "📦 步骤 1: 添加 type-guards 导入到 API 文件..."

find app/api -name "*.ts" -type f | while read file; do
  # 检查文件是否已有 type-guards 导入
  if ! grep -q "from '@/lib/utils/type-guards'" "$file"; then
    # 检查文件是否有 catch (error) 或 catch (xxx)
    if grep -q "catch (" "$file"; then
      # 在第一行后插入导入语句
      sed -i '' '1a\
import { getErrorMessage, isError, isProject, isStatsObject, hasProperty } from '\''@/lib/utils/type-guards'\''
' "$file"
      echo "  ✓ $file"
    fi
  fi
done

echo "✅ type-guards 导入完成"

# 2. 替换 error.message 为 getErrorMessage(error)
echo "📝 步骤 2: 替换错误处理模式..."

find app/api -name "*.ts" -type f -exec sed -i '' \
  -e 's/console\.error([^,)]*error[^,)]*\.message)/console.error(getErrorMessage(error))/g' \
  -e 's/error: error\.message/error: getErrorMessage(error)/g' \
  {} \;

echo "✅ 错误处理模式替换完成"

echo "🎉 类型错误修复脚本执行完成！"
echo "💡 请运行 'npm run build' 验证修复结果"
