# 记事本系统重构计划：Tiptap + AI-Friendly 设计

## 📋 项目目标

将记事本系统从简单的 Textarea 编辑器升级为基于 Tiptap 的富文本编辑器，重点关注 **AI-Friendly** 设计，使文档成为 AI 项目管理助手的核心知识库。

### 核心原则

1. **AI 优先**：文档结构化、语义化，便于 AI 理解与处理
2. **Markdown 兼容**：底层存储仍为 Markdown，确保数据可移植性
3. **渐进增强**：通过灰度开关平滑过渡，随时可回滚
4. **性能优先**：大文档加载 <1s，自动保存 <500ms，AI 响应 <3s

---

## 🎯 核心功能设计

### 1. AI-Friendly 编辑器特性

#### 结构化内容
- **标题层级**：支持 H1-H4，清晰的文档大纲
- **任务列表**：可交互的 checkbox，跟踪项目 TODO
- **代码块**：语法高亮，支持 TypeScript、Python、SQL 等
- **图片与链接**：富媒体内容，增强文档表现力

#### 元数据模型
```typescript
interface NotebookMetadata {
  // AI 自动生成的摘要（150字左右）
  summary?: string
  
  // AI 提取的关键词（5-10个）
  keywords?: string[]
  
  // 实体识别
  entities?: {
    people?: string[]       // 提及的人员
    projects?: string[]     // 关联的项目
    tasks?: string[]        // 关联的任务
    technologies?: string[] // 涉及的技术栈
  }
  
  // 情感分析（用于识别风险、问题等）
  sentiment?: 'positive' | 'neutral' | 'negative'
  
  // AI 评估的优先级
  priority?: 'urgent' | 'high' | 'medium' | 'low'
  
  // 提取的行动项
  actionItems?: string[]
  
  // 识别的决策点
  decisions?: string[]
  
  // 文档质量评分（0-100）
  quality_score?: number
}
```

### 2. AI 能力集成

#### 实时分析
- 内容超过 100 字自动触发关键词提取
- 保存时自动生成摘要
- 实体识别（项目、任务、人员、技术）

#### 主动建议
- **结构建议**：目录缺失、任务列表覆盖不足
- **质量建议**：内容过短、缺少关键信息、格式不统一
- **关联推荐**：基于关键词和实体推荐相关笔记

#### 批量处理
- 为历史笔记批量生成 AI 元数据
- 定期重算质量评分
- 知识图谱构建

---

## 🏗️ 技术架构

### 前端技术栈

```bash
# Tiptap 核心与扩展
@tiptap/react                      # React 集成
@tiptap/starter-kit                # 基础扩展包
@tiptap/extension-link             # 链接
@tiptap/extension-image            # 图片
@tiptap/extension-code-block-lowlight  # 代码高亮
@tiptap/extension-task-list        # 任务列表
@tiptap/extension-task-item        # 任务项
@tiptap/extension-placeholder      # 占位符
@tiptap/extension-markdown         # Markdown 互转（核心！）

# Markdown 支持
turndown                           # HTML -> Markdown
lowlight                           # 代码高亮

# 本地缓存
idb-keyval                         # IndexedDB 封装

# 工具库
lodash-es                          # 防抖、节流等
```

### 数据库改动

```sql
-- 新增 AI 相关字段
ALTER TABLE notebooks 
ADD COLUMN ai_metadata JSONB DEFAULT '{}'::jsonb,
ADD COLUMN ai_summary TEXT,
ADD COLUMN ai_keywords TEXT[],
ADD COLUMN ai_quality_score INTEGER,
ADD COLUMN last_ai_analysis_at TIMESTAMP;

-- AI 关键词索引（用于快速搜索）
CREATE INDEX idx_notebooks_ai_keywords 
ON notebooks USING GIN (ai_keywords);

-- AI 增强的全文搜索索引
CREATE INDEX idx_notebooks_ai_search 
ON notebooks USING GIN (
  to_tsvector('simple', 
    COALESCE(title, '') || ' ' || 
    COALESCE(ai_summary, '') || ' ' || 
    COALESCE(array_to_string(ai_keywords, ' '), '')
  )
);
```

### API 设计

#### AI 分析 API
```typescript
// POST /api/notebooks/[id]/ai-analyze
{
  "content": "markdown内容",
  "action": "summarize" | "extract_keywords" | "extract_entities" | "suggest_tags" | "quality_check"
}

// Response
{
  "summary": "AI生成的摘要...",
  "keywords": ["关键词1", "关键词2"],
  "entities": {
    "people": ["张三", "李四"],
    "projects": ["项目A"],
    "tasks": ["任务1"],
    "technologies": ["React", "TypeScript"]
  },
  "tags": ["建议标签1"],
  "quality": {
    "score": 85,
    "suggestions": [
      "建议添加更多细节",
      "可以补充相关链接"
    ]
  }
}
```

#### 批量分析 API
```typescript
// POST /api/notebooks/batch-analyze
{
  "notebook_ids": ["id1", "id2"],  // 可选，不提供则处理所有
  "force": false                   // 是否强制重新分析
}

// Response（流式）
{
  "processed": 10,
  "total": 50,
  "current": "notebook_id",
  "status": "processing" | "completed" | "error"
}
```

---

## 📐 UI/UX 设计

### 编辑页面布局

```
┌─────────────────────────────────────────────────────────────┐
│ ← 返回  │ 类型选择 │ [标题编辑]           已保存  AI助手 🤖 │
├─────────────────────────────────────────────────────────────┤
│                                                       ┌──────┤
│                                                       │ AI   │
│  [B] [I] [H] [Code] [Link] [Image] [List]           │ 分析 │
│  ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━   │      │
│                                                       │ 摘要 │
│  # 项目会议纪要                                       │ ...  │
│                                                       │      │
│  ## 讨论要点                                          │ 关键 │
│  - [x] 确定技术方案                                   │ 词   │
│  - [ ] 分配开发任务                                   │ ...  │
│                                                       │      │
│  ## 决策事项                                          │ 相关 │
│  我们决定使用 React + Tiptap...                       │ 笔记 │
│                                                       │ ...  │
│                                                       └──────┤
└─────────────────────────────────────────────────────────────┘
```

### 列表视图优化

```
┌─────────────────────────────────────────────────────────────┐
│  项目 A                                               AI: 92 │
│  ├─ 📄 技术方案设计                                          │
│  │   "本文档详细描述了..." [React] [TypeScript]              │
│  │   🔗 关联: 任务1, 任务2                                   │
│  │                                                           │
│  ├─ 📄 会议纪要 2024-10-08                                   │
│      "讨论了技术选型..." [决策] [会议]                       │
│      ⚡ 行动项: 3个待办                                       │
└─────────────────────────────────────────────────────────────┘
```

---

## 🔧 实施阶段（共 18 个阶段）

### Phase 1: 启动与准备 (0.5h)
- ✅ 创建分支 `feat/tiptap-notebook-ai`
- ✅ 备份现有数据
- ✅ 设置灰度开关 `NOTEBOOK_TIPTAP_ENABLED`

### Phase 2: 依赖安装 (0.5h)
```bash
npm install @tiptap/react @tiptap/starter-kit \
  @tiptap/extension-link @tiptap/extension-image \
  @tiptap/extension-code-block-lowlight \
  @tiptap/extension-task-list @tiptap/extension-task-item \
  @tiptap/extension-placeholder @tiptap/extension-markdown \
  lowlight turndown idb-keyval lodash-es
```

### Phase 3-7: 核心编辑器开发 (6h)
- TiptapEditor 组件
- EditorToolbar 工具栏
- MarkdownPreview 预览
- 图片上传处理
- 编辑页面重构

### Phase 8-12: AI 集成 (7h)
- AI 分析 API
- AI 助手侧边栏
- 批量处理能力
- 数据库迁移
- 旧数据回填

### Phase 13-18: 完善与发布 (7h)
- 列表视图重构
- 测试覆盖
- UI/UX 优化
- 模板系统移除
- 文档与交付

**总工期：约 14.5 小时**

---

## 🎨 AI-Friendly 设计细节

### 1. 文档结构规范

为了便于 AI 理解，建议用户遵循以下结构：

```markdown
# 文档标题（H1 唯一）

## 背景/目标（H2）
简要说明文档目的

## 关键信息（H2）
- **项目**: 项目名称
- **相关人员**: @张三 @李四
- **时间**: 2024-10-08
- **状态**: 进行中

## 详细内容（H2）
主要内容...

### 子章节（H3）
具体细节...

## 行动项（H2）
- [ ] 待办事项1
- [ ] 待办事项2

## 决策记录（H2）
关键决策...

## 相关链接
- [相关文档1](#)
- [相关任务1](#)
```

### 2. 实体识别增强

编辑器支持特殊语法来标注实体：

```markdown
@张三 提出了技术方案  -> 识别为 people
#项目A 需要优化性能   -> 识别为 project
!任务1 已完成          -> 识别为 task
`React` 技术栈         -> 识别为 technology
```

### 3. AI 提示优化

系统提示词设计：
```
你是一个专业的项目管理助手。你的任务是分析项目文档，提取关键信息。

文档内容：
{content}

请按以下格式输出：
1. 摘要（150字以内）
2. 关键词（5-10个）
3. 实体识别：
   - 人员: []
   - 项目: []
   - 任务: []
   - 技术: []
4. 行动项: []
5. 决策点: []
6. 质量评分 (0-100) 及改进建议
```

---

## 🚀 灰度发布策略

### 阶段 1: 内部测试（开发环境）
- `NOTEBOOK_TIPTAP_ENABLED=true`
- 仅开发者可见
- 完整功能测试

### 阶段 2: 灰度发布（10%用户）
- 基于用户 ID 哈希的灰度
- 监控错误率、性能指标
- 收集用户反馈

### 阶段 3: 全量发布（100%）
- 确认稳定后全量开启
- 保留回滚开关
- 持续优化

---

## 📊 成功指标

### 性能指标
- ✅ 大文档（>5000字）加载时间 < 1秒
- ✅ 自动保存延迟 < 500ms
- ✅ AI 分析响应 < 3秒

### 功能指标
- ✅ AI 摘要准确率 > 85%
- ✅ 关键词提取相关性 > 80%
- ✅ 实体识别准确率 > 90%

### 用户体验
- ✅ 编辑器崩溃率 < 0.1%
- ✅ 数据丢失率 = 0
- ✅ 用户满意度 > 4.5/5

---

## 🔄 回滚方案

### 紧急回滚（5分钟内）
```bash
# 1. 关闭灰度开关
echo "NOTEBOOK_TIPTAP_ENABLED=false" >> .env.local

# 2. 重启服务
npm run build
npm run start

# 3. 数据完整性检查
npm run test:data-integrity
```

### 数据恢复
- 所有数据仍以 Markdown 格式存储
- AI 字段为附加字段，不影响原有功能
- 版本历史完整保留

---

## 📚 参考资源

### Tiptap 文档
- [官方文档](https://tiptap.dev/)
- [Markdown 扩展](https://tiptap.dev/api/extensions/markdown)
- [自定义扩展](https://tiptap.dev/guide/custom-extensions)

### AI 提示词工程
- [OpenAI 最佳实践](https://platform.openai.com/docs/guides/prompt-engineering)
- [文档摘要技巧](https://www.promptingguide.ai/)

### 项目内部文档
- `AGENTS.md` - 仓库规范
- `CLAUDE.md` - 项目文档
- `.serena/memories/` - 历史开发记录

---

## ✅ 验收标准

### 功能验收
- [ ] 创建、编辑、保存记事本
- [ ] Markdown 格式完全兼容
- [ ] AI 自动分析与元数据生成
- [ ] 图片上传与展示
- [ ] 任务列表交互
- [ ] 拖拽排序保留
- [ ] 收藏功能保留
- [ ] 版本历史可查看

### 性能验收
- [ ] 性能指标达标
- [ ] 无内存泄漏
- [ ] 离线缓存正常工作

### 测试验收
- [ ] 单元测试覆盖率 > 80%
- [ ] E2E 测试覆盖核心流程
- [ ] AI API 测试通过

### 文档验收
- [ ] 用户引导文档
- [ ] 开发文档完善
- [ ] API 文档完整

---

## 👥 团队分工（单人项目调整）

作为单人项目，建议按以下优先级推进：

### P0 - 必须完成（6h）
- 编辑器核心功能
- 基础 AI 集成
- 数据库迁移

### P1 - 重要功能（5h）
- AI 分析完善
- 列表视图优化
- 批量处理

### P2 - 锦上添花（3.5h）
- UI/UX 美化
- 高级 AI 功能
- 性能优化

---

## 🎯 下一步行动

1. **立即开始**：创建分支并备份数据
2. **安装依赖**：按 Phase 2 安装所需包
3. **核心开发**：从 TiptapEditor 组件开始
4. **增量测试**：每完成一个阶段进行测试
5. **持续优化**：根据测试结果调整方案

---

**最后更新**: 2025-10-08
**负责人**: 王东
**状态**: 待开始
