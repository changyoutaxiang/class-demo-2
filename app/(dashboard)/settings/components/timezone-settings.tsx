import { getErrorMessage, isError, isProject, isStatsObject, hasProperty } from '@/lib/utils/type-guards';

'use client'

import { useState, useMemo, useEffect } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/lazy-radio-group'
import { Input } from '@/components/ui/input'
import { useTimezone } from '@/lib/hooks/useTimezone'
import { formatDateTime } from '@/lib/utils/timezone-formatter'
import { COMMON_TIMEZONES, type TimezoneOption } from '@/types/timezone'
import { Globe, Clock, Search, Loader2 } from 'lucide-react'
import { toast } from 'sonner'

/**
 * 时区设置组件
 *
 * 功能：
 * - 自动/手动时区模式切换
 * - 常用时区快速选择
 * - 时区搜索和过滤
 * - 实时预览当前时间
 */
export default function TimezoneSettings() {
  const {
    preference,
    isLoading,
    detectedTimezone,
    currentTimezone,
    updateTimezone,
    isUpdating
  } = useTimezone()

  const [searchQuery, setSearchQuery] = useState('')
  const [selectedTimezone, setSelectedTimezone] = useState<string>(detectedTimezone)
  const [mode, setMode] = useState<'auto' | 'manual'>('auto')
  const [currentTime, setCurrentTime] = useState(new Date())

  // 修复1: 同步 preference 到本地状态
  useEffect(() => {
    if (preference) {
      setMode(preference.timezone_mode)
      if (preference.timezone_mode === 'manual' && preference.timezone_value) {
        setSelectedTimezone(preference.timezone_value)
      } else {
        setSelectedTimezone(detectedTimezone)
      }
    }
  }, [preference, detectedTimezone])

  // 修复3: 实时更新当前时间
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date())
    }, 1000) // 每秒更新一次

    return () => clearInterval(timer)
  }, [])

  // 所有时区的扁平化列表
  const allTimezones = useMemo(() => {
    return Object.values(COMMON_TIMEZONES).flat()
  }, [])

  // 搜索过滤时区
  const filteredTimezones = useMemo(() => {
    if (!searchQuery.trim()) return allTimezones

    const query = searchQuery.toLowerCase()
    return allTimezones.filter(
      (tz) =>
        tz.label.toLowerCase().includes(query) ||
        tz.value.toLowerCase().includes(query) ||
        tz.offset.toLowerCase().includes(query)
    )
  }, [searchQuery, allTimezones])

  // 按地区分组的时区
  const groupedTimezones = useMemo(() => {
    return {
      china: COMMON_TIMEZONES.china,
      asia: COMMON_TIMEZONES.asia,
      americas: COMMON_TIMEZONES.americas,
      europe: COMMON_TIMEZONES.europe,
      oceania: COMMON_TIMEZONES.oceania,
      others: COMMON_TIMEZONES.others
    }
  }, [])

  const handleSave = async () => {
    try {
      await updateTimezone({
        timezone_mode: mode,
        timezone_value: mode === 'manual' ? selectedTimezone : null
      })
      toast.success('时区设置已保存')
    } catch (error) {
      console.error('[TimezoneSettings] Save error:', error)
      toast.error('保存失败，请重试')
    }
  }

  const handleModeChange = (newMode: 'auto' | 'manual') => {
    setMode(newMode)
    if (newMode === 'auto') {
      setSelectedTimezone(detectedTimezone)
    }
  }

  const handleTimezoneSelect = (timezone: string) => {
    setSelectedTimezone(timezone)
    if (mode === 'auto') {
      setMode('manual')
    }
  }

  // 获取当前预览时区
  const previewTimezone = mode === 'manual' ? selectedTimezone : detectedTimezone

  if (isLoading) {
    return (
      <Card className="bg-gray-800 border-gray-700">
        <CardContent className="flex items-center justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-gray-400" />
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className="bg-gray-800 border-gray-700">
      <CardHeader className="p-4 sm:p-6">
        <CardTitle className="text-white text-lg sm:text-xl flex items-center gap-2">
          <Globe className="h-5 w-5" />
          时区设置
        </CardTitle>
        <CardDescription className="text-gray-400 text-sm">
          配置您的时区偏好，所有时间将按照您的时区显示
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-6 p-4 sm:p-6">
        {/* 时区模式选择 */}
        <div className="space-y-3">
          <Label className="text-white font-semibold">时区模式</Label>
          <RadioGroup value={mode} onValueChange={(v) => handleModeChange(v as 'auto' | 'manual')}>
            <div className="flex items-start space-x-3 p-3 rounded-lg bg-gray-700/50 hover:bg-gray-700 transition-colors">
              <RadioGroupItem value="auto" id="auto-mode" className="mt-1" />
              <div className="flex-1">
                <Label htmlFor="auto-mode" className="cursor-pointer text-white font-medium">
                  自动检测
                </Label>
                <p className="text-sm text-gray-400 mt-1">
                  根据浏览器自动检测您的时区（当前：{detectedTimezone}）
                </p>
              </div>
            </div>

            <div className="flex items-start space-x-3 p-3 rounded-lg bg-gray-700/50 hover:bg-gray-700 transition-colors">
              <RadioGroupItem value="manual" id="manual-mode" className="mt-1" />
              <div className="flex-1">
                <Label htmlFor="manual-mode" className="cursor-pointer text-white font-medium">
                  手动选择
                </Label>
                <p className="text-sm text-gray-400 mt-1">
                  手动选择您偏好的时区，适合跨时区工作场景
                </p>
              </div>
            </div>
          </RadioGroup>
        </div>

        {/* 时区搜索 */}
        {mode === 'manual' && (
          <div className="space-y-3">
            <Label className="text-white font-semibold">搜索时区</Label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="搜索城市、时区或偏移量..."
                className="pl-10 bg-gray-700 border-gray-600 text-white text-[16px]"
              />
            </div>
          </div>
        )}

        {/* 常用时区快速选择 */}
        {mode === 'manual' && !searchQuery && (
          <div className="space-y-4">
            <Label className="text-white font-semibold">常用时区</Label>

            {/* 中国时区 */}
            <div className="space-y-2">
              <div className="text-sm text-gray-400 font-medium">中国</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {groupedTimezones.china.map((tz) => (
                  <TimezoneButton
                    key={tz.value}
                    timezone={tz}
                    isSelected={selectedTimezone === tz.value}
                    onSelect={handleTimezoneSelect}
                  />
                ))}
              </div>
            </div>

            {/* 亚洲其他地区 */}
            <div className="space-y-2">
              <div className="text-sm text-gray-400 font-medium">亚洲其他地区</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {groupedTimezones.asia.map((tz) => (
                  <TimezoneButton
                    key={tz.value}
                    timezone={tz}
                    isSelected={selectedTimezone === tz.value}
                    onSelect={handleTimezoneSelect}
                  />
                ))}
              </div>
            </div>

            {/* 美洲 */}
            <div className="space-y-2">
              <div className="text-sm text-gray-400 font-medium">美洲</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {groupedTimezones.americas.map((tz) => (
                  <TimezoneButton
                    key={tz.value}
                    timezone={tz}
                    isSelected={selectedTimezone === tz.value}
                    onSelect={handleTimezoneSelect}
                  />
                ))}
              </div>
            </div>

            {/* 欧洲 */}
            <div className="space-y-2">
              <div className="text-sm text-gray-400 font-medium">欧洲</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {groupedTimezones.europe.map((tz) => (
                  <TimezoneButton
                    key={tz.value}
                    timezone={tz}
                    isSelected={selectedTimezone === tz.value}
                    onSelect={handleTimezoneSelect}
                  />
                ))}
              </div>
            </div>

            {/* 大洋洲 */}
            <div className="space-y-2">
              <div className="text-sm text-gray-400 font-medium">大洋洲</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {groupedTimezones.oceania.map((tz) => (
                  <TimezoneButton
                    key={tz.value}
                    timezone={tz}
                    isSelected={selectedTimezone === tz.value}
                    onSelect={handleTimezoneSelect}
                  />
                ))}
              </div>
            </div>

            {/* 其他 */}
            <div className="space-y-2">
              <div className="text-sm text-gray-400 font-medium">其他</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {groupedTimezones.others.map((tz) => (
                  <TimezoneButton
                    key={tz.value}
                    timezone={tz}
                    isSelected={selectedTimezone === tz.value}
                    onSelect={handleTimezoneSelect}
                  />
                ))}
              </div>
            </div>
          </div>
        )}

        {/* 搜索结果 */}
        {mode === 'manual' && searchQuery && (
          <div className="space-y-3">
            <Label className="text-white font-semibold">
              搜索结果（{filteredTimezones.length} 个）
            </Label>
            {filteredTimezones.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-96 overflow-y-auto">
                {filteredTimezones.map((tz) => (
                  <TimezoneButton
                    key={tz.value}
                    timezone={tz}
                    isSelected={selectedTimezone === tz.value}
                    onSelect={handleTimezoneSelect}
                  />
                ))}
              </div>
            ) : (
              <div className="text-center py-8 text-gray-400">
                未找到匹配的时区
              </div>
            )}
          </div>
        )}

        {/* 实时预览 */}
        <div className="space-y-3">
          <Label className="text-white font-semibold flex items-center gap-2">
            <Clock className="h-4 w-4" />
            实时预览
          </Label>
          <div className="bg-gray-700 rounded-lg p-4 space-y-2">
            <div className="flex items-center justify-between text-sm">
              <span className="text-gray-400">当前时区：</span>
              <span className="text-white font-mono">{previewTimezone}</span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-gray-400">当前时间：</span>
              <span className="text-white font-mono text-lg">
                {formatDateTime(currentTime, previewTimezone)}
              </span>
            </div>
          </div>
        </div>

        {/* 保存按钮 */}
        <div className="flex justify-end pt-4">
          <Button
            onClick={handleSave}
            disabled={isUpdating}
            className="bg-blue-600 hover:bg-blue-700 text-white"
          >
            {isUpdating ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                保存中...
              </>
            ) : (
              '保存设置'
            )}
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}

/**
 * 时区按钮组件
 */
interface TimezoneButtonProps {
  timezone: TimezoneOption
  isSelected: boolean
  onSelect: (value: string) => void
}

function TimezoneButton({ timezone, isSelected, onSelect }: TimezoneButtonProps) {
  return (
    <button
      onClick={() => onSelect(timezone.value)}
      className={`
        w-full p-3 rounded-lg border transition-all text-left
        ${
          isSelected
            ? 'bg-blue-600 border-blue-500 text-white'
            : 'bg-gray-700 border-gray-600 text-gray-300 hover:bg-gray-600 hover:border-gray-500'
        }
      `}
    >
      <div className="flex items-center justify-between">
        <div className="flex-1 min-w-0">
          <div className="font-medium truncate">{timezone.label}</div>
          <div className="text-xs opacity-75 mt-1">{timezone.value}</div>
        </div>
        <div className="text-xs font-mono ml-2 flex-shrink-0">
          {timezone.offset}
        </div>
      </div>
    </button>
  )
}
