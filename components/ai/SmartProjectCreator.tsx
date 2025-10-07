'use client';

import { useState } from 'react';
import { DialogueContainer } from './dialogue';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Sparkles, ArrowLeft, Loader2 } from 'lucide-react';

interface SmartProjectCreatorProps {
  projectGroupId?: string;
  onProjectCreated?: (projectId: string) => void;
  onClose?: () => void;
}

export function SmartProjectCreator({
  projectGroupId,
  onProjectCreated,
  onClose,
}: SmartProjectCreatorProps) {
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleProjectReady = async (conversationId: string) => {
    setIsGenerating(true);
    setError(null);

    try {
      const response = await fetch('/api/ai/generate-project', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          conversationId,
          projectGroupId,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || '项目生成失败');
      }

      const { projectId } = await response.json();

      if (onProjectCreated) {
        onProjectCreated(projectId);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : '项目生成失败，请重试');
      setIsGenerating(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col h-full">
      <div className="flex items-center justify-between mb-4 flex-shrink-0">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-lg bg-gradient-to-br from-purple-500 to-blue-500 flex items-center justify-center">
            <Sparkles className="h-5 w-5 text-white" />
          </div>
          <div>
            <h2 className="text-2xl font-bold text-white">AI智能项目创建</h2>
            <p className="text-sm text-gray-400">通过对话完善项目细节，自动生成完整结构</p>
          </div>
        </div>
        {onClose && (
          <Button variant="ghost" size="icon" onClick={onClose}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
        )}
      </div>

      {error && (
        <Alert variant="destructive" className="mb-4 flex-shrink-0">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {isGenerating ? (
        <Card className="flex-1 bg-gray-900 border-gray-700">
          <CardHeader>
            <CardTitle className="text-white">正在生成项目...</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col items-center justify-center py-20">
            <Loader2 className="h-16 w-16 animate-spin text-purple-500 mb-4" />
            <p className="text-gray-400 text-center max-w-md">
              AI正在根据你的需求生成完整的项目结构，包括任务和子任务...
            </p>
          </CardContent>
        </Card>
      ) : (
        <DialogueContainer onProjectReady={handleProjectReady} className="flex-1 min-h-0" />
      )}
    </div>
  );
}