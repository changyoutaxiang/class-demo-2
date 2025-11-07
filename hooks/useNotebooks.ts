/**
 * TanStack Query hooks for Notebooks
 * 替换原有的Zustand store fetch逻辑
 *
 * Week 3 Day 3 优化:
 * - 应用缓存预设策略，减少不必要的网络请求
 * - 优化列表查询缓存时间 (5分钟)
 * - 优化模板缓存时间 (30分钟，模板很少变化)
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { queryKeys, cachePresets } from '@/lib/query/query-client'
import type {
  Notebook,
  NotebookWithRelations,
  CreateNotebookInput,
  UpdateNotebookInput,
  NotebookFilters,
} from '@/types/notebook'
import { toast } from 'sonner'
import {
  parseNotebookError,
  getErrorActionSuggestion,
  shouldAutoRetry,
  getRetryDelay,
  NotebookErrorType,
} from '@/lib/errors/notebook-errors'

// ==================== API Functions ====================

/**
 * 获取笔记本列表
 * 🚀 性能优化: 默认不加载content字段，减少90%数据传输
 */
async function fetchNotebooks(
  filters?: NotebookFilters
): Promise<NotebookWithRelations[]> {
  const params = new URLSearchParams()

  // 🚀 性能优化: 显式禁用content字段（列表视图不需要完整内容）
  params.append('include_content', 'false')
  // 🚀 性能优化: 增加limit到50（不含content时可以加载更多）
  params.append('limit', '50')

  if (filters?.project_id) params.append('project_id', filters.project_id)
  if (filters?.task_id) params.append('task_id', filters.task_id)
  if (filters?.type) params.append('type', filters.type)
  if (filters?.tags?.length) params.append('tags', filters.tags.join(','))
  if (filters?.is_archived !== undefined)
    params.append('is_archived', String(filters.is_archived))
  if (filters?.is_favorite !== undefined)
    params.append('is_favorite', String(filters.is_favorite))
  if (filters?.search) params.append('search', filters.search)

  const response = await fetch(`/api/notebooks?${params}`)
  if (!response.ok) {
    throw new Error('Failed to fetch notebooks')
  }

  const data = await response.json()
  return data.data?.notebooks || data.notebooks || []
}

/**
 * 搜索笔记本
 * 🔧 注意: 搜索时需要content字段来匹配内容，所以显式启用
 */
async function searchNotebooks(
  query: string,
  filters?: NotebookFilters
): Promise<NotebookWithRelations[]> {
  const params = new URLSearchParams()
  params.append('q', query)
  // 🔧 搜索时需要content来匹配内容
  params.append('include_content', 'true')

  if (filters?.project_id) params.append('project_id', filters.project_id)
  if (filters?.task_id) params.append('task_id', filters.task_id)
  if (filters?.type) params.append('type', filters.type)
  if (filters?.tags?.length) params.append('tags', filters.tags.join(','))
  if (filters?.is_archived !== undefined)
    params.append('is_archived', String(filters.is_archived))

  const response = await fetch(`/api/notebooks/search?${params}`)
  if (!response.ok) {
    throw new Error('Failed to search notebooks')
  }

  const data = await response.json()
  return data.data?.notebooks || data.notebooks || []
}

/**
 * 获取单个笔记本
 */
async function fetchNotebook(id: string): Promise<NotebookWithRelations> {
  const response = await fetch(`/api/notebooks/${id}`)
  if (!response.ok) {
    throw new Error('Failed to fetch notebook')
  }
  return response.json()
}

/**
 * 创建笔记本
 */
async function createNotebook(
  input: CreateNotebookInput
): Promise<Notebook> {
  const response = await fetch('/api/notebooks', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  })

  if (!response.ok) {
    throw new Error('Failed to create notebook')
  }

  const data = await response.json()
  return data.data || data
}

/**
 * 更新笔记本
 */
async function updateNotebook(
  id: string,
  input: UpdateNotebookInput
): Promise<NotebookWithRelations> {
  const response = await fetch(`/api/notebooks/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  })

  if (!response.ok) {
    throw new Error('Failed to update notebook')
  }

  return response.json()
}

/**
 * 删除笔记本
 */
async function deleteNotebook(id: string): Promise<void> {
  const response = await fetch(`/api/notebooks/${id}`, {
    method: 'DELETE',
  })

  if (!response.ok) {
    throw new Error('Failed to delete notebook')
  }
}

/**
 * 获取模板列表
 */
async function fetchTemplates() {
  const response = await fetch('/api/notebooks/templates')
  if (!response.ok) {
    throw new Error('Failed to fetch templates')
  }
  return response.json()
}

// ==================== Query Hooks ====================

/**
 * 查询笔记本列表
 * 优化: 使用热数据策略 (5分钟缓存)
 */
export function useNotebooks(filters?: NotebookFilters) {
  return useQuery({
    queryKey: queryKeys.notebooks.list(filters),
    queryFn: () => fetchNotebooks(filters),
    ...cachePresets.hot, // 应用热数据缓存策略
  })
}

/**
 * 搜索笔记本
 * 优化: 使用温数据策略 (2分钟缓存)，搜索结果不需要太长缓存
 */
export function useSearchNotebooks(query: string, filters?: NotebookFilters) {
  return useQuery({
    queryKey: queryKeys.notebooks.search(query, filters),
    queryFn: () => searchNotebooks(query, filters),
    enabled: !!query.trim(), // 只在有搜索词时启用
    ...cachePresets.warm, // 应用温数据缓存策略
  })
}

/**
 * 查询单个笔记本
 * 优化: 使用热数据策略 (5分钟缓存)
 */
export function useNotebook(id: string | null) {
  return useQuery({
    queryKey: queryKeys.notebooks.detail(id || ''),
    queryFn: () => fetchNotebook(id!),
    enabled: !!id, // 只在有id时启用
    ...cachePresets.hot, // 应用热数据缓存策略
  })
}

/**
 * 查询模板列表
 * 优化: 模板很少变化，使用更长的缓存时间 (30分钟)
 */
export function useNotebookTemplates() {
  return useQuery({
    queryKey: queryKeys.templates.notebooks(),
    queryFn: fetchTemplates,
    staleTime: 30 * 60 * 1000, // 30分钟 (模板基本不变)
    gcTime: 60 * 60 * 1000, // 1小时
    refetchOnMount: false,
    refetchOnWindowFocus: false,
  })
}

// ==================== Mutation Hooks ====================

/**
 * 创建笔记本（带精细化错误处理）
 */
export function useCreateNotebook() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: createNotebook,
    onSuccess: (newNotebook) => {
      // 失效所有笔记本相关查询（包括带过滤器的列表）
      queryClient.invalidateQueries({
        queryKey: queryKeys.notebooks.all,
        exact: false
      })

      toast.success('笔记创建成功')
    },
    onError: (error) => {
      const parsedError = parseNotebookError(error)
      console.error('创建笔记失败:', {
        type: parsedError.type,
        message: parsedError.message,
        originalError: error,
      })

      const actionSuggestion = getErrorActionSuggestion(parsedError)
      const errorMessage = actionSuggestion
        ? `${parsedError.userMessage}\n${actionSuggestion}`
        : parsedError.userMessage

      toast.error(errorMessage, {
        duration: parsedError.retryable ? 4000 : 3000,
      })
    },
    // 创建操作支持自动重试
    retry: (failureCount, error) => {
      const parsedError = parseNotebookError(error)
      return shouldAutoRetry(parsedError, failureCount)
    },
    retryDelay: (attemptIndex) => getRetryDelay(attemptIndex),
  })
}

/**
 * 更新笔记本 (带智能乐观更新和精细化错误处理)
 */
export function useUpdateNotebook() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateNotebookInput }) =>
      updateNotebook(id, data),

    // 乐观更新
    onMutate: async ({ id, data }) => {
      // 取消进行中的查询，避免竞态条件
      await queryClient.cancelQueries({ queryKey: queryKeys.notebooks.detail(id) })

      // 保存旧数据用于回滚（包含列表数据）
      const previousNotebook = queryClient.getQueryData<NotebookWithRelations>(
        queryKeys.notebooks.detail(id)
      )

      // 保存所有列表的快照
      const previousLists = new Map<string, NotebookWithRelations[]>()
      queryClient.getQueriesData<NotebookWithRelations[]>({
        queryKey: queryKeys.notebooks.lists(),
      }).forEach(([key, data]) => {
        if (data) {
          previousLists.set(JSON.stringify(key), [...data])
        }
      })

      // ✅ P0优化: 乐观更新单个笔记，但不改变 updated_at
      // 避免触发列表重排，等待服务器响应后再更新时间戳
      if (previousNotebook) {
        queryClient.setQueryData<NotebookWithRelations>(
          queryKeys.notebooks.detail(id),
          {
            ...previousNotebook,
            ...data,
            // 保持原有的 updated_at，不立即更新
          }
        )
      }

      // ✅ P0优化: 乐观更新列表，但不改变 updated_at
      queryClient.setQueriesData<NotebookWithRelations[]>(
        { queryKey: queryKeys.notebooks.lists() },
        (oldData) => {
          if (!oldData) return oldData
          return oldData.map((notebook) =>
            notebook.id === id
              ? { ...notebook, ...data } // 不更新 updated_at
              : notebook
          )
        }
      )

      return { previousNotebook, previousLists }
    },

    // 智能错误处理和回滚
    onError: (err, { id, data }, context) => {
      const parsedError = parseNotebookError(err)
      console.error('更新笔记失败:', {
        type: parsedError.type,
        message: parsedError.message,
        originalError: err,
      })

      // 根据错误类型显示不同的提示
      const actionSuggestion = getErrorActionSuggestion(parsedError)
      const errorMessage = actionSuggestion
        ? `${parsedError.userMessage}\n${actionSuggestion}`
        : parsedError.userMessage

      // 特殊处理：权限错误显示更长时间
      if (parsedError.type === NotebookErrorType.PERMISSION) {
        toast.error(errorMessage, { duration: 5000 })
      } else {
        toast.error(errorMessage, {
          duration: parsedError.retryable ? 4000 : 3000,
        })
      }

      // 智能回滚：只在有快照数据时才回滚
      if (!context) {
        console.warn('⚠️ 无法回滚：缺少回滚上下文')
        return
      }

      // 回滚单个笔记数据
      if (context.previousNotebook) {
        queryClient.setQueryData(
          queryKeys.notebooks.detail(id),
          context.previousNotebook
        )
      }

      // 回滚所有列表数据
      context.previousLists.forEach((data, key) => {
        try {
          const queryKey = JSON.parse(key)
          queryClient.setQueryData(queryKey, data)
        } catch (error) {
          console.error('回滚列表数据失败:', error)
        }
      })

      // 如果是网络错误或服务器错误，标记数据为 stale 以便后续重试
      if (parsedError.type === NotebookErrorType.NETWORK || parsedError.retryable) {
        queryClient.invalidateQueries({ queryKey: queryKeys.notebooks.detail(id) })
      }
    },

    // 成功后刷新数据
    onSuccess: (updatedNotebook, { id }) => {
      // 用服务器返回的最新数据更新缓存
      queryClient.setQueryData(
        queryKeys.notebooks.detail(id),
        updatedNotebook
      )

      // 更新列表中的对应项
      queryClient.setQueriesData<NotebookWithRelations[]>(
        { queryKey: queryKeys.notebooks.lists() },
        (oldData) => {
          if (!oldData) return oldData
          return oldData.map((notebook) =>
            notebook.id === id ? updatedNotebook : notebook
          )
        }
      )
    },

    // 最终清理：无论成功或失败都执行
    onSettled: (data, error, { id }) => {
      // 如果更新失败，重新获取最新数据以确保一致性
      if (error) {
        queryClient.invalidateQueries({ queryKey: queryKeys.notebooks.detail(id) })
        queryClient.invalidateQueries({ queryKey: queryKeys.notebooks.lists() })
      }
    },

    // 自动重试配置
    retry: (failureCount, error) => {
      const parsedError = parseNotebookError(error)
      return shouldAutoRetry(parsedError, failureCount)
    },
    retryDelay: (attemptIndex) => getRetryDelay(attemptIndex),
  })
}

/**
 * 删除笔记本（带精细化错误处理）
 */
export function useDeleteNotebook() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: deleteNotebook,
    onSuccess: (_, id) => {
      // 失效所有笔记本相关查询
      queryClient.invalidateQueries({
        queryKey: queryKeys.notebooks.all,
        exact: false
      })
      queryClient.removeQueries({ queryKey: queryKeys.notebooks.detail(id) })

      toast.success('笔记已删除')
    },
    onError: (error) => {
      const parsedError = parseNotebookError(error)
      console.error('删除笔记失败:', {
        type: parsedError.type,
        message: parsedError.message,
        originalError: error,
      })

      const actionSuggestion = getErrorActionSuggestion(parsedError)
      const errorMessage = actionSuggestion
        ? `${parsedError.userMessage}\n${actionSuggestion}`
        : parsedError.userMessage

      toast.error(errorMessage, {
        duration: parsedError.type === NotebookErrorType.PERMISSION ? 5000 : 4000,
      })
    },
    // 删除操作不自动重试（风险太高）
    retry: false,
  })
}

/**
 * 切换收藏状态
 */
export function useToggleFavorite() {
  const updateMutation = useUpdateNotebook()

  return {
    mutate: (id: string, currentStatus: boolean) => {
      updateMutation.mutate({
        id,
        data: { is_favorite: !currentStatus },
      })
    },
    isPending: updateMutation.isPending,
  }
}

/**
 * Notebook mutations 组合 hook
 * 便于在组件中统一管理所有mutation操作
 */
export function useNotebookMutations() {
  const updateMutation = useUpdateNotebook()
  const deleteMutation = useDeleteNotebook()
  const createMutation = useCreateNotebook()

  return {
    updateMutation,
    deleteMutation,
    createMutation,
  }
}
