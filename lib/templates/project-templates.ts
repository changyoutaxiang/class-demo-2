/**
 * 项目模板定义
 */

export interface ProjectTemplate {
  id: string;
  name: string;
  description: string;
  category: 'development' | 'marketing' | 'design' | 'research' | 'general';
  icon: string;
  structure: {
    goals?: string;
    priority: 'low' | 'medium' | 'high' | 'urgent';
    estimatedDuration: string;
    tasks: TaskTemplate[];
  };
}

export interface TaskTemplate {
  name: string;
  description: string;
  priority: 'low' | 'medium' | 'high' | 'urgent';
  estimatedHours: number;
  subtasks?: SubtaskTemplate[];
  dependencies?: string[];
}

export interface SubtaskTemplate {
  name: string;
  description: string;
  estimatedHours: number;
}

/**
 * 预定义的项目模板
 */
export const PROJECT_TEMPLATES: ProjectTemplate[] = [
  {
    id: 'web-app',
    name: 'Web应用开发',
    description: '标准的Web应用开发项目模板，包含前后端开发、测试和部署',
    category: 'development',
    icon: '🌐',
    structure: {
      goals: '开发一个完整的Web应用程序',
      priority: 'high',
      estimatedDuration: '8周',
      tasks: [
        {
          name: '需求分析与设计',
          description: '分析业务需求，设计系统架构和界面',
          priority: 'high',
          estimatedHours: 24,
          subtasks: [
            { name: '需求收集与分析', description: '收集并分析业务需求', estimatedHours: 8 },
            { name: '系统架构设计', description: '设计系统架构和技术选型', estimatedHours: 8 },
            { name: 'UI/UX设计', description: '设计用户界面和交互', estimatedHours: 8 }
          ]
        },
        {
          name: '前端开发',
          description: '实现用户界面和交互功能',
          priority: 'high',
          estimatedHours: 60,
          subtasks: [
            { name: '页面布局开发', description: '实现基础页面布局', estimatedHours: 16 },
            { name: '组件开发', description: '开发可复用组件', estimatedHours: 20 },
            { name: '业务逻辑实现', description: '实现业务功能', estimatedHours: 24 }
          ],
          dependencies: ['需求分析与设计']
        },
        {
          name: '后端开发',
          description: '实现服务端逻辑和数据处理',
          priority: 'high',
          estimatedHours: 60,
          subtasks: [
            { name: '数据库设计', description: '设计数据库结构', estimatedHours: 12 },
            { name: 'API开发', description: '开发RESTful API', estimatedHours: 28 },
            { name: '业务逻辑实现', description: '实现核心业务逻辑', estimatedHours: 20 }
          ],
          dependencies: ['需求分析与设计']
        },
        {
          name: '测试与优化',
          description: '进行系统测试和性能优化',
          priority: 'medium',
          estimatedHours: 32,
          subtasks: [
            { name: '单元测试', description: '编写并执行单元测试', estimatedHours: 12 },
            { name: '集成测试', description: '进行系统集成测试', estimatedHours: 10 },
            { name: '性能优化', description: '优化系统性能', estimatedHours: 10 }
          ],
          dependencies: ['前端开发', '后端开发']
        },
        {
          name: '部署与上线',
          description: '部署系统到生产环境',
          priority: 'medium',
          estimatedHours: 16,
          subtasks: [
            { name: '环境配置', description: '配置生产环境', estimatedHours: 6 },
            { name: '部署脚本', description: '编写部署脚本', estimatedHours: 4 },
            { name: '上线监控', description: '监控系统运行状态', estimatedHours: 6 }
          ],
          dependencies: ['测试与优化']
        }
      ]
    }
  },
  {
    id: 'mobile-app',
    name: '移动应用开发',
    description: 'iOS/Android移动应用开发项目模板',
    category: 'development',
    icon: '📱',
    structure: {
      goals: '开发跨平台移动应用',
      priority: 'high',
      estimatedDuration: '10周',
      tasks: [
        {
          name: '产品设计',
          description: '设计产品功能和用户体验',
          priority: 'high',
          estimatedHours: 32,
          subtasks: [
            { name: '市场调研', description: '调研市场需求和竞品', estimatedHours: 12 },
            { name: '原型设计', description: '设计产品原型', estimatedHours: 12 },
            { name: 'UI设计', description: '设计视觉界面', estimatedHours: 8 }
          ]
        },
        {
          name: '客户端开发',
          description: '开发移动端应用',
          priority: 'high',
          estimatedHours: 80,
          subtasks: [
            { name: '框架搭建', description: '搭建项目基础框架', estimatedHours: 16 },
            { name: '核心功能开发', description: '实现核心业务功能', estimatedHours: 40 },
            { name: '界面实现', description: '实现用户界面', estimatedHours: 24 }
          ]
        },
        {
          name: '后端服务',
          description: '开发后端API服务',
          priority: 'high',
          estimatedHours: 48,
          subtasks: [
            { name: 'API设计', description: '设计API接口', estimatedHours: 8 },
            { name: '服务开发', description: '开发后端服务', estimatedHours: 32 },
            { name: '数据库开发', description: '设计和实现数据库', estimatedHours: 8 }
          ]
        },
        {
          name: '测试发布',
          description: '测试和发布应用',
          priority: 'medium',
          estimatedHours: 24,
          subtasks: [
            { name: '功能测试', description: '进行功能测试', estimatedHours: 8 },
            { name: '兼容性测试', description: '测试设备兼容性', estimatedHours: 8 },
            { name: '应用发布', description: '发布到应用商店', estimatedHours: 8 }
          ]
        }
      ]
    }
  },
  {
    id: 'ai-ml-project',
    name: 'AI/机器学习项目',
    description: '人工智能和机器学习项目开发模板',
    category: 'research',
    icon: '🤖',
    structure: {
      goals: '开发AI/ML解决方案',
      priority: 'high',
      estimatedDuration: '12周',
      tasks: [
        {
          name: '问题定义与数据准备',
          description: '定义问题并准备训练数据',
          priority: 'high',
          estimatedHours: 40,
          subtasks: [
            { name: '问题分析', description: '分析业务问题', estimatedHours: 8 },
            { name: '数据收集', description: '收集训练数据', estimatedHours: 16 },
            { name: '数据预处理', description: '清洗和预处理数据', estimatedHours: 16 }
          ]
        },
        {
          name: '模型开发',
          description: '开发和训练机器学习模型',
          priority: 'high',
          estimatedHours: 60,
          subtasks: [
            { name: '特征工程', description: '提取和选择特征', estimatedHours: 16 },
            { name: '模型选择', description: '选择合适的算法', estimatedHours: 12 },
            { name: '模型训练', description: '训练和调优模型', estimatedHours: 32 }
          ]
        },
        {
          name: '模型评估',
          description: '评估模型性能',
          priority: 'high',
          estimatedHours: 24,
          subtasks: [
            { name: '性能测试', description: '测试模型性能', estimatedHours: 12 },
            { name: '结果分析', description: '分析评估结果', estimatedHours: 8 },
            { name: '模型优化', description: '优化模型参数', estimatedHours: 4 }
          ]
        },
        {
          name: '部署与集成',
          description: '部署模型到生产环境',
          priority: 'medium',
          estimatedHours: 32,
          subtasks: [
            { name: 'API开发', description: '开发模型API', estimatedHours: 16 },
            { name: '容器化部署', description: '容器化和部署', estimatedHours: 8 },
            { name: '监控配置', description: '配置监控和告警', estimatedHours: 8 }
          ]
        }
      ]
    }
  },
  {
    id: 'marketing-campaign',
    name: '营销活动策划',
    description: '市场营销活动策划和执行模板',
    category: 'marketing',
    icon: '📣',
    structure: {
      goals: '策划并执行营销活动',
      priority: 'medium',
      estimatedDuration: '4周',
      tasks: [
        {
          name: '活动策划',
          description: '制定活动方案',
          priority: 'high',
          estimatedHours: 24,
          subtasks: [
            { name: '目标设定', description: '设定活动目标', estimatedHours: 4 },
            { name: '方案设计', description: '设计活动方案', estimatedHours: 12 },
            { name: '预算制定', description: '制定活动预算', estimatedHours: 8 }
          ]
        },
        {
          name: '内容创作',
          description: '创作营销内容',
          priority: 'high',
          estimatedHours: 32,
          subtasks: [
            { name: '文案撰写', description: '撰写营销文案', estimatedHours: 12 },
            { name: '视觉设计', description: '设计视觉素材', estimatedHours: 16 },
            { name: '视频制作', description: '制作宣传视频', estimatedHours: 4 }
          ]
        },
        {
          name: '渠道投放',
          description: '进行渠道投放',
          priority: 'medium',
          estimatedHours: 16,
          subtasks: [
            { name: '渠道选择', description: '选择投放渠道', estimatedHours: 4 },
            { name: '投放执行', description: '执行投放计划', estimatedHours: 8 },
            { name: '投放监控', description: '监控投放效果', estimatedHours: 4 }
          ]
        },
        {
          name: '效果分析',
          description: '分析活动效果',
          priority: 'medium',
          estimatedHours: 12,
          subtasks: [
            { name: '数据收集', description: '收集活动数据', estimatedHours: 4 },
            { name: '效果评估', description: '评估活动效果', estimatedHours: 4 },
            { name: '报告撰写', description: '撰写活动报告', estimatedHours: 4 }
          ]
        }
      ]
    }
  },
  {
    id: 'product-design',
    name: '产品设计项目',
    description: 'UI/UX产品设计项目模板',
    category: 'design',
    icon: '🎨',
    structure: {
      goals: '完成产品设计方案',
      priority: 'medium',
      estimatedDuration: '6周',
      tasks: [
        {
          name: '用户研究',
          description: '研究目标用户需求',
          priority: 'high',
          estimatedHours: 24,
          subtasks: [
            { name: '用户访谈', description: '进行用户深度访谈', estimatedHours: 12 },
            { name: '用户画像', description: '创建用户画像', estimatedHours: 6 },
            { name: '需求分析', description: '分析用户需求', estimatedHours: 6 }
          ]
        },
        {
          name: '交互设计',
          description: '设计产品交互流程',
          priority: 'high',
          estimatedHours: 32,
          subtasks: [
            { name: '信息架构', description: '设计信息架构', estimatedHours: 8 },
            { name: '原型设计', description: '设计低保真原型', estimatedHours: 16 },
            { name: '交互流程', description: '设计交互流程', estimatedHours: 8 }
          ]
        },
        {
          name: '视觉设计',
          description: '完成视觉设计方案',
          priority: 'medium',
          estimatedHours: 40,
          subtasks: [
            { name: '设计系统', description: '建立设计系统', estimatedHours: 12 },
            { name: '界面设计', description: '设计界面样式', estimatedHours: 20 },
            { name: '动效设计', description: '设计交互动效', estimatedHours: 8 }
          ]
        },
        {
          name: '设计验证',
          description: '验证设计方案',
          priority: 'medium',
          estimatedHours: 16,
          subtasks: [
            { name: '可用性测试', description: '进行可用性测试', estimatedHours: 8 },
            { name: '设计评审', description: '组织设计评审', estimatedHours: 4 },
            { name: '设计迭代', description: '根据反馈迭代', estimatedHours: 4 }
          ]
        }
      ]
    }
  }
];

/**
 * 根据模板创建项目结构
 */
export function createProjectFromTemplate(
  template: ProjectTemplate,
  projectName: string,
  projectGroupId: string
) {
  return {
    project: {
      name: projectName,
      description: template.description,
      project_group_id: projectGroupId,
      goals: template.structure.goals,
      priority: template.structure.priority,
      status: 'planning',
      progress_percentage: 0
    },
    tasks: template.structure.tasks.map((task, index) => ({
      ...task,
      status: 'todo',
      position: index,
      actual_hours: 0
    }))
  };
}

/**
 * 获取模板分类
 */
export const TEMPLATE_CATEGORIES = [
  { value: 'development', label: '开发项目', icon: '💻' },
  { value: 'marketing', label: '营销项目', icon: '📣' },
  { value: 'design', label: '设计项目', icon: '🎨' },
  { value: 'research', label: '研究项目', icon: '🔬' },
  { value: 'general', label: '通用项目', icon: '📋' }
];