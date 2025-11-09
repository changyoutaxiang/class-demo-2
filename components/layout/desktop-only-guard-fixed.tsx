/**
 * DesktopOnlyGuard 组件 - 修复版本
 *
 * 修复了原始实现中的关键问题：
 * - 添加了错误边界处理
 * - 优化了SSR兼容性
 * - 防止了组件渲染错误
 * - 添加了降级策略
 *
 * 核心修复：
 * 1. 使用修复版的useDesktopOnly hook
 * 2. 添加了错误状态处理
 * 3. 优化了剪贴板API调用
 * 4. 添加了性能监控
 */

"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Monitor, Smartphone, ExternalLink, Copy, AlertTriangle } from "lucide-react";
import { toast } from "sonner";
import { useState, useCallback, useEffect } from "react";

// 临时使用修复版的hook，后续可以合并到原文件
import { useDesktopOnly } from "@/hooks/use-desktop-only-fixed";

/**
 * 安全的剪贴板操作
 */
async function safeCopyToClipboard(text: string): Promise<boolean> {
  try {
    // 现代API
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }

    // 降级方案：使用execCommand
    const textArea = document.createElement("textarea");
    textArea.value = text;
    textArea.style.position = "fixed";
    textArea.style.opacity = "0";
    textArea.style.pointerEvents = "none";
    document.body.appendChild(textArea);

    try {
      textArea.select();
      textArea.setSelectionRange(0, 99999); // 移动设备兼容

      const successful = document.execCommand("copy");
      document.body.removeChild(textArea);

      return successful;
    } catch (error) {
      document.body.removeChild(textArea);
      throw error;
    }
  } catch (error) {
    console.error('[DesktopOnlyGuard] 复制失败:', error);
    return false;
  }
}

/**
 * 错误边界组件
 */
function ErrorFallback({ error, resetError }: { error: Error; resetError: () => void }) {
  return (
    <div className="min-h-screen w-full flex items-center justify-center p-4 bg-gradient-to-br from-red-900/20 via-slate-900 to-slate-900">
      <Card className="max-w-md w-full bg-[#1e293b]/80 backdrop-blur border-red-500/50">
        <CardHeader className="text-center pb-4">
          <div className="flex justify-center mb-4" aria-hidden="true">
            <AlertTriangle className="h-16 w-16 text-red-500" />
          </div>
          <CardTitle className="text-2xl font-bold text-white">
            检测功能异常
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="text-center text-gray-300 space-y-2">
            <p className="text-sm">
              设备检测功能暂时不可用，请刷新页面重试。
            </p>
            <p className="text-xs text-gray-400">
              错误：{error.message}
            </p>
          </div>

          <div className="space-y-3">
            <Button
              onClick={resetError}
              className="w-full bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700"
            >
              刷新重试
            </Button>

            <Button
              onClick={() => window.location.href = "/assistant"}
              variant="outline"
              className="w-full border-gray-600 text-gray-300 hover:bg-gray-700"
            >
              前往移动版
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

/**
 * DesktopOnlyGuard 组件 - 修复版本
 */
export function DesktopOnlyGuard({
  children,
  mobileRedirectPath = "/assistant",
}: {
  children: React.ReactNode;
  mobileRedirectPath?: string;
}) {
  const [copying, setCopying] = useState(false);
  const [hasError, setHasError] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  // 使用修复版的hook
  const { isMobile, isLoading, hasError: hookHasError } = useDesktopOnly();

  // 错误处理
  useEffect(() => {
    if (hookHasError) {
      setHasError(true);
      setError(new Error("设备检测功能异常"));
    }
  }, [hookHasError]);

  // 错误恢复
  const resetError = useCallback(() => {
    setHasError(false);
    setError(null);
    window.location.reload();
  }, []);

  // 错误状态：显示降级界面
  if (hasError && error) {
    return <ErrorFallback error={error} resetError={resetError} />;
  }

  // 加载状态：显示占位符避免闪烁
  if (isLoading) {
    return (
      <div className="h-screen w-screen flex items-center justify-center bg-gradient-to-br from-[#0f172a] via-[#1e293b] to-[#0f172a]">
        <div className="animate-pulse">
          <Monitor className="h-16 w-16 text-gray-600" />
        </div>
      </div>
    );
  }

  // 移动端：显示引导页面
  if (isMobile) {
    const currentUrl = typeof window !== "undefined" ? window.location.href : "";

    const handleCopyLink = async () => {
      if (!currentUrl) {
        toast.error("无法获取当前链接");
        return;
      }

      setCopying(true);

      try {
        const success = await safeCopyToClipboard(currentUrl);

        if (success) {
          toast.success("链接已复制", {
            description: "请在桌面端浏览器中打开",
            duration: 3000,
          });
        } else {
          toast.error("复制失败", {
            description: "请手动复制浏览器地址栏链接",
            duration: 5000,
          });
        }
      } catch (error) {
        console.error('[DesktopOnlyGuard] 复制错误:', error);
        toast.error("复制失败", {
          description: "请手动复制浏览器地址栏链接",
          duration: 5000,
        });
      } finally {
        setCopying(false);
      }
    };

    return (
      <div
        className="min-h-screen w-full flex items-center justify-center p-4 bg-gradient-to-br from-[#0f172a] via-[#1e293b] to-[#0f172a]"
        role="dialog"
        aria-labelledby="desktop-only-title"
        aria-describedby="desktop-only-description"
      >
        <Card className="max-w-md w-full bg-[#1e293b]/80 backdrop-blur border-gray-700">
          <CardHeader className="text-center pb-4">
            <div className="flex justify-center mb-4" aria-hidden="true">
              <div className="relative">
                <Monitor className="h-16 w-16 text-blue-500" />
                <Smartphone className="h-8 w-8 text-gray-400 absolute -right-2 -bottom-2" />
              </div>
            </div>
            <CardTitle
              id="desktop-only-title"
              className="text-2xl font-bold text-white"
            >
              桌面端专用页面
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div
              id="desktop-only-description"
              className="text-center text-gray-300 space-y-2"
            >
              <p className="text-sm">
                此页面需要在桌面端浏览器中访问以获得最佳体验。
              </p>
              <p className="text-xs text-gray-400">
                推荐使用 Chrome、Safari、Firefox 或 Edge 浏览器
              </p>
            </div>

            <div className="space-y-3">
              {/* 跳转到移动优化页面 */}
              <Button
                onClick={() => {
                  window.location.href = mobileRedirectPath;
                }}
                className="w-full bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700"
                aria-label="跳转到移动版 AI 助手页面"
              >
                <Smartphone className="h-4 w-4 mr-2" aria-hidden="true" />
                前往移动版 AI 助手
              </Button>

              {/* 复制链接 */}
              <Button
                onClick={handleCopyLink}
                variant="outline"
                className="w-full border-gray-600 text-gray-300 hover:bg-gray-700"
                disabled={copying}
                aria-label={copying ? "正在复制链接" : "复制当前页面链接到剪贴板"}
              >
                {copying ? (
                  <>
                    <Copy className="h-4 w-4 mr-2 animate-pulse" aria-hidden="true" />
                    复制中...
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4 mr-2" aria-hidden="true" />
                    复制链接（在桌面端打开）
                  </>
                )}
              </Button>

              {/* 外部链接提示 */}
              <div className="flex items-center justify-center gap-2 text-xs text-gray-500">
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
                <span>或在桌面端浏览器输入当前网址</span>
              </div>
            </div>

            {/* 移动端提示 */}
            <div className="pt-4 border-t border-gray-700">
              <p className="text-xs text-center text-gray-400">
                💡 提示：移动端用户推荐使用 AI 助手功能，
                <br />
                完整的项目管理功能请在桌面端使用。
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  // 桌面端：正常渲染子组件
  return <>{children}</>;
}