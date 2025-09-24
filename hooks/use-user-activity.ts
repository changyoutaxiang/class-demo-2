import { useEffect, useRef, useCallback } from 'react'
import { useCollaborationStore } from '@/store/collaboration-store'

interface UseUserActivityOptions {
  resourceType: 'task' | 'project' | 'subtask'
  resourceId: string
  activityType?: 'viewing' | 'editing' | 'creating'
  debounceMs?: number
  autoStart?: boolean
}

export function useUserActivity({
  resourceType,
  resourceId,
  activityType = 'viewing',
  debounceMs = 1000,
  autoStart = true
}: UseUserActivityOptions) {
  const { reportActivity, clearActivity, startTracking, isTracking } = useCollaborationStore()
  const timeoutRef = useRef<NodeJS.Timeout>()
  const isActiveRef = useRef(false)

  // 开始追踪协作状态
  useEffect(() => {
    if (!isTracking) {
      startTracking()
    }
  }, [startTracking, isTracking])

  // 报告活动的防抖函数
  const debouncedReportActivity = useCallback((type: 'viewing' | 'editing' | 'creating') => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current)
    }

    timeoutRef.current = setTimeout(() => {
      if (isActiveRef.current) {
        reportActivity({
          resource_type: resourceType,
          resource_id: resourceId,
          activity_type: type,
        })
      }
    }, debounceMs)
  }, [reportActivity, resourceType, resourceId, debounceMs])

  // 开始活动追踪
  const startActivity = useCallback((type: 'viewing' | 'editing' | 'creating' = activityType) => {
    isActiveRef.current = true
    debouncedReportActivity(type)
  }, [debouncedReportActivity, activityType])

  // 停止活动追踪
  const stopActivity = useCallback(() => {
    isActiveRef.current = false
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current)
    }
    clearActivity(resourceId)
  }, [clearActivity, resourceId])

  // 更新活动类型
  const updateActivity = useCallback((type: 'viewing' | 'editing' | 'creating') => {
    if (isActiveRef.current) {
      debouncedReportActivity(type)
    }
  }, [debouncedReportActivity])

  // 自动开始追踪（如果启用）
  useEffect(() => {
    if (autoStart) {
      startActivity()
    }

    // 组件卸载时清理
    return () => {
      stopActivity()
    }
  }, [autoStart, startActivity, stopActivity])

  // 页面失去焦点时停止追踪，获得焦点时恢复
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.hidden) {
        stopActivity()
      } else if (autoStart) {
        startActivity()
      }
    }

    const handleFocus = () => {
      if (autoStart) {
        startActivity()
      }
    }

    const handleBlur = () => {
      stopActivity()
    }

    document.addEventListener('visibilitychange', handleVisibilityChange)
    window.addEventListener('focus', handleFocus)
    window.addEventListener('blur', handleBlur)

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange)
      window.removeEventListener('focus', handleFocus)
      window.removeEventListener('blur', handleBlur)
    }
  }, [startActivity, stopActivity, autoStart])

  return {
    startActivity,
    stopActivity,
    updateActivity,
    isActive: isActiveRef.current
  }
}

// 专门用于编辑状态的Hook
export function useEditingActivity(resourceType: 'task' | 'project' | 'subtask', resourceId: string) {
  const activity = useUserActivity({
    resourceType,
    resourceId,
    activityType: 'viewing',
    autoStart: false
  })

  const startEditing = useCallback(() => {
    activity.startActivity('editing')
  }, [activity])

  const stopEditing = useCallback(() => {
    activity.updateActivity('viewing')
  }, [activity])

  return {
    startEditing,
    stopEditing,
    ...activity
  }
}

// 用于表单或对话框的编辑追踪
export function useFormActivity(resourceType: 'task' | 'project' | 'subtask', resourceId: string) {
  const { reportActivity, clearActivity } = useCollaborationStore()

  const startForm = useCallback(() => {
    reportActivity({
      resource_type: resourceType,
      resource_id: resourceId,
      activity_type: 'editing',
      metadata: { context: 'form' }
    })
  }, [reportActivity, resourceType, resourceId])

  const endForm = useCallback(() => {
    clearActivity(resourceId)
  }, [clearActivity, resourceId])

  // 组件卸载时自动清理
  useEffect(() => {
    return () => {
      endForm()
    }
  }, [endForm])

  return {
    startForm,
    endForm
  }
}