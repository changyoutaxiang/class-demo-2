#!/bin/bash
# 测试生产环境 API 响应

echo "🔍 测试生产环境 API..."
echo "================================"

# 测试项目成员 API
echo ""
echo "📌 测试 /api/project-members"
curl -s "https://ai-project-management-blue.vercel.app/api/project-members?project_id=a05f208d-7912-475b-bdd6-b595a9791315" \
  -H "Cookie: $(cat ~/.vercel-session 2>/dev/null || echo '')" \
  | jq '.' 2>/dev/null || echo "需要登录或 API 返回错误"

echo ""
echo "================================"
