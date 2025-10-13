'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Smartphone, Copy, QrCode, ArrowRight, CheckCircle, Info } from 'lucide-react';
import { cn } from '@/lib/utils';

/**
 * 移动端跳转引导组件
 *
 * 用途：
 * - 在桌面端提示移动端优化入口
 * - 提供多种方式访问移动端 AI 助手
 * - 二维码、链接复制、深链接跳转
 *
 * 使用场景：
 * - 桌面端 AI 助手页面的提示横幅
 * - 移动端访问非助手页面的全屏引导
 */

interface MobileRedirectGuideProps {
  /** 显示模式：banner（横幅）| fullscreen（全屏）*/
  mode?: 'banner' | 'fullscreen';
  /** 自定义类名 */
  className?: string;
}

export function MobileRedirectGuide({ mode = 'banner', className }: MobileRedirectGuideProps) {
  const [copied, setCopied] = useState(false);

  // 移动端 AI 助手 URL
  const mobileUrl = `${typeof window !== 'undefined' ? window.location.origin : ''}/assistant`;

  // 复制链接到剪贴板
  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(mobileUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (error) {
      // 降级方案：使用 textarea
      const textarea = document.createElement('textarea');
      textarea.value = mobileUrl;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  // 打开二维码生成器（使用公共 API）
  const handleShowQRCode = () => {
    const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(mobileUrl)}`;
    window.open(qrUrl, '_blank');
  };

  if (mode === 'banner') {
    return (
      <Alert className={cn('bg-blue-600/10 border-blue-500/20', className)}>
        <Smartphone className="h-4 w-4 text-blue-500" />
        <AlertDescription className="flex items-center justify-between gap-4">
          <div className="flex-1">
            <p className="text-sm font-medium text-blue-100">
              💡 移动端优化体验
            </p>
            <p className="text-xs text-blue-200 mt-1">
              在手机上使用 AI 助手，享受专为触控优化的单列布局
            </p>
          </div>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handleCopyLink}
              className="h-8 bg-blue-600/20 border-blue-500/30 hover:bg-blue-600/30"
            >
              {copied ? (
                <>
                  <CheckCircle className="h-3 w-3 mr-1" />
                  已复制
                </>
              ) : (
                <>
                  <Copy className="h-3 w-3 mr-1" />
                  复制链接
                </>
              )}
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={handleShowQRCode}
              className="h-8 bg-blue-600/20 border-blue-500/30 hover:bg-blue-600/30"
            >
              <QrCode className="h-3 w-3 mr-1" />
              二维码
            </Button>
          </div>
        </AlertDescription>
      </Alert>
    );
  }

  // 全屏模式（用于移动端访问桌面页面）
  return (
    <div className={cn('min-h-screen flex items-center justify-center p-6 bg-gradient-to-br from-gray-900 to-gray-800', className)}>
      <Card className="max-w-md w-full bg-gray-800/80 backdrop-blur border-gray-700">
        <CardContent className="p-8 text-center space-y-6">
          {/* 图标 */}
          <div className="flex justify-center">
            <div className="w-16 h-16 rounded-full bg-gradient-to-br from-blue-600 to-purple-600 flex items-center justify-center">
              <Smartphone className="h-8 w-8 text-white" />
            </div>
          </div>

          {/* 标题 */}
          <div>
            <h2 className="text-xl font-bold text-white mb-2">
              移动端优化体验
            </h2>
            <p className="text-sm text-gray-400">
              此页面针对桌面端优化，推荐使用移动专属 AI 助手
            </p>
          </div>

          {/* 说明 */}
          <div className="bg-blue-600/10 border border-blue-500/20 rounded-lg p-4 text-left">
            <div className="flex items-start gap-2">
              <Info className="h-4 w-4 text-blue-400 mt-0.5 flex-shrink-0" />
              <div className="text-xs text-blue-200 space-y-1">
                <p>移动端 AI 助手专为触控优化：</p>
                <ul className="list-disc list-inside space-y-0.5 ml-2">
                  <li>单列布局，全屏体验</li>
                  <li>大触控按钮，操作便捷</li>
                  <li>安全区域适配（刘海屏）</li>
                </ul>
              </div>
            </div>
          </div>

          {/* 操作按钮 */}
          <div className="space-y-3">
            <Button
              onClick={() => window.location.href = '/assistant'}
              className="w-full h-12 bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700"
            >
              <ArrowRight className="h-4 w-4 mr-2" />
              前往移动端 AI 助手
            </Button>

            <div className="flex gap-2">
              <Button
                variant="outline"
                onClick={handleCopyLink}
                className="flex-1 h-10 bg-gray-700 border-gray-600 hover:bg-gray-600"
              >
                {copied ? (
                  <>
                    <CheckCircle className="h-4 w-4 mr-1" />
                    已复制
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4 mr-1" />
                    复制链接
                  </>
                )}
              </Button>
              <Button
                variant="outline"
                onClick={handleShowQRCode}
                className="flex-1 h-10 bg-gray-700 border-gray-600 hover:bg-gray-600"
              >
                <QrCode className="h-4 w-4 mr-1" />
                二维码
              </Button>
            </div>
          </div>

          {/* 链接文本（可点击） */}
          <div className="text-xs text-gray-500">
            <p className="mb-1">或直接访问：</p>
            <code className="px-2 py-1 bg-gray-900 rounded text-blue-400 break-all">
              {mobileUrl}
            </code>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
