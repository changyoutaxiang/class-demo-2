// 缓存键管理
export const cacheKeys = {
  // 项目相关
  projects: {
    all: ['projects'] as const,
    lists: () => [...cacheKeys.projects.all, 'list'] as const,
    list: (filters: string) => [...cacheKeys.projects.lists(), { filters }] as const,
    details: () => [...cacheKeys.projects.all, 'detail'] as const,
    detail: (id: string) => [...cacheKeys.projects.details(), id] as const,
    stats: (id: string) => [...cacheKeys.projects.detail(id), 'stats'] as const,
  },

  // 任务相关
  tasks: {
    all: ['tasks'] as const,
    lists: () => [...cacheKeys.tasks.all, 'list'] as const,
    list: (projectId: string) => [...cacheKeys.tasks.lists(), { projectId }] as const,
    details: () => [...cacheKeys.tasks.all, 'detail'] as const,
    detail: (id: string) => [...cacheKeys.tasks.details(), id] as const,
  },

  // 看板相关
  kanban: {
    all: ['kanban'] as const,
    data: (projectId?: string) =>
      projectId
        ? [...cacheKeys.kanban.all, 'data', projectId] as const
        : [...cacheKeys.kanban.all, 'data'] as const,
  },

  // 甘特图相关
  gantt: {
    all: ['gantt'] as const,
    data: (projectId?: string) =>
      projectId
        ? [...cacheKeys.gantt.all, 'data', projectId] as const
        : [...cacheKeys.gantt.all, 'data'] as const,
  },

  // 日历相关
  calendar: {
    all: ['calendar'] as const,
    events: (start: string, end: string) =>
      [...cacheKeys.calendar.all, 'events', { start, end }] as const,
  },

  // 报告相关
  reports: {
    all: ['reports'] as const,
    weekly: (week: string) => [...cacheKeys.reports.all, 'weekly', week] as const,
    monthly: (month: string) => [...cacheKeys.reports.all, 'monthly', month] as const,
  },

  // 时间跟踪
  timeEntries: {
    all: ['timeEntries'] as const,
    lists: () => [...cacheKeys.timeEntries.all, 'list'] as const,
    list: (filters: any) => [...cacheKeys.timeEntries.lists(), filters] as const,
    stats: (period: string) => [...cacheKeys.timeEntries.all, 'stats', period] as const,
  },

  // AI相关
  ai: {
    all: ['ai'] as const,
    decompose: (projectId: string) => [...cacheKeys.ai.all, 'decompose', projectId] as const,
    analyze: (projectId: string) => [...cacheKeys.ai.all, 'analyze', projectId] as const,
    report: (type: string, period: string) => [...cacheKeys.ai.all, 'report', type, period] as const,
  },

  // 项目组
  projectGroups: {
    all: ['projectGroups'] as const,
    lists: () => [...cacheKeys.projectGroups.all, 'list'] as const,
  },

  // 标签
  tags: {
    all: ['tags'] as const,
    lists: () => [...cacheKeys.tags.all, 'list'] as const,
  },

  // 附件
  attachments: {
    all: ['attachments'] as const,
    lists: () => [...cacheKeys.attachments.all, 'list'] as const,
    list: (entityId: string, entityType: string) =>
      [...cacheKeys.attachments.lists(), { entityId, entityType }] as const,
  },

  // 统计数据（Task 2.4 优化）
  stats: {
    all: ['stats'] as const,
    overview: (userId: string, filters?: string) =>
      filters
        ? [...cacheKeys.stats.all, 'overview', userId, filters] as const
        : [...cacheKeys.stats.all, 'overview', userId] as const,
    projects: (userId: string, projectGroupId?: string) =>
      projectGroupId
        ? [...cacheKeys.stats.all, 'projects', userId, projectGroupId] as const
        : [...cacheKeys.stats.all, 'projects', userId] as const,
    resources: (userId: string) => [...cacheKeys.stats.all, 'resources', userId] as const,
    risks: (userId: string) => [...cacheKeys.stats.all, 'risks', userId] as const,
  },

  // 记事本/模板
  notebooks: {
    all: ['notebooks'] as const,
    lists: () => [...cacheKeys.notebooks.all, 'list'] as const,
    list: (filters?: string) =>
      filters
        ? [...cacheKeys.notebooks.lists(), filters] as const
        : [...cacheKeys.notebooks.lists()] as const,
    templates: () => [...cacheKeys.notebooks.all, 'templates'] as const,
    template: (id: string) => [...cacheKeys.notebooks.templates(), id] as const,
  },
};

// 缓存失效函数
export const invalidateCache = {
  // 失效所有项目相关缓存
  projects: () => [cacheKeys.projects.all],

  // 失效特定项目缓存
  project: (id: string) => [
    cacheKeys.projects.detail(id),
    cacheKeys.projects.stats(id),
    cacheKeys.tasks.list(id),
  ],

  // 失效所有任务相关缓存
  tasks: () => [cacheKeys.tasks.all, cacheKeys.kanban.all, cacheKeys.gantt.all],

  // 失效特定任务缓存
  task: (id: string, projectId: string) => [
    cacheKeys.tasks.detail(id),
    cacheKeys.tasks.list(projectId),
    cacheKeys.kanban.data(projectId),
    cacheKeys.gantt.data(projectId),
  ],

  // 失效看板缓存
  kanban: (projectId?: string) =>
    projectId ? [cacheKeys.kanban.data(projectId)] : [cacheKeys.kanban.all],

  // 失效甘特图缓存
  gantt: (projectId?: string) =>
    projectId ? [cacheKeys.gantt.data(projectId)] : [cacheKeys.gantt.all],

  // 失效日历缓存
  calendar: () => [cacheKeys.calendar.all],

  // 失效报告缓存
  reports: () => [cacheKeys.reports.all],

  // 失效时间记录缓存
  timeEntries: () => [cacheKeys.timeEntries.all],

  // 失效统计缓存（Task 2.4 优化）
  stats: (userId?: string) =>
    userId
      ? [cacheKeys.stats.overview(userId), cacheKeys.stats.projects(userId)]
      : [cacheKeys.stats.all],

  // 失效记事本/模板缓存
  notebooks: () => [cacheKeys.notebooks.all],

  notebook: (id: string) => [cacheKeys.notebooks.list(), cacheKeys.notebooks.template(id)],
};