/**
 * TanStack Query hooks for Notebooks
 * 替换原有的Zustand store fetch逻辑
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { queryKeys } from '@/lib/query/query-client'
import type {
  Notebook,
  NotebookWithRelations,
  CreateNotebookInput,
  UpdateNotebookInput,
  NotebookFilters,
} from '@/types/notebook'
import { toast } from 'sonner'

// ==================== API Functions ====================

/**
 * 获取笔记本列表
 */
async function fetchNotebooks(
  filters?: NotebookFilters
): Promise<NotebookWithRelations[]> {
  const params = new URLSearchParams()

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
 */
async function searchNotebooks(
  query: string,
  filters?: NotebookFilters
): Promise<NotebookWithRelations[]> {
  const params = new URLSearchParams()
  params.append('q', query)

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
 */
export function useNotebooks(filters?: NotebookFilters) {
  return useQuery({
    queryKey: queryKeys.notebooks.list(filters),
    queryFn: () => fetchNotebooks(filters),
    staleTime: 60000, // 1分钟
  })
}

/**
 * 搜索笔记本
 */
export function useSearchNotebooks(query: string, filters?: NotebookFilters) {
  return useQuery({
    queryKey: queryKeys.notebooks.search(query, filters),
    queryFn: () => searchNotebooks(query, filters),
    enabled: !!query.trim(), // 只在有搜索词时启用
    staleTime: 30000, // 30秒
  })
}

/**
 * 查询单个笔记本
 */
export function useNotebook(id: string | null) {
  return useQuery({
    queryKey: queryKeys.notebooks.detail(id || ''),
    queryFn: () => fetchNotebook(id!),
    enabled: !!id, // 只在有id时启用
    staleTime: 60000,
  })
}

/**
 * 查询模板列表
 */
export function useNotebookTemplates() {
  return useQuery({
    queryKey: queryKeys.templates.notebooks(),
    queryFn: fetchTemplates,
    staleTime: 5 * 60000, // 5分钟
  })
}

// ==================== Mutation Hooks ====================

/**
 * 创建笔记本
 */
export function useCreateNotebook() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: createNotebook,
    onSuccess: (newNotebook) => {
      // 失效所有笔记本列表查询
      queryClient.invalidateQueries({ queryKey: queryKeys.notebooks.lists() })

      toast.success('笔记创建成功')
    },
    onError: (error) => {
      console.error('创建笔记失败:', error)
      toast.error('创建失败，请重试')
    },
  })
}

/**
 * 更新笔记本 (带乐观更新)
 */
export function useUpdateNotebook() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateNotebookInput }) =>
      updateNotebook(id, data),

    // 乐观更新
    onMutate: async ({ id, data }) => {
      // 取消进行中的查询
      await queryClient.cancelQueries({ queryKey: queryKeys.notebooks.detail(id) })

      // 保存旧数据用于回滚
      const previousNotebook = queryClient.getQueryData<NotebookWithRelations>(
        queryKeys.notebooks.detail(id)
      )

      // 乐观更新单个笔记
      if (previousNotebook) {
        queryClient.setQueryData<NotebookWithRelations>(
          queryKeys.notebooks.detail(id),
          {
            ...previousNotebook,
            ...data,
            updated_at: new Date().toISOString(),
          }
        )
      }

      // 乐观更新列表中的笔记
      queryClient.setQueriesData<NotebookWithRelations[]>(
        { queryKey: queryKeys.notebooks.lists() },
        (oldData) => {
          if (!oldData) return oldData
          return oldData.map((notebook) =>
            notebook.id === id
              ? { ...notebook, ...data, updated_at: new Date().toISOString() }
              : notebook
          )
        }
      )

      return { previousNotebook }
    },

    // 错误回滚
    onError: (err, { id }, context) => {
      console.error('更新笔记失败:', err)
      toast.error('更新失败，请检查网络连接')

      // 回滚数据
      if (context?.previousNotebook) {
        queryClient.setQueryData(
          queryKeys.notebooks.detail(id),
          context.previousNotebook
        )
      }
    },

    // 成功后重新验证
    onSettled: (data, error, { id }) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.notebooks.detail(id) })
      queryClient.invalidateQueries({ queryKey: queryKeys.notebooks.lists() })
    },
  })
}

/**
 * 删除笔记本
 */
export function useDeleteNotebook() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: deleteNotebook,
    onSuccess: (_, id) => {
      // 失效相关查询
      queryClient.invalidateQueries({ queryKey: queryKeys.notebooks.lists() })
      queryClient.removeQueries({ queryKey: queryKeys.notebooks.detail(id) })

      toast.success('笔记已删除')
    },
    onError: (error) => {
      console.error('删除笔记失败:', error)
      toast.error('删除失败，请重试')
    },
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
