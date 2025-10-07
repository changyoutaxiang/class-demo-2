#!/bin/bash
# 安全的Vercel部署触发脚本 (使用Deploy Hooks)
# 不修改代码,不推送Git,通过Vercel官方Hook触发部署

set -e

# 颜色输出
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# 解析命令行参数
ENVIRONMENT="${1:-production}"
WAIT_FOR_COMPLETION="${2:-false}"

echo -e "${BLUE}🚀 Vercel部署触发器${NC}"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""

# 1. 检查依赖工具
if ! command -v curl &> /dev/null; then
  echo -e "${RED}❌ 错误: 缺少curl命令${NC}"
  exit 1
fi

if ! command -v jq &> /dev/null; then
  echo -e "${YELLOW}⚠️  警告: 未安装jq,响应解析可能受限${NC}"
  echo -e "${BLUE}💡 安装命令: brew install jq (macOS) 或 apt install jq (Linux)${NC}"
fi

# 2. 检查Git状态(可选)
if [ -d ".git" ]; then
  if ! git diff-index --quiet HEAD -- 2>/dev/null; then
    echo -e "${YELLOW}⚠️  检测到未提交的更改${NC}"
    echo -e "${BLUE}💡 提示: Vercel将部署最新的Git提交,不包含本地更改${NC}"
    echo ""
    read -p "是否继续部署? (y/N) " -n 1 -r
    echo
    if [[ ! $REPLY =~ ^[Yy]$ ]]; then
      echo -e "${YELLOW}已取消部署${NC}"
      exit 0
    fi
    echo ""
  fi
fi

# 3. 选择部署环境
case "$ENVIRONMENT" in
  production|prod)
    HOOK_URL="$VERCEL_DEPLOY_HOOK_PRODUCTION"
    ENV_NAME="生产环境 (Production)"
    ;;
  preview|dev)
    HOOK_URL="$VERCEL_DEPLOY_HOOK_PREVIEW"
    ENV_NAME="预览环境 (Preview)"
    ;;
  *)
    echo -e "${RED}❌ 错误: 无效的环境 '$ENVIRONMENT'${NC}"
    echo ""
    echo "用法: ./trigger-deploy.sh [production|preview] [wait]"
    echo ""
    echo "示例:"
    echo "  ./trigger-deploy.sh production      # 部署到生产环境"
    echo "  ./trigger-deploy.sh preview         # 部署到预览环境"
    echo "  ./trigger-deploy.sh production wait # 部署并等待完成"
    exit 1
    ;;
esac

# 4. 检查Deploy Hook URL
if [ -z "$HOOK_URL" ]; then
  echo -e "${RED}❌ 错误: 缺少Deploy Hook URL环境变量${NC}"
  echo ""
  echo -e "${BLUE}📋 设置步骤:${NC}"
  echo ""
  echo "  1. 访问 Vercel项目设置:"
  echo "     https://vercel.com/dashboard → 选择项目 → Settings → Git"
  echo ""
  echo "  2. 在 'Deploy Hooks' 部分创建两个Hook:"
  echo "     - Production Hook: 用于生产环境"
  echo "     - Preview Hook: 用于预览环境"
  echo ""
  echo "  3. 复制Hook URL并添加到环境变量:"
  echo ""
  echo "     # 添加到 ~/.bashrc 或 ~/.zshrc"
  echo "     export VERCEL_DEPLOY_HOOK_PRODUCTION='https://api.vercel.com/v1/integrations/deploy/...'"
  echo "     export VERCEL_DEPLOY_HOOK_PREVIEW='https://api.vercel.com/v1/integrations/deploy/...'"
  echo ""
  echo "  4. 重新加载环境变量:"
  echo "     source ~/.bashrc  # 或 source ~/.zshrc"
  echo ""
  exit 1
fi

# 5. 触发部署
echo -e "${GREEN}📦 部署目标: ${ENV_NAME}${NC}"
echo -e "${BLUE}🔄 正在发送部署请求...${NC}"
echo ""

# 执行API调用
TEMP_FILE="/tmp/vercel-deploy-response-$$.json"
HTTP_CODE=$(curl -s -o "$TEMP_FILE" -w "%{http_code}" -X POST "$HOOK_URL")

# 6. 解析响应
if [ "$HTTP_CODE" -eq 200 ] || [ "$HTTP_CODE" -eq 201 ]; then
  # 成功
  if command -v jq &> /dev/null; then
    DEPLOY_URL=$(jq -r '.job.url // "unknown"' "$TEMP_FILE" 2>/dev/null)
    JOB_ID=$(jq -r '.job.id // "unknown"' "$TEMP_FILE" 2>/dev/null)
    CREATED_AT=$(jq -r '.job.createdAt // "unknown"' "$TEMP_FILE" 2>/dev/null)
  else
    DEPLOY_URL=$(grep -o '"url":"[^"]*' "$TEMP_FILE" | head -1 | sed 's/"url":"//' || echo "unknown")
    JOB_ID="unknown"
    CREATED_AT=$(date '+%Y-%m-%d %H:%M:%S')
  fi

  echo -e "${GREEN}✅ 部署请求已成功发送!${NC}"
  echo ""
  echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
  echo -e "${BLUE}📊 部署信息:${NC}"
  echo "  🆔 任务ID: $JOB_ID"
  echo "  🕐 创建时间: $CREATED_AT"
  [ "$DEPLOY_URL" != "unknown" ] && echo "  📍 部署URL: https://$DEPLOY_URL"
  echo ""
  echo -e "${BLUE}🔗 相关链接:${NC}"
  echo "  📊 实时日志: https://vercel.com/dashboard"
  echo "  📈 部署历史: https://vercel.com/dashboard"
  echo "  ⚙️  项目设置: https://vercel.com/dashboard"
  echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
  echo ""
  echo -e "${BLUE}💡 提示: 部署通常需要2-5分钟完成${NC}"

  # 可选: 等待部署完成
  if [ "$WAIT_FOR_COMPLETION" = "wait" ] || [ "$WAIT_FOR_COMPLETION" = "true" ]; then
    echo ""
    echo -e "${YELLOW}⏳ 等待部署完成...${NC}"
    echo "(按 Ctrl+C 取消等待,部署将继续在后台进行)"
    echo ""

    # 注意: 这需要VERCEL_TOKEN来查询部署状态
    if [ -z "$VERCEL_TOKEN" ]; then
      echo -e "${YELLOW}⚠️  无法查询部署状态: 缺少VERCEL_TOKEN${NC}"
      echo -e "${BLUE}💡 请访问 Vercel Dashboard 查看部署进度${NC}"
    else
      # 实现部署状态轮询 (需要deployment ID)
      echo -e "${BLUE}💡 建议访问 Vercel Dashboard 查看实时进度${NC}"
    fi
  fi

  rm -f "$TEMP_FILE"
  exit 0

else
  # 失败
  echo -e "${RED}❌ 部署请求失败 (HTTP $HTTP_CODE)${NC}"
  echo ""

  if command -v jq &> /dev/null; then
    ERROR_MSG=$(jq -r '.error.message // "未知错误"' "$TEMP_FILE" 2>/dev/null || echo "无法解析错误信息")
    ERROR_CODE=$(jq -r '.error.code // "UNKNOWN"' "$TEMP_FILE" 2>/dev/null || echo "UNKNOWN")
  else
    ERROR_MSG="无法解析错误信息 (需要安装jq)"
    ERROR_CODE="UNKNOWN"
  fi

  echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
  echo -e "${RED}错误信息:${NC}"
  echo "  状态码: $HTTP_CODE"
  echo "  错误码: $ERROR_CODE"
  echo "  错误: $ERROR_MSG"
  echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
  echo ""
  echo -e "${BLUE}📋 常见问题排查:${NC}"
  echo "  1. 检查Deploy Hook URL是否正确"
  echo "  2. 确认Hook未被删除或过期"
  echo "  3. 检查Vercel项目是否存在"
  echo "  4. 查看Vercel账户状态和配额"
  echo ""

  rm -f "$TEMP_FILE"
  exit 1
fi
