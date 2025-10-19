#!/bin/bash

# ============================================
# 生成数据库迁移部署 SQL 文件
# 用途: 将所有待部署的迁移合并到单个文件，便于一次性执行
# ============================================

set -e  # 遇到错误立即退出

# 颜色定义
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# 输出文件
OUTPUT_FILE="/tmp/supabase-deploy-$(date +%Y%m%d_%H%M%S).sql"

echo -e "${GREEN}╔════════════════════════════════════════════════╗${NC}"
echo -e "${GREEN}║  生成数据库迁移部署 SQL                       ║${NC}"
echo -e "${GREEN}╚════════════════════════════════════════════════╝${NC}"
echo ""

# 迁移文件列表（按依赖顺序）
MIGRATIONS=(
  "supabase/migrations/20251018_create_vector_embeddings_table.sql"
  "supabase/migrations/20251018_embedding_jobs_table.sql"
  "supabase/migrations/20251018_embedding_coverage_rpc.sql"
  "supabase/migrations/20251018_fix_embedding_job_functions.sql"
)

# 创建输出文件
echo "-- ============================================" > "$OUTPUT_FILE"
echo "-- Supabase 数据库迁移部署脚本" >> "$OUTPUT_FILE"
echo "-- 生成时间: $(date '+%Y-%m-%d %H:%M:%S')" >> "$OUTPUT_FILE"
echo "-- 项目: 项目管理系统 - 向量队列系统" >> "$OUTPUT_FILE"
echo "-- ============================================" >> "$OUTPUT_FILE"
echo "" >> "$OUTPUT_FILE"
echo "-- 开始事务（可选：如果想要原子性部署）" >> "$OUTPUT_FILE"
echo "-- BEGIN;" >> "$OUTPUT_FILE"
echo "" >> "$OUTPUT_FILE"

# 合并所有迁移文件
for i in "${!MIGRATIONS[@]}"; do
  MIGRATION_FILE="${MIGRATIONS[$i]}"
  FILE_NUMBER=$((i + 1))

  if [ -f "$MIGRATION_FILE" ]; then
    echo -e "${GREEN}✓${NC} 步骤 $FILE_NUMBER: 添加 $(basename "$MIGRATION_FILE")"

    echo "" >> "$OUTPUT_FILE"
    echo "-- ============================================" >> "$OUTPUT_FILE"
    echo "-- 步骤 $FILE_NUMBER: $(basename "$MIGRATION_FILE")" >> "$OUTPUT_FILE"
    echo "-- ============================================" >> "$OUTPUT_FILE"
    echo "" >> "$OUTPUT_FILE"

    cat "$MIGRATION_FILE" >> "$OUTPUT_FILE"
    echo "" >> "$OUTPUT_FILE"

  else
    echo -e "${RED}✗${NC} 步骤 $FILE_NUMBER: 文件不存在 - $MIGRATION_FILE"
    exit 1
  fi
done

# 结束事务
echo "" >> "$OUTPUT_FILE"
echo "-- 提交事务（如果使用了 BEGIN）" >> "$OUTPUT_FILE"
echo "-- COMMIT;" >> "$OUTPUT_FILE"
echo "" >> "$OUTPUT_FILE"
echo "-- ============================================" >> "$OUTPUT_FILE"
echo "-- 部署完成" >> "$OUTPUT_FILE"
echo "-- ============================================" >> "$OUTPUT_FILE"

# 统计信息
LINE_COUNT=$(wc -l < "$OUTPUT_FILE")
FILE_SIZE=$(ls -lh "$OUTPUT_FILE" | awk '{print $5}')

echo ""
echo -e "${GREEN}═══════════════════════════════════════════════${NC}"
echo -e "${GREEN}✅ SQL 文件生成成功！${NC}"
echo -e "${GREEN}═══════════════════════════════════════════════${NC}"
echo ""
echo "📄 文件路径: $OUTPUT_FILE"
echo "📊 文件大小: $FILE_SIZE"
echo "📏 总行数: $LINE_COUNT"
echo ""
echo -e "${YELLOW}🚀 下一步操作:${NC}"
echo ""
echo "方法 1: Supabase Dashboard"
echo "  1. 打开: https://supabase.com/dashboard/project/zdgszsstnijidrcmnoqj/sql/new"
echo "  2. 复制文件内容到 SQL Editor"
echo "  3. 点击 Run 执行"
echo ""
echo "方法 2: 命令行查看"
echo "  cat $OUTPUT_FILE"
echo ""
echo "方法 3: 复制到剪贴板 (macOS)"
echo "  pbcopy < $OUTPUT_FILE"
echo ""
echo -e "${YELLOW}⚠️  注意事项:${NC}"
echo "  - 执行前请确保有数据库备份"
echo "  - 建议在测试环境先验证"
echo "  - 如需事务保护，取消注释 BEGIN/COMMIT"
echo ""
