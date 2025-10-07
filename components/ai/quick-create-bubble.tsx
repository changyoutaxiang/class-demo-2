'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Sparkles, Plus, FileText, Folder, StickyNote } from 'lucide-react';
import { cn } from '@/lib/utils';

interface QuickCreateBubbleProps {
  onOpenPanel: (type: 'auto' | 'task' | 'project' | 'note') => void;
  className?: string;
}

export function QuickCreateBubble({ onOpenPanel, className }: QuickCreateBubbleProps) {
  const [isExpanded, setIsExpanded] = useState(false);

  const quickActions = [
    {
      type: 'auto' as const,
      icon: Sparkles,
      label: '智能创建',
      color: 'bg-purple-500 hover:bg-purple-600',
    },
    {
      type: 'task' as const,
      icon: FileText,
      label: '创建任务',
      color: 'bg-blue-500 hover:bg-blue-600',
    },
    {
      type: 'project' as const,
      icon: Folder,
      label: '创建项目',
      color: 'bg-green-500 hover:bg-green-600',
    },
    {
      type: 'note' as const,
      icon: StickyNote,
      label: '创建笔记',
      color: 'bg-yellow-500 hover:bg-yellow-600',
    },
  ];

  const handleActionClick = (type: 'auto' | 'task' | 'project' | 'note') => {
    setIsExpanded(false);
    onOpenPanel(type);
  };

  return (
    <div className={cn('relative', className)}>
      {isExpanded && (
        <div className="absolute bottom-full right-0 mb-2 flex flex-col gap-2">
          {quickActions.map((action: any) => {
            const Icon = action.icon;
            return (
              <Button
                key={action.type}
                onClick={() => handleActionClick(action.type)}
                className={cn(
                  'w-12 h-12 rounded-full shadow-lg transition-all duration-200',
                  action.color,
                  'hover:scale-110 hover:shadow-xl'
                )}
                title={action.label}
              >
                <Icon className="h-5 w-5 text-white" />
              </Button>
            );
          })}
        </div>
      )}

      <Button
        onClick={() => setIsExpanded(!isExpanded)}
        className={cn(
          'w-14 h-14 rounded-full shadow-lg',
          'bg-gradient-to-r from-purple-500 to-blue-500',
          'hover:from-purple-600 hover:to-blue-600',
          'transition-all duration-200',
          isExpanded && 'rotate-45'
        )}
      >
        <Plus className="h-6 w-6 text-white" />
      </Button>
    </div>
  );
}