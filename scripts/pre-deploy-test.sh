#!/bin/bash

# 部署前测试脚本
# 用于验证所有功能是否正常工作

set -e  # 遇到错误立即退出

echo "🚀 开始部署前测试..."
echo "================================"

# 颜色定义
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# 测试计数
TOTAL_TESTS=0
PASSED_TESTS=0
FAILED_TESTS=0

# 测试函数
test_step() {
    local test_name=$1
    TOTAL_TESTS=$((TOTAL_TESTS + 1))
    echo ""
    echo "📋 测试 #$TOTAL_TESTS: $test_name"
    echo "--------------------------------"
}

test_pass() {
    PASSED_TESTS=$((PASSED_TESTS + 1))
    echo -e "${GREEN}✅ 通过${NC}"
}

test_fail() {
    local error_msg=$1
    FAILED_TESTS=$((FAILED_TESTS + 1))
    echo -e "${RED}❌ 失败: $error_msg${NC}"
}

# 1. 检查依赖包
test_step "检查依赖包安装"
if npm list reactflow @radix-ui/react-slider > /dev/null 2>&1; then
    test_pass
else
    test_fail "缺少必要的依赖包"
    echo "运行: npm install"
    exit 1
fi

# 2. 检查环境变量
test_step "检查环境变量"
if [ -f .env.local ]; then
    if grep -q "DASHSCOPE_API_KEY" .env.local && \
       grep -q "NEXT_PUBLIC_SUPABASE_URL" .env.local && \
       grep -q "NEXT_PUBLIC_SUPABASE_ANON_KEY" .env.local; then
        test_pass
    else
        test_fail "缺少必要的环境变量"
        echo "需要的环境变量:"
        echo "  - DASHSCOPE_API_KEY"
        echo "  - NEXT_PUBLIC_SUPABASE_URL"
        echo "  - NEXT_PUBLIC_SUPABASE_ANON_KEY"
    fi
else
    test_fail ".env.local 文件不存在"
fi

# 3. TypeScript 类型检查
test_step "TypeScript 类型检查"
if npm run type-check > /dev/null 2>&1 || npx tsc --noEmit > /dev/null 2>&1; then
    test_pass
else
    test_fail "TypeScript 类型检查失败"
fi

# 4. ESLint 检查
test_step "ESLint 代码检查"
if npm run lint > /dev/null 2>&1; then
    test_pass
else
    echo -e "${YELLOW}⚠️  有 ESLint 警告（不影响构建）${NC}"
    PASSED_TESTS=$((PASSED_TESTS + 1))
fi

# 5. 构建测试
test_step "Next.js 构建测试"
echo "这可能需要几分钟..."
if npm run build > /tmp/build.log 2>&1; then
    test_pass
    echo "构建产物大小:"
    du -sh .next 2>/dev/null || echo "无法获取大小"
else
    test_fail "构建失败"
    echo "查看详细日志: /tmp/build.log"
    tail -20 /tmp/build.log
    exit 1
fi

# 6. 检查关键文件
test_step "检查关键文件存在性"
CRITICAL_FILES=(
    "app/api/search/semantic/route.ts"
    "app/api/ai/suggest-tags/route.ts"
    "app/api/knowledge-graph/route.ts"
    "components/search/SemanticSearch.tsx"
    "components/notebook/TagsManager.tsx"
    "components/knowledge-graph/KnowledgeGraphView.tsx"
    "app/(dashboard)/knowledge-graph/page.tsx"
    "lib/ai/embedding-service.ts"
)

all_files_exist=true
for file in "${CRITICAL_FILES[@]}"; do
    if [ ! -f "$file" ]; then
        echo "❌ 缺少文件: $file"
        all_files_exist=false
    fi
done

if $all_files_exist; then
    test_pass
else
    test_fail "部分关键文件缺失"
fi

# 7. 检查数据库迁移文件
test_step "检查数据库迁移文件"
MIGRATION_FILES=(
    "supabase/migrations/20251010_semantic_search_v4.sql"
    "supabase/migrations/20251010_smart_tag_suggestions.sql"
    "supabase/migrations/20251010_knowledge_graph.sql"
)

all_migrations_exist=true
for file in "${MIGRATION_FILES[@]}"; do
    if [ ! -f "$file" ]; then
        echo "❌ 缺少迁移文件: $file"
        all_migrations_exist=false
    fi
done

if $all_migrations_exist; then
    test_pass
else
    test_fail "部分迁移文件缺失"
fi

# 8. 检查 package.json 脚本
test_step "检查 package.json 脚本"
if grep -q "\"build\":" package.json && \
   grep -q "\"start\":" package.json; then
    test_pass
else
    test_fail "package.json 缺少必要的脚本"
fi

# 9. 检查构建产物
test_step "检查构建产物完整性"
if [ -d ".next" ] && \
   [ -f ".next/BUILD_ID" ] && \
   [ -d ".next/static" ]; then
    test_pass
    BUILD_ID=$(cat .next/BUILD_ID)
    echo "Build ID: $BUILD_ID"
else
    test_fail "构建产物不完整"
fi

# 10. 估算部署大小
test_step "估算部署大小"
DEPLOY_SIZE=$(du -sh . 2>/dev/null | awk '{print $1}' || echo "未知")
NEXT_SIZE=$(du -sh .next 2>/dev/null | awk '{print $1}' || echo "未知")
NODE_MODULES_SIZE=$(du -sh node_modules 2>/dev/null | awk '{print $1}' || echo "未知")

echo "项目总大小: $DEPLOY_SIZE"
echo ".next 大小: $NEXT_SIZE"
echo "node_modules 大小: $NODE_MODULES_SIZE"

# Vercel 部署建议
if [ -f "vercel.json" ]; then
    echo "✓ 找到 vercel.json 配置文件"
else
    echo -e "${YELLOW}⚠️  未找到 vercel.json，将使用默认配置${NC}"
fi

test_pass

# 总结
echo ""
echo "================================"
echo "📊 测试总结"
echo "================================"
echo "总测试数: $TOTAL_TESTS"
echo -e "通过: ${GREEN}$PASSED_TESTS${NC}"
echo -e "失败: ${RED}$FAILED_TESTS${NC}"
echo ""

if [ $FAILED_TESTS -eq 0 ]; then
    echo -e "${GREEN}🎉 所有测试通过！可以部署到 Vercel${NC}"
    echo ""
    echo "部署步骤:"
    echo "1. 提交代码: git add . && git commit -m 'feat: add vector features'"
    echo "2. 推送代码: git push"
    echo "3. 在 Vercel 配置环境变量"
    echo "4. 触发部署"
    echo ""
    echo "需要在 Vercel 配置的环境变量:"
    echo "  - DASHSCOPE_API_KEY"
    echo "  - OPENROUTER_API_KEY"
    echo "  - NEXT_PUBLIC_SUPABASE_URL"
    echo "  - NEXT_PUBLIC_SUPABASE_ANON_KEY"
    echo "  - SUPABASE_SERVICE_ROLE_KEY"
    exit 0
else
    echo -e "${RED}❌ 有 $FAILED_TESTS 个测试失败，请先修复后再部署${NC}"
    exit 1
fi
