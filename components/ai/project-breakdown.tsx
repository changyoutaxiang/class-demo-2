'use client';

import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Loader2, Sparkles, Target } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

interface ProjectBreakdownProps {
  onProjectCreated?: (projectData: unknown) => void;
}

export function ProjectBreakdown({ onProjectCreated }: ProjectBreakdownProps) {
  const [description, setDescription] = useState('');
  const [projectName, setProjectName] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [breakdown, setBreakdown] = useState<any>(null);
  const { toast } = useToast();

  const handleGenerateBreakdown = async () => {
    if (!description.trim()) {
      toast({
        title: "错误",
        description: "请输入项目描述",
        variant: "destructive",
      });
      return;
    }

    setIsGenerating(true);
    try {
      const response = await fetch('/api/ai/project-breakdown', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          description,
          projectName: projectName || '新项目'
        }),
      });

      if (!response.ok) {
        throw new Error('生成失败');
      }

      const data = await response.json();
      setBreakdown(data);

      toast({
        title: "成功",
        description: "项目结构已生成",
      });
    } catch {
      toast({
        title: "错误",
        description: "生成项目结构失败，请重试",
        variant: "destructive",
      });
    } finally {
      setIsGenerating(false);
    }
  };

  const handleCreateProject = () => {
    if (breakdown && onProjectCreated) {
      onProjectCreated(breakdown);
    }
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center">
            <Sparkles className="mr-2 h-5 w-5" />
            AI 项目分解
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <label className="text-sm font-medium mb-2 block">项目名称</label>
            <Input
              placeholder="输入项目名称"
              value={projectName}
              onChange={(e) => setProjectName(e.target.value)}
            />
          </div>

          <div>
            <label className="text-sm font-medium mb-2 block">项目描述</label>
            <Textarea
              placeholder="详细描述您的项目目标、需求和期望成果..."
              rows={6}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          <Button
            onClick={handleGenerateBreakdown}
            disabled={isGenerating}
            className="w-full"
          >
            {isGenerating ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                AI 正在分析...
              </>
            ) : (
              <>
                <Target className="mr-2 h-4 w-4" />
                生成项目结构
              </>
            )}
          </Button>
        </CardContent>
      </Card>

      {breakdown && (
        <Card>
          <CardHeader>
            <CardTitle>生成的项目结构</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div>
                <h4 className="font-medium mb-2">项目: {breakdown.name}</h4>
                <p className="text-sm text-muted-foreground mb-4">{breakdown.description}</p>
              </div>

              {breakdown.tasks && breakdown.tasks.length > 0 && (
                <div>
                  <h5 className="font-medium mb-2">任务列表:</h5>
                  <ul className="space-y-2">
                    {breakdown.tasks.map((task: unknown, index: number) => (
                      <li key={index} className="border-l-2 border-blue-200 pl-3">
                        <div className="font-medium">{task.name}</div>
                        <div className="text-sm text-muted-foreground">{task.description}</div>
                        {task.subtasks && task.subtasks.length > 0 && (
                          <ul className="mt-2 ml-4 space-y-1">
                            {task.subtasks.map((subtask: unknown, subIndex: number) => (
                              <li key={subIndex} className="text-sm">
                                • {subtask.name}
                              </li>
                            ))}
                          </ul>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <Button onClick={handleCreateProject} className="w-full">
                创建项目
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}