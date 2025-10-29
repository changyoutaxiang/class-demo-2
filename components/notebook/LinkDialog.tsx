'use client';

import { useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Link as LinkIcon, ExternalLink } from 'lucide-react';

interface LinkDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: (url: string, text?: string) => void;
  initialUrl?: string;
  initialText?: string;
}

/**
 * 现代化的链接插入对话框
 *
 * 功能：
 * - 支持输入链接地址和链接文本
 * - URL 格式验证
 * - 实时预览
 * - 快捷键支持（Enter 确认，Esc 取消）
 */
export function LinkDialog({
  open,
  onOpenChange,
  onConfirm,
  initialUrl = '',
  initialText = '',
}: LinkDialogProps) {
  const [url, setUrl] = useState(initialUrl);
  const [text, setText] = useState(initialText);
  const [error, setError] = useState('');

  // 重置状态（当对话框打开/关闭时）
  useEffect(() => {
    if (open) {
      setUrl(initialUrl);
      setText(initialText);
      setError('');
    }
  }, [open, initialUrl, initialText]);

  // URL 验证（返回标准化后的 URL）
  const validateUrl = (value: string): { isValid: boolean; url: string } => {
    if (!value.trim()) {
      setError('请输入链接地址');
      return { isValid: false, url: value };
    }

    // 支持的协议：http, https, mailto, tel
    const urlPattern = /^(https?:\/\/|mailto:|tel:).+/i;

    // 如果没有协议前缀，尝试自动补全
    if (!urlPattern.test(value) && !value.includes('://')) {
      let normalizedUrl = value;

      // 如果看起来像邮箱地址
      if (value.includes('@')) {
        normalizedUrl = `mailto:${value}`;
      }
      // 如果看起来像电话号码
      else if (/^\+?\d+$/.test(value.replace(/[\s-()]/g, ''))) {
        normalizedUrl = `tel:${value}`;
      }
      // 否则补全为 https://
      else {
        normalizedUrl = `https://${value}`;
      }

      setError('');
      return { isValid: true, url: normalizedUrl };
    }

    if (!urlPattern.test(value)) {
      setError('请输入有效的链接地址（支持 http、https、mailto、tel）');
      return { isValid: false, url: value };
    }

    setError('');
    return { isValid: true, url: value };
  };

  // 处理确认
  const handleConfirm = () => {
    const { isValid, url: normalizedUrl } = validateUrl(url);
    if (isValid) {
      // 如果没有输入链接文本，使用 URL 作为文本
      const finalText = text.trim() || normalizedUrl;
      onConfirm(normalizedUrl, finalText);
      onOpenChange(false);
    }
  };

  // 处理键盘事件
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleConfirm();
    }
  };

  // ✅ 修复无限循环: 创建稳定的事件处理器
  const handleTextChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    setText(e.target.value);
  }, []);

  const handleUrlChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    setUrl(e.target.value);
    setError('');
  }, []);

  const handlePreviewClick = useCallback((e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
  }, []);

  const handleCancel = useCallback(() => {
    onOpenChange(false);
  }, [onOpenChange]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <LinkIcon className="h-5 w-5" />
            插入链接
          </DialogTitle>
          <DialogDescription>
            添加一个超链接到你的笔记中
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 py-4">
          {/* 链接文本 */}
          <div className="grid gap-2">
            <Label htmlFor="link-text">
              链接文本 <span className="text-muted-foreground text-xs">（可选）</span>
            </Label>
            <Input
              id="link-text"
              placeholder="显示的文本（留空则使用链接地址）"
              value={text}
              onChange={handleTextChange}
              onKeyDown={handleKeyDown}
            />
          </div>

          {/* 链接地址 */}
          <div className="grid gap-2">
            <Label htmlFor="link-url">
              链接地址 <span className="text-red-500">*</span>
            </Label>
            <Input
              id="link-url"
              placeholder="https://example.com 或 mailto:email@example.com"
              value={url}
              onChange={handleUrlChange}
              onKeyDown={handleKeyDown}
              className={error ? 'border-red-500 focus-visible:ring-red-500' : ''}
              autoFocus
            />
            {error && (
              <p className="text-sm text-red-500 flex items-center gap-1">
                {error}
              </p>
            )}
          </div>

          {/* 预览 */}
          {url && !error && (
            <div className="rounded-md bg-muted p-3 text-sm">
              <div className="flex items-center gap-2 text-muted-foreground mb-1">
                <ExternalLink className="h-3 w-3" />
                <span className="text-xs font-medium">预览</span>
              </div>
              <a
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary hover:underline break-all"
                onClick={handlePreviewClick}
              >
                {text || url}
              </a>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={handleCancel}
          >
            取消
          </Button>
          <Button
            type="button"
            onClick={handleConfirm}
            disabled={!url.trim()}
          >
            插入链接
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
