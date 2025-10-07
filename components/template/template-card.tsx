'use client';

import { ProjectTemplate } from '@/types/template';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Code, Palette, TrendingUp, Briefcase, Archive, Clock, Tag, FileText } from 'lucide-react';

const categoryIcons = {
  development: Code,
  design: Palette,
  marketing: TrendingUp,
  management: Briefcase,
  custom: Archive
};

const categoryColors = {
  development: 'bg-blue-500',
  design: 'bg-purple-500',
  marketing: 'bg-green-500',
  management: 'bg-orange-500',
  custom: 'bg-gray-500'
};

interface TemplateCardProps {
  template: ProjectTemplate;
  onUse: (template: ProjectTemplate) => void;
  onEdit?: (template: ProjectTemplate) => void;
  onDelete?: (template: ProjectTemplate) => void;
}

export function TemplateCard({ template, onUse, onEdit, onDelete }: TemplateCardProps) {
  const Icon = categoryIcons[template.category];
  const totalHours = template.structure.defaultSettings.estimatedHours;
  const taskCount = template.structure.tasks.length;
  const subtaskCount = template.structure.tasks.reduce(
    (acc, task) => acc + task.subtasks.length,
    0
  );

  return (
    <Card className="hover:shadow-lg transition-shadow">
      <CardHeader>
        <div className="flex items-start justify-between">
          <div className={`p-2 rounded-lg ${categoryColors[template.category]} bg-opacity-10`}>
            <Icon className={`w-6 h-6 ${categoryColors[template.category].replace('bg-', 'text-')}`} />
          </div>
          <Badge variant="outline">{template.category}</Badge>
        </div>
        <CardTitle className="mt-3">{template.name}</CardTitle>
        <CardDescription>{template.description}</CardDescription>
      </CardHeader>

      <CardContent>
        <div className="space-y-3">
          <div className="flex items-center gap-4 text-sm text-muted-foreground">
            <div className="flex items-center gap-1">
              <FileText className="w-4 h-4" />
              <span>{taskCount} 任务</span>
            </div>
            <div className="flex items-center gap-1">
              <FileText className="w-4 h-4" />
              <span>{subtaskCount} 子任务</span>
            </div>
          </div>

          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Clock className="w-4 h-4" />
            <span>预计 {totalHours} 小时</span>
          </div>

          {template.structure.defaultSettings.tags.length > 0 && (
            <div className="flex items-center gap-2 flex-wrap">
              <Tag className="w-4 h-4 text-muted-foreground" />
              {template.structure.defaultSettings.tags.map((tag: any) => (
                <Badge key={tag} variant="secondary" className="text-xs">
                  {tag}
                </Badge>
              ))}
            </div>
          )}
        </div>
      </CardContent>

      <CardFooter className="gap-2">
        <Button
          className="flex-1"
          onClick={() => onUse(template)}
        >
          使用模板
        </Button>
        {!template.isPublic && (
          <>
            {onEdit && (
              <Button
                variant="outline"
                size="icon"
                onClick={() => onEdit(template)}
              >
                ✏️
              </Button>
            )}
            {onDelete && (
              <Button
                variant="outline"
                size="icon"
                onClick={() => onDelete(template)}
              >
                🗑️
              </Button>
            )}
          </>
        )}
      </CardFooter>
    </Card>
  );
}