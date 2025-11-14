'use client'

/**
 * TanStack Query Provider
 * 包装QueryClient,提供数据获取和缓存管理
 */

import { QueryClientProvider } from '@tanstack/react-query'
import React, { Suspense } from 'react'
const DevtoolsLazy = React.lazy(async () => {
  const mod = await import('@tanstack/react-query-devtools')
  return { default: mod.ReactQueryDevtools }
})
import { queryClient } from '@/lib/query/query-client'

interface QueryProviderProps {
  children: React.ReactNode
}

export function QueryProvider({ children }: QueryProviderProps) {
  return (
    <QueryClientProvider client={queryClient}>
      {children}
      {process.env.NODE_ENV === 'development' && (
        <Suspense fallback={null}>
          <DevtoolsLazy initialIsOpen={false} position="bottom" />
        </Suspense>
      )}
    </QueryClientProvider>
  )
}
