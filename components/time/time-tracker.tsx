"use client";

import { useState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Play,
  Pause,
  Square,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  Clock,
  RotateCcw,
  Save,
  Timer,
} from "lucide-react";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { format, differenceInSeconds } from "date-fns";
import { zhCN } from "date-fns/locale";
import { toast } from "sonner";
import { supabase } from "@/lib/supabase/client";

interface TimeTrackerProps {
  taskId?: string;
  subtaskId?: string;
  taskName?: string;
  onTimeRecorded?: (minutes: number) => void;
}

export function TimeTracker({
  taskId,
  subtaskId,
  taskName = "未命名任务",
  onTimeRecorded,
}: TimeTrackerProps) {
  const [isTracking, setIsTracking] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [startTime, setStartTime] = useState<Date | null>(null);
  const [pauseTime, setPauseTime] = useState<Date | null>(null);
  const [totalPausedDuration, setTotalPausedDuration] = useState(0);
  const [elapsedTime, setElapsedTime] = useState(0);
  const [showSaveDialog, setShowSaveDialog] = useState(false);
  const [description, setDescription] = useState("");
  const intervalRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (isTracking && !isPaused) {
      intervalRef.current = setInterval(() => {
        if (startTime) {
          const now = new Date();
          const totalElapsed = differenceInSeconds(now, startTime);
          setElapsedTime(totalElapsed - totalPausedDuration);
        }
      }, 1000);
    } else {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    }

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, [isTracking, isPaused, startTime, totalPausedDuration]);

  const formatTime = (seconds: number) => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    return `${hours.toString().padStart(2, "0")}:${minutes
      .toString()
      .padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  };

  const handleStart = () => {
    setIsTracking(true);
    setStartTime(new Date());
    setElapsedTime(0);
    setTotalPausedDuration(0);
    toast.success("开始计时");
  };

  const handlePause = () => {
    if (isPaused) {
      // 恢复计时
      if (pauseTime) {
        const pauseDuration = differenceInSeconds(new Date(), pauseTime);
        setTotalPausedDuration(totalPausedDuration + pauseDuration);
      }
      setIsPaused(false);
      setPauseTime(null);
      toast.success("继续计时");
    } else {
      // 暂停计时
      setIsPaused(true);
      setPauseTime(new Date());
      toast.info("已暂停");
    }
  };

  const handleStop = () => {
    setIsTracking(false);
    setIsPaused(false);
    if (elapsedTime > 0) {
      setShowSaveDialog(true);
    } else {
      toast.warning("没有可记录的时间");
    }
  };

  const handleReset = () => {
    setIsTracking(false);
    setIsPaused(false);
    setStartTime(null);
    setPauseTime(null);
    setTotalPausedDuration(0);
    setElapsedTime(0);
    setDescription("");
    toast.info("计时器已重置");
  };

  const handleSave = async () => {
    if (!startTime) return;

    const durationMinutes = Math.ceil(elapsedTime / 60);

    try {
      // 验证UUID格式
      const isValidUUID = (uuid: string | undefined) => {
        if (!uuid) return false;
        const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
        return uuidRegex.test(uuid);
      };

      // 构建时间记录对象，确保只传递有效的UUID
      const timeEntry: any = {
        start_time: startTime.toISOString(),
        end_time: new Date().toISOString(),
        duration_minutes: durationMinutes,
        description: description || `${taskName} - 时间记录`,
      };

      // 只有在UUID有效时才添加字段
      if (subtaskId && isValidUUID(subtaskId)) {
        timeEntry.subtask_id = subtaskId;
      } else if (taskId && isValidUUID(taskId)) {
        timeEntry.task_id = taskId;
      } else {
        // 如果没有有效的任务ID，显示错误
        toast.error("无效的任务ID，无法保存时间记录");
        return;
      }

      const { error } = await supabase
        .from("time_entries")
        .insert([timeEntry]);

      if (error) throw error;

      toast.success(`已记录 ${durationMinutes} 分钟`);

      if (onTimeRecorded) {
        onTimeRecorded(durationMinutes);
      }

      setShowSaveDialog(false);
      handleReset();
    } catch (error) {
      console.error("保存时间记录失败:", error);
      toast.error("保存失败，请重试");
    }
  };

  return (
    <>
      <Card className="bg-[#1e293b] border-[#475569]">
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Timer className="h-4 w-4" />
            时间跟踪
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {/* 任务名称 */}
            <div className="text-sm text-gray-400">
              正在跟踪: <span className="text-white font-medium">{taskName}</span>
            </div>

            {/* 计时显示 */}
            <div className="text-center">
              <div className="text-3xl font-mono font-bold text-white">
                {formatTime(elapsedTime)}
              </div>
              {isTracking && (
                <div className="mt-2 flex items-center justify-center gap-2">
                  <span
                    className={`inline-block h-2 w-2 rounded-full ${
                      isPaused ? "bg-yellow-500" : "bg-green-500 animate-pulse"
                    }`}
                  />
                  <span className="text-sm text-gray-400">
                    {isPaused ? "已暂停" : "记录中"}
                  </span>
                </div>
              )}
            </div>

            {/* 控制按钮 */}
            <div className="flex gap-2">
              {!isTracking ? (
                <Button
                  onClick={handleStart}
                  className="flex-1 bg-green-600 hover:bg-green-700"
                >
                  <Play className="h-4 w-4 mr-2" />
                  开始
                </Button>
              ) : (
                <>
                  <Button
                    onClick={handlePause}
                    variant="outline"
                    className="flex-1"
                  >
                    {isPaused ? (
                      <>
                        <Play className="h-4 w-4 mr-2" />
                        继续
                      </>
                    ) : (
                      <>
                        <Pause className="h-4 w-4 mr-2" />
                        暂停
                      </>
                    )}
                  </Button>
                  <Button
                    onClick={handleStop}
                    variant="destructive"
                    className="flex-1"
                  >
                    <Square className="h-4 w-4 mr-2" />
                    停止
                  </Button>
                </>
              )}
            </div>

            {/* 重置按钮 */}
            {elapsedTime > 0 && !isTracking && (
              <Button
                onClick={handleReset}
                variant="ghost"
                className="w-full"
              >
                <RotateCcw className="h-4 w-4 mr-2" />
                重置
              </Button>
            )}

            {/* 开始时间显示 */}
            {startTime && (
              <div className="text-xs text-gray-500 text-center">
                开始于 {format(startTime, "HH:mm:ss", { locale: zhCN })}
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* 保存对话框 */}
      <Dialog open={showSaveDialog} onOpenChange={setShowSaveDialog}>
        <DialogContent className="bg-[#1e293b] border-[#475569]">
          <DialogHeader>
            <DialogTitle>保存时间记录</DialogTitle>
            <DialogDescription>
              记录时长: {formatTime(elapsedTime)} ({Math.ceil(elapsedTime / 60)} 分钟)
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="description">描述（可选）</Label>
              <Textarea
                id="description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="添加对这段工作时间的描述..."
                className="bg-[#0f172a] border-[#475569]"
                rows={3}
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="ghost"
              onClick={() => {
                setShowSaveDialog(false);
                handleReset();
              }}
            >
              放弃
            </Button>
            <Button onClick={handleSave} className="bg-[#3b82f6] hover:bg-[#2563eb]">
              <Save className="h-4 w-4 mr-2" />
              保存记录
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}