/**
 * Sentry Client Configuration
 *
 * 用于浏览器环境的错误监控和性能追踪
 * 文档: https://docs.sentry.io/platforms/javascript/guides/nextjs/
 */

import * as Sentry from '@sentry/nextjs';

const SENTRY_DSN = process.env.NEXT_PUBLIC_SENTRY_DSN;

Sentry.init({
  // Sentry DSN (Data Source Name) - 从环境变量获取
  dsn: SENTRY_DSN,

  // 环境标识（development, staging, production）
  environment: process.env.NODE_ENV || 'development',

  // 采样率配置
  tracesSampleRate: process.env.NODE_ENV === 'production' ? 0.1 : 1.0, // 生产环境10%，开发环境100%
  replaysSessionSampleRate: 0.1, // 10%的会话录制
  replaysOnErrorSampleRate: 1.0, // 100%的错误会话录制

  // 集成配置
  integrations: [
    // 会话回放（可视化用户操作）
    new Sentry.Replay({
      maskAllText: true, // 遮盖所有文本（隐私保护）
      blockAllMedia: true, // 遮盖所有媒体
    }),

    // 浏览器追踪
    new Sentry.BrowserTracing({
      // 追踪路由变化
      routingInstrumentation: Sentry.reactRouterV6Instrumentation(
        // @ts-ignore - Next.js App Router兼容性
        React.useEffect,
        // @ts-ignore
        useLocation,
        // @ts-ignore
        useNavigationType,
        // @ts-ignore
        createRoutesFromChildren,
        // @ts-ignore
        matchRoutes
      ),
    }),
  ],

  // 忽略的错误
  ignoreErrors: [
    // 浏览器扩展错误
    'Non-Error promise rejection captured',
    'ResizeObserver loop limit exceeded',
    'ResizeObserver loop completed with undelivered notifications',

    // 网络错误（通常是用户网络问题）
    'NetworkError',
    'Network request failed',
    'Failed to fetch',

    // 取消的请求
    'AbortError',
    'The operation was aborted',

    // Safari私密浏览模式错误
    'QuotaExceededError',

    // 脚本加载错误（通常是广告拦截器）
    'ChunkLoadError',
    'Loading chunk',
  ],

  // 忽略的URL
  denyUrls: [
    // Chrome扩展
    /extensions\//i,
    /^chrome:\/\//i,
    /^chrome-extension:\/\//i,

    // Firefox扩展
    /^moz-extension:\/\//i,

    // Safari扩展
    /^safari-extension:\/\//i,
  ],

  // 在发送前处理事件（数据脱敏、增强）
  beforeSend(event, hint) {
    // 开发环境在控制台输出，不发送到Sentry
    if (process.env.NODE_ENV === 'development') {
      console.error('[Sentry]', event, hint);
      return null;
    }

    // 移除敏感数据（额外保护）
    if (event.request?.headers) {
      delete event.request.headers['Authorization'];
      delete event.request.headers['Cookie'];
    }

    return event;
  },

  // 在发送前处理性能数据
  beforeSendTransaction(event) {
    // 开发环境不发送性能数据
    if (process.env.NODE_ENV === 'development') {
      return null;
    }

    return event;
  },
});
