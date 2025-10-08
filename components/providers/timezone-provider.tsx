'use client'

import { useEffect } from 'react'

/**
 * 时区提供者组件
 *
 * 功能：
 * - 自动检测用户浏览器时区
 * - 将时区偏移量设置到 cookie 中
 * - 服务器端通过 middleware 读取并传递给 Server Components
 *
 * 使用方式：
 * - 在根布局中添加此组件
 * - 无需任何 props，自动工作
 */
export function TimezoneProvider() {
  useEffect(() => {
    // 获取用户浏览器的时区偏移量（分钟）
    // 例如：
    // - UTC+8 (中国) = -480 分钟
    // - UTC+2 (埃及) = -120 分钟
    // - UTC+0 (伦敦) = 0 分钟
    const timezoneOffset = new Date().getTimezoneOffset()

    // 设置到 cookie 中（有效期30天）
    document.cookie = `timezone-offset=${timezoneOffset}; path=/; max-age=${30 * 24 * 60 * 60}; SameSite=Lax`

    // 调试信息（仅在开发环境）
    if (process.env.NODE_ENV === 'development') {
      const hours = Math.abs(timezoneOffset / 60)
      const sign = timezoneOffset > 0 ? '-' : '+'
      console.log(`🌍 用户时区: UTC${sign}${hours} (偏移量: ${timezoneOffset} 分钟)`)
    }
  }, [])

  // 此组件不渲染任何 UI
  return null
}
