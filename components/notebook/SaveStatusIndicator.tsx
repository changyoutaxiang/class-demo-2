'use client';

import { useEffect, useState, useRef } from 'react';
import { Check, Loader2, WifiOff, AlertCircle, Clock } from 'lucide-react';
import { cn } from '@/lib/utils';

export enum SaveStatus {
  IDLE = 'idle',           // 无变更
  PENDING = 'pending',     // 有未保存的更改
  SAVING = 'saving',       // 正在保存
  SAVED = 'saved',         // 已保存
  ERROR = 'error',         // 保存失败
  OFFLINE = 'offline',     // 离线状态
}

interface SaveStatusIndicatorProps {
  status: SaveStatus;
  errorMessage?: string;
  lastSavedAt?: Date;
  className?: string;
  /** 是否显示详细信息 */
  showDetails?: boolean;
  /** 自定义样式 */
  variant?: 'default' | 'compact' | 'minimal';
}

export function SaveStatusIndicator({
  status,
  errorMessage,
  lastSavedAt,
  className,
  showDetails = true,
  variant = 'default',
}: SaveStatusIndicatorProps) {
  const [timeAgo, setTimeAgo] = useState<string>('');
  
  // ✅ P2优化: 平滑过渡，减少闪烁
  const [displayStatus, setDisplayStatus] = useState<SaveStatus>(status);
  const transitionTimerRef = useRef<NodeJS.Timeout | null>(null);
  const savedHoldTimerRef = useRef<NodeJS.Timeout | null>(null);
  
  // ✅ P2优化: 状态过渡逻辑
  useEffect(() => {
    // 清理之前的定时器
    if (transitionTimerRef.current) {
      clearTimeout(transitionTimerRef.current);
      transitionTimerRef.current = null;
    }
    if (savedHoldTimerRef.current) {
      clearTimeout(savedHoldTimerRef.current);
      savedHoldTimerRef.current = null;
    }
    
    // SAVED 状态：至少保持 500ms
    if (status === SaveStatus.SAVED) {
      setDisplayStatus(SaveStatus.SAVED);
      savedHoldTimerRef.current = setTimeout(() => {
        setDisplayStatus(SaveStatus.IDLE);
      }, 500);
      return;
    }
    
    // PENDING/SAVING 状态：延迟 200ms 再显示（避免闪烁）
    if (status === SaveStatus.PENDING || status === SaveStatus.SAVING) {
      transitionTimerRef.current = setTimeout(() => {
        setDisplayStatus(status);
      }, 200);
      return;
    }
    
    // ERROR/OFFLINE 状态：立即显示
    if (status === SaveStatus.ERROR || status === SaveStatus.OFFLINE) {
      setDisplayStatus(status);
      return;
    }
    
    // IDLE 状态：立即隐藏
    setDisplayStatus(SaveStatus.IDLE);
    
    return () => {
      if (transitionTimerRef.current) clearTimeout(transitionTimerRef.current);
      if (savedHoldTimerRef.current) clearTimeout(savedHoldTimerRef.current);
    };
  }, [status]);

  // 更新"多久前保存"的时间显示
  useEffect(() => {
    if (!lastSavedAt) return;

    const updateTimeAgo = () => {
      const now = new Date();
      const diff = now.getTime() - lastSavedAt.getTime();
      const seconds = Math.floor(diff / 1000);
      const minutes = Math.floor(seconds / 60);
      const hours = Math.floor(minutes / 60);

      if (seconds < 10) {
        setTimeAgo('刚刚');
      } else if (seconds < 60) {
        setTimeAgo(`${seconds}秒前`);
      } else if (minutes < 60) {
        setTimeAgo(`${minutes}分钟前`);
      } else if (hours < 24) {
        setTimeAgo(`${hours}小时前`);
      } else {
        setTimeAgo(lastSavedAt.toLocaleDateString());
      }
    };

    updateTimeAgo();
    const interval = setInterval(updateTimeAgo, 10000); // 每10秒更新一次

    return () => clearInterval(interval);
  }, [lastSavedAt]);

  // 根据状态获取图标和样式
  const getStatusConfig = () => {
    switch (status) {
      case SaveStatus.IDLE:
        return {
          icon: null,
          text: '',
          color: 'text-muted-foreground',
          bgColor: '',
        };
      case SaveStatus.PENDING:
        return {
          icon: <Clock className="h-3 w-3" />,
          text: '待保存',
          color: 'text-amber-600 dark:text-amber-500',
          bgColor: 'bg-amber-50 dark:bg-amber-950/30',
        };
      case SaveStatus.SAVING:
        return {
          icon: <Loader2 className="h-3 w-3 animate-spin" />,
          text: '保存中',
          color: 'text-blue-600 dark:text-blue-500',
          bgColor: 'bg-blue-50 dark:bg-blue-950/30',
        };
      case SaveStatus.SAVED:
        return {
          icon: <Check className="h-3 w-3" />,
          text: timeAgo ? `已保存 · ${timeAgo}` : '已保存',
          color: 'text-green-600 dark:text-green-500',
          bgColor: 'bg-green-50 dark:bg-green-950/30',
        };
      case SaveStatus.ERROR:
        return {
          icon: <AlertCircle className="h-3 w-3" />,
          text: '保存失败',
          color: 'text-red-600 dark:text-red-500',
          bgColor: 'bg-red-50 dark:bg-red-950/30',
        };
      case SaveStatus.OFFLINE:
        return {
          icon: <WifiOff className="h-3 w-3" />,
          text: '离线',
          color: 'text-gray-600 dark:text-gray-400',
          bgColor: 'bg-gray-50 dark:bg-gray-950/30',
        };
      default:
        return {
          icon: null,
          text: '',
          color: 'text-muted-foreground',
          bgColor: '',
        };
    }
  };

  const config = getStatusConfig();

  // 如果是 IDLE 状态且不显示详情，则不渲染
  if (status === SaveStatus.IDLE && !showDetails) {
    return null;
  }

  // Minimal 变体：只显示图标
  if (variant === 'minimal') {
    return (
      <div className={cn('flex items-center', className)} title={config.text}>
        {config.icon && (
          <span className={config.color}>
            {config.icon}
          </span>
        )}
      </div>
    );
  }

  // Compact 变体：图标 + 文字（无背景）
  if (variant === 'compact') {
    return (
      <div className={cn('flex items-center gap-1.5 text-xs', config.color, className)}>
        {config.icon}
        <span>{config.text}</span>
      </div>
    );
  }

  // Default 变体：完整样式
  return (
    <div
      className={cn(
        'flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-all duration-200',
        config.color,
        config.bgColor,
        className
      )}
    >
      {config.icon}
      <span>{config.text}</span>

      {/* 错误详情 */}
      {status === SaveStatus.ERROR && errorMessage && showDetails && (
        <span className="ml-1 text-xs opacity-75" title={errorMessage}>
          ({errorMessage})
        </span>
      )}
    </div>
  );
}

/**
 * 自动保存状态管理 Hook
 * 使用示例：
 * ```tsx
 * const { status, setStatus, markAsSaved, markAsPending, markAsError } = useSaveStatus();
 * ```
 */
export function useSaveStatus() {
  const [status, setStatus] = useState<SaveStatus>(SaveStatus.IDLE);
  const [errorMessage, setErrorMessage] = useState<string>();
  const [lastSavedAt, setLastSavedAt] = useState<Date>();

  const markAsSaved = () => {
    setStatus(SaveStatus.SAVED);
    setLastSavedAt(new Date());
    setErrorMessage(undefined);
  };

  const markAsPending = () => {
    setStatus(SaveStatus.PENDING);
    setErrorMessage(undefined);
  };

  const markAsSaving = () => {
    setStatus(SaveStatus.SAVING);
    setErrorMessage(undefined);
  };

  const markAsError = (message?: string) => {
    setStatus(SaveStatus.ERROR);
    setErrorMessage(message);
  };

  const markAsOffline = () => {
    setStatus(SaveStatus.OFFLINE);
    setErrorMessage(undefined);
  };

  const reset = () => {
    setStatus(SaveStatus.IDLE);
    setErrorMessage(undefined);
  };

  return {
    status,
    errorMessage,
    lastSavedAt,
    setStatus,
    markAsSaved,
    markAsPending,
    markAsSaving,
    markAsError,
    markAsOffline,
    reset,
  };
}
