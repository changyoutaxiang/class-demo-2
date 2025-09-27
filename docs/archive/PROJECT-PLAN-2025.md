# 📘 项目管理系统 2.0 开发实施文档

## 📄 文档信息
- **版本**: v1.0
- **创建日期**: 2025-01-21
- **作者**: Claude Code
- **项目仓库**: https://github.com/changyoutaxiang/AI-Project-management

---

## 🎯 Phase 1: 记事本AI增强功能（立即实施）
**预计工期：1天**

### 1.1 AI自动标题生成功能

#### 功能描述
- 用户输入记事本内容后，AI自动分析内容并生成合适的标题
- 支持手动触发或自动触发（内容输入完成后）
- 使用轻量级AI模型确保快速响应

#### 技术实现
```typescript
// 1. 创建API端点: /api/ai/generate-title
POST /api/ai/generate-title
{
  content: string  // 记事本内容
}

// 2. 在记事本编辑页面添加功能
- 添加"AI生成标题"按钮
- 实现内容变化检测（停止输入2秒后触发）
- 标题建议展示和确认机制
```

### 1.2 文本润色功能

#### 功能描述
- 将口语化的语音输入文本转换为书面化文本
- 保留原意，优化语法和表达
- 一键润色，支持对比查看

#### 技术实现
```typescript
// 1. 创建API端点: /api/ai/polish-text
POST /api/ai/polish-text
{
  content: string,  // 原始文本
  style: 'formal' | 'casual' | 'technical'  // 润色风格
}

// 2. UI交互设计
- 在编辑器工具栏添加"文本润色"按钮
- 弹出对话框显示润色前后对比
- 支持接受/拒绝/部分接受润色建议
```

#### 实施步骤
1. **创建AI服务文件** (`/lib/ai/notebook-assistant.ts`)
2. **创建两个API端点**
   - `/api/ai/generate-title/route.ts`
   - `/api/ai/polish-text/route.ts`
3. **更新记事本编辑页面UI**
   - 添加AI功能按钮
   - 实现交互逻辑
4. **测试和优化**

---

## 🗄️ Phase 2: 数据库结构完善（第1周）

### 2.1 SQL脚本（手动执行）

```sql
-- ========================================
-- Phase 2.1: 专业项目管理表
-- ========================================

-- 1. 项目预算表
CREATE TABLE IF NOT EXISTS project_budgets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID REFERENCES projects(id) ON DELETE CASCADE,
    total_budget DECIMAL(15,2) NOT NULL,
    currency VARCHAR(3) DEFAULT 'CNY',
    planned_value JSONB DEFAULT '[]',  -- PV按月记录
    earned_value JSONB DEFAULT '[]',   -- EV按月记录
    actual_cost JSONB DEFAULT '[]',    -- AC按月记录
    baseline_budget DECIMAL(15,2),
    contingency_reserve DECIMAL(15,2) DEFAULT 0,
    management_reserve DECIMAL(15,2) DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 2. 风险管理表
CREATE TABLE IF NOT EXISTS project_risks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID REFERENCES projects(id) ON DELETE CASCADE,
    risk_id VARCHAR(20) NOT NULL,  -- R001, R002等
    risk_name VARCHAR(200) NOT NULL,
    description TEXT,
    category VARCHAR(20) CHECK (category IN (
        'technical', 'schedule', 'cost',
        'resource', 'external', 'quality'
    )),
    probability INTEGER CHECK (probability BETWEEN 1 AND 5),
    impact INTEGER CHECK (impact BETWEEN 1 AND 5),
    risk_score INTEGER GENERATED ALWAYS AS (probability * impact) STORED,
    status VARCHAR(20) DEFAULT 'identified',
    response_strategy VARCHAR(20),
    mitigation_plan TEXT,
    contingency_plan TEXT,
    owner VARCHAR(100),
    due_date DATE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(project_id, risk_id)
);

-- 3. 资源管理表
CREATE TABLE IF NOT EXISTS resources (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(100) NOT NULL,
    type VARCHAR(20) CHECK (type IN (
        'human', 'equipment', 'material', 'financial'
    )),
    skills TEXT[],
    department VARCHAR(100),
    cost_per_hour DECIMAL(8,2),
    availability_hours INTEGER DEFAULT 40,
    efficiency_rating DECIMAL(3,2) DEFAULT 1.0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 4. 资源分配表
CREATE TABLE IF NOT EXISTS resource_allocations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    resource_id UUID REFERENCES resources(id) ON DELETE CASCADE,
    project_id UUID REFERENCES projects(id) ON DELETE CASCADE,
    task_id UUID REFERENCES tasks(id) ON DELETE CASCADE,
    allocated_hours DECIMAL(8,2) NOT NULL,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    utilization_rate DECIMAL(5,2),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    CHECK (
        (project_id IS NOT NULL AND task_id IS NULL) OR
        (project_id IS NULL AND task_id IS NOT NULL)
    )
);

-- 5. 项目基线表
CREATE TABLE IF NOT EXISTS project_baselines (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID REFERENCES projects(id) ON DELETE CASCADE,
    baseline_name VARCHAR(100) NOT NULL,
    baseline_type VARCHAR(20) CHECK (baseline_type IN (
        'schedule', 'cost', 'scope', 'integrated'
    )),
    baseline_date DATE NOT NULL,
    baseline_data JSONB NOT NULL,
    is_current BOOLEAN DEFAULT FALSE,
    approved_by VARCHAR(100),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 创建索引
CREATE INDEX idx_budgets_project ON project_budgets(project_id);
CREATE INDEX idx_risks_project ON project_risks(project_id);
CREATE INDEX idx_risks_score ON project_risks(risk_score DESC);
CREATE INDEX idx_allocations_resource ON resource_allocations(resource_id);
CREATE INDEX idx_allocations_dates ON resource_allocations(start_date, end_date);
```

---

## 💼 Phase 3: 专业项目控制功能（第2-3周）

### 3.1 风险管理模块

#### 功能清单
- ✅ 风险识别和登记
- ✅ 风险评估矩阵（5×5）
- ✅ 风险响应计划
- ✅ 风险监控仪表板

#### 页面规划
- `/risks` - 风险列表页
- `/risks/[id]` - 风险详情页
- `/risks/matrix` - 风险矩阵视图

### 3.2 成本管理模块

#### 功能清单
- ✅ 项目预算设置
- ✅ 挣值管理(EVM)计算
- ✅ 成本绩效指标(CPI/SPI)
- ✅ 完工预测(EAC/ETC)

#### 页面规划
- `/budgets` - 预算管理页
- `/budgets/evm` - 挣值分析页

### 3.3 资源管理模块

#### 功能清单
- ✅ 资源池管理
- ✅ 资源分配看板
- ✅ 资源冲突检测
- ✅ 利用率分析报表

#### 页面规划
- `/resources` - 资源列表页
- `/resources/allocation` - 资源分配页
- `/resources/analysis` - 利用率分析页

---

## ⏱️ Phase 4: 时间管理增强（第4周）

### 4.1 三点估算实现

```typescript
// 任务时间估算扩展
interface TimeEstimation {
  optimistic: number     // 乐观时间
  mostLikely: number     // 最可能时间
  pessimistic: number    // 悲观时间
  expected: number       // 期望值 = (O + 4M + P) / 6
  standardDeviation: number  // 标准差 = (P - O) / 6
}
```

### 4.2 关键路径算法(CPM)

- 自动计算项目关键路径
- 识别关键任务
- 计算浮动时间
- 在甘特图中高亮显示

---

## 🤖 Phase 5: AI功能升级（第5周）

### 5.1 智能风险预测
- 基于项目历史数据预测风险
- 提前预警潜在问题
- 智能推荐缓解措施

### 5.2 智能报告生成
- 自动生成周报/月报
- 项目健康度评估
- 关键指标趋势分析

---

## 📊 实施时间表

```mermaid
gantt
    title 项目实施甘特图
    dateFormat  YYYY-MM-DD
    section Phase 1
    记事本AI功能     :done, p1, 2025-01-21, 1d
    section Phase 2
    数据库结构       :p2, after p1, 5d
    section Phase 3
    风险管理         :p3a, after p2, 5d
    成本管理         :p3b, after p3a, 3d
    资源管理         :p3c, after p3b, 2d
    section Phase 4
    时间管理增强     :p4, after p3c, 5d
    section Phase 5
    AI功能升级       :p5, after p4, 5d
```

---

## ✅ 验收标准

### Phase 1 验收要点
- [ ] AI能准确生成符合内容的标题
- [ ] 文本润色功能能有效改善口语化表达
- [ ] 响应时间<2秒
- [ ] 用户体验流畅

### Phase 2-5 验收要点
- [ ] 所有数据表创建成功
- [ ] 核心功能可正常使用
- [ ] 性能指标达标
- [ ] 无重大bug

---

## 🚀 立即行动

### 今日任务（Phase 1）
1. **创建AI辅助API**
   - generate-title API
   - polish-text API

2. **更新记事本编辑页面**
   - 添加AI功能按钮
   - 实现交互逻辑

3. **测试优化**
   - 功能测试
   - 性能优化

---

## 📝 注意事项

1. **AI模型选择**
   - 标题生成：使用gemini-2.5-flash（快速）
   - 文本润色：使用claude-sonnet-4（质量）

2. **用户体验**
   - AI功能应该是辅助而非强制
   - 保留用户编辑权限
   - 提供撤销/重做功能

3. **性能优化**
   - 实现防抖机制避免频繁调用
   - 添加加载状态提示
   - 缓存处理结果

---

## 📋 开发进度跟踪

### Phase 1 - 记事本AI增强
- [x] 创建开发计划文档
- [ ] 实现AI标题生成API
- [ ] 实现文本润色API
- [ ] 更新记事本编辑页面UI
- [ ] 添加AI功能交互
- [ ] 测试和优化

### Phase 2 - 数据库结构
- [ ] 准备SQL脚本
- [ ] 执行数据库迁移
- [ ] 验证表结构

### Phase 3 - 专业项目控制
- [ ] 风险管理模块
- [ ] 成本管理模块
- [ ] 资源管理模块

### Phase 4 - 时间管理
- [ ] 三点估算
- [ ] 关键路径算法

### Phase 5 - AI升级
- [ ] 风险预测
- [ ] 智能报告

---

**文档更新日志**
- 2025-01-21: 初始版本创建