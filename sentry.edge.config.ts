/**
 * Sentry Edge Configuration
 *
 * 用于Edge Runtime（Middleware、Edge Functions）的错误监控
 * Edge Runtime有更严格的限制，配置需要更精简
 * 文档: https://docs.sentry.io/platforms/javascript/guides/nextjs/
 */

import * as Sentry from '@sentry/nextjs';

const SENTRY_DSN = process.env.SENTRY_DSN || process.env.NEXT_PUBLIC_SENTRY_DSN;

Sentry.init({
  // Sentry DSN
  dsn: SENTRY_DSN,

  // 环境标识
  environment: process.env.NODE_ENV || 'development',

  // Edge环境采用更低的采样率（性能考虑）
  tracesSampleRate: process.env.NODE_ENV === 'production' ? 0.1 : 1.0,

  // Edge环境不需要复杂的集成
  integrations: [],

  // 忽略的错误
  ignoreErrors: [
    // 认证相关错误（通常是用户问题）
    'Invalid JWT',
    'JWT expired',
    'Unauthorized',

    // Next.js重定向（正常流程）
    'NEXT_REDIRECT',
    'NEXT_NOT_FOUND',
  ],

  // 在发送前处理事件
  beforeSend(event, hint) {
    // 开发环境不发送
    if (process.env.NODE_ENV === 'development') {
      console.error('[Sentry Edge]', event, hint);
      return null;
    }

    // Edge环境的额外隐私保护
    if (event.request) {
      // 完全移除请求体
      delete event.request.data;

      // 移除敏感请求头
      if (event.request.headers) {
        delete event.request.headers['Authorization'];
        delete event.request.headers['Cookie'];
        delete event.request.headers['X-Refresh-Token'];
      }

      // 移除查询参数中的敏感信息
      if (event.request.query_string) {
        const params = new URLSearchParams(event.request.query_string);
        params.delete('token');
        params.delete('apiKey');
        params.delete('api_key');
        event.request.query_string = params.toString();
      }
    }

    return event;
  },
});
