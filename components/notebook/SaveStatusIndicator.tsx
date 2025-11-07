'use client';

import { useEffect, useState, useRef, useCallback } from 'react';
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
  const lastStatusRef = useRef<SaveStatus>(status);

  // 🔧 增强防闪烁: 状态过渡逻辑优化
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

    const prevStatus = lastStatusRef.current;
    const newStatus = status;

    // 🔧 增强：如果状态没有实际变化，不做任何处理
    if (prevStatus === newStatus) {
      return;
    }

    // 🔧 增强：PENDING 状态过渡优化
    if (newStatus === SaveStatus.PENDING) {
      // 只有从非 PENDING 状态转换过来时才显示，避免重复触发
      if (prevStatus !== SaveStatus.PENDING) {
        transitionTimerRef.current = setTimeout(() => {
          setDisplayStatus(SaveStatus.PENDING);
          lastStatusRef.current = SaveStatus.PENDING;
        }, 100); // 进一步减少延迟到 100ms
      }
      return;
    }

    // 🔧 增强：SAVING 状态过渡优化
    if (newStatus === SaveStatus.SAVING) {
      // 从 PENDING 直接转到 SAVING 时，立即显示，不延迟
      if (prevStatus === SaveStatus.PENDING) {
        setDisplayStatus(SaveStatus.SAVING);
        lastStatusRef.current = SaveStatus.SAVING;
      } else {
        // 其他情况延迟显示
        transitionTimerRef.current = setTimeout(() => {
          setDisplayStatus(SaveStatus.SAVING);
          lastStatusRef.current = SaveStatus.SAVING;
        }, 100);
      }
      return;
    }

    // 🔧 增强：SAVED 状态：至少保持 1500ms（增加保持时间）
    if (newStatus === SaveStatus.SAVED) {
      setDisplayStatus(SaveStatus.SAVED);
      lastStatusRef.current = SaveStatus.SAVED;
      savedHoldTimerRef.current = setTimeout(() => {
        setDisplayStatus(SaveStatus.IDLE);
        lastStatusRef.current = SaveStatus.IDLE;
      }, 1500); // 从 500ms 增加到 1500ms
      return;
    }

    // ERROR/OFFLINE 状态：立即显示
    if (newStatus === SaveStatus.ERROR || newStatus === SaveStatus.OFFLINE) {
      setDisplayStatus(newStatus);
      lastStatusRef.current = newStatus;
      return;
    }

    // IDLE 状态：只有在显示状态不是 IDLE 时才设置
    if (newStatus === SaveStatus.IDLE && displayStatus !== SaveStatus.IDLE) {
      setDisplayStatus(SaveStatus.IDLE);
      lastStatusRef.current = SaveStatus.IDLE;
    }

    return () => {
      if (transitionTimerRef.current) clearTimeout(transitionTimerRef.current);
      if (savedHoldTimerRef.current) clearTimeout(savedHoldTimerRef.current);
    };
  }, [status, displayStatus]);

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
    // 🔧 使用 displayStatus 而不是 status，以实现平滑过渡
    switch (displayStatus) {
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
  if (displayStatus === SaveStatus.IDLE && !showDetails) {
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
      {displayStatus === SaveStatus.ERROR && errorMessage && showDetails && (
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

  // 🔧 修复: 使用 useCallback 包装函数，确保引用稳定
  const markAsSaved = useCallback(() => {
    setStatus(SaveStatus.SAVED);
    setLastSavedAt(new Date());
    setErrorMessage(undefined);
  }, []);

  const markAsPending = useCallback(() => {
    setStatus(SaveStatus.PENDING);
    setErrorMessage(undefined);
  }, []);

  const markAsSaving = useCallback(() => {
    setStatus(SaveStatus.SAVING);
    setErrorMessage(undefined);
  }, []);

  const markAsError = useCallback((message?: string) => {
    setStatus(SaveStatus.ERROR);
    setErrorMessage(message);
  }, []);

  const markAsOffline = useCallback(() => {
    setStatus(SaveStatus.OFFLINE);
    setErrorMessage(undefined);
  }, []);

  const reset = useCallback(() => {
    setStatus(SaveStatus.IDLE);
    setErrorMessage(undefined);
  }, []);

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
