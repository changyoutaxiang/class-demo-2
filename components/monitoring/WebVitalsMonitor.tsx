 "use client"

 import { useEffect, useRef, useCallback } from 'react'
 import { useReportWebVitals } from 'next/web-vitals'

 /**
  * Web Vitals 性能监控组件
  *
  * 监控的指标:
  * - CLS (Cumulative Layout Shift): 累积布局偏移 - 目标 < 0.1
  * - FID (First Input Delay): 首次输入延迟 - 目标 < 100ms
  * - FCP (First Contentful Paint): 首次内容绘制 - 目标 < 1.8s
  * - LCP (Largest Contentful Paint): 最大内容绘制 - 目标 < 2.5s
  * - TTFB (Time to First Byte): 首字节时间 - 目标 < 600ms
  * - INP (Interaction to Next Paint): 交互到下次绘制 - 目标 < 200ms
  */

 interface WebVitalsMetric {
   id: string
   name: string
   value: number
   rating: 'good' | 'needs-improvement' | 'poor'
   delta: number
   navigationType: string
   timestamp?: number
   url?: string
 }

 // 性能阈值配置
 const THRESHOLDS = {
   CLS: { good: 0.1, poor: 0.25 },
   FID: { good: 100, poor: 300 },
   FCP: { good: 1800, poor: 3000 },
   LCP: { good: 2500, poor: 4000 },
   TTFB: { good: 600, poor: 1500 },
   INP: { good: 200, poor: 500 },
 }

 const STORAGE_KEY = 'web-vitals-history'
 const SAMPLE_RATE = Number(process.env.NEXT_PUBLIC_WEB_VITALS_SAMPLE_RATE ?? 0.25)
 const BATCH_SIZE = 8
 const ANALYTICS_ENDPOINT = process.env.NEXT_PUBLIC_WEB_VITALS_ENDPOINT
 const isDevelopment = process.env.NODE_ENV === 'development'
 const shouldPersistHistory = isDevelopment

 // requestIdleCallback polyfill
 const runIdle = (task: () => void) => {
   if (typeof window === 'undefined') return
   const idle = (window as any).requestIdleCallback
   if (typeof idle === 'function') {
     idle(task, { timeout: 2000 })
   } else {
     setTimeout(task, 0)
   }
 }

 // 计算性能评级
 function getRating(name: string, value: number): 'good' | 'needs-improvement' | 'poor' {
   const threshold = THRESHOLDS[name as keyof typeof THRESHOLDS]
   if (!threshold) return 'good'

   if (value <= threshold.good) return 'good'
   if (value <= threshold.poor) return 'needs-improvement'
   return 'poor'
 }

 // 格式化指标值
 function formatValue(name: string, value: number): string {
   if (name === 'CLS') {
     return value.toFixed(3)
   }
   return `${Math.round(value)}ms`
 }

 function storeMetricLazy(metric: WebVitalsMetric) {
   if (!shouldPersistHistory || typeof window === 'undefined') {
     return
   }

   runIdle(() => {
     try {
       const stored = window.localStorage.getItem(STORAGE_KEY)
       const history = stored ? JSON.parse(stored) : []
       history.push({
         ...metric,
         timestamp: Date.now(),
         url: window.location.pathname,
       })

       if (history.length > 100) {
         history.splice(0, history.length - 100)
       }

       window.localStorage.setItem(STORAGE_KEY, JSON.stringify(history))
     } catch (error) {
       if (isDevelopment) {
         console.warn('[Web Vitals] Failed to store metric:', error)
       }
     }
   })
 }

 function sendBatchToAnalytics(metrics: WebVitalsMetric[]) {
   if (typeof window === 'undefined' || !ANALYTICS_ENDPOINT || metrics.length === 0) {
     return
   }

   const payload = JSON.stringify(
     metrics.map(metric => ({
       ...metric,
       timestamp: metric.timestamp ?? Date.now(),
       path: metric.url ?? window.location.pathname,
     }))
   )

   if (navigator.sendBeacon) {
     navigator.sendBeacon(ANALYTICS_ENDPOINT, payload)
     return
   }

   void fetch(ANALYTICS_ENDPOINT, {
     method: 'POST',
     body: payload,
     headers: { 'Content-Type': 'application/json' },
     keepalive: true,
   }).catch(() => {
     // 静默失败，避免阻塞主线程
   })
 }

 function logMetricInDev(metric: WebVitalsMetric) {
   if (!isDevelopment) return
   runIdle(() => {
     console.info(`[Web Vitals] ${metric.name}`, {
       value: formatValue(metric.name, metric.value),
       rating: metric.rating,
       delta: formatValue(metric.name, metric.delta),
       navigationType: metric.navigationType,
     })
   })
 }

 export function WebVitalsMonitor() {
   const queueRef = useRef<WebVitalsMetric[]>([])

   const flushQueue = useCallback(() => {
     if (queueRef.current.length === 0) return
     const items = queueRef.current.splice(0, queueRef.current.length)
     sendBatchToAnalytics(items)
   }, [])

   useReportWebVitals((metric) => {
     const enhancedMetric: WebVitalsMetric = {
       id: metric.id,
       name: metric.name,
       value: metric.value,
       rating: getRating(metric.name, metric.value),
       delta: metric.delta,
       navigationType: metric.navigationType,
     }

     logMetricInDev(enhancedMetric)
     storeMetricLazy(enhancedMetric)

     const shouldSend =
       enhancedMetric.rating === 'poor' ||
       enhancedMetric.rating === 'needs-improvement' ||
       Math.random() < SAMPLE_RATE

     if (shouldSend) {
       queueRef.current.push({
         ...enhancedMetric,
         timestamp: Date.now(),
         url: typeof window !== 'undefined' ? window.location.pathname : undefined,
       })

       if (queueRef.current.length >= BATCH_SIZE) {
         flushQueue()
       }
     }
   })

   useEffect(() => {
     if (typeof window === 'undefined') return

     const handleVisibilityChange = () => {
       if (document.visibilityState === 'hidden') {
         flushQueue()
       }
     }

     const handlePageHide = () => {
       flushQueue()
     }

     document.addEventListener('visibilitychange', handleVisibilityChange)
     window.addEventListener('pagehide', handlePageHide)

     return () => {
       document.removeEventListener('visibilitychange', handleVisibilityChange)
       window.removeEventListener('pagehide', handlePageHide)
       flushQueue()
     }
   }, [flushQueue])

   return null // 这是一个监控组件,不渲染任何内容
 }

 // 导出辅助函数用于手动获取 Web Vitals 历史
 export function getWebVitalsHistory() {
   if (typeof window === 'undefined') return []
   try {
     const stored = window.localStorage.getItem(STORAGE_KEY)
     return stored ? JSON.parse(stored) : []
   } catch (error) {
     if (isDevelopment) {
       console.warn('[Web Vitals] Failed to get history:', error)
     }
     return []
   }
 }

 // 导出辅助函数用于清除历史
 export function clearWebVitalsHistory() {
   if (typeof window === 'undefined') return
   try {
     window.localStorage.removeItem(STORAGE_KEY)
     if (isDevelopment) {
       console.info('[Web Vitals] History cleared')
     }
   } catch (error) {
     if (isDevelopment) {
       console.warn('[Web Vitals] Failed to clear history:', error)
     }
   }
 }

 // 导出辅助函数用于生成性能报告
 export function generateWebVitalsReport() {
   const history = getWebVitalsHistory()

   if (history.length === 0) {
     return '暂无 Web Vitals 数据'
   }

   // 按指标分组
   const grouped = history.reduce((acc: Record<string, number[]>, item: any) => {
     if (!acc[item.name]) {
       acc[item.name] = []
     }
     acc[item.name].push(item.value)
     return acc
   }, {})

   // 计算统计数据
  const report: any = {}
  Object.keys(grouped).forEach(name => {
    const values = grouped[name].sort((a: number, b: number) => a - b)
    report[name] = {
      count: values.length,
      avg: values.reduce((a: number, b: number) => a + b, 0) / values.length,
      p50: values[Math.floor(values.length * 0.5)],
      p75: values[Math.floor(values.length * 0.75)],
      p95: values[Math.floor(values.length * 0.95)],
      min: Math.min(...values),
      max: Math.max(...values),
    }
  })

  return report
}
