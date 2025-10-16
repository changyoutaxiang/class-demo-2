"use client"

import { useEffect } from 'react'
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

// 发送指标到服务器(可选)
async function sendToAnalytics(metric: WebVitalsMetric) {
  // 可以发送到 Google Analytics, Vercel Analytics, 或自定义端点
  if (process.env.NODE_ENV === 'production') {
    try {
      // 示例: 发送到自定义端点
      // await fetch('/api/analytics/web-vitals', {
      //   method: 'POST',
      //   body: JSON.stringify(metric),
      //   headers: { 'Content-Type': 'application/json' }
      // })

      console.log('[Web Vitals]', {
        name: metric.name,
        value: formatValue(metric.name, metric.value),
        rating: metric.rating,
        id: metric.id.slice(0, 8),
      })
    } catch (error) {
      console.error('[Web Vitals] Failed to send metric:', error)
    }
  } else {
    // 开发环境: 详细日志
    console.log(`[Web Vitals] ${metric.name}:`, {
      value: formatValue(metric.name, metric.value),
      rating: metric.rating,
      delta: formatValue(metric.name, metric.delta),
      id: metric.id.slice(0, 8),
      navigationType: metric.navigationType,
    })
  }
}

// 存储指标到 localStorage (用于性能分析)
function storeMetric(metric: WebVitalsMetric) {
  try {
    const key = 'web-vitals-history'
    const stored = localStorage.getItem(key)
    const history = stored ? JSON.parse(stored) : []

    // 添加时间戳
    history.push({
      ...metric,
      timestamp: Date.now(),
      url: window.location.pathname,
    })

    // 只保留最近 100 条记录
    if (history.length > 100) {
      history.shift()
    }

    localStorage.setItem(key, JSON.stringify(history))
  } catch (error) {
    console.error('[Web Vitals] Failed to store metric:', error)
  }
}

// 性能预算检查
function checkPerformanceBudget(metric: WebVitalsMetric) {
  if (metric.rating === 'poor') {
    console.warn(
      `⚠️ [Performance Budget] ${metric.name} is POOR (${formatValue(metric.name, metric.value)}) - ` +
      `Threshold: ${THRESHOLDS[metric.name as keyof typeof THRESHOLDS]?.poor}ms`
    )
  }
}

export function WebVitalsMonitor() {
  useReportWebVitals((metric) => {
    const enhancedMetric: WebVitalsMetric = {
      id: metric.id,
      name: metric.name,
      value: metric.value,
      rating: getRating(metric.name, metric.value),
      delta: metric.delta,
      navigationType: metric.navigationType,
    }

    // 发送到分析服务
    sendToAnalytics(enhancedMetric)

    // 存储到本地
    storeMetric(enhancedMetric)

    // 检查性能预算
    checkPerformanceBudget(enhancedMetric)
  })

  // 页面可见性变化时的处理
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        // 页面隐藏时,可以发送缓存的指标
        console.log('[Web Vitals] Page hidden - flushing metrics')
      }
    }

    document.addEventListener('visibilitychange', handleVisibilityChange)
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
  }, [])

  return null // 这是一个监控组件,不渲染任何内容
}

// 导出辅助函数用于手动获取 Web Vitals 历史
export function getWebVitalsHistory() {
  try {
    const stored = localStorage.getItem('web-vitals-history')
    return stored ? JSON.parse(stored) : []
  } catch (error) {
    console.error('[Web Vitals] Failed to get history:', error)
    return []
  }
}

// 导出辅助函数用于清除历史
export function clearWebVitalsHistory() {
  try {
    localStorage.removeItem('web-vitals-history')
    console.log('[Web Vitals] History cleared')
  } catch (error) {
    console.error('[Web Vitals] Failed to clear history:', error)
  }
}

// 导出辅助函数用于生成性能报告
export function generateWebVitalsReport() {
  const history = getWebVitalsHistory()

  if (history.length === 0) {
    return '暂无 Web Vitals 数据'
  }

  // 按指标分组
  const grouped = history.reduce((acc: any, item: any) => {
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
