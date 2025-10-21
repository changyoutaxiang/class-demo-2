#!/bin/bash

# ============================================
# 用户关系系统迁移验证测试脚本
# ============================================
#
# 用途：自动执行迁移验证测试并生成报告
# 执行时间：预计 2-3 分钟
#
# 使用方法：
#   ./scripts/run-migration-tests.sh
#
# 环境变量（可选）：
#   TEST_USER_EMAIL     - 测试用户邮箱（默认: test@example.com）
#   TEST_USER_PASSWORD  - 测试用户密码（默认: test123456）
#   BASE_URL            - 应用URL（默认: http://localhost:3000）
# ============================================

set -e  # 遇到错误立即退出

# 颜色输出
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# 打印带颜色的信息
print_info() {
    echo -e "${BLUE}ℹ️  $1${NC}"
}

print_success() {
    echo -e "${GREEN}✅ $1${NC}"
}

print_warning() {
    echo -e "${YELLOW}⚠️  $1${NC}"
}

print_error() {
    echo -e "${RED}❌ $1${NC}"
}

print_header() {
    echo ""
    echo -e "${BLUE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
    echo -e "${BLUE}$1${NC}"
    echo -e "${BLUE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
    echo ""
}

# ============================================
# 1. 环境检查
# ============================================
print_header "1️⃣  环境检查"

# 检查 Node.js
if ! command -v node &> /dev/null; then
    print_error "Node.js 未安装"
    exit 1
fi
print_success "Node.js: $(node -v)"

# 检查 npm
if ! command -v npm &> /dev/null; then
    print_error "npm 未安装"
    exit 1
fi
print_success "npm: $(npm -v)"

# 检查项目根目录
if [ ! -f "package.json" ]; then
    print_error "请在项目根目录执行此脚本"
    exit 1
fi
print_success "当前目录: $(pwd)"

# ============================================
# 2. 检查 Playwright 安装
# ============================================
print_header "2️⃣  检查 Playwright"

if ! npm list @playwright/test &> /dev/null; then
    print_warning "Playwright 未安装，正在安装..."
    npm install -D @playwright/test
    print_success "Playwright 安装完成"
else
    print_success "Playwright 已安装"
fi

# 检查浏览器
if ! npx playwright --version &> /dev/null; then
    print_warning "Playwright 浏览器未安装，正在安装..."
    npx playwright install chromium
    print_success "浏览器安装完成"
else
    print_success "浏览器已安装"
fi

# ============================================
# 3. 检查开发服务器
# ============================================
print_header "3️⃣  检查开发服务器"

BASE_URL=${BASE_URL:-"http://localhost:3000"}

if curl -s --head --request GET "$BASE_URL" | grep "200\|302" > /dev/null; then
    print_success "开发服务器正在运行: $BASE_URL"
else
    print_warning "开发服务器未运行"
    print_info "正在启动开发服务器..."

    # 后台启动开发服务器
    npm run dev > /dev/null 2>&1 &
    DEV_SERVER_PID=$!

    # 等待服务器启动
    print_info "等待服务器启动..."
    for i in {1..30}; do
        if curl -s --head --request GET "$BASE_URL" | grep "200\|302" > /dev/null; then
            print_success "开发服务器启动成功"
            break
        fi
        sleep 1
        echo -n "."
    done
    echo ""

    # 保存 PID 以便后续清理
    echo $DEV_SERVER_PID > .dev-server.pid
fi

# ============================================
# 4. 创建测试目录
# ============================================
print_header "4️⃣  准备测试环境"

mkdir -p tests/reports/screenshots
print_success "测试目录创建完成"

# 设置环境变量
export TEST_USER_EMAIL=${TEST_USER_EMAIL:-"test@example.com"}
export TEST_USER_PASSWORD=${TEST_USER_PASSWORD:-"test123456"}
export NEXT_PUBLIC_APP_URL=$BASE_URL

print_info "测试用户: $TEST_USER_EMAIL"
print_info "测试URL: $BASE_URL"

# ============================================
# 5. 执行测试
# ============================================
print_header "5️⃣  执行测试"

# 记录开始时间
START_TIME=$(date +%s)

# 执行 Playwright 测试
print_info "开始执行测试用例..."
echo ""

if npx playwright test tests/e2e/migration-validation.spec.ts --reporter=list; then
    TEST_RESULT="PASS"
    print_success "所有测试用例执行完成"
else
    TEST_RESULT="FAIL"
    print_error "部分测试用例失败"
fi

# 记录结束时间
END_TIME=$(date +%s)
DURATION=$((END_TIME - START_TIME))

echo ""
print_info "测试耗时: ${DURATION} 秒"

# ============================================
# 6. 生成测试报告
# ============================================
print_header "6️⃣  生成测试报告"

REPORT_FILE="tests/reports/test-report-$(date +%Y%m%d-%H%M%S).md"
TEMPLATE_FILE="tests/reports/test-report-template.md"

if [ -f "$TEMPLATE_FILE" ]; then
    cp "$TEMPLATE_FILE" "$REPORT_FILE"

    # 替换模板中的占位符（跨平台兼容）
    if [[ "$OSTYPE" == "darwin"* ]]; then
        # macOS
        sed -i '' "s/YYYY-MM-DD/$(date +%Y-%m-%d)/g" "$REPORT_FILE"
        sed -i '' "s/HH:mm:ss/$(date +%H:%M:%S)/g" "$REPORT_FILE"
        sed -i '' "s/\[实际耗时\]/${DURATION}/g" "$REPORT_FILE"
    else
        # Linux
        sed -i "s/YYYY-MM-DD/$(date +%Y-%m-%d)/g" "$REPORT_FILE"
        sed -i "s/HH:mm:ss/$(date +%H:%M:%S)/g" "$REPORT_FILE"
        sed -i "s/\[实际耗时\]/${DURATION}/g" "$REPORT_FILE"
    fi

    print_success "测试报告已生成: $REPORT_FILE"
else
    print_warning "模板未找到，生成简化报告"
    echo "# 测试报告 - $(date +%Y-%m-%d)" > "$REPORT_FILE"
    echo "" >> "$REPORT_FILE"
    echo "## 测试结果" >> "$REPORT_FILE"
    echo "- 测试结果: $TEST_RESULT" >> "$REPORT_FILE"
    echo "- 测试耗时: ${DURATION}秒" >> "$REPORT_FILE"
    echo "- 执行时间: $(date +%Y-%m-%d\ %H:%M:%S)" >> "$REPORT_FILE"
    print_success "简化报告已生成: $REPORT_FILE"
fi

# ============================================
# 7. 清理
# ============================================
print_header "7️⃣  清理环境"

# 如果是脚本启动的开发服务器，询问是否关闭
if [ -f ".dev-server.pid" ]; then
    DEV_SERVER_PID=$(cat .dev-server.pid)

    read -p "是否关闭开发服务器? (y/N): " -n 1 -r
    echo
    if [[ $REPLY =~ ^[Yy]$ ]]; then
        kill $DEV_SERVER_PID
        rm .dev-server.pid
        print_success "开发服务器已关闭"
    else
        print_info "开发服务器继续运行 (PID: $DEV_SERVER_PID)"
    fi
fi

# ============================================
# 8. 测试总结
# ============================================
print_header "🎉 测试完成"

echo ""
echo "测试结果: $TEST_RESULT"
echo "测试耗时: ${DURATION} 秒"
echo ""
echo "📊 测试报告: $REPORT_FILE"
echo "📸 测试截图: tests/reports/screenshots/"
echo ""

if [ "$TEST_RESULT" = "PASS" ]; then
    print_success "所有测试通过！迁移验证成功 ✅"
    exit 0
else
    print_error "部分测试失败，请检查测试报告 ❌"
    exit 1
fi
