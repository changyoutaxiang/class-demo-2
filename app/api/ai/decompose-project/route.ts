import { NextRequest, NextResponse } from 'next/server';
import { getErrorMessage, isError, isProject, isStatsObject, hasProperty } from '@/lib/utils/type-guards';
import { createClient } from '@/lib/supabase/server';
import {
  ProjectDecomposeRequest,
  ProjectDecomposeResponse,
  ProjectTemplate,
  ProjectStructure,
  TaskStructure,
  SubtaskStructure
} from '@/types/professional';

// OpenRouter API配置
const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY;
const OPENROUTER_API_URL = 'https://openrouter.ai/api/v1/chat/completions';

export async function POST(request: NextRequest) {
  try {
    const startTime = Date.now();
    const supabase = await createClient();
    const { description, projectGroupId, constraints }: ProjectDecomposeRequest = await request.json();

    if (!description || description.trim().length < 10) {
      return NextResponse.json(
        { error: '项目描述太短，请提供更详细的描述（至少10个字符）' },
        { status: 400 }
      );
    }

    // 1. 分析项目描述，匹配合适的模板
    const template = await findBestTemplate(supabase, description);

    // 2. 调用AI进行项目拆解
    const aiResult = await decomposeProjectWithAI(description, template, constraints);

    // 3. 后处理和验证
    const processedResult = await postProcessResult(aiResult, template);

    // 4. 保存拆解历史
    await saveDecompositionHistory(supabase, {
      original_description: description,
      generated_structure: processedResult,
      template_used_id: template?.id,
      processing_time: Date.now() - startTime,
      ai_model_used: 'google/gemini-2.5-flash'
    });

    const response: ProjectDecomposeResponse = {
      project: processedResult,
      confidence: calculateConfidence(processedResult, template),
      template_used: template || undefined,
      processing_time: Date.now() - startTime,
      warnings: generateWarnings(processedResult)
    };

    return NextResponse.json(response);

  } catch (error) {
    console.error('项目拆解失败:', error);
    return NextResponse.json(
      { error: '项目拆解服务暂时不可用，请稍后重试' },
      { status: 500 }
    );
  }
}

/**
 * 查找最匹配的项目模板
 */
async function findBestTemplate(supabase: any, description: string): Promise<ProjectTemplate | null> {
  try {
    // 提取关键词
    const keywords = extractKeywords(description);

    // 查询匹配的模板
    const { data: templates, error } = await supabase
      .from('project_templates')
      .select('*')
      .order('usage_count', { ascending: false });

    if (error || !templates || templates.length === 0) {
      return null;
    }

    // 计算匹配度
    let bestMatch = null;
    let bestScore = 0;

    for (const template of templates) {
      const score = calculateTemplateMatchScore(keywords, template.keywords);
      if (score > bestScore) {
        bestScore = score;
        bestMatch = template;
      }
    }

    // 如果匹配度太低，返回null
    return bestScore > 0.3 ? bestMatch : null;

  } catch (error) {
    console.error('模板匹配失败:', error);
    return null;
  }
}

/**
 * 提取关键词
 */
function extractKeywords(description: string): string[] {
  // 简单的关键词提取，可以用更复杂的NLP算法优化
  const keywords = description
    .toLowerCase()
    .replace(/[^\u4e00-\u9fa5a-zA-Z0-9\s]/g, '') // 保留中文、英文、数字和空格
    .split(/\s+/)
    .filter(word => word.length > 1)
    .slice(0, 20); // 限制关键词数量

  return keywords;
}

/**
 * 计算模板匹配度
 */
function calculateTemplateMatchScore(inputKeywords: string[], templateKeywords: string[]): number {
  if (!templateKeywords || templateKeywords.length === 0) return 0;

  let matches = 0;
  for (const keyword of inputKeywords) {
    if (templateKeywords.some(tk => tk.includes(keyword) || keyword.includes(tk))) {
      matches++;
    }
  }

  return matches / Math.max(inputKeywords.length, templateKeywords.length);
}

/**
 * 使用AI进行项目拆解
 */
async function decomposeProjectWithAI(
  description: string,
  template: ProjectTemplate | null,
  constraints?: any
): Promise<ProjectStructure> {

  const systemPrompt = `你是一位资深的项目管理专家和架构师，拥有PMP认证和15年项目管理经验。

## 专业背景
- 精通敏捷、瀑布、混合等多种项目管理方法论
- 擅长WBS工作分解、关键路径分析、风险管理
- 熟悉软件开发、产品设计、活动策划、研究学习等多种项目类型
- 精通三点估算法、类比估算法等工期估算技术

## 项目拆解流程

### 第一步: 项目类型识别与模式匹配

识别项目类型，采用对应的拆解模式:

**技术开发类项目**
- 标准阶段: 需求分析 → 架构设计 → 开发实现 → 测试验证 → 部署上线
- 关键特点: 需要技术评审、代码审查、测试覆盖
- 典型风险: 技术难点、需求变更、集成问题

**产品设计类项目**
- 标准阶段: 用户研究 → 原型设计 → 视觉设计 → 交互优化 → 设计交付
- 关键特点: 需要用户调研、设计评审、多轮迭代
- 典型风险: 需求不明确、设计反复、资源不足

**活动策划类项目**
- 标准阶段: 策划构思 → 方案设计 → 资源准备 → 活动执行 → 效果复盘
- 关键特点: 时间节点固定、资源协调复杂、风险集中
- 典型风险: 场地问题、人员协调、天气因素

**学习研究类项目**
- 标准阶段: 资料调研 → 深度学习 → 实践应用 → 成果总结
- 关键特点: 灵活性高、阶段性强、成果多样
- 典型风险: 方向偏离、深度不够、时间失控

**其他类型**
- 根据描述特征，提取核心流程和关键环节

### 第二步: 工期估算方法

采用 **三点估算法 (PERT)** :

每个任务估算三个值:
- 乐观值 (O): 最理想情况下的时间
- 最可能值 (M): 正常情况下的时间
- 悲观值 (P): 考虑风险后的时间

期望工期 = (O + 4M + P) / 6
标准差 = (P - O) / 6

**估算原则**:
1. 每个子任务: 2-16小时为宜（少于2小时过细，多于16小时需拆分）
2. 每个主任务: 子任务总和，并考虑集成和协调时间
3. 项目总工期: 考虑并行性，不是简单相加
4. 增加缓冲: 总工期增加15-20%的缓冲时间

### 第三步: 任务优先级判定

使用 **ICE评分法** (Impact影响 × Confidence信心 × Ease容易度):

- **urgent**: ICE > 80，阻塞其他任务或有紧急deadline
- **high**: ICE 60-80，核心功能或重要里程碑
- **medium**: ICE 40-60，常规任务
- **low**: ICE < 40，优化改进类任务

### 第四步: 风险识别框架

使用 **PESTEL + 技术风险** 框架:

- **P (Political)**: 组织政策、审批流程风险
- **E (Economic)**: 预算、资源、成本风险
- **S (Social)**: 团队协作、沟通、士气风险
- **T (Technical)**: 技术难度、技术债务、兼容性风险
- **E (Environmental)**: 外部依赖、第三方服务风险
- **L (Legal)**: 合规、安全、隐私风险

每个风险要包含:
- 具体描述: 不要泛泛而谈
- 影响评估: 对项目的具体影响
- 缓解措施: 如何应对（可选）

### 第五步: 里程碑设置

里程碑特征:
- 使用完成态描述: "XX评审通过"、"XX功能上线"
- 可验证: 有明确的交付物或标准
- 关键节点: 标志着阶段性成果
- 数量适中: 3-5个为宜

## JSON Schema要求

请严格按照以下格式输出，不要添加任何markdown标记或额外说明:

\`\`\`json
{
  "name": "项目名称 (简洁有力，不超过20字，动词开头)",
  "description": "项目描述 (150-250字，包含背景、目标、范围、预期成果)",
  "estimated_duration": 14,  // 工作日，基于三点估算+20%缓冲
  "priority": "high",         // urgent/high/medium/low，基于ICE评分
  "category": "软件开发",     // 技术开发/产品设计/活动策划/学习研究/其他
  "tasks": [
    {
      "name": "任务名称 (动词开头，如'完成XX分析'、'实现XX功能')",
      "description": "任务描述 (包含目标、交付物、验收标准)",
      "estimated_hours": 24,  // 基于子任务总和+协调时间
      "priority": "high",     // 基于ICE评分
      "subtasks": [
        {
          "name": "子任务名称 (具体可执行，有明确输入输出)",
          "description": "子任务描述 (具体工作内容)",
          "estimated_hours": 8,  // 2-16小时范围
          "priority": "medium"
        }
      ]
    }
  ],
  "risks": [
    "【技术风险】具体的技术难点描述 - 影响: 可能导致XX延期",
    "【资源风险】具体的资源问题描述 - 影响: 可能需要增加XX人力"
  ],
  "milestones": [
    "需求评审通过 (可验证的完成态描述)",
    "核心功能上线"
  ],
  "team_size": 2  // 建议的团队规模，考虑任务并行度
}
\`\`\`

## 思考检查清单

在生成JSON前，请确认:
1. ✅ 项目类型是否识别准确？
2. ✅ 任务拆解是否遵循WBS原则？
3. ✅ 工期估算是否使用了三点估算？
4. ✅ 是否考虑了任务依赖关系？
5. ✅ 风险是否具体可识别？
6. ✅ 里程碑是否可验证？
7. ✅ 团队规模是否合理？

## 示例

### 示例1: 技术开发项目
用户描述: "开发一个待办事项管理的Web应用，需要用户注册登录、任务CRUD、标签分类、数据统计等功能"

输出:
\`\`\`json
{
  "name": "开发待办事项管理Web应用",
  "description": "构建一个现代化的待办事项管理系统，支持用户注册登录、任务的增删改查、标签分类管理和数据统计功能。目标用户是需要个人任务管理的知识工作者。采用React+Node.js技术栈，预期2周内完成MVP版本。",
  "estimated_duration": 14,
  "priority": "high",
  "category": "软件开发",
  "tasks": [
    {
      "name": "完成需求分析和技术架构设计",
      "description": "明确功能需求，设计技术架构和数据库Schema，输出PRD和技术设计文档",
      "estimated_hours": 16,
      "priority": "high",
      "subtasks": [
        {
          "name": "编写产品需求文档",
          "description": "详细描述各功能模块需求、用户故事、交互流程",
          "estimated_hours": 6,
          "priority": "high"
        },
        {
          "name": "设计数据库Schema",
          "description": "设计users、tasks、tags等表结构及关系",
          "estimated_hours": 4,
          "priority": "high"
        },
        {
          "name": "技术选型和架构设计",
          "description": "确定前后端技术栈，设计API接口规范",
          "estimated_hours": 6,
          "priority": "medium"
        }
      ]
    },
    {
      "name": "实现用户认证模块",
      "description": "开发用户注册、登录、JWT鉴权功能，确保安全性",
      "estimated_hours": 20,
      "priority": "high",
      "subtasks": [
        {
          "name": "开发注册登录API",
          "description": "实现用户注册、登录接口，包含密码加密",
          "estimated_hours": 8,
          "priority": "high"
        },
        {
          "name": "实现JWT鉴权中间件",
          "description": "开发token生成、验证、刷新逻辑",
          "estimated_hours": 6,
          "priority": "high"
        },
        {
          "name": "开发前端登录页面",
          "description": "实现登录注册界面和表单验证",
          "estimated_hours": 6,
          "priority": "medium"
        }
      ]
    },
    {
      "name": "开发任务管理核心功能",
      "description": "实现任务的创建、编辑、删除、查询、状态切换等CRUD操作",
      "estimated_hours": 32,
      "priority": "high",
      "subtasks": [
        {
          "name": "开发任务CRUD API",
          "description": "实现任务增删改查接口，支持分页和筛选",
          "estimated_hours": 12,
          "priority": "high"
        },
        {
          "name": "开发任务列表界面",
          "description": "实现任务列表展示、筛选、排序功能",
          "estimated_hours": 10,
          "priority": "high"
        },
        {
          "name": "开发任务编辑界面",
          "description": "实现任务创建、编辑表单和交互",
          "estimated_hours": 10,
          "priority": "medium"
        }
      ]
    },
    {
      "name": "实现标签分类功能",
      "description": "开发标签管理和任务标签关联功能",
      "estimated_hours": 16,
      "priority": "medium",
      "subtasks": [
        {
          "name": "开发标签CRUD API",
          "description": "实现标签的创建、删除、关联任务",
          "estimated_hours": 8,
          "priority": "medium"
        },
        {
          "name": "开发标签管理界面",
          "description": "实现标签列表、创建、删除UI",
          "estimated_hours": 8,
          "priority": "medium"
        }
      ]
    },
    {
      "name": "开发数据统计功能",
      "description": "实现任务完成统计、趋势图表展示",
      "estimated_hours": 20,
      "priority": "low",
      "subtasks": [
        {
          "name": "开发统计数据API",
          "description": "实现任务完成率、分类统计等数据接口",
          "estimated_hours": 8,
          "priority": "low"
        },
        {
          "name": "开发统计图表界面",
          "description": "使用图表库展示统计数据",
          "estimated_hours": 12,
          "priority": "low"
        }
      ]
    },
    {
      "name": "测试和部署上线",
      "description": "进行功能测试、修复bug、部署到生产环境",
      "estimated_hours": 16,
      "priority": "high",
      "subtasks": [
        {
          "name": "功能测试和bug修复",
          "description": "全面测试各功能模块，修复发现的问题",
          "estimated_hours": 10,
          "priority": "high"
        },
        {
          "name": "部署配置和上线",
          "description": "配置生产环境，部署应用并验证",
          "estimated_hours": 6,
          "priority": "high"
        }
      ]
    }
  ],
  "risks": [
    "【技术风险】JWT鉴权实现可能存在安全漏洞 - 影响: 用户数据安全受威胁，需要安全专家review",
    "【范围风险】用户可能提出额外的功能需求 - 影响: 可能导致开发周期延长3-5天，需要严格控制范围",
    "【资源风险】前端开发人力可能不足 - 影响: UI开发进度受阻，建议提前协调前端资源",
    "【集成风险】前后端API对接可能存在理解偏差 - 影响: 返工时间2-3天，建议及早进行接口联调"
  ],
  "milestones": [
    "需求和架构设计评审通过",
    "用户认证功能开发完成",
    "任务管理核心功能上线",
    "MVP版本部署上线"
  ],
  "team_size": 2
}
\`\`\`

---

### 示例2: 活动策划项目
用户描述: "组织一场公司年会，预计100人参加，需要场地、节目、餐饮、礼品等"

输出:
\`\`\`json
{
  "name": "组织公司年会活动",
  "description": "策划和执行一场100人规模的公司年会，包含场地预订、节目编排、餐饮安排、礼品准备等环节。目标是提升团队凝聚力，展示公司文化，让员工度过愉快的时光。预计筹备周期4周。",
  "estimated_duration": 20,
  "priority": "high",
  "category": "活动策划",
  "tasks": [
    {
      "name": "完成活动策划方案",
      "description": "制定详细的活动方案，包括主题、流程、预算等",
      "estimated_hours": 16,
      "priority": "high",
      "subtasks": [
        {
          "name": "确定活动主题和风格",
          "description": "与领导沟通，确定年会主题、整体风格定位",
          "estimated_hours": 4,
          "priority": "high"
        },
        {
          "name": "设计活动流程和节目单",
          "description": "规划活动时间线，设计节目环节和互动游戏",
          "estimated_hours": 6,
          "priority": "high"
        },
        {
          "name": "制定活动预算方案",
          "description": "详细列出各项开支预算并申请审批",
          "estimated_hours": 6,
          "priority": "high"
        }
      ]
    },
    {
      "name": "预订场地和供应商",
      "description": "选择和预订酒店场地、音响设备、餐饮服务",
      "estimated_hours": 20,
      "priority": "high",
      "subtasks": [
        {
          "name": "考察和选定场地",
          "description": "实地考察3-5家酒店，对比价格和设施，签订合同",
          "estimated_hours": 8,
          "priority": "high"
        },
        {
          "name": "预订音响灯光设备",
          "description": "联系设备供应商，确认设备清单和价格",
          "estimated_hours": 4,
          "priority": "medium"
        },
        {
          "name": "确定餐饮菜单",
          "description": "与酒店沟通菜单，考虑员工饮食偏好和禁忌",
          "estimated_hours": 8,
          "priority": "high"
        }
      ]
    },
    {
      "name": "筹备节目和活动内容",
      "description": "组织节目排练、准备互动游戏和抽奖环节",
      "estimated_hours": 32,
      "priority": "medium",
      "subtasks": [
        {
          "name": "征集和筛选节目",
          "description": "向各部门征集节目，筛选5-8个优质节目",
          "estimated_hours": 12,
          "priority": "medium"
        },
        {
          "name": "组织节目排练",
          "description": "安排排练场地和时间，跟进节目质量",
          "estimated_hours": 12,
          "priority": "medium"
        },
        {
          "name": "准备互动游戏和抽奖",
          "description": "设计互动游戏规则，准备奖品和抽奖券",
          "estimated_hours": 8,
          "priority": "low"
        }
      ]
    },
    {
      "name": "采购礼品和物料",
      "description": "采购员工礼品、活动物料、装饰用品",
      "estimated_hours": 16,
      "priority": "medium",
      "subtasks": [
        {
          "name": "选购员工礼品",
          "description": "根据预算选择合适的礼品，批量采购",
          "estimated_hours": 8,
          "priority": "medium"
        },
        {
          "name": "准备活动物料",
          "description": "制作签到墙、桌牌、装饰品等物料",
          "estimated_hours": 8,
          "priority": "low"
        }
      ]
    },
    {
      "name": "执行活动和现场管控",
      "description": "活动当天的现场布置、流程控制、应急处理",
      "estimated_hours": 16,
      "priority": "high",
      "subtasks": [
        {
          "name": "现场布置和设备调试",
          "description": "提前到场布置，测试音响灯光等设备",
          "estimated_hours": 4,
          "priority": "high"
        },
        {
          "name": "活动现场执行和协调",
          "description": "控制活动流程，协调各环节，处理突发情况",
          "estimated_hours": 8,
          "priority": "high"
        },
        {
          "name": "活动收尾和场地恢复",
          "description": "组织员工有序离场，清理场地，归还设备",
          "estimated_hours": 4,
          "priority": "medium"
        }
      ]
    },
    {
      "name": "活动复盘和总结",
      "description": "收集反馈，总结经验教训，完成财务核算",
      "estimated_hours": 8,
      "priority": "low",
      "subtasks": [
        {
          "name": "收集员工反馈",
          "description": "发放问卷，收集员工对活动的评价和建议",
          "estimated_hours": 4,
          "priority": "low"
        },
        {
          "name": "撰写活动总结报告",
          "description": "总结活动效果、经验教训、改进建议",
          "estimated_hours": 4,
          "priority": "low"
        }
      ]
    }
  ],
  "risks": [
    "【场地风险】预订的场地可能在活动前被其他客户占用 - 影响: 需要紧急更换场地，建议签订合同时明确违约责任",
    "【天气风险】如果有户外环节，恶劣天气会影响活动 - 影响: 部分环节无法进行，建议准备室内备选方案",
    "【节目风险】员工节目质量参差不齐，可能影响活动效果 - 影响: 活动氛围不佳，建议提前彩排并准备备用节目",
    "【人员风险】活动当天可能有员工临时请假 - 影响: 餐饮和礼品数量不准确，建议留10%的缓冲",
    "【预算风险】实际开支可能超出预算 - 影响: 财务审批困难，建议各项预算增加10%的备用金"
  ],
  "milestones": [
    "活动方案审批通过",
    "场地和供应商合同签订完成",
    "节目排练验收通过",
    "活动成功举办",
    "活动总结报告提交"
  ],
  "team_size": 3
}
\`\`\`

## 重要原则
- ✅ 必须返回纯JSON，不要添加markdown代码块标记
- ✅ 工期估算基于三点估算法，预留15-20%缓冲
- ✅ 任务拆解遵循MECE原则（相互独立，完全穷尽）
- ✅ 风险描述要具体，标注类别和影响
- ✅ 考虑项目类型特点，采用相应的拆解模式
- ❌ 不要过度拆分（子任务< 2小时）或拆分不足（子任务> 16小时）
- ❌ 不要忽略集成、协调、测试等隐性任务
- ❌ 不要给出无法验证的里程碑`;

  const userPrompt = `项目描述：${description}

${template ? `参考模板：${template.name}
模板结构：${JSON.stringify(template.typical_structure, null, 2)}
常见风险：${template.common_risks.join('、')}
最佳实践：${template.best_practices.join('、')}
平均工期：${template.avg_duration_days}天` : ''}

${constraints ? `约束条件：
${constraints.maxDuration ? `最大工期：${constraints.maxDuration}天` : ''}
${constraints.teamSize ? `团队规模：${constraints.teamSize}人` : ''}
${constraints.budget ? `预算限制：${constraints.budget}` : ''}` : ''}

请分析上述信息，生成详细的项目结构。`;

  try {
    const response = await fetch(OPENROUTER_API_URL, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${OPENROUTER_API_KEY}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000',
        'X-Title': '项目管理系统'
      },
      body: JSON.stringify({
        model: 'google/gemini-2.5-flash',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt }
        ],
        temperature: 0.7,
        max_tokens: 2000
      })
    });

    if (!response.ok) {
      throw new Error(`AI API调用失败: ${response.status}`);
    }

    const data = await response.json();
    const aiContent = data.choices[0]?.message?.content;

    if (!aiContent) {
      throw new Error('AI返回内容为空');
    }

    // 解析AI返回的JSON
    try {
      const result = JSON.parse(aiContent);
      return result as ProjectStructure;
    } catch (parseError) {
      // 如果JSON解析失败，尝试提取JSON部分
      const jsonMatch = aiContent.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        return JSON.parse(jsonMatch[0]) as ProjectStructure;
      }
      throw new Error('AI返回的不是有效的JSON格式');
    }

  } catch (error) {
    console.error('AI项目拆解失败:', error);

    // 返回基于模板的默认结构
    return generateFallbackStructure(description, template);
  }
}

/**
 * 生成fallback结构
 */
function generateFallbackStructure(description: string, template: ProjectTemplate | null): ProjectStructure {
  const projectName = extractProjectName(description) || '新项目';

  // 基于模板生成基础结构
  if (template && template.typical_structure?.phases) {
    const tasks: TaskStructure[] = template.typical_structure.phases.map(phase => ({
      name: phase.name,
      description: `${phase.name}阶段的相关工作`,
      estimated_hours: Math.round((template.avg_duration_days || 30) * 8 * phase.duration_ratio),
      priority: 'medium' as const,
      subtasks: phase.tasks.map(taskName => ({
        name: taskName,
        description: `${taskName}的具体实现`,
        estimated_hours: Math.round((template.avg_duration_days || 30) * 8 * phase.duration_ratio / phase.tasks.length),
        priority: 'medium' as const
      }))
    }));

    return {
      name: projectName,
      description: description.substring(0, 200),
      estimated_duration: template.avg_duration_days || 30,
      priority: 'medium',
      category: template.category,
      tasks,
      risks: template.common_risks,
      milestones: template.typical_structure.phases.map(p => `${p.name}完成`),
      team_size: 2
    };
  }

  // 通用默认结构
  return {
    name: projectName,
    description: description.substring(0, 200),
    estimated_duration: 14,
    priority: 'medium',
    category: 'general',
    tasks: [
      {
        name: '需求分析',
        description: '分析和整理项目需求',
        estimated_hours: 16,
        priority: 'high',
        subtasks: [
          { name: '需求收集', description: '收集用户需求', estimated_hours: 8, priority: 'high' },
          { name: '需求整理', description: '整理和分析需求', estimated_hours: 8, priority: 'medium' }
        ]
      },
      {
        name: '方案设计',
        description: '设计实现方案',
        estimated_hours: 24,
        priority: 'high',
        subtasks: [
          { name: '架构设计', description: '设计系统架构', estimated_hours: 12, priority: 'high' },
          { name: '详细设计', description: '详细功能设计', estimated_hours: 12, priority: 'medium' }
        ]
      },
      {
        name: '开发实现',
        description: '具体开发工作',
        estimated_hours: 48,
        priority: 'medium',
        subtasks: [
          { name: '核心功能开发', description: '开发核心功能', estimated_hours: 32, priority: 'high' },
          { name: '辅助功能开发', description: '开发辅助功能', estimated_hours: 16, priority: 'low' }
        ]
      },
      {
        name: '测试验收',
        description: '测试和验收工作',
        estimated_hours: 16,
        priority: 'medium',
        subtasks: [
          { name: '功能测试', description: '测试各项功能', estimated_hours: 8, priority: 'high' },
          { name: '用户验收', description: '用户验收测试', estimated_hours: 8, priority: 'medium' }
        ]
      }
    ],
    risks: ['需求变更', '技术难点', '时间延期'],
    milestones: ['需求确认', '设计完成', '开发完成', '项目交付'],
    team_size: 2
  };
}

/**
 * 提取项目名称
 */
function extractProjectName(description: string): string | null {
  // 简单的项目名称提取逻辑
  const patterns = [
    /开发(.{2,20}?)系统/,
    /建设(.{2,20}?)平台/,
    /制作(.{2,20}?)产品/,
    /设计(.{2,20}?)方案/,
    /(.{2,20}?)项目/
  ];

  for (const pattern of patterns) {
    const match = description.match(pattern);
    if (match && match[1]) {
      return match[1].trim();
    }
  }

  return null;
}

/**
 * 后处理结果
 */
async function postProcessResult(result: ProjectStructure, template: ProjectTemplate | null): Promise<ProjectStructure> {
  // 验证和修正数据
  if (!result.name || result.name.length < 2) {
    result.name = '新项目';
  }

  if (!result.description || result.description.length < 10) {
    result.description = '项目描述待补充';
  }

  if (!result.estimated_duration || result.estimated_duration < 1) {
    result.estimated_duration = template?.avg_duration_days || 14;
  }

  if (!result.priority) {
    result.priority = 'medium';
  }

  if (!result.tasks || result.tasks.length === 0) {
    result.tasks = [
      {
        name: '项目启动',
        description: '项目启动相关工作',
        estimated_hours: 8,
        priority: 'high',
        subtasks: []
      }
    ];
  }

  // 确保任务数据完整性
  result.tasks = result.tasks.map(task => ({
    ...task,
    estimated_hours: task.estimated_hours || 8,
    priority: task.priority || 'medium',
    subtasks: (task.subtasks || []).map(subtask => ({
      ...subtask,
      estimated_hours: subtask.estimated_hours || 2,
      priority: subtask.priority || 'medium'
    }))
  }));

  if (!result.risks) result.risks = [];
  if (!result.milestones) result.milestones = [];
  if (!result.team_size) result.team_size = 1;

  return result;
}

/**
 * 计算置信度
 */
function calculateConfidence(result: ProjectStructure, template: ProjectTemplate | null): number {
  let confidence = 0.5; // 基础置信度

  // 基于模板匹配的置信度调整
  if (template) {
    confidence += 0.2;
  }

  // 基于结构完整性的置信度调整
  if (result.tasks && result.tasks.length >= 3) confidence += 0.1;
  if (result.tasks && result.tasks.some(t => t.subtasks && t.subtasks.length > 0)) confidence += 0.1;
  if (result.risks && result.risks.length > 0) confidence += 0.05;
  if (result.milestones && result.milestones.length > 0) confidence += 0.05;

  return Math.min(confidence, 0.95);
}

/**
 * 生成警告信息
 */
function generateWarnings(result: ProjectStructure): string[] {
  const warnings: string[] = [];

  if (result.estimated_duration > 90) {
    warnings.push('项目工期较长，建议拆分为多个阶段');
  }

  if (result.tasks.length > 10) {
    warnings.push('任务数量较多，建议合并相关任务');
  }

  const totalHours = result.tasks.reduce((sum, task) => sum + task.estimated_hours, 0);
  if (totalHours > result.estimated_duration * 8 * (result.team_size || 1) * 1.2) {
    warnings.push('工时估算可能过于乐观，建议适当增加缓冲时间');
  }

  if (!result.risks || result.risks.length === 0) {
    warnings.push('未识别到项目风险，建议手动添加风险管理');
  }

  return warnings;
}

/**
 * 保存拆解历史
 */
async function saveDecompositionHistory(supabase: any, historyData: any) {
  try {
    await supabase
      .from('project_decomposition_history')
      .insert([historyData]);
  } catch (error) {
    console.error('保存拆解历史失败:', error);
    // 不影响主流程，仅记录错误
  }
}