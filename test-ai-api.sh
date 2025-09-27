#!/bin/bash

# AI智能项目创建 API测试脚本
# 注意: 需要先登录获取认证token

BASE_URL="http://localhost:3001"
CONVERSATION_ID=""

echo "================================================"
echo "AI智能项目创建 - API测试"
echo "================================================"
echo ""

# 颜色定义
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# 测试场景1: 简单项目创建(用户登录功能)
echo -e "${YELLOW}[测试场景1] 简单项目创建 - 用户登录功能${NC}"
echo ""

# 步骤1: 开始对话
echo -e "${GREEN}步骤1: 开始对话${NC}"
echo "消息: 我想做一个用户登录功能"
echo ""

RESPONSE=$(curl -s -X POST "$BASE_URL/api/ai/dialogue" \
  -H "Content-Type: application/json" \
  -d '{
    "message": "我想做一个用户登录功能"
  }')

echo "响应:"
echo "$RESPONSE" | jq '.'
echo ""

# 提取conversationId
CONVERSATION_ID=$(echo "$RESPONSE" | jq -r '.conversationId')

if [ "$CONVERSATION_ID" = "null" ] || [ -z "$CONVERSATION_ID" ]; then
  echo -e "${RED}错误: 无法获取conversationId${NC}"
  echo "可能需要登录。请在浏览器中登录后,从开发者工具复制Cookie"
  exit 1
fi

echo -e "${GREEN}✓ 对话已创建: $CONVERSATION_ID${NC}"
echo ""

# 步骤2: 第2轮对话
echo -e "${GREEN}步骤2: 第2轮对话${NC}"
echo "消息: 在现有React项目上加,支持手机号+验证码登录"
echo ""

RESPONSE=$(curl -s -X POST "$BASE_URL/api/ai/dialogue" \
  -H "Content-Type: application/json" \
  -d "{
    \"conversationId\": \"$CONVERSATION_ID\",
    \"message\": \"在现有React项目上加,支持手机号+验证码登录\"
  }")

echo "响应:"
echo "$RESPONSE" | jq '.'
echo ""

# 检查质量评分
CLARITY=$(echo "$RESPONSE" | jq -r '.quality.clarity')
DEPTH=$(echo "$RESPONSE" | jq -r '.quality.depth')
READINESS=$(echo "$RESPONSE" | jq -r '.quality.readiness')

echo "质量评分:"
echo "  清晰度: $CLARITY/100"
echo "  深度: $DEPTH/100"
echo "  准备度: $READINESS/100"
echo ""

# 步骤3: 第3轮对话
echo -e "${GREEN}步骤3: 第3轮对话${NC}"
echo "消息: 需要记住登录,大概一周完成"
echo ""

RESPONSE=$(curl -s -X POST "$BASE_URL/api/ai/dialogue" \
  -H "Content-Type: application/json" \
  -d "{
    \"conversationId\": \"$CONVERSATION_ID\",
    \"message\": \"需要记住登录,大概一周完成\"
  }")

echo "响应:"
echo "$RESPONSE" | jq '.'
echo ""

CLARITY=$(echo "$RESPONSE" | jq -r '.quality.clarity')
DEPTH=$(echo "$RESPONSE" | jq -r '.quality.depth')
READINESS=$(echo "$RESPONSE" | jq -r '.quality.readiness')

echo "质量评分:"
echo "  清晰度: $CLARITY/100"
echo "  深度: $DEPTH/100"
echo "  准备度: $READINESS/100"
echo ""

# 步骤4: 第4轮对话
echo -e "${GREEN}步骤4: 第4轮对话${NC}"
echo "消息: 后端是Node.js + Express"
echo ""

RESPONSE=$(curl -s -X POST "$BASE_URL/api/ai/dialogue" \
  -H "Content-Type: application/json" \
  -d "{
    \"conversationId\": \"$CONVERSATION_ID\",
    \"message\": \"后端是Node.js + Express\"
  }")

echo "响应:"
echo "$RESPONSE" | jq '.'
echo ""

CLARITY=$(echo "$RESPONSE" | jq -r '.quality.clarity')
DEPTH=$(echo "$RESPONSE" | jq -r '.quality.depth')
READINESS=$(echo "$RESPONSE" | jq -r '.quality.readiness')
SHOULD_GENERATE=$(echo "$RESPONSE" | jq -r '.shouldGenerateProject')

echo "质量评分:"
echo "  清晰度: $CLARITY/100"
echo "  深度: $DEPTH/100"
echo "  准备度: $READINESS/100"
echo "  可以生成项目: $SHOULD_GENERATE"
echo ""

# 步骤5: 生成项目
if [ "$SHOULD_GENERATE" = "true" ]; then
  echo -e "${GREEN}步骤5: 生成项目${NC}"
  echo ""

  RESPONSE=$(curl -s -X POST "$BASE_URL/api/ai/generate-project" \
    -H "Content-Type: application/json" \
    -d "{
      \"conversationId\": \"$CONVERSATION_ID\"
    }")

  echo "响应:"
  echo "$RESPONSE" | jq '.'
  echo ""

  SUCCESS=$(echo "$RESPONSE" | jq -r '.success')

  if [ "$SUCCESS" = "true" ]; then
    PROJECT_ID=$(echo "$RESPONSE" | jq -r '.projectId')
    PROJECT_NAME=$(echo "$RESPONSE" | jq -r '.projectName')
    PROJECT_GROUP=$(echo "$RESPONSE" | jq -r '.projectGroupName')
    TASK_COUNT=$(echo "$RESPONSE" | jq -r '.createdCounts.tasks')
    SUBTASK_COUNT=$(echo "$RESPONSE" | jq -r '.createdCounts.subtasks')
    GENERATION_TIME=$(echo "$RESPONSE" | jq -r '.generationTimeMs')

    echo -e "${GREEN}✓ 项目创建成功!${NC}"
    echo "  项目ID: $PROJECT_ID"
    echo "  项目名称: $PROJECT_NAME"
    echo "  项目组: $PROJECT_GROUP"
    echo "  任务数: $TASK_COUNT"
    echo "  子任务数: $SUBTASK_COUNT"
    echo "  生成耗时: ${GENERATION_TIME}ms"
  else
    ERROR=$(echo "$RESPONSE" | jq -r '.error')
    echo -e "${RED}✗ 项目创建失败: $ERROR${NC}"
  fi
else
  echo -e "${YELLOW}对话质量尚未达到生成标准,需要继续对话${NC}"
fi

echo ""
echo "================================================"
echo "测试完成"
echo "================================================"