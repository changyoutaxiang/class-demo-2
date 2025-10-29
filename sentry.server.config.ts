/**
 * Sentry Server Configuration
 *
 * 用于Node.js服务器环境的错误监控和性能追踪
 * 文档: https://docs.sentry.io/platforms/javascript/guides/nextjs/
 */

import * as Sentry from '@sentry/nextjs';

const SENTRY_DSN = process.env.SENTRY_DSN || process.env.NEXT_PUBLIC_SENTRY_DSN;

Sentry.init({
  // Sentry DSN
  dsn: SENTRY_DSN,

  // 环境标识
  environment: process.env.NODE_ENV || 'development',

  // 采样率配置（服务器端可以更激进）
  tracesSampleRate: process.env.NODE_ENV === 'production' ? 0.2 : 1.0, // 生产环境20%，开发环境100%

  // 服务器端集成（条件加载以兼容不同Sentry版本）
  integrations: [
    // HTTP追踪 - 仅在API可用时启用
    ...((Sentry as any).Integrations?.Http ? [new (Sentry as any).Integrations.Http({ tracing: true })] : []),

    // Node.js性能追踪 - 仅在API可用时启用
    ...((Sentry as any).Integrations?.OnUncaughtException ? [new (Sentry as any).Integrations.OnUncaughtException()] : []),
    ...((Sentry as any).Integrations?.OnUnhandledRejection ? [new (Sentry as any).Integrations.OnUnhandledRejection()] : []),
  ],

  // 忽略的错误
  ignoreErrors: [
    // 数据库连接错误（临时性问题）
    'ECONNREFUSED',
    'ETIMEDOUT',

    // Next.js常见错误
    'NEXT_NOT_FOUND',
    'NEXT_REDIRECT',

    // Supabase SDK错误（通常是用户输入问题）
    'Invalid JWT',
    'JWT expired',
  ],

  // 在发送前处理事件
  beforeSend(event, hint) {
    // 开发环境在控制台输出，不发送到Sentry
    if (process.env.NODE_ENV === 'development') {
      console.error('[Sentry Server]', event, hint);
      return null;
    }

    // 移除敏感环境变量
    if (event.contexts?.runtime?.env) {
      const env = event.contexts.runtime.env as Record<string, any>;
      Object.keys(env).forEach(key => {
        if (
          key.includes('KEY') ||
          key.includes('SECRET') ||
          key.includes('TOKEN') ||
          key.includes('PASSWORD')
        ) {
          delete env[key];
        }
      });
    }

    // 移除敏感请求头
    if (event.request?.headers) {
      delete event.request.headers['Authorization'];
      delete event.request.headers['Cookie'];
      delete event.request.headers['X-Refresh-Token'];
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
