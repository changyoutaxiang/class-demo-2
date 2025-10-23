'use client';

import { useState } from 'react';
import dynamic from 'next/dynamic';
import { Loader2 } from 'lucide-react';
import { getErrorMessage, isError, isProject, isStatsObject, hasProperty } from '@/lib/utils/type-guards';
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

// ✅ 懒加载 AI Usage Stats (包含 recharts 图表，~50KB)
const AIUsageStats = dynamic(
  () => import('./components/ai-usage-stats').then(mod => ({ default: mod.AIUsageStats })),
  {
    loading: () => (
      <Card>
        <CardHeader>
          <CardTitle>AI 使用统计</CardTitle>
          <CardDescription>加载中...</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center p-8">
            <Loader2 className="h-6 w-6 animate-spin text-blue-500" />
          </div>
        </CardContent>
      </Card>
    ),
    ssr: false
  }
);

// ✅ 懒加载时区设置组件 (包含 date-fns-tz，~15KB)
const TimezoneSettings = dynamic(
  () => import('./components/timezone-settings').then(mod => ({ default: mod.TimezoneSettings })),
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
  Layout,
  Keyboard,
  Database,
  Bell,
  Shield,
  Info,
  Moon,
  Sun,
  Monitor,
  Type,
  Maximize2,
  Zap,
  RotateCcw,
  Save,
  RefreshCw,
  Brain,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  Download,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  Upload,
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
    theme,
    colorScheme,
    fontSize,
    compactMode,
    highContrast,
    animations,
    setTheme,
    setColorScheme,
    setFontSize,
    setCompactMode,
    setHighContrast,
    setAnimations,
    resetToDefaults
  } = useThemeStore();

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const [shortcuts, setShortcuts] = useState({
    newProject: 'Cmd+N',
    newTask: 'Cmd+T',
    search: 'Cmd+K',
    toggleSidebar: 'Cmd+B',
    quickSwitch: 'Cmd+P'
  });

  const [notifications, setNotifications] = useState({
    taskDue: true,
    projectUpdate: true,
    dailyReport: false,
    weeklyReport: true
  });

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
    <div className="container mx-auto p-3 sm:p-6 max-w-6xl pb-24 sm:pb-6">
      <div className="mb-4 sm:mb-8">
        <h1 className="text-2xl sm:text-3xl font-bold text-white flex items-center gap-2 sm:gap-3">
          <SettingsIcon className="h-6 w-6 sm:h-8 sm:w-8" />
          系统设置
        </h1>
        <p className="text-gray-400 mt-1 sm:mt-2 text-sm sm:text-base">自定义您的项目管理系统</p>
      </div>

      <Tabs defaultValue="profile" className="space-y-4 sm:space-y-6">
        <div className="relative overflow-x-auto -mx-3 px-3 sm:mx-0 sm:px-0">
          {/* 横向滚动渐变提示 */}
          <div className="absolute right-0 top-0 bottom-0 w-12 bg-gradient-to-l from-gray-900 via-gray-900/50 to-transparent pointer-events-none sm:hidden z-10" />

          <TabsList className="bg-gray-800 border-gray-700 w-full min-w-max sm:w-auto inline-flex">
            <TabsTrigger value="profile" className="data-[state=active]:bg-gray-700 flex-shrink-0 text-xs sm:text-sm px-2 sm:px-3">
              <User className="h-4 w-4 mr-1 sm:mr-2" />
              <span className="sm:hidden">个人</span>
              <span className="hidden sm:inline">个人资料</span>
            </TabsTrigger>
            <TabsTrigger value="appearance" className="data-[state=active]:bg-gray-700 flex-shrink-0 text-xs sm:text-sm px-2 sm:px-3">
              <Palette className="h-4 w-4 mr-1 sm:mr-2" />
              <span className="sm:hidden">外观</span>
              <span className="hidden sm:inline">外观</span>
            </TabsTrigger>
            <TabsTrigger value="layout" className="data-[state=active]:bg-gray-700 flex-shrink-0 text-xs sm:text-sm px-2 sm:px-3">
              <Layout className="h-4 w-4 mr-1 sm:mr-2" />
              <span className="sm:hidden">布局</span>
              <span className="hidden sm:inline">布局</span>
            </TabsTrigger>
            <TabsTrigger value="shortcuts" className="data-[state=active]:bg-gray-700 flex-shrink-0 text-xs sm:text-sm px-2 sm:px-3">
              <Keyboard className="h-4 w-4 mr-1 sm:mr-2" />
              <span className="sm:hidden">快捷键</span>
              <span className="hidden sm:inline">快捷键</span>
            </TabsTrigger>
            <TabsTrigger value="timezone" className="data-[state=active]:bg-gray-700 flex-shrink-0 text-xs sm:text-sm px-2 sm:px-3">
              <Globe className="h-4 w-4 mr-1 sm:mr-2" />
              <span className="sm:hidden">时区</span>
              <span className="hidden sm:inline">时区</span>
            </TabsTrigger>
            <TabsTrigger value="notifications" className="data-[state=active]:bg-gray-700 flex-shrink-0 text-xs sm:text-sm px-2 sm:px-3">
              <Bell className="h-4 w-4 mr-1 sm:mr-2" />
              <span className="sm:hidden">通知</span>
              <span className="hidden sm:inline">通知</span>
            </TabsTrigger>
            <TabsTrigger value="data" className="data-[state=active]:bg-gray-700 flex-shrink-0 text-xs sm:text-sm px-2 sm:px-3">
              <Database className="h-4 w-4 mr-1 sm:mr-2" />
              <span className="sm:hidden">数据</span>
              <span className="hidden sm:inline">数据</span>
            </TabsTrigger>
            <TabsTrigger value="ai-stats" className="data-[state=active]:bg-gray-700 flex-shrink-0 text-xs sm:text-sm px-2 sm:px-3">
              <Brain className="h-4 w-4 mr-1 sm:mr-2" />
              <span className="sm:hidden">AI统计</span>
              <span className="hidden sm:inline">AI使用统计</span>
            </TabsTrigger>
            <TabsTrigger value="vector-queue" className="data-[state=active]:bg-gray-700 flex-shrink-0 text-xs sm:text-sm px-2 sm:px-3">
              <Activity className="h-4 w-4 mr-1 sm:mr-2" />
              <span className="sm:hidden">向量队列</span>
              <span className="hidden sm:inline">向量队列</span>
            </TabsTrigger>
            <TabsTrigger value="about" className="data-[state=active]:bg-gray-700 flex-shrink-0 text-xs sm:text-sm px-2 sm:px-3">
              <Info className="h-4 w-4 mr-1 sm:mr-2" />
              <span className="sm:hidden">关于</span>
              <span className="hidden sm:inline">关于</span>
            </TabsTrigger>
          </TabsList>
        </div>

        {/* 个人资料 */}
        <TabsContent value="profile">
          <Card className="bg-gray-800 border-gray-700">
            <CardHeader className="p-4 sm:p-6">
              <CardTitle className="text-white text-lg sm:text-xl">个人资料</CardTitle>
              <CardDescription className="text-gray-400 text-sm">
                管理您的个人信息和头像
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 sm:space-y-6 p-4 sm:p-6">
              {/* 头像上传 */}
              <div className="flex flex-col sm:flex-row items-center gap-4 sm:gap-6">
                <div className="relative flex-shrink-0">
                  <Avatar className="h-20 w-20 sm:h-24 sm:w-24">
                    <AvatarImage
                      src={avatarPreview || user?.user_metadata?.avatar_url}
                      alt={displayName}
                    />
                    <AvatarFallback className="bg-blue-600 text-white text-xl sm:text-2xl font-semibold">
                      {initials}
                    </AvatarFallback>
                  </Avatar>
                  <label
                    htmlFor="avatar-upload"
                    className="absolute bottom-0 right-0 h-11 w-11 sm:h-8 sm:w-8 rounded-full bg-blue-600 flex items-center justify-center cursor-pointer hover:bg-blue-700 transition-colors active:scale-95"
                  >
                    <Camera className="h-6 w-6 sm:h-4 sm:w-4 text-white" />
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
                <div className="flex-1 text-center sm:text-left">
                  <h3 className="text-white font-semibold mb-1 text-base sm:text-lg">{displayName}</h3>
                  <p className="text-gray-400 text-sm mb-2 sm:mb-3">{user?.email}</p>
                  <p className="text-gray-500 text-xs leading-relaxed">
                    点击相机图标上传新头像。支持 JPG、PNG、GIF 格式。
                    <br className="hidden sm:block" />
                    <span className="sm:hidden"> </span>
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
            <CardHeader className="p-4 sm:p-6">
              <CardTitle className="text-white text-lg sm:text-xl">外观设置</CardTitle>
              <CardDescription className="text-gray-400 text-sm">
                自定义系统的视觉风格
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 sm:space-y-6 p-4 sm:p-6">
              {/* 主题选择 */}
              <div className="space-y-3">
                <Label className="text-white">主题模式</Label>
                <RadioGroup value={theme} onValueChange={(value: any) => setTheme(value)}>
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="dark" id="dark" />
                    <Label htmlFor="dark" className="flex items-center gap-2 cursor-pointer">
                      <Moon className="h-4 w-4" />
                      深色模式
                    </Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="light" id="light" />
                    <Label htmlFor="light" className="flex items-center gap-2 cursor-pointer">
                      <Sun className="h-4 w-4" />
                      浅色模式
                    </Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="auto" id="auto" />
                    <Label htmlFor="auto" className="flex items-center gap-2 cursor-pointer">
                      <Monitor className="h-4 w-4" />
                      跟随系统
                    </Label>
                  </div>
                </RadioGroup>
              </div>

              {/* 配色方案 */}
              <div className="space-y-3">
                <Label className="text-white text-sm sm:text-base">配色方案</Label>
                <div className="grid grid-cols-5 gap-2 sm:gap-3">
                  {(['blue', 'green', 'purple', 'orange', 'red'] as const).map((color) => (
                    <button
                      key={color}
                      onClick={() => setColorScheme(color)}
                      className={`h-11 sm:h-12 rounded-lg border-2 transition-all active:scale-95 ${
                        colorScheme === color
                          ? 'border-white scale-105 sm:scale-110'
                          : 'border-gray-600 hover:border-gray-500'
                      }`}
                      style={{
                        backgroundColor: {
                          blue: '#3b82f6',
                          green: '#10b981',
                          purple: '#8b5cf6',
                          orange: '#f97316',
                          red: '#ef4444'
                        }[color]
                      }}
                    />
                  ))}
                </div>
              </div>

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

              {/* 其他选项 */}
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <Label htmlFor="high-contrast" className="text-white flex items-center gap-2">
                    <Shield className="h-4 w-4" />
                    高对比度
                  </Label>
                  <Switch
                    id="high-contrast"
                    checked={highContrast}
                    onCheckedChange={setHighContrast}
                  />
                </div>

                <div className="flex items-center justify-between">
                  <Label htmlFor="animations" className="text-white flex items-center gap-2">
                    <Zap className="h-4 w-4" />
                    动画效果
                  </Label>
                  <Switch
                    id="animations"
                    checked={animations}
                    onCheckedChange={setAnimations}
                  />
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* 布局设置 */}
        <TabsContent value="layout">
          <Card className="bg-gray-800 border-gray-700">
            <CardHeader className="p-4 sm:p-6">
              <CardTitle className="text-white text-lg sm:text-xl">布局设置</CardTitle>
              <CardDescription className="text-gray-400 text-sm">
                调整界面布局和显示密度
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 sm:space-y-6 p-4 sm:p-6">
              <div className="flex items-center justify-between">
                <Label htmlFor="compact-mode" className="text-white flex items-center gap-2">
                  <Maximize2 className="h-4 w-4" />
                  紧凑模式
                  <span className="text-sm text-gray-400">（减小元素间距）</span>
                </Label>
                <Switch
                  id="compact-mode"
                  checked={compactMode}
                  onCheckedChange={setCompactMode}
                />
              </div>

              <div className="space-y-3">
                <Label className="text-white">侧边栏位置</Label>
                <RadioGroup defaultValue="left">
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="left" id="sidebar-left" />
                    <Label htmlFor="sidebar-left" className="cursor-pointer">左侧</Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="right" id="sidebar-right" />
                    <Label htmlFor="sidebar-right" className="cursor-pointer">右侧</Label>
                  </div>
                </RadioGroup>
              </div>

              <div className="space-y-3">
                <Label className="text-white">默认视图</Label>
                <RadioGroup defaultValue="projects">
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="projects" id="view-projects" />
                    <Label htmlFor="view-projects" className="cursor-pointer">项目列表</Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="kanban" id="view-kanban" />
                    <Label htmlFor="view-kanban" className="cursor-pointer">看板视图</Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="calendar" id="view-calendar" />
                    <Label htmlFor="view-calendar" className="cursor-pointer">日历视图</Label>
                  </div>
                </RadioGroup>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* 快捷键设置 */}
        <TabsContent value="shortcuts">
          <Card className="bg-gray-800 border-gray-700">
            <CardHeader className="p-4 sm:p-6">
              <CardTitle className="text-white text-lg sm:text-xl">快捷键设置</CardTitle>
              <CardDescription className="text-gray-400 text-sm">
                自定义键盘快捷键
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 sm:space-y-4 p-4 sm:p-6">
              {Object.entries(shortcuts).map(([key, value]) => (
                <div key={key} className="flex items-center justify-between">
                  <Label className="text-white">
                    {key === 'newProject' && '新建项目'}
                    {key === 'newTask' && '新建任务'}
                    {key === 'search' && '搜索'}
                    {key === 'toggleSidebar' && '切换侧边栏'}
                    {key === 'quickSwitch' && '快速切换'}
                  </Label>
                  <div className="bg-gray-700 px-3 py-1 rounded text-white font-mono text-sm">
                    {value}
                  </div>
                </div>
              ))}
              <div className="pt-4">
                <Button variant="outline" className="bg-gray-700 text-white hover:bg-gray-600">
                  重置快捷键
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* 时区设置 */}
        <TabsContent value="timezone">
          <TimezoneSettings />
        </TabsContent>

        {/* 通知设置 */}
        <TabsContent value="notifications">
          <Card className="bg-gray-800 border-gray-700">
            <CardHeader className="p-4 sm:p-6">
              <CardTitle className="text-white text-lg sm:text-xl">通知设置</CardTitle>
              <CardDescription className="text-gray-400 text-sm">
                管理系统通知偏好
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 sm:space-y-4 p-4 sm:p-6">
              {Object.entries(notifications).map(([key, value]) => (
                <div key={key} className="flex items-center justify-between">
                  <Label htmlFor={key} className="text-white">
                    {key === 'taskDue' && '任务到期提醒'}
                    {key === 'projectUpdate' && '项目更新通知'}
                    {key === 'dailyReport' && '每日报告'}
                    {key === 'weeklyReport' && '每周报告'}
                  </Label>
                  <Switch
                    id={key}
                    checked={value}
                    onCheckedChange={(checked) =>
                      setNotifications(prev => ({ ...prev, [key]: checked }))
                    }
                  />
                </div>
              ))}
            </CardContent>
          </Card>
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

        {/* AI使用统计 */}
        <TabsContent value="ai-stats">
          <AIUsageStats />
        </TabsContent>

        {/* 向量队列监控 */}
        <TabsContent value="vector-queue">
          <EmbeddingQueueMonitor />
        </TabsContent>

        {/* 关于 */}
        <TabsContent value="about">
          <Card className="bg-gray-800 border-gray-700">
            <CardHeader className="p-4 sm:p-6">
              <CardTitle className="text-white text-lg sm:text-xl">关于系统</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 sm:space-y-4 text-gray-400 p-4 sm:p-6">
              <div>
                <div className="font-semibold text-white">个人项目管理系统</div>
                <div>版本：1.0.0</div>
              </div>
              <div>
                <div className="font-semibold text-white">技术栈</div>
                <div>Next.js 14 + TypeScript + Tailwind CSS + Supabase</div>
              </div>
              <div>
                <div className="font-semibold text-white">AI能力</div>
                <div>OpenRouter API (Google Gemini 2.5 Pro)</div>
              </div>
              <div>
                <div className="font-semibold text-white">开发者</div>
                <div>Claude Code</div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* 操作按钮 */}
      <div className="fixed sm:static bottom-0 left-0 right-0 sm:relative flex flex-col sm:flex-row justify-end gap-2 sm:gap-3 mt-6 sm:mt-8 bg-gray-900 sm:bg-transparent p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:p-0 -mx-3 sm:mx-0 border-t sm:border-t-0 border-gray-700 z-10 shadow-lg sm:shadow-none">
        <Button
          variant="outline"
          onClick={handleReset}
          className="bg-gray-800 text-white hover:bg-gray-700 border-gray-600 w-full sm:w-auto h-11 sm:h-10"
        >
          <RotateCcw className="h-4 w-4 mr-2" />
          恢复默认
        </Button>
        <Button
          onClick={handleSave}
          className="bg-blue-600 text-white hover:bg-blue-700 w-full sm:w-auto h-11 sm:h-10"
        >
          <Save className="h-4 w-4 mr-2" />
          保存设置
        </Button>
      </div>
    </div>
  );
}