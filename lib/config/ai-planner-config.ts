/**
 * AI项目拆解助手配置
 *
 * 集中管理所有配置项、限制和常量
 */

/**
 * 输入验证配置
 */
export const INPUT_VALIDATION = {
  // 用户输入长度限制
  userInput: {
    minLength: 10, // 最少10个字符
    maxLength: 5000, // 最多5000个字符
    recommendedLength: 100, // 建议至少100个字符
  },

  // 澄清问题配置
  clarifyQuestions: {
    minQuestions: 2, // 最少2个问题
    maxQuestions: 4, // 最多4个问题
    maxRounds: 3, // 最多3轮澄清
  },

  // 任务配置
  tasks: {
    minTasks: 3, // 最少3个任务
    maxTasks: 20, // 最多20个任务
    recommendedTasks: 8, // 建议5-8个任务
  },

  // 描述长度限制
  description: {
    minLength: 20,
    maxLength: 1000,
  },
} as const;

/**
 * API 配置
 */
export const API_CONFIG = {
  // 超时设置（毫秒）
  timeout: {
    clarify: 30000, // 澄清问题：30秒
    generate: 60000, // 生成计划：60秒
    default: 30000, // 默认：30秒
  },

  // 重试配置
  retry: {
    maxRetries: 3, // 最多重试3次
    initialDelay: 1000, // 初始延迟1秒
    exponentialBackoff: true, // 启用指数退避
    retryableStatusCodes: [408, 429, 500, 502, 503, 504], // 可重试的HTTP状态码
  },

  // 限流配置（基于IP地址）
  rateLimit: {
    clarify: {
      windowMs: 60 * 1000, // 1分钟
      maxRequests: 10, // 最多10次请求
    },
    generate: {
      windowMs: 60 * 1000, // 1分钟
      maxRequests: 5, // 最多5次请求
    },
  },

  // Token限制（OpenRouter API）
  tokens: {
    clarify: {
      maxTokens: 1500,
      temperature: 'default' as const,
    },
    generate: {
      maxTokens: 3000,
      temperature: 'default' as const,
    },
  },
} as const;

/**
 * UI 配置
 */
export const UI_CONFIG = {
  // 布局分割比例
  layout: {
    inputWidth: 40, // 输入区域占40%
    previewWidth: 60, // 预览区域占60%
  },

  // 动画配置
  animation: {
    typingDelay: 50, // 打字效果延迟（毫秒）
    transitionDuration: 300, // 过渡动画时长（毫秒）
  },

  // 消息配置
  messages: {
    maxHistoryLength: 50, // 最多保留50条消息历史
  },
} as const;

/**
 * 错误消息配置
 */
export const ERROR_MESSAGES = {
  // 输入验证错误
  validation: {
    tooShort: (minLength: number) =>
      `输入内容太短，请至少输入${minLength}个字符`,
    tooLong: (maxLength: number) =>
      `输入内容太长，请不要超过${maxLength}个字符`,
    empty: '请输入项目描述',
    invalidFormat: '输入格式无效，请检查后重试',
  },

  // API 错误
  api: {
    timeout: '请求超时，请检查网络连接后重试',
    rateLimitExceeded: '请求过于频繁，请稍后再试',
    serverError: '服务器错误，请稍后重试',
    unauthorized: '未授权访问，请先登录',
    networkError: '网络连接失败，请检查您的网络',
    parseError: 'AI响应解析失败，请重试',
  },

  // 通用错误
  generic: {
    unknown: '发生未知错误，请重试',
    notFound: '请求的资源不存在',
  },
} as const;

/**
 * 成功消息配置
 */
export const SUCCESS_MESSAGES = {
  clarifyGenerated: '已生成澄清问题',
  planGenerated: '项目计划已生成',
  planExported: '项目计划已导出',
  taskEdited: '任务已更新',
  taskDeleted: '任务已删除',
} as const;

/**
 * 提示信息配置
 */
export const HINTS = {
  guided: {
    initialPrompt:
      '请简要描述您想要实现的项目，AI会通过提问帮助您完善需求（建议至少100个字符）',
    answerPrompt: '请回答上述问题，AI会根据您的回答继续提问或生成项目计划',
  },
  oneShot: {
    prompt:
      '请详细填写项目信息，包括目标、时间线、团队等，以便AI生成完整的项目计划',
  },
  preview: {
    editHint: '点击任意字段可以编辑，编辑后需要点击保存按钮',
    exportHint: '导出为Markdown文件，可以在其他工具中使用',
    regenerateHint: '重新生成项目计划，之前的修改将会丢失',
  },
} as const;

/**
 * 占位符文本
 */
export const PLACEHOLDERS = {
  guided: {
    input: '例如：我想开发一个在线课程平台...',
    answer: '输入您的回答...',
  },
  oneShot: {
    description: '详细描述您的项目需求、背景和期望...',
    goal: '例如：在3个月内上线MVP版本，获得100个付费用户',
    timeline: '例如：2024年1月1日 - 2024年3月31日',
    team: '例如：2名前端工程师、1名后端工程师、1名设计师',
  },
  task: {
    title: '任务标题',
    description: '任务描述...',
    owner: '负责人',
    estimate: '例如：5天',
    dependencies: '依赖的任务编号，用逗号分隔',
    notes: '备注信息...',
  },
} as const;

/**
 * 模式配置
 */
export const MODE_CONFIG = {
  guided: {
    label: '引导模式',
    description: 'AI通过提问帮助您完善需求',
    icon: '💬',
    recommended: true,
  },
  oneShot: {
    label: '一次性模式',
    description: '一次性提供所有信息，快速生成计划',
    icon: '⚡',
    recommended: false,
  },
} as const;

/**
 * 导出格式配置
 */
export const EXPORT_CONFIG = {
  markdown: {
    extension: '.md',
    mimeType: 'text/markdown',
  },
} as const;

/**
 * 性能监控配置
 */
export const PERFORMANCE_CONFIG = {
  // 性能阈值（毫秒）
  thresholds: {
    api: {
      warning: 5000, // API响应时间警告阈值：5秒
      error: 10000, // API响应时间错误阈值：10秒
    },
    render: {
      warning: 500, // 渲染时间警告阈值：500毫秒
      error: 1000, // 渲染时间错误阈值：1秒
    },
  },

  // 是否启用性能监控
  enabled: process.env.NODE_ENV === 'development',
} as const;

/**
 * 日志配置
 */
export const LOGGING_CONFIG = {
  // 日志级别
  level: process.env.NODE_ENV === 'development' ? 'debug' : 'info',

  // 是否在控制台输出
  consoleOutput: true,

  // 是否包含堆栈跟踪
  includeStackTrace: process.env.NODE_ENV === 'development',
} as const;
