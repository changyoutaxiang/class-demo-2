import { usePlannerStore } from '@/lib/stores/ai-planner-store';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { MessageSquare, Zap } from 'lucide-react';
import type { PlannerMode } from '@/types/ai-planner';

/**
 * 模式选择器组件
 *
 * 功能:
 * - 切换引导式(guided)和一次性(one-shot)输入模式
 * - 显示当前选中的模式
 */
export function ModeSelector() {
  const { mode, setMode, stage } = usePlannerStore();

  const handleModeChange = (newMode: string) => {
    // 只有在输入阶段才允许切换模式
    if (stage === 'input') {
      setMode(newMode as PlannerMode);
    }
  };

  return (
    <Tabs value={mode} onValueChange={handleModeChange}>
      <TabsList className="grid w-full max-w-md grid-cols-2 bg-[#0f172a] border border-gray-700">
        <TabsTrigger
          value="guided"
          disabled={stage !== 'input'}
          className="flex items-center gap-2 data-[state=active]:bg-gradient-to-r data-[state=active]:from-purple-500 data-[state=active]:to-blue-500"
        >
          <MessageSquare className="h-4 w-4" />
          <span>引导式输入</span>
        </TabsTrigger>
        <TabsTrigger
          value="one-shot"
          disabled={stage !== 'input'}
          className="flex items-center gap-2 data-[state=active]:bg-gradient-to-r data-[state=active]:from-green-500 data-[state=active]:to-emerald-500"
        >
          <Zap className="h-4 w-4" />
          <span>一次性输入</span>
        </TabsTrigger>
      </TabsList>
    </Tabs>
  );
}
