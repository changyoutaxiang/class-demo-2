import { QueryClient } from '@tanstack/react-query';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // 默认缓存时间5分钟
      staleTime: 1000 * 60 * 5,
      // 缓存数据保留30分钟
      gcTime: 1000 * 60 * 30,
      // 重试3次
      retry: 3,
      // 重试延迟
      retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000),
      // 失焦时重新获取
      refetchOnWindowFocus: true,
      // 网络重连时重新获取
      refetchOnReconnect: true,
    },
    mutations: {
      // 失败后重试
      retry: 2,
      retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000),
    },
  },
});