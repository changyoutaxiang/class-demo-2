/**
 * AI 项目助手卡片组件（简化版）
 *
 * 基于 ProjectQA 组件的简化版本
 * 显示 AI 助手界面和快捷问题
 */

'use client';

import { memo, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Bot, Send, Sparkles } from 'lucide-react';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';

interface AIAssistantCardProps {
  projectId: string | null;
  projectName?: string;
  className?: string;
}

// 快捷问题列表
const QUICK_QUESTIONS = [
  '项目当前风险有哪些？',
  '如何优化项目进度？',
  '团队资源分配合理吗？',
];

/**
 * AI 项目助手卡片
 */
export const AIAssistantCard = memo(function AIAssistantCard({
  projectId,
  projectName,
  className,
}: AIAssistantCardProps) {
  const [question, setQuestion] = useState('');
  const [isAsking, setIsAsking] = useState(false);
  const [answer, setAnswer] = useState<string | null>(null);

  const handleAsk = async (q?: string) => {
    const questionText = q || question.trim();

    if (!questionText) {
      toast.error('请输入问题');
      return;
    }

    if (!projectId) {
      toast.error('请先选择项目');
      return;
    }

    setIsAsking(true);
    setAnswer(null);

    try {
      const response = await fetch('/api/ai/qa', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          project_id: projectId,
          question: questionText,
        }),
      });

      if (!response.ok) {
        throw new Error('AI 请求失败');
      }

      const result = await response.json();
      setAnswer(result.response || result.answer || '暂无回答');

      if (!q) {
        setQuestion('');
      }
    } catch (error) {
      console.error('AI 提问失败:', error);
      toast.error('AI 提问失败，请重试');
    } finally {
      setIsAsking(false);
    }
  };

  if (!projectId) {
    return (
      <Card className={cn('bg-gradient-to-br from-card to-emerald-500/5', className)}>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-emerald-300">
            <Bot className="h-5 w-5" />
            AI 项目助手
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-slate-400">请先选择项目后使用 AI 助手</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className={cn('bg-gradient-to-br from-card to-emerald-500/5', className)}>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-emerald-300">
          <Bot className="h-5 w-5" />
          AI 项目助手
        </CardTitle>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* 快捷问题 */}
        <div className="flex flex-wrap gap-2">
          {QUICK_QUESTIONS.map((q, index) => (
            <Button
              key={index}
              variant="outline"
              size="sm"
              className="h-auto py-1 px-2 text-xs border-emerald-400/40 text-emerald-300 hover:bg-emerald-500/10"
              onClick={() => handleAsk(q)}
              disabled={isAsking}
            >
              <Sparkles className="h-3 w-3 mr-1" />
              {q}
            </Button>
          ))}
        </div>

        {/* AI 回答区域 */}
        {answer && (
          <div className="rounded-lg bg-emerald-500/10 border border-emerald-400/20 p-3 text-sm text-slate-200 space-y-2">
            <div className="flex items-center gap-2 text-emerald-300 font-medium">
              <Bot className="h-4 w-4" />
              AI 回答
            </div>
            <div className="text-slate-300 leading-relaxed whitespace-pre-wrap">{answer}</div>
          </div>
        )}

        {/* 输入区域 */}
        <div className="space-y-2">
          <Textarea
            placeholder={`向 AI 提问关于「${projectName || '项目'}」的问题...`}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            disabled={isAsking}
            rows={3}
            className="resize-none bg-slate-900/50 border-slate-700 text-slate-200 placeholder:text-slate-500"
          />
          <Button
            onClick={() => handleAsk()}
            disabled={isAsking || !question.trim()}
            className="w-full bg-emerald-600 hover:bg-emerald-700"
          >
            {isAsking ? (
              <>
                <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent mr-2" />
                AI 思考中...
              </>
            ) : (
              <>
                <Send className="h-4 w-4 mr-2" />
                发送问题
              </>
            )}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
});

AIAssistantCard.displayName = 'AIAssistantCard';

export default AIAssistantCard;
