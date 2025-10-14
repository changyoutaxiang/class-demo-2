"use client";

import { useState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  Select,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  SelectContent,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  SelectItem,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  SelectTrigger,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Play, Pause, Square, Clock} from "lucide-react";
import { format, differenceInSeconds } from "date-fns";
import { zhCN } from "date-fns/locale";
import { toast } from "sonner";
import { supabase } from "@/lib/supabase/client";

interface TimeTrackerProps {
  taskId: string;
  taskName: string;
  onClose?: () => void;
}

export function TimeTracker({ taskId, taskName, onClose }: TimeTrackerProps) {
  const [isTracking, setIsTracking] = useState(false);
  const [startTime, setStartTime] = useState<Date | null>(null);
  const [elapsedTime, setElapsedTime] = useState(0);
  const [description, setDescription] = useState("");
  const intervalRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (isTracking && startTime) {
      intervalRef.current = setInterval(() => {
        setElapsedTime(differenceInSeconds(new Date(), startTime));
      }, 1000);
    } else {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    }

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, [isTracking, startTime]);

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
  };

  const handlePause = () => {
    setIsTracking(false);
  };

  const handleStop = async () => {
    if (!startTime || elapsedTime === 0) {
      toast.error("没有时间记录");
      return;
    }

    setIsTracking(false);

    try {
      const durationMinutes = Math.floor(elapsedTime / 60);
      const { error } = await (supabase.from("time_entries") as any).insert({
        task_id: taskId,
        start_time: startTime.toISOString(),
        end_time: new Date().toISOString(),
        duration_minutes: durationMinutes,
        description: description || null,
      });

      if (error) throw error;

      // 更新任务的实际工时
      const { data: task } = await (supabase
        .from("tasks") as any)
        .select("actual_hours")
        .eq("id", taskId)
        .single();

      if (task) {
        const currentHours = (task as any).actual_hours || 0;
        const additionalHours = durationMinutes / 60;
        await (supabase
          .from("tasks") as any)
          .update({ actual_hours: currentHours + additionalHours })
          .eq("id", taskId);
      }

      toast.success(`记录了 ${formatTime(elapsedTime)} 的工作时间`);
      setStartTime(null);
      setElapsedTime(0);
      setDescription("");
      onClose?.();
    } catch (error) {
      console.error("Error saving time entry:", error);
      toast.error("保存时间记录失败");
    }
  };

  return (
    <Card className="bg-[#1e293b] border-[#475569]">
      <CardHeader>
        <CardTitle className="text-white flex items-center gap-2">
          <Clock className="h-5 w-5" />
          时间跟踪 - {taskName}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="text-center">
          <div className="text-4xl font-mono text-white mb-4">
            {formatTime(elapsedTime)}
          </div>

          <div className="flex items-center justify-center gap-2">
            {!isTracking ? (
              <Button
                onClick={handleStart}
                className="bg-[#10b981] hover:bg-[#059669]"
                size="lg"
              >
                <Play className="h-5 w-5 mr-2" />
                开始
              </Button>
            ) : (
              <>
                <Button
                  onClick={handlePause}
                  variant="outline"
                  size="lg"
                >
                  <Pause className="h-5 w-5 mr-2" />
                  暂停
                </Button>
                <Button
                  onClick={handleStop}
                  className="bg-[#ef4444] hover:bg-[#dc2626]"
                  size="lg"
                >
                  <Square className="h-5 w-5 mr-2" />
                  停止
                </Button>
              </>
            )}
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="description" className="text-gray-300">
            工作描述
          </Label>
          <Textarea
            id="description"
            placeholder="描述你的工作内容..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="bg-[#0f172a] border-[#475569] text-white"
            rows={3}
          />
        </div>

        {startTime && (
          <div className="text-sm text-gray-400">
            开始时间: {format(startTime, "HH:mm:ss", { locale: zhCN })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}