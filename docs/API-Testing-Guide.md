# API测试指南 - AI智能项目创建

> **适用于**: 阶段4项目生成引擎
> **前提**: 由于Next.js 15前端渲染问题,暂时通过API直接测试

---

## 🚀 快速开始

### 1. 启动开发服务器
```bash
cd /Users/wangdong/Desktop/项目管理\ new/project-manager
npm run dev
```

### 2. 获取认证Token
由于API需要认证,你需要:
1. 在浏览器打开 `http://localhost:3000`
2. 登录系统
3. 打开浏览器开发者工具 → Application → Cookies
4. 复制 `sb-zdgszsstnijidrcmnoqj-auth-token` 的值

---

## 📋 测试场景

### 场景1: 简单项目创建(推荐首次测试)

#### 步骤1: 开始对话
```bash
curl -X POST http://localhost:3000/api/ai/dialogue \
  -H "Content-Type: application/json" \
  -H "Cookie: sb-zdgszsstnijidrcmnoqj-auth-token=YOUR_TOKEN_HERE" \
  -d '{
    "message": "我想做一个用户登录功能"
  }'
```

**期望返回**:
```json
{
  "conversationId": "uuid-here",
  "aiResponse": "好的!为了更好地规划这个登录功能...",
  "quality": {
    "clarity": 45,
    "depth": 30,
    "readiness": 40,
    "confidence": 38
  },
  "shouldGenerateProject": false,
  "suggestedQuestions": ["问题1", "问题2"]
}
```

#### 步骤2: 回答AI问题(第2轮)
```bash
curl -X POST http://localhost:3000/api/ai/dialogue \
  -H "Content-Type: application/json" \
  -H "Cookie: sb-zdgszsstnijidrcmnoqj-auth-token=YOUR_TOKEN_HERE" \
  -d '{
    "conversationId": "uuid-from-step1",
    "message": "在现有React项目上加,支持手机号+验证码登录"
  }'
```

#### 步骤3: 继续对话(第3-4轮)
```bash
# 第3轮
curl -X POST http://localhost:3000/api/ai/dialogue \
  -H "Content-Type: application/json" \
  -H "Cookie: sb-zdgszsstnijidrcmnoqj-auth-token=YOUR_TOKEN_HERE" \
  -d '{
    "conversationId": "uuid-here",
    "message": "需要记住登录,大概一周完成"
  }'

# 第4轮
curl -X POST http://localhost:3000/api/ai/dialogue \
  -H "Content-Type: application/json" \
  -H "Cookie: sb-zdgszsstnijidrcmnoqj-auth-token=YOUR_TOKEN_HERE" \
  -d '{
    "conversationId": "uuid-here",
    "message": "后端是Node.js + Express"
  }'
```

**期望**: 在某一轮返回 `"shouldGenerateProject": true`

#### 步骤4: 生成项目
```bash
curl -X POST http://localhost:3000/api/ai/generate-project \
  -H "Content-Type: application/json" \
  -H "Cookie: sb-zdgszsstnijidrcmnoqj-auth-token=YOUR_TOKEN_HERE" \
  -d '{
    "conversationId": "uuid-here"
  }'
```

**期望返回**:
```json
{
  "success": true,
  "projectId": "project-uuid",
  "projectName": "用户登录功能开发",
  "projectGroupName": "FSD原子场景",
  "matchConfidence": 85,
  "createdCounts": {
    "tasks": 5,
    "subtasks": 18
  },
  "generationTimeMs": 6543
}
```

---

### 场景2: 复杂项目创建

#### 对话主题: 项目管理系统
```bash
# 第1轮
curl -X POST http://localhost:3000/api/ai/dialogue \
  -H "Content-Type: application/json" \
  -H "Cookie: sb-zdgszsstnijidrcmnoqj-auth-token=YOUR_TOKEN_HERE" \
  -d '{
    "message": "我想做一个项目管理系统"
  }'

# 第2轮
curl -X POST http://localhost:3000/api/ai/dialogue \
  -H "Content-Type: application/json" \
  -H "Cookie: sb-zdgszsstnijidrcmnoqj-auth-token=YOUR_TOKEN_HERE" \
  -d '{
    "conversationId": "uuid-here",
    "message": "主要是想管理多个项目的任务,能看到每个人在做什么,项目进度如何"
  }'

# 继续3-10轮对话...
# (根据AI提问逐步完善需求)

# 最后生成项目
curl -X POST http://localhost:3000/api/ai/generate-project \
  -H "Content-Type: application/json" \
  -H "Cookie: sb-zdgszsstnijidrcmnoqj-auth-token=YOUR_TOKEN_HERE" \
  -d '{
    "conversationId": "uuid-here"
  }'
```

---

### 场景3: 手动指定项目组

有时AI可能匹配错误,可以手动指定项目组:

```bash
curl -X POST http://localhost:3000/api/ai/generate-project \
  -H "Content-Type: application/json" \
  -H "Cookie: sb-zdgszsstnijidrcmnoqj-auth-token=YOUR_TOKEN_HERE" \
  -d '{
    "conversationId": "uuid-here",
    "projectGroupId": "11111111-1111-1111-1111-111111111111"
  }'
```

**项目组ID列表**:
- AI训战营: `11111111-1111-1111-1111-111111111111`
- 团队建设: `22222222-2222-2222-2222-222222222222`
- FSD原子场景: `33333333-3333-3333-3333-333333333333`
- FSD基建: `44444444-4444-4444-4444-444444444444`
- 日常项目: `55555555-5555-5555-5555-555555555555`

---

## 🧪 边界情况测试

### 测试1: 防重复提交
```bash
# 快速连续发送2次
curl -X POST http://localhost:3000/api/ai/generate-project \
  -H "Content-Type: application/json" \
  -H "Cookie: sb-zdgszsstnijidrcmnoqj-auth-token=YOUR_TOKEN_HERE" \
  -d '{"conversationId": "uuid-here"}' &

curl -X POST http://localhost:3000/api/ai/generate-project \
  -H "Content-Type: application/json" \
  -H "Cookie: sb-zdgszsstnijidrcmnoqj-auth-token=YOUR_TOKEN_HERE" \
  -d '{"conversationId": "uuid-here"}' &
```

**期望**: 第2次返回409错误 `"项目正在生成中或已完成,请勿重复提交"`

### 测试2: XSS攻击防护
```bash
curl -X POST http://localhost:3000/api/ai/dialogue \
  -H "Content-Type: application/json" \
  -H "Cookie: sb-zdgszsstnijidrcmnoqj-auth-token=YOUR_TOKEN_HERE" \
  -d '{
    "message": "我想做一个<script>alert(\"xss\")</script>项目"
  }'
```

**期望**: AI正常回复,但生成项目时HTML标签被清理

### 测试3: 空对话生成
```bash
curl -X POST http://localhost:3000/api/ai/generate-project \
  -H "Content-Type: application/json" \
  -H "Cookie: sb-zdgszsstnijidrcmnoqj-auth-token=YOUR_TOKEN_HERE" \
  -d '{
    "conversationId": "invalid-uuid"
  }'
```

**期望**: 返回404错误 `"对话不存在或已被删除"`

---

## 📊 验证生成结果

### 方法1: 查看数据库
```bash
# 连接Supabase
# 查询生成的项目
SELECT * FROM projects WHERE id = 'project-uuid';

# 查询任务
SELECT * FROM tasks WHERE project_id = 'project-uuid';

# 查询子任务
SELECT s.* FROM subtasks s
JOIN tasks t ON s.task_id = t.id
WHERE t.project_id = 'project-uuid';
```

### 方法2: 通过API查询
```bash
# 获取项目详情(修复Next.js 15问题后可用)
curl http://localhost:3000/api/projects/project-uuid \
  -H "Cookie: sb-zdgszsstnijidrcmnoqj-auth-token=YOUR_TOKEN_HERE"
```

---

## 🔍 调试技巧

### 查看服务器日志
```bash
# 在运行npm run dev的终端查看日志输出
# 关键日志:
[Generate Project] Starting for conversation xxx
[Generate Project] Structure generated: 项目"xxx": 5个任务, 18个子任务
[Generate Project] Matched to group: FSD原子场景 (confidence: 85%)
[Generate Project] Success! Project xxx created in 6543ms
```

### 查看AI对话历史
```bash
# 在Supabase Studio查看
SELECT * FROM ai_conversations WHERE id = 'uuid-here';

# 查看生成日志
SELECT * FROM ai_generation_logs WHERE conversation_id = 'uuid-here';
```

---

## ⚠️ 常见问题

### Q1: 401 Unauthorized
**原因**: 认证Token过期或无效
**解决**: 重新登录,获取新Token

### Q2: 对话没有达到生成阈值
**原因**: 对话质量评分未达标
**解决**:
- 提供更详细的需求描述
- 回答AI的澄清问题
- 至少进行4-6轮对话

**查看当前评分**:
```json
{
  "quality": {
    "clarity": 85,    // 需要 ≥75
    "depth": 75,      // 需要 ≥70
    "readiness": 80,  // 需要 ≥75
    "confidence": 80
  }
}
```

### Q3: 生成的项目结构不理想
**原因**: AI理解偏差
**解决**:
- 在对话中提供更具体的技术栈信息
- 明确说明优先级和时间要求
- 后续可通过UI编辑(待实现)

### Q4: 服务器响应慢
**原因**: GPT-5 API调用耗时
**解决**:
- 正常情况: 5-10秒
- 超时时间: 30秒
- 建议: 耐心等待,或检查网络

---

## 📈 性能基准

### 预期响应时间
| 操作 | 正常耗时 | 最大耗时 |
|-----|---------|---------|
| 对话分析 | 3-5秒 | 10秒 |
| 项目生成 | 5-8秒 | 15秒 |
| 数据库创建 | 1-2秒 | 5秒 |

### 成功率目标
- 对话质量分析: >95%
- 项目组匹配: >90%
- 数据库创建: >99%
- 端到端流程: >85%

---

## 🎯 测试检查清单

### 功能测试
- [ ] 简单项目创建(3-5轮对话)
- [ ] 复杂项目创建(8-12轮对话)
- [ ] 手动指定项目组
- [ ] 项目组自动匹配准确性
- [ ] 任务和子任务层级正确

### 安全测试
- [ ] 防重复提交(乐观锁)
- [ ] XSS攻击防护
- [ ] SQL注入防护(Supabase自动处理)
- [ ] 危险字符过滤

### 边界测试
- [ ] 空对话生成
- [ ] 无效conversationId
- [ ] 超长项目名称
- [ ] 任务数量边界(3-10)
- [ ] 子任务数量边界(3-5)

### 性能测试
- [ ] 简单项目 <5秒
- [ ] 复杂项目 <10秒
- [ ] 并发创建无死锁
- [ ] 回滚速度 <2秒

---

**文档版本**: v1.0
**最后更新**: 2025-09-26
**适用版本**: 阶段4完成版