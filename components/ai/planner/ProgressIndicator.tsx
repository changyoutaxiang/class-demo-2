import { useRoundProgress } from '@/lib/stores/ai-planner-store';
import { Progress } from '@/components/ui/progress';
import { CheckCircle2, Circle } from 'lucide-react';

/**
 * 进度指示器组件
 *
 * 功能:
 * - 显示当前澄清问答的轮次进度
 * - 可视化展示问答完成度
 */
export function ProgressIndicator() {
  const { current, total, percentage } = useRoundProgress();

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-sm">
        <span className="text-gray-400">澄清进度</span>
        <span className="text-white font-medium">
          第 {current}/{total} 轮
        </span>
      </div>

      {/* 进度条 */}
      <Progress value={percentage} className="h-2" />

      {/* 轮次指示器 */}
      <div className="flex items-center gap-2 pt-1">
        {Array.from({ length: total }).map((_, index) => {
          const isCompleted = index < current;
          const isCurrent = index === current;

          return (
            <div
              key={index}
              className="flex items-center"
            >
              {isCompleted ? (
                <CheckCircle2 className="h-5 w-5 text-green-500" />
              ) : isCurrent ? (
                <Circle className="h-5 w-5 text-purple-500 animate-pulse" />
              ) : (
                <Circle className="h-5 w-5 text-gray-600" />
              )}
              {index < total - 1 && (
                <div
                  className={`w-8 h-0.5 mx-1 ${
                    isCompleted ? 'bg-green-500' : 'bg-gray-600'
                  }`}
                />
              )}
            </div>
          );
        })}
      </div>

      {/* 提示文本 */}
      <p className="text-xs text-gray-500 pt-1">
        {current === 0 && '开始澄清项目需求'}
        {current > 0 && current < total && '继续完善项目细节'}
        {current === total && '✅ 信息收集完成,可以生成项目计划'}
      </p>
    </div>
  );
}
