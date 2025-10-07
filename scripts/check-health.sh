#!/bin/bash

# 项目健康度检查脚本
# 每周五运行此脚本更新指标

echo "╔════════════════════════════════════════════════════════════╗"
echo "║          项目健康度自动检查 v1.0                           ║"
echo "╚════════════════════════════════════════════════════════════╝"
echo ""
echo "⏰ 检查时间: $(date '+%Y-%m-%d %H:%M:%S')"
echo ""

# 切换到项目目录
cd "$(dirname "$0")/.." || exit

# ============================================
# 1. TypeScript错误检查
# ============================================
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "📊 TypeScript类型检查"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

TS_OUTPUT=$(npx tsc --noEmit 2>&1)
TS_ERRORS=$(echo "$TS_OUTPUT" | grep -c "error TS" || echo "0")

echo "   当前错误数: $TS_ERRORS 个"

if [ "$TS_ERRORS" -eq 0 ]; then
    echo "   状态: ✅ 优秀 - 无类型错误"
elif [ "$TS_ERRORS" -lt 100 ]; then
    echo "   状态: 🟡 良好 - 需要继续改进"
elif [ "$TS_ERRORS" -lt 200 ]; then
    echo "   状态: 🟠 一般 - 需要重点关注"
else
    echo "   状态: 🔴 差 - 需要立即处理"
fi

echo ""

# ============================================
# 2. ESLint警告检查
# ============================================
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "⚠️  ESLint代码质量检查"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

LINT_OUTPUT=$(npm run lint 2>&1)
ESLINT_WARNINGS=$(echo "$LINT_OUTPUT" | grep -c "warning" || echo "0")
ESLINT_ERRORS=$(echo "$LINT_OUTPUT" | grep -c " error " || echo "0")

echo "   警告数: $ESLINT_WARNINGS 个"
echo "   错误数: $ESLINT_ERRORS 个"

if [ "$ESLINT_WARNINGS" -lt 100 ]; then
    echo "   状态: ✅ 优秀"
elif [ "$ESLINT_WARNINGS" -lt 400 ]; then
    echo "   状态: 🟡 良好"
elif [ "$ESLINT_WARNINGS" -lt 600 ]; then
    echo "   状态: 🟠 一般"
else
    echo "   状态: 🔴 差"
fi

echo ""

# ============================================
# 3. 安全漏洞检查
# ============================================
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "🛡️  依赖安全漏洞扫描"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

AUDIT_OUTPUT=$(npm audit --production 2>&1)

if echo "$AUDIT_OUTPUT" | grep -q "found 0 vulnerabilities"; then
    echo "   状态: ✅ 优秀 - 无安全漏洞"
    HIGH_VULNS=0
    MODERATE_VULNS=0
else
    HIGH_VULNS=$(echo "$AUDIT_OUTPUT" | grep -oP '\d+(?= high)' || echo "0")
    MODERATE_VULNS=$(echo "$AUDIT_OUTPUT" | grep -oP '\d+(?= moderate)' || echo "0")

    echo "   高危漏洞: $HIGH_VULNS 个"
    echo "   中危漏洞: $MODERATE_VULNS 个"

    if [ "$HIGH_VULNS" -gt 0 ]; then
        echo "   状态: 🔴 危险 - 存在高危漏洞"
    elif [ "$MODERATE_VULNS" -gt 0 ]; then
        echo "   状态: 🟡 警告 - 存在中危漏洞"
    else
        echo "   状态: 🟢 安全"
    fi
fi

echo ""

# ============================================
# 4. 测试覆盖率检查
# ============================================
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "🧪 测试覆盖率"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

if [ -f "package.json" ] && grep -q '"test":' package.json; then
    # 检查是否有测试命令
    if npm run test:coverage >/dev/null 2>&1; then
        COVERAGE=$(npm run test:coverage 2>&1 | grep -oP '\d+\.\d+(?=%)' | head -1)
        echo "   覆盖率: $COVERAGE%"

        if (( $(echo "$COVERAGE >= 70" | bc -l) )); then
            echo "   状态: ✅ 优秀"
        elif (( $(echo "$COVERAGE >= 50" | bc -l) )); then
            echo "   状态: 🟡 良好"
        elif (( $(echo "$COVERAGE >= 30" | bc -l) )); then
            echo "   状态: 🟠 一般"
        else
            echo "   状态: 🔴 差"
        fi
    else
        echo "   覆盖率: 0%"
        echo "   状态: ❌ 尚未建立测试"
    fi
else
    echo "   覆盖率: 0%"
    echo "   状态: ❌ 尚未建立测试"
fi

echo ""

# ============================================
# 5. Bundle大小检查
# ============================================
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "📦 Bundle大小分析"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

if [ -d ".next" ]; then
    # 查找最大的页面bundle
    LARGEST_PAGE=$(find .next/static -name "*.js" -type f -exec du -h {} + | sort -rh | head -1)
    echo "   最大页面: $LARGEST_PAGE"
else
    echo "   状态: ⚠️  需要先运行 npm run build"
fi

echo ""

# ============================================
# 6. 健康度评分计算
# ============================================
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "📈 综合健康度评分"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

# 代码质量评分 (30%)
if [ "$TS_ERRORS" -eq 0 ] && [ "$ESLINT_WARNINGS" -lt 100 ]; then
    CODE_QUALITY=30
elif [ "$TS_ERRORS" -lt 100 ] && [ "$ESLINT_WARNINGS" -lt 400 ]; then
    CODE_QUALITY=22
elif [ "$TS_ERRORS" -lt 200 ] && [ "$ESLINT_WARNINGS" -lt 600 ]; then
    CODE_QUALITY=15
else
    CODE_QUALITY=8
fi

# 安全性评分 (25%)
if [ "$HIGH_VULNS" -eq 0 ] && [ "$MODERATE_VULNS" -eq 0 ]; then
    SECURITY=25
elif [ "$HIGH_VULNS" -eq 0 ]; then
    SECURITY=20
elif [ "$HIGH_VULNS" -lt 3 ]; then
    SECURITY=12
else
    SECURITY=5
fi

# 测试覆盖率评分 (25%)
# 暂时设为0，待测试建立后更新
COVERAGE_SCORE=0

# 性能评分 (20%) - 暂时给基础分
PERFORMANCE=15

# 总分
HEALTH_SCORE=$((CODE_QUALITY + SECURITY + COVERAGE_SCORE + PERFORMANCE))

echo ""
echo "   📊 代码质量:   $CODE_QUALITY/30"
echo "   🛡️  安全性:     $SECURITY/25"
echo "   🧪 测试覆盖:   $COVERAGE_SCORE/25"
echo "   ⚡ 性能:       $PERFORMANCE/20"
echo ""
echo "   ════════════════════════════════════════"
if [ "$HEALTH_SCORE" -ge 85 ]; then
    echo "   🎉 总分: $HEALTH_SCORE/100  (优秀)"
elif [ "$HEALTH_SCORE" -ge 75 ]; then
    echo "   ✅ 总分: $HEALTH_SCORE/100  (良好)"
elif [ "$HEALTH_SCORE" -ge 60 ]; then
    echo "   🟡 总分: $HEALTH_SCORE/100  (一般)"
else
    echo "   🔴 总分: $HEALTH_SCORE/100  (需改进)"
fi
echo "   ════════════════════════════════════════"

echo ""

# ============================================
# 7. 输出可复制的Markdown更新内容
# ============================================
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "📝 复制以下内容更新 OPTIMIZATION-PROGRESS.md:"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""
echo "| 指标 | 基线 | 本周目标 | 当前值 | 进度 | 趋势 |"
echo "|-----|------|----------|--------|------|------|"
echo "| **健康度评分** | 68 | 75 | **$HEALTH_SCORE** | ... | ... |"
echo "| **TypeScript错误** | 377 | <200 | **$TS_ERRORS** | ... | ... |"
echo "| **ESLint警告** | 801 | <600 | **$ESLINT_WARNINGS** | ... | ... |"
echo "| **安全漏洞** | 1 | 0 | **$HIGH_VULNS** | ... | ... |"
echo "| **测试覆盖率** | 0% | 30% | **0%** | ... | ... |"
echo ""

# ============================================
# 8. 保存结果到日志
# ============================================
LOG_DIR="claudedocs/health-logs"
mkdir -p "$LOG_DIR"
LOG_FILE="$LOG_DIR/$(date '+%Y-%m-%d').log"

{
    echo "=== 健康检查日志 ==="
    echo "时间: $(date '+%Y-%m-%d %H:%M:%S')"
    echo "健康度: $HEALTH_SCORE/100"
    echo "TS错误: $TS_ERRORS"
    echo "ESLint警告: $ESLINT_WARNINGS"
    echo "安全漏洞: 高危$HIGH_VULNS 中危$MODERATE_VULNS"
    echo "========================"
} >> "$LOG_FILE"

echo "✅ 日志已保存到: $LOG_FILE"
echo ""
echo "🎯 下一步: 更新 claudedocs/OPTIMIZATION-PROGRESS.md 中的指标"
