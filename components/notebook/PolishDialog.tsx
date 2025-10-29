'use client';

import { useState, useCallback } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { RadioGroup, RadioGroupItem } from '@/components/ui/lazy-radio-group';
import { Label } from '@/components/ui/label';
import { Loader2, CheckCircle, XCircle } from 'lucide-react';

interface PolishDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  originalText: string;
  onAccept: (polishedText: string) => void;
}

export function PolishDialog({
  open,
  onOpenChange,
  originalText,
  onAccept,
}: PolishDialogProps) {
  const [style, setStyle] = useState<'formal' | 'casual' | 'technical'>('formal');
  const [isPolishing, setIsPolishing] = useState(false);
  const [polishedText, setPolishedText] = useState('');
  const [error, setError] = useState('');

  // ✅ 修复无限循环: 使用 useCallback 创建稳定的事件处理器
  const handleStyleChange = useCallback((v: string) => {
    setStyle(v as 'formal' | 'casual' | 'technical');
  }, []);

  const handleRePolish = useCallback(() => {
    setPolishedText('');
    setError('');
  }, []);

  const handlePolish = async () => {
    if (!originalText || originalText.trim().length < 10) {
      setError('文本太短，无需润色');
      return;
    }

    setIsPolishing(true);
    setError('');

    try {
      const response = await fetch('/api/ai/polish-text', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          content: originalText,
          style,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || '润色失败');
      }

      setPolishedText(data.polished);
    } catch (error) {
      console.error('Polish error:', error);
      setError(error instanceof Error ? error.message : '润色失败，请重试');
    } finally {
      setIsPolishing(false);
    }
  };

  const handleAccept = () => {
    if (polishedText) {
      onAccept(polishedText);
      onOpenChange(false);
      setPolishedText('');
      setError('');
    }
  };

  const handleCancel = () => {
    onOpenChange(false);
    setPolishedText('');
    setError('');
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[80vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <DialogTitle>AI 文本润色</DialogTitle>
          <DialogDescription>
            将口语化的文本转换为更专业的书面表达
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto space-y-4">
          {/* 润色风格选择 */}
          {!polishedText && (
            <div className="space-y-3">
              <Label>选择润色风格</Label>
              <RadioGroup value={style} onValueChange={handleStyleChange}>
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="formal" id="formal" />
                  <Label htmlFor="formal" className="cursor-pointer">
                    正式书面语 - 适合专业文档和报告
                  </Label>
                </div>
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="casual" id="casual" />
                  <Label htmlFor="casual" className="cursor-pointer">
                    轻松自然 - 保持亲和力的表达
                  </Label>
                </div>
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="technical" id="technical" />
                  <Label htmlFor="technical" className="cursor-pointer">
                    技术文档 - 准确专业的技术表达
                  </Label>
                </div>
              </RadioGroup>
            </div>
          )}

          {/* 原始文本预览 */}
          {!polishedText && (
            <div className="space-y-2">
              <Label>原始文本</Label>
              <div className="p-4 bg-muted rounded-lg">
                <p className="text-sm whitespace-pre-wrap">
                  {originalText.length > 500
                    ? originalText.substring(0, 500) + '...'
                    : originalText}
                </p>
              </div>
            </div>
          )}

          {/* 润色结果对比 */}
          {polishedText && (
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-muted-foreground">原始文本</Label>
                <div className="p-4 bg-muted/50 rounded-lg h-[300px] overflow-y-auto">
                  <p className="text-sm whitespace-pre-wrap">{originalText}</p>
                </div>
              </div>
              <div className="space-y-2">
                <Label className="text-green-600">润色后的文本</Label>
                <div className="p-4 bg-green-50 dark:bg-green-950/20 rounded-lg h-[300px] overflow-y-auto border border-green-200 dark:border-green-800">
                  <p className="text-sm whitespace-pre-wrap">{polishedText}</p>
                </div>
              </div>
            </div>
          )}

          {/* 错误提示 */}
          {error && (
            <div className="flex items-center gap-2 p-3 bg-red-50 dark:bg-red-950/20 text-red-600 rounded-lg">
              <XCircle className="h-4 w-4" />
              <span className="text-sm">{error}</span>
            </div>
          )}
        </div>

        <DialogFooter>
          {!polishedText ? (
            <>
              <Button variant="outline" onClick={handleCancel}>
                取消
              </Button>
              <Button onClick={handlePolish} disabled={isPolishing}>
                {isPolishing ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    正在润色...
                  </>
                ) : (
                  '开始润色'
                )}
              </Button>
            </>
          ) : (
            <>
              <Button
                variant="outline"
                onClick={handleRePolish}
              >
                重新润色
              </Button>
              <Button variant="outline" onClick={handleCancel}>
                放弃修改
              </Button>
              <Button onClick={handleAccept} className="bg-green-600 hover:bg-green-700">
                <CheckCircle className="mr-2 h-4 w-4" />
                接受润色
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}