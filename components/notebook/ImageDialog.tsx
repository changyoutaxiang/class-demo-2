'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Image as ImageIcon, Upload, Link as LinkIcon, Loader2, X } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/lib/supabase/client';

interface ImageDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: (url: string, alt?: string) => void;
}

/**
 * 现代化的图片插入对话框
 *
 * 功能：
 * - 支持通过 URL 插入图片
 * - 支持本地文件上传（上传到 Supabase Storage）
 * - 实时预览
 * - Alt 文本支持（提升可访问性）
 * - 文件大小和格式验证
 */
export function ImageDialog({
  open,
  onOpenChange,
  onConfirm,
}: ImageDialogProps) {
  const [activeTab, setActiveTab] = useState<'url' | 'upload'>('url');
  const [url, setUrl] = useState('');
  const [alt, setAlt] = useState('');
  const [error, setError] = useState('');
  const [previewUrl, setPreviewUrl] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // 重置状态
  useEffect(() => {
    if (open) {
      setUrl('');
      setAlt('');
      setError('');
      setPreviewUrl('');
      setSelectedFile(null);
      setIsUploading(false);
      setActiveTab('url');
    }
  }, [open]);

  // URL 预览
  useEffect(() => {
    if (activeTab === 'url' && url.trim()) {
      // 简单的 URL 验证
      try {
        new URL(url);
        setPreviewUrl(url);
        setError('');
      } catch {
        // 尝试补全 https://
        if (!url.startsWith('http')) {
          try {
            new URL(`https://${url}`);
            setUrl(`https://${url}`);
            setPreviewUrl(`https://${url}`);
            setError('');
          } catch {
            setError('请输入有效的图片链接');
            setPreviewUrl('');
          }
        } else {
          setError('请输入有效的图片链接');
          setPreviewUrl('');
        }
      }
    }
  }, [url, activeTab]);

  // ✅ 修复无限循环: 创建稳定的事件处理器
  const handleUrlChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    setUrl(e.target.value);
    setError('');
  }, []);

  const handleAltChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    setAlt(e.target.value);
  }, []);

  const handleFileInputClick = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  const handleClearFile = useCallback(() => {
    setSelectedFile(null);
    setPreviewUrl('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }, []);

  const handleCancel = useCallback(() => {
    onOpenChange(false);
  }, [onOpenChange]);

  // 处理文件选择
  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // 验证文件类型
    const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp', 'image/svg+xml'];
    if (!allowedTypes.includes(file.type)) {
      setError('只支持 JPG、PNG、GIF、WebP、SVG 格式的图片');
      return;
    }

    // 验证文件大小（最大 5MB）
    const maxSize = 5 * 1024 * 1024;
    if (file.size > maxSize) {
      setError('图片大小不能超过 5MB');
      return;
    }

    setSelectedFile(file);
    setError('');

    // 生成预览
    const reader = new FileReader();
    reader.onload = (e) => {
      setPreviewUrl(e.target?.result as string);
    };
    reader.readAsDataURL(file);

    // 自动填充 alt 文本（使用文件名）
    if (!alt) {
      const fileName = file.name.replace(/\.[^/.]+$/, ''); // 移除扩展名
      setAlt(fileName);
    }
  };

  // 上传文件到 Supabase Storage
  const handleUpload = async (): Promise<string | null> => {
    if (!selectedFile) return null;

    setIsUploading(true);
    setError('');

    try {
      // 获取当前用户
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        throw new Error('请先登录');
      }

      // 生成唯一文件名
      const timestamp = Date.now();
      const fileExt = selectedFile.name.split('.').pop();
      const fileName = `${timestamp}-${Math.random().toString(36).substring(7)}.${fileExt}`;
      const filePath = `${user.id}/notebooks/${fileName}`;

      // 上传到 Supabase Storage
      const { data, error: uploadError } = await supabase.storage
        .from('project-files')
        .upload(filePath, selectedFile, {
          cacheControl: '3600',
          upsert: false,
        });

      if (uploadError) {
        throw uploadError;
      }

      // 获取公开 URL
      const { data: publicUrlData } = supabase.storage
        .from('project-files')
        .getPublicUrl(filePath);

      return publicUrlData.publicUrl;
    } catch (err) {
      console.error('上传失败:', err);
      const message = err instanceof Error ? err.message : '上传失败，请重试';
      setError(message);
      toast.error(message);
      return null;
    } finally {
      setIsUploading(false);
    }
  };

  // 处理确认
  const handleConfirm = async () => {
    let finalUrl = url;

    if (activeTab === 'upload') {
      if (!selectedFile) {
        setError('请选择要上传的图片');
        return;
      }

      // 上传文件
      const uploadedUrl = await handleUpload();
      if (!uploadedUrl) {
        return; // 上传失败，错误已在 handleUpload 中处理
      }
      finalUrl = uploadedUrl;
    } else {
      if (!url.trim()) {
        setError('请输入图片链接');
        return;
      }
    }

    onConfirm(finalUrl, alt || undefined);
    onOpenChange(false);
  };

  // 处理键盘事件
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey && activeTab === 'url') {
      e.preventDefault();
      handleConfirm();
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[600px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ImageIcon className="h-5 w-5" />
            插入图片
          </DialogTitle>
          <DialogDescription>
            通过链接或上传本地文件添加图片到笔记
          </DialogDescription>
        </DialogHeader>

        <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as 'url' | 'upload')} className="w-full">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="url" className="flex items-center gap-2">
              <LinkIcon className="h-4 w-4" />
              图片链接
            </TabsTrigger>
            <TabsTrigger value="upload" className="flex items-center gap-2">
              <Upload className="h-4 w-4" />
              上传文件
            </TabsTrigger>
          </TabsList>

          <TabsContent value="url" className="space-y-4 mt-4">
            {/* URL 输入 */}
            <div className="grid gap-2">
              <Label htmlFor="image-url">
                图片链接 <span className="text-red-500">*</span>
              </Label>
              <Input
                id="image-url"
                placeholder="https://example.com/image.jpg"
                value={url}
                onChange={handleUrlChange}
                onKeyDown={handleKeyDown}
                className={error && activeTab === 'url' ? 'border-red-500' : ''}
                autoFocus
              />
            </div>

            {/* Alt 文本 */}
            <div className="grid gap-2">
              <Label htmlFor="image-alt">
                替代文本 <span className="text-muted-foreground text-xs">（可选，提升可访问性）</span>
              </Label>
              <Input
                id="image-alt"
                placeholder="描述这张图片的内容"
                value={alt}
                onChange={handleAltChange}
                onKeyDown={handleKeyDown}
              />
            </div>
          </TabsContent>

          <TabsContent value="upload" className="space-y-4 mt-4">
            {/* 文件上传 */}
            <div className="grid gap-2">
              <Label>
                选择图片 <span className="text-red-500">*</span>
              </Label>
              <div className="flex gap-2">
                <Input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/jpg,image/png,image/gif,image/webp,image/svg+xml"
                  onChange={handleFileSelect}
                  className="hidden"
                />
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleFileInputClick}
                  className="w-full"
                  disabled={isUploading}
                >
                  <Upload className="h-4 w-4 mr-2" />
                  {selectedFile ? '更换图片' : '选择文件'}
                </Button>
                {selectedFile && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={handleClearFile}
                    disabled={isUploading}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                )}
              </div>
              {selectedFile && (
                <p className="text-sm text-muted-foreground">
                  {selectedFile.name} ({(selectedFile.size / 1024).toFixed(1)} KB)
                </p>
              )}
              <p className="text-xs text-muted-foreground">
                支持 JPG、PNG、GIF、WebP、SVG 格式，最大 5MB
              </p>
            </div>

            {/* Alt 文本 */}
            <div className="grid gap-2">
              <Label htmlFor="upload-alt">
                替代文本 <span className="text-muted-foreground text-xs">（可选）</span>
              </Label>
              <Input
                id="upload-alt"
                placeholder="描述这张图片的内容"
                value={alt}
                onChange={handleAltChange}
                disabled={isUploading}
              />
            </div>
          </TabsContent>
        </Tabs>

        {/* 错误提示 */}
        {error && (
          <p className="text-sm text-red-500 flex items-center gap-1">
            {error}
          </p>
        )}

        {/* 预览 */}
        {previewUrl && !error && (
          <div className="rounded-md border p-4 bg-muted/50">
            <div className="text-xs font-medium text-muted-foreground mb-2">预览</div>
            <div className="flex justify-center">
              <img
                src={previewUrl}
                alt={alt || '图片预览'}
                className="max-h-[200px] max-w-full rounded-md object-contain"
                onError={() => {
                  setError('图片加载失败，请检查链接是否正确');
                  setPreviewUrl('');
                }}
              />
            </div>
          </div>
        )}

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={handleCancel}
            disabled={isUploading}
          >
            取消
          </Button>
          <Button
            type="button"
            onClick={handleConfirm}
            disabled={
              isUploading ||
              (activeTab === 'url' && !url.trim()) ||
              (activeTab === 'upload' && !selectedFile)
            }
          >
            {isUploading ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                上传中...
              </>
            ) : (
              '插入图片'
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
