'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { AlertCircle, RefreshCw, Loader2, Wifi, Database } from 'lucide-react';
import { logError } from '@/lib/error/error-handler';

/**
 * 工作台错误边界组件 (Client Component)
 *
 * 选择 Client Component 的原因:
 * - Next.js error.tsx 必须是客户端组件
 * - 需要使用 useEffect 进行错误日志记录
 * - 需要交互式重试按钮
 *
 * 功能:
 * - 捕获工作台页面及其子组件的运行时错误
 * - 提供友好的错误提示界面
 * - 支持一键重试功能(最多3次)
 * - 集成项目统一的错误日志系统
 * - 根据错误类型提供针对性指引
 */
interface ErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

/**
 * 错误信息配置
 */
interface ErrorInfo {
  title: string;
  description: string;
  icon: 'alert' | 'network' | 'database';
  suggestions: string[];
}

/**
 * 根据错误类型返回对应的错误信息
 */
function getErrorInfo(error: Error & { digest?: string }): ErrorInfo {
  const message = error.message.toLowerCase();

  // 网络错误
  if (message.includes('fetch') || message.includes('network') || message.includes('timeout')) {
    return {
      title: '网络连接失败',
      description: '无法连接到服务器，请检查您的网络连接',
      icon: 'network',
      suggestions: [
        '检查网络连接是否正常',
        '尝试刷新页面',
        '稍后重试',
      ],
    };
  }

  // 数据加载错误
  if (message.includes('data') || message.includes('load') || message.includes('supabase')) {
    return {
      title: '数据加载失败',
      description: '无法加载工作台数据，请稍后重试',
      icon: 'database',
      suggestions: [
        '稍后重新加载',
        '检查数据库连接',
        '联系技术支持',
      ],
    };
  }

  // 默认错误
  return {
    title: '工作台加载失败',
    description: '工作台页面遇到了问题，请尝试刷新页面',
    icon: 'alert',
    suggestions: [
      '刷新页面重新加载',
      '清除浏览器缓存后重试',
      '如问题持续，请联系技术支持',
    ],
  };
}

const MAX_RETRIES = 3;
const SUPPORT_EMAIL = 'support@example.com';

export default function WorkspaceError({ error, reset }: ErrorProps) {
  const [isRetrying, setIsRetrying] = useState(false);
  const [retryCount, setRetryCount] = useState(0);

  // 使用项目统一的错误日志系统
  useEffect(() => {
    logError(error, 'WorkspaceError');
  }, [error]);

  // 重试处理函数
  const handleRetry = useCallback(async () => {
    if (retryCount >= MAX_RETRIES) {
      return;
    }

    setIsRetrying(true);
    setRetryCount((prev) => prev + 1);

    try {
      await new Promise((resolve) => setTimeout(resolve, 300));
      reset();
    } finally {
      setIsRetrying(false);
    }
  }, [reset, retryCount]);

  // 键盘快捷键支持 (Ctrl/Cmd + R)
  useEffect(() => {
    const handleKeyPress = (e: KeyboardEvent) => {
      if (e.key === 'r' && (e.metaKey || e.ctrlKey) && !isRetrying) {
        e.preventDefault();
        handleRetry();
      }
    };

    window.addEventListener('keydown', handleKeyPress);
    return () => window.removeEventListener('keydown', handleKeyPress);
  }, [handleRetry, isRetrying]);

  const errorInfo = getErrorInfo(error);
  const canRetry = retryCount < MAX_RETRIES;
  const errorId = error.digest?.slice(0, 8);

  // 错误图标组件
  const ErrorIcon = () => {
    switch (errorInfo.icon) {
      case 'network':
        return <Wifi className="w-12 h-12 text-red-500" aria-hidden="true" />;
      case 'database':
        return <Database className="w-12 h-12 text-red-500" aria-hidden="true" />;
      default:
        return <AlertCircle className="w-12 h-12 text-red-500" aria-hidden="true" />;
    }
  };

  return (
    <div
      className="min-h-screen bg-[#0f172a] flex items-center justify-center p-6"
      role="alert"
      aria-live="assertive"
    >
      <div className="max-w-md w-full bg-[#1e293b] border border-[#475569] rounded-lg p-8 text-center">
        {/* 错误图标 */}
        <div className="flex justify-center mb-4">
          <div className="p-3 bg-red-500/10 rounded-full">
            <ErrorIcon />
          </div>
        </div>

        {/* 错误标题 */}
        <h1 className="text-2xl font-bold text-white mb-2">
          {errorInfo.title}
        </h1>

        {/* 错误描述 */}
        <p className="text-gray-400 mb-6">
          {errorInfo.description}
        </p>

        {/* 解决建议 */}
        <div className="mb-6 text-left">
          <p className="text-sm font-medium text-gray-300 mb-3">
            您可以尝试:
          </p>
          <ul className="space-y-2">
            {errorInfo.suggestions.map((suggestion, index) => (
              <li key={index} className="text-sm text-gray-400 flex items-start">
                <span className="text-blue-400 mr-2">•</span>
                <span>{suggestion}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* 支持信息 */}
        {errorId && (
          <div className="mb-6 p-3 bg-[#0f172a] rounded-lg">
            <p className="text-xs text-gray-500 mb-1">
              错误代码 (提供此代码可加快问题定位):
            </p>
            <p className="text-sm text-gray-300 font-mono">
              {errorId}
            </p>
          </div>
        )}

        {/* 错误详情(仅开发环境显示) */}
        {process.env.NODE_ENV === 'development' && (
          <div className="mb-6 p-4 bg-[#0f172a] rounded-lg text-left border border-red-500/20">
            <p className="text-xs text-gray-500 mb-2 font-mono font-medium">
              🔧 开发调试信息:
            </p>
            <p className="text-xs text-red-400 font-mono break-all mb-2">
              {error.message}
            </p>
            {error.digest && (
              <p className="text-xs text-gray-500 font-mono">
                Digest: {error.digest}
              </p>
            )}
          </div>
        )}

        {/* 重试按钮 */}
        <button
          onClick={handleRetry}
          disabled={!canRetry || isRetrying}
          className="inline-flex items-center gap-2 px-6 py-3 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-600 disabled:cursor-not-allowed text-white font-medium rounded-lg transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 focus:ring-offset-[#1e293b] w-full sm:w-auto"
          aria-label={isRetrying ? '正在重新加载' : '重新加载工作台'}
        >
          {isRetrying ? (
            <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
          ) : (
            <RefreshCw className="w-4 h-4" aria-hidden="true" />
          )}
          <span>
            {isRetrying
              ? '重新加载中...'
              : canRetry
              ? `重新加载 ${retryCount > 0 ? `(${retryCount}/${MAX_RETRIES})` : ''}`
              : '已达到最大重试次数'}
          </span>
        </button>

        {/* 提示信息 */}
        {canRetry && !isRetrying && (
          <p className="mt-3 text-xs text-gray-500">
            提示: 您也可以使用快捷键 Ctrl/Cmd + R
          </p>
        )}

        {/* 联系支持 */}
        {!canRetry && (
          <div className="mt-4 p-3 bg-yellow-500/10 border border-yellow-500/20 rounded-lg">
            <p className="text-sm text-yellow-200">
              如果问题持续存在，请联系技术支持
            </p>
            <a
              href={`mailto:${SUPPORT_EMAIL}?subject=工作台错误&body=错误代码: ${errorId || 'N/A'}`}
              className="text-sm text-yellow-400 hover:text-yellow-300 underline mt-1 inline-block"
            >
              {SUPPORT_EMAIL}
            </a>
          </div>
        )}

        {/* 返回首页链接 */}
        <div className="mt-4">
          <Link
            href="/"
            className="text-sm text-blue-400 hover:text-blue-300 underline transition-colors duration-200"
          >
            返回首页
          </Link>
        </div>
      </div>
    </div>
  );
}
