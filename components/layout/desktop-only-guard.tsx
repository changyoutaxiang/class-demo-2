"use client";

import { useDesktopOnly } from "@/hooks/use-desktop-only";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Monitor, Smartphone, ExternalLink, Copy } from "lucide-react";
import { toast } from "sonner";
import { useState } from "react";

/**
 * DesktopOnlyGuard 组件
 *
 * 用于保护桌面端专用页面，阻止移动端访问
 *
 * 功能：
 * - 检测移动设备并显示引导页面
 * - 提供跳转到移动优化页面的按钮
 * - 提供复制链接功能，方便在桌面端打开
 * - SSR 友好，避免水合错误
 *
 * @param {Object} props
 * @param {React.ReactNode} props.children - 桌面端内容
 * @param {string} [props.mobileRedirectPath] - 移动端重定向路径（默认：/assistant）
 *
 * @example
 * ```tsx
 * <DesktopOnlyGuard mobileRedirectPath="/assistant">
 *   <DesktopDashboard />
 * </DesktopOnlyGuard>
 * ```
 */
export function DesktopOnlyGuard({
  children,
  mobileRedirectPath = "/assistant",
}: {
  children: React.ReactNode;
  mobileRedirectPath?: string;
}) {
  const { isMobile, isLoading } = useDesktopOnly();
  const [copying, setCopying] = useState(false);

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
        // 检查 Clipboard API 支持
        if (!navigator.clipboard) {
          throw new Error("浏览器不支持剪贴板 API");
        }

        await navigator.clipboard.writeText(currentUrl);
        toast.success("链接已复制", {
          description: "请在桌面端浏览器中打开",
          duration: 3000,
        });
      } catch (error) {
        // 降级方案：使用旧式 execCommand
        try {
          const textArea = document.createElement("textarea");
          textArea.value = currentUrl;
          textArea.style.position = "fixed";
          textArea.style.opacity = "0";
          textArea.style.pointerEvents = "none";
          document.body.appendChild(textArea);
          textArea.select();
          const success = document.execCommand("copy");
          document.body.removeChild(textArea);

          if (success) {
            toast.success("链接已复制（兼容模式）", {
              duration: 3000,
            });
          } else {
            throw new Error("execCommand 失败");
          }
        } catch (fallbackError) {
          toast.error("复制失败", {
            description: "请手动复制浏览器地址栏链接",
            duration: 5000,
          });
          console.error("[DesktopOnlyGuard] Copy failed:", error, fallbackError);
        }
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
