'use client';

import { usePlannerStore } from '@/lib/stores/ai-planner-store';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Target, Users, Calendar, AlertTriangle, Edit2, Check } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';

/**
 * 项目摘要预览组件
 *
 * 功能:
 * - 展示项目基本信息(名称、目标、成功标准、利益相关方、时间线、风险)
 * - 支持行内编辑
 * - 编辑状态管理
 */
export function ProjectPreview() {
  const { result, updateProject, editedProject } = usePlannerStore();
  const [isEditing, setIsEditing] = useState(false);
  const [localEdits, setLocalEdits] = useState<Record<string, any>>({});

  if (!result) return null;

  const project = { ...result.project, ...editedProject };

  const handleEdit = (field: string, value: any) => {
    setLocalEdits((prev) => ({ ...prev, [field]: value }));
  };

  const handleSave = () => {
    updateProject(localEdits);
    setLocalEdits({});
    setIsEditing(false);
  };

  const handleCancel = () => {
    setLocalEdits({});
    setIsEditing(false);
  };

  return (
    <Card className="bg-gradient-to-br from-purple-950/20 to-blue-950/20 border-purple-800/30">
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="text-white text-xl flex items-center gap-2">
            <Target className="h-6 w-6 text-purple-400" />
            项目概览
          </CardTitle>
          {!isEditing ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setIsEditing(true)}
              className="text-purple-300 hover:text-purple-200"
            >
              <Edit2 className="h-4 w-4 mr-2" />
              编辑
            </Button>
          ) : (
            <div className="flex gap-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={handleCancel}
                className="text-gray-400 hover:text-gray-300"
              >
                取消
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={handleSave}
                className="text-green-400 hover:text-green-300"
              >
                <Check className="h-4 w-4 mr-2" />
                保存
              </Button>
            </div>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* 项目名称 */}
        <div className="space-y-2">
          <Label htmlFor="project-name" className="text-gray-300">
            项目名称
          </Label>
          {isEditing ? (
            <Input
              id="project-name"
              value={localEdits.name ?? project.name}
              onChange={(e) => handleEdit('name', e.target.value)}
              className="bg-[#0f172a] border-gray-600 text-white"
            />
          ) : (
            <p className="text-white font-semibold text-lg">{project.name}</p>
          )}
        </div>

        {/* 项目目标 */}
        <div className="space-y-2">
          <Label htmlFor="project-goal" className="text-gray-300">
            项目目标
          </Label>
          {isEditing ? (
            <Textarea
              id="project-goal"
              value={localEdits.goal ?? project.goal}
              onChange={(e) => handleEdit('goal', e.target.value)}
              className="resize-none bg-[#0f172a] border-gray-600 text-white min-h-[80px]"
            />
          ) : (
            <p className="text-gray-300">{project.goal}</p>
          )}
        </div>

        {/* 成功标准 */}
        {project.successCriteria.length > 0 && (
          <div className="space-y-2">
            <Label className="text-gray-300 flex items-center gap-2">
              <Target className="h-4 w-4 text-green-400" />
              成功标准
            </Label>
            <ul className="space-y-1">
              {project.successCriteria.map((criteria, index) => (
                <li key={index} className="text-gray-300 text-sm flex items-start gap-2">
                  <span className="text-green-400 mt-1">✓</span>
                  <span>{criteria}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* 关键利益相关方 */}
        {project.stakeholders.length > 0 && (
          <div className="space-y-2">
            <Label className="text-gray-300 flex items-center gap-2">
              <Users className="h-4 w-4 text-blue-400" />
              关键利益相关方
            </Label>
            <div className="flex flex-wrap gap-2">
              {project.stakeholders.map((stakeholder, index) => (
                <Badge
                  key={index}
                  variant="outline"
                  className="bg-blue-950/30 border-blue-700 text-blue-300"
                >
                  {stakeholder}
                </Badge>
              ))}
            </div>
          </div>
        )}

        {/* 时间线 */}
        {project.timeline && (project.timeline.start || project.timeline.end) && (
          <div className="space-y-2">
            <Label className="text-gray-300 flex items-center gap-2">
              <Calendar className="h-4 w-4 text-purple-400" />
              时间线
            </Label>
            <div className="flex gap-4 text-sm">
              {project.timeline.start && (
                <div>
                  <span className="text-gray-400">开始: </span>
                  <span className="text-white">{project.timeline.start}</span>
                </div>
              )}
              {project.timeline.end && (
                <div>
                  <span className="text-gray-400">结束: </span>
                  <span className="text-white">{project.timeline.end}</span>
                </div>
              )}
            </div>
          </div>
        )}

        {/* 风险 */}
        {project.risks && project.risks.length > 0 && (
          <div className="space-y-2">
            <Label className="text-gray-300 flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-yellow-400" />
              风险与不确定性
            </Label>
            <ul className="space-y-1">
              {project.risks.map((risk, index) => (
                <li key={index} className="text-gray-300 text-sm flex items-start gap-2">
                  <span className="text-yellow-400 mt-1">⚠</span>
                  <span>{risk}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
