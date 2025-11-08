'use client';

import { useState } from 'react';
import dynamic from 'next/dynamic';
import { Loader2 } from 'lucide-react';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { RadioGroup, RadioGroupItem } from '@/components/ui/lazy-radio-group';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ProjectGroupManager } from '@/components/project-group/ProjectGroupManager';

// ✅ 懒加载备份管理组件 (521行)
const BackupManagerUI = dynamic(
  () => import('@/components/backup/backup-manager-ui').then(mod => ({ default: mod.BackupManagerUI })),
  {
    loading: () => (
      <div className="flex items-center justify-center p-8">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    ),
    ssr: false
  }
);

// ✅ 懒加载时区设置组件 (包含 date-fns-tz，~15KB)
const TimezoneSettings = dynamic(
  () => import('./components/timezone-settings'),
  {
    loading: () => (
      <Card>
        <CardHeader>
          <CardTitle>时区设置</CardTitle>
          <CardDescription>加载中...</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center p-8">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        </CardContent>
      </Card>
    ),
    ssr: false
  }
);

import { EmbeddingQueueMonitor } from './components/embedding-queue-monitor';
import { toast } from 'sonner';
import { useThemeStore } from '@/store/theme-store';
import { useUser, useAuth } from '@/contexts/auth-context';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Input } from '@/components/ui/input';
import { supabase } from '@/lib/supabase/client';
import { compressImage, formatFileSize } from '@/lib/utils/image-compression';
import {
  Settings as SettingsIcon,
  Palette,
  Database,
  Type,
  RotateCcw,
  Save,
  RefreshCw,
  Folder,
  User,
  Camera,
  Globe,
  Activity
} from 'lucide-react';

export default function SettingsPage() {
  const user = useUser();
  const { refreshUser } = useAuth();

  const {
    fontSize,
    setFontSize,
    resetToDefaults
  } = useThemeStore();

  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);

  const handleSave = () => {
    // 保存设置到localStorage或后端
    toast.success('设置已保存');
  };

  const handleReset = () => {
    resetToDefaults();
    toast.success('已恢复默认设置');
  };

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const originalFile = e.target.files?.[0];
    if (!originalFile || !user) return;

    if (!originalFile.type.startsWith('image/')) {
      toast.error('只能上传图片文件');
      return;
    }

    try {
      setUploadingAvatar(true);

      const originalSize = originalFile.size;
      const maxSizeMB = 2;
      const maxSizeBytes = maxSizeMB * 1024 * 1024;

      let fileToUpload = originalFile;

      if (originalSize > maxSizeBytes) {
        toast.info(`正在压缩图片... 原始大小: ${formatFileSize(originalSize)}`);

        fileToUpload = await compressImage(originalFile, {
          maxSizeMB: 2,
          maxWidthOrHeight: 800,
          initialQuality: 0.9,
          minQuality: 0.6,
          mimeType: 'image/jpeg'
        });

        const compressedSize = fileToUpload.size;
        const savedPercent = Math.round(((originalSize - compressedSize) / originalSize) * 100);

        toast.success(
          `压缩完成! ${formatFileSize(originalSize)} → ${formatFileSize(compressedSize)} (节省 ${savedPercent}%)`
        );
      }

      const reader = new FileReader();
      reader.onloadend = () => {
        setAvatarPreview(reader.result as string);
      };
      reader.readAsDataURL(fileToUpload);

      const fileExt = fileToUpload.name.split('.').pop();
      const fileName = `${user.id}_${Date.now()}.${fileExt}`;
      const filePath = `avatars/${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from('user-files')
        .upload(filePath, fileToUpload, { upsert: true });

      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage
        .from('user-files')
        .getPublicUrl(filePath);

      const { error: updateError } = await supabase.auth.updateUser({
        data: { avatar_url: publicUrl }
      });

      if (updateError) throw updateError;

      await refreshUser();
      toast.success('头像已更新');
    } catch (error) {
      console.error('Upload avatar error:', error);
      toast.error('上传头像失败，请重试');
      setAvatarPreview(null);
    } finally {
      setUploadingAvatar(false);
    }
  };

  const getInitials = (name: string) => {
    return name
      .split(' ')
      .map(n => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);
  };

  const displayName = user?.user_metadata?.full_name || user?.email?.split('@')[0] || '用户';
  const initials = getInitials(displayName);

  return (
    <div className="container mx-auto p-6 max-w-6xl pb-6">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-white flex items-center gap-3">
          <SettingsIcon className="h-8 w-8" />
          系统设置
        </h1>
        <p className="text-gray-400 mt-2 text-base">自定义您的项目管理系统</p>
      </div>

      <Tabs defaultValue="profile" className="space-y-6">
        <div className="relative overflow-x-auto px-0">
          {/* 横向滚动渐变提示 */}
          <div className="absolute right-0 top-0 bottom-0 w-12 bg-gradient-to-l from-gray-900 via-gray-900/50 to-transparent pointer-events-none hidden z-10" />

          <TabsList className="bg-gray-800 border-gray-700 w-full min-w-max inline-flex">
            <TabsTrigger value="profile" className="data-[state=active]:bg-gray-700 flex-shrink-0 text-sm px-3">
              <User className="h-4 w-4 mr-2" />
              个人资料
            </TabsTrigger>
            <TabsTrigger value="appearance" className="data-[state=active]:bg-gray-700 flex-shrink-0 text-sm px-3">
              <Palette className="h-4 w-4 mr-2" />
              外观
            </TabsTrigger>
            <TabsTrigger value="timezone" className="data-[state=active]:bg-gray-700 flex-shrink-0 text-sm px-3">
              <Globe className="h-4 w-4 mr-2" />
              时区
            </TabsTrigger>
            <TabsTrigger value="data" className="data-[state=active]:bg-gray-700 flex-shrink-0 text-sm px-3">
              <Database className="h-4 w-4 mr-2" />
              数据
            </TabsTrigger>
            <TabsTrigger value="vector-queue" className="data-[state=active]:bg-gray-700 flex-shrink-0 text-sm px-3">
              <Activity className="h-4 w-4 mr-2" />
              向量队列
            </TabsTrigger>
          </TabsList>
        </div>

        {/* 个人资料 */}
        <TabsContent value="profile">
          <Card className="bg-gray-800 border-gray-700">
            <CardHeader className="p-6">
              <CardTitle className="text-white text-xl">个人资料</CardTitle>
              <CardDescription className="text-gray-400 text-sm">
                管理您的个人信息和头像
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6 p-6">
              {/* 头像上传 */}
              <div className="flex flex-row items-center gap-6">
                <div className="relative flex-shrink-0">
                  <Avatar className="h-24 w-24">
                    <AvatarImage
                      src={avatarPreview || user?.user_metadata?.avatar_url}
                      alt={displayName}
                    />
                    <AvatarFallback className="bg-blue-600 text-white text-2xl font-semibold">
                      {initials}
                    </AvatarFallback>
                  </Avatar>
                  <label
                    htmlFor="avatar-upload"
                    className="absolute bottom-0 right-0 h-8 w-8 rounded-full bg-blue-600 flex items-center justify-center cursor-pointer hover:bg-blue-700 transition-colors active:scale-95"
                  >
                    <Camera className="h-6 w-6 text-white" />
                    <input
                      id="avatar-upload"
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={handleAvatarChange}
                      disabled={uploadingAvatar}
                    />
                  </label>
                </div>
                <div className="flex-1 text-left">
                  <h3 className="text-white font-semibold mb-1 text-lg">{displayName}</h3>
                  <p className="text-gray-400 text-sm mb-3">{user?.email}</p>
                  <p className="text-gray-500 text-xs leading-relaxed">
                    点击相机图标上传新头像。支持 JPG、PNG、GIF 格式。
                    <br />
                    <span className="hidden"> </span>
                    大于 2MB 的图片将自动压缩。
                  </p>
                  {uploadingAvatar && (
                    <div className="flex items-center gap-2 mt-2">
                      <RefreshCw className="h-4 w-4 animate-spin text-blue-400" />
                      <p className="text-blue-400 text-sm">正在处理...</p>
                    </div>
                  )}
                </div>
              </div>

              {/* 用户信息 */}
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="display-name" className="text-white">显示名称</Label>
                  <Input
                    id="display-name"
                    defaultValue={displayName}
                    className="bg-gray-700 border-gray-600 text-white text-[16px]"
                    placeholder="输入您的显示名称"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="email" className="text-white">电子邮箱</Label>
                  <Input
                    id="email"
                    value={user?.email || ''}
                    disabled
                    className="bg-gray-700 border-gray-600 text-gray-400 text-[16px]"
                  />
                  <p className="text-xs text-gray-500">电子邮箱无法修改</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* 外观设置 */}
        <TabsContent value="appearance">
          <Card className="bg-gray-800 border-gray-700">
            <CardHeader className="p-6">
              <CardTitle className="text-white text-xl">外观设置</CardTitle>
              <CardDescription className="text-gray-400 text-sm">
                自定义系统的视觉风格
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6 p-6">
              {/* 字体大小 */}
              <div className="space-y-3">
                <Label className="text-white flex items-center gap-2">
                  <Type className="h-4 w-4" />
                  字体大小
                </Label>
                <RadioGroup value={fontSize} onValueChange={(value: any) => setFontSize(value)}>
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="small" id="small" />
                    <Label htmlFor="small" className="cursor-pointer">小</Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="medium" id="medium" />
                    <Label htmlFor="medium" className="cursor-pointer">中</Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="large" id="large" />
                    <Label htmlFor="large" className="cursor-pointer">大</Label>
                  </div>
                </RadioGroup>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* 时区设置 */}
        <TabsContent value="timezone">
          <TimezoneSettings />
        </TabsContent>

        {/* 数据管理 */}
        <TabsContent value="data" className="space-y-6">
          {/* 项目组管理 */}
          <div className="space-y-2">
            <h3 className="text-lg font-semibold text-white flex items-center gap-2">
              <Folder className="h-5 w-5" />
              项目组管理
            </h3>
            <p className="text-gray-400 text-sm">
              管理项目组，包括添加、编辑和删除项目组。项目组用于组织和分类你的项目。
            </p>
          </div>
          <ProjectGroupManager />

          {/* 备份管理 */}
          <div className="space-y-2 pt-6">
            <h3 className="text-lg font-semibold text-white flex items-center gap-2">
              <Database className="h-5 w-5" />
              数据备份与恢复
            </h3>
            <p className="text-gray-400 text-sm">
              备份和恢复项目数据，确保数据安全。
            </p>
          </div>
          <BackupManagerUI />
        </TabsContent>

        {/* 向量队列监控 */}
        <TabsContent value="vector-queue">
          <EmbeddingQueueMonitor />
        </TabsContent>
      </Tabs>

      {/* 操作按钮 */}
      <div className="fixed bottom-0 left-0 right-0 flex flex-row justify-end gap-3 mt-8 bg-transparent p-0 mx-0 border-t-0 border-gray-700 z-10 shadow-none">
        <Button
          variant="outline"
          onClick={handleReset}
          className="bg-gray-800 text-white hover:bg-gray-700 border-gray-600 w-full h-10"
        >
          <RotateCcw className="h-4 w-4 mr-2" />
          恢复默认
        </Button>
        <Button
          onClick={handleSave}
          className="bg-blue-600 text-white hover:bg-blue-700 w-full h-10"
        >
          <Save className="h-4 w-4 mr-2" />
          保存设置
        </Button>
      </div>
    </div>
  );
}