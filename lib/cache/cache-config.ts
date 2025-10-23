/**
 * 缓存配置 - TTL（生存时间）定义
 * Task 2.4: 查询结果缓存优化
 *
 * TTL 策略：
 * - 静态数据（很少变化）: 30 分钟+
 * - 用户数据（中等频率变化）: 5-10 分钟
 * - 实时数据（频繁变化）: 1-3 分钟
 */

export const CacheTTL = {
  // ============================================
  // 静态/半静态数据 (变化频率低)
  // ============================================

  /**
   * 项目组列表 - 30 分钟
   * 理由：用户很少创建/修改项目组
   */
  PROJECT_GROUPS: 30 * 60 * 1000,

  /**
   * 项目模板 - 30 分钟
   * 理由：模板是静态内容，几乎不变
   */
  PROJECT_TEMPLATES: 30 * 60 * 1000,

  /**
   * 记事本模板 - 30 分钟
   * 理由：模板是静态内容
   */
  NOTEBOOK_TEMPLATES: 30 * 60 * 1000,

  /**
   * 标签列表 - 15 分钟
   * 理由：标签变化频率较低
   */
  TAGS: 15 * 60 * 1000,

  // ============================================
  // 用户数据 (中等频率变化)
  // ============================================

  /**
   * 用户统计数据 - 5 分钟
   * 理由：统计数据计算成本高，但不需要实时更新
   */
  USER_STATS: 5 * 60 * 1000,

  /**
   * 项目统计 - 5 分钟
   * 理由：项目进度等统计数据可以有延迟
   */
  PROJECT_STATS: 5 * 60 * 1000,

  /**
   * 风险项目列表 - 5 分钟
   * 理由：风险评估不需要实时更新
   */
  RISK_PROJECTS: 5 * 60 * 1000,

  /**
   * 资源负载统计 - 5 分钟
   * 理由：资源分配查看频率较高，但变化不频繁
   */
  RESOURCE_STATS: 5 * 60 * 1000,

  /**
   * 项目列表 - 5 分钟
   * 理由：项目列表查询频繁，但创建/删除不频繁
   */
  PROJECTS_LIST: 5 * 60 * 1000,

  /**
   * 记事本列表 - 5 分钟
   * 理由：记事本列表查询频繁，但创建/删除不频繁
   */
  NOTEBOOKS_LIST: 5 * 60 * 1000,

  // ============================================
  // 实时/准实时数据 (频繁变化)
  // ============================================

  /**
   * 任务列表 - 3 分钟
   * 理由：任务状态变化频繁，但允许短暂延迟
   */
  TASKS_LIST: 3 * 60 * 1000,

  /**
   * 看板数据 - 2 分钟
   * 理由：看板拖拽频繁，缓存时间不宜过长
   */
  KANBAN_DATA: 2 * 60 * 1000,

  /**
   * 甘特图数据 - 3 分钟
   * 理由：甘特图数据计算量大，允许短暂延迟
   */
  GANTT_DATA: 3 * 60 * 1000,

  /**
   * AI 对话列表 - 2 分钟
   * 理由：对话创建频繁，但列表查询更频繁
   */
  AI_CONVERSATIONS: 2 * 60 * 1000,

  /**
   * 时间记录统计 - 3 分钟
   * 理由：时间记录创建频繁，但统计查看更频繁
   */
  TIME_ENTRIES_STATS: 3 * 60 * 1000,

  // ============================================
  // 特殊场景
  // ============================================

  /**
   * AI 生成结果 - 10 分钟
   * 理由：AI 生成成本高，相同输入结果一致
   */
  AI_GENERATION: 10 * 60 * 1000,

  /**
   * 报告数据 - 15 分钟
   * 理由：报告生成成本高，按周期查询（周报、月报）
   */
  REPORTS: 15 * 60 * 1000,

  /**
   * 搜索结果 - 1 分钟
   * 理由：搜索结果变化快，缓存时间短
   */
  SEARCH_RESULTS: 1 * 60 * 1000,
} as const;

/**
 * 缓存优先级
 * 用于缓存满时的清理策略
 */
export enum CachePriority {
  /** 低优先级 - 可以随时清除 */
  LOW = 1,
  /** 中优先级 - 缓存满时清除 */
  MEDIUM = 2,
  /** 高优先级 - 尽量保留 */
  HIGH = 3,
  /** 关键优先级 - 永久保留 */
  CRITICAL = 4,
}

/**
 * 数据类型与缓存优先级映射
 */
export const CachePriorityMap = {
  // 关键数据
  PROJECT_GROUPS: CachePriority.CRITICAL,
  PROJECT_TEMPLATES: CachePriority.CRITICAL,
  TAGS: CachePriority.HIGH,

  // 重要数据
  USER_STATS: CachePriority.HIGH,
  PROJECTS_LIST: CachePriority.HIGH,
  TASKS_LIST: CachePriority.MEDIUM,

  // 普通数据
  KANBAN_DATA: CachePriority.MEDIUM,
  NOTEBOOKS_LIST: CachePriority.MEDIUM,
  AI_CONVERSATIONS: CachePriority.MEDIUM,

  // 可清除数据
  SEARCH_RESULTS: CachePriority.LOW,
  AI_GENERATION: CachePriority.LOW,
} as const;

/**
 * 缓存预热配置
 * 应用启动时预加载的数据
 */
export const CacheWarmupConfig = {
  /** 是否启用缓存预热 */
  enabled: true,

  /** 预热数据列表 */
  items: [
    'PROJECT_GROUPS',
    'PROJECT_TEMPLATES',
    'TAGS',
  ] as const,

  /** 预热延迟（毫秒） - 避免启动时阻塞 */
  delay: 2000,
} as const;
