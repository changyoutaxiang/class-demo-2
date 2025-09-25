import { create } from 'zustand'
import { supabase } from '@/lib/supabase/client'
import { useAuthStore } from './auth-store'

export interface UserActivity {
  user_id: string
  user_name: string
  user_email: string
  resource_type: 'task' | 'project' | 'subtask'
  resource_id: string
  activity_type: 'viewing' | 'editing' | 'creating'
  last_seen: string
  metadata?: Record<string, any>
}

interface CollaborationState {
  activeUsers: Map<string, UserActivity[]> // resourceId -> activities
  currentUserActivity: Map<string, UserActivity> // resourceId -> current user's activity
  isTracking: boolean
}

interface CollaborationActions {
  startTracking: () => void
  stopTracking: () => void
  reportActivity: (activity: Omit<UserActivity, 'user_id' | 'user_name' | 'user_email' | 'last_seen'>) => void
  clearActivity: (resourceId: string) => void
  getActiveUsers: (resourceId: string) => UserActivity[]
  isUserEditing: (resourceId: string, excludeCurrentUser?: boolean) => boolean
}

type CollaborationStore = CollaborationState & CollaborationActions

export const useCollaborationStore = create<CollaborationStore>((set, get) => ({
  // State
  activeUsers: new Map(),
  currentUserActivity: new Map(),
  isTracking: false,

  // Actions
  startTracking: () => {
    if (get().isTracking) return

    set({ isTracking: true })

    // 监听其他用户的活动
    const channel = supabase.channel('collaboration', {
      config: {
        broadcast: { self: false },
      },
    })

    channel
      .on('broadcast', { event: 'user_activity' }, ({ payload }: { payload: UserActivity }) => {
        const { activeUsers } = get()
        const resourceActivities = activeUsers.get(payload.resource_id) || []

        // 移除该用户在此资源上的旧活动
        const filteredActivities = resourceActivities.filter(
          activity => activity.user_id !== payload.user_id
        )

        // 添加新活动（如果不是清除活动）
        if (payload.activity_type !== 'viewing' || Date.now() - new Date(payload.last_seen).getTime() < 30000) {
          filteredActivities.push(payload)
        }

        const newActiveUsers = new Map(activeUsers)
        if (filteredActivities.length > 0) {
          newActiveUsers.set(payload.resource_id, filteredActivities)
        } else {
          newActiveUsers.delete(payload.resource_id)
        }

        set({ activeUsers: newActiveUsers })
      })

    channel.subscribe((status) => {
      if (status === 'SUBSCRIBED') {
        console.log('Collaboration tracking started')
      }
    })

    // 定期清理过期的活动
    const cleanupInterval = setInterval(() => {
      const { activeUsers } = get()
      const now = Date.now()
      const newActiveUsers = new Map()

      for (const [resourceId, activities] of activeUsers.entries()) {
        const validActivities = activities.filter(activity => {
          const lastSeen = new Date(activity.last_seen).getTime()
          const isRecent = now - lastSeen < 60000 // 60秒内的活动才有效
          return isRecent
        })

        if (validActivities.length > 0) {
          newActiveUsers.set(resourceId, validActivities)
        }
      }

      set({ activeUsers: newActiveUsers })
    }, 30000) // 每30秒清理一次

    // 页面卸载时清理
    const cleanup = () => {
      clearInterval(cleanupInterval)
      channel.unsubscribe()
    }

    if (typeof window !== 'undefined') {
      window.addEventListener('beforeunload', cleanup)
    }
  },

  stopTracking: () => {
    set({
      isTracking: false,
      activeUsers: new Map(),
      currentUserActivity: new Map()
    })
  },

  reportActivity: (activity) => {
    const user = useAuthStore.getState().user
    if (!user || !get().isTracking) return

    const fullActivity: UserActivity = {
      ...activity,
      user_id: user.id,
      user_name: user.user_metadata?.full_name || user.email?.split('@')[0] || '用户',
      user_email: user.email || '',
      last_seen: new Date().toISOString(),
    }

    // 更新本地状态
    const { currentUserActivity } = get()
    const newCurrentUserActivity = new Map(currentUserActivity)
    newCurrentUserActivity.set(activity.resource_id, fullActivity)
    set({ currentUserActivity: newCurrentUserActivity })

    // 广播给其他用户
    const channel = supabase.channel('collaboration')
    channel.send({
      type: 'broadcast',
      event: 'user_activity',
      payload: fullActivity,
    })
  },

  clearActivity: (resourceId) => {
    const user = useAuthStore.getState().user
    if (!user || !get().isTracking) return

    // 发送清除活动的信号
    const clearActivity: UserActivity = {
      resource_type: 'task',
      resource_id: resourceId,
      activity_type: 'viewing',
      user_id: user.id,
      user_name: user.user_metadata?.full_name || user.email?.split('@')[0] || '用户',
      user_email: user.email || '',
      last_seen: new Date(Date.now() - 61000).toISOString(), // 设置为过期时间
    }

    const channel = supabase.channel('collaboration')
    channel.send({
      type: 'broadcast',
      event: 'user_activity',
      payload: clearActivity,
    })

    // 清理本地状态
    const { currentUserActivity } = get()
    const newCurrentUserActivity = new Map(currentUserActivity)
    newCurrentUserActivity.delete(resourceId)
    set({ currentUserActivity: newCurrentUserActivity })
  },

  getActiveUsers: (resourceId) => {
    return get().activeUsers.get(resourceId) || []
  },

  isUserEditing: (resourceId, excludeCurrentUser = true) => {
    const activities = get().getActiveUsers(resourceId)
    const currentUserId = useAuthStore.getState().user?.id

    return activities.some(activity => {
      const isEditing = activity.activity_type === 'editing'
      const isCurrentUser = activity.user_id === currentUserId

      return isEditing && (!excludeCurrentUser || !isCurrentUser)
    })
  },
}))

// 便捷hooks
const EMPTY_ARRAY: UserActivity[] = []

export const useActiveUsers = (resourceId: string) => {
  return useCollaborationStore(state => {
    const users = state.activeUsers.get(resourceId)
    return users || EMPTY_ARRAY
  })
}

export const useIsUserEditing = (resourceId: string, excludeCurrentUser = true) => {
  return useCollaborationStore(state => {
    const activities = state.activeUsers.get(resourceId) || EMPTY_ARRAY
    const currentUserId = useAuthStore.getState().user?.id

    return activities.some(activity => {
      const isEditing = activity.activity_type === 'editing'
      const isCurrentUser = activity.user_id === currentUserId

      return isEditing && (!excludeCurrentUser || !isCurrentUser)
    })
  })
}