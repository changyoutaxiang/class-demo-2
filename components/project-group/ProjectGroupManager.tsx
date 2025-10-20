"use client";

import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Plus, Edit, Trash2, Save, X, GripVertical } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ProjectGroup } from "@/types";
import { toast } from "sonner";
import { clearCategoriesCache } from "@/lib/services/notebook-categories";

interface ProjectGroupManagerProps {
  onProjectGroupsChange?: () => void;
}

export function ProjectGroupManager({ onProjectGroupsChange }: ProjectGroupManagerProps) {
  const [projectGroups, setProjectGroups] = useState<ProjectGroup[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingGroup, setEditingGroup] = useState<ProjectGroup | null>(null);
  const [formData, setFormData] = useState({
    name: "",
    description: "",
    display_order: 0,
  });

  const fetchProjectGroups = async () => {
    try {
      const response = await fetch("/api/project-groups");
      if (!response.ok) throw new Error("获取项目组失败");
      const result = await response.json();

      // ✅ 严格验证 API 返回格式
      if (!result.success) {
        throw new Error(result.error || "API 返回 success: false");
      }

      if (!result.data?.groups || !Array.isArray(result.data.groups)) {
        console.error("API 返回格式异常:", result);
        throw new Error("API 返回数据格式错误");
      }

      setProjectGroups(result.data.groups);
    } catch (error) {
      console.error("获取项目组失败:", error);
      toast.error(error instanceof Error ? error.message : "获取项目组失败");
      setProjectGroups([]); // ✅ 确保出错时也设置为空数组
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchProjectGroups();
  }, []);

  const handleOpenDialog = (group?: ProjectGroup) => {
    if (group) {
      setEditingGroup(group);
      setFormData({
        name: group.name,
        description: group.description ?? "",  // ✅ null 转为空字符串
        display_order: group.display_order ?? 0,  // ✅ null 转为默认值
      });
    } else {
      setEditingGroup(null);
      setFormData({
        name: "",
        description: "",
        display_order: projectGroups.length + 1,
      });
    }
    setIsDialogOpen(true);
  };

  const handleCloseDialog = () => {
    setIsDialogOpen(false);
    setEditingGroup(null);
    setFormData({ name: "", description: "", display_order: 0 });
  };

  const handleSubmit = async () => {
    if (!formData.name.trim()) {
      toast.error("项目组名称不能为空");
      return;
    }

    try {
      const url = editingGroup
        ? `/api/project-groups/${editingGroup.id}`
        : "/api/project-groups";
      const method = editingGroup ? "PUT" : "POST";

      const response = await fetch(url, {
        method,
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(formData),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error((error as Error)?.message || "操作失败");
      }

      toast.success(editingGroup ? "项目组更新成功，记事本分类已同步" : "项目组创建成功");
      handleCloseDialog();
      await fetchProjectGroups();

      // 清除记事本分类缓存，确保名称同步
      clearCategoriesCache();

      onProjectGroupsChange?.();
    } catch (error) {
      console.error("操作失败:", error);
      toast.error(error instanceof Error ? error.message : "操作失败");
    }
  };

  const handleDelete = async (group: ProjectGroup) => {
    if (!confirm(`确定要删除项目组"${group.name}"吗？删除后不可恢复。`)) {
      return;
    }

    try {
      const response = await fetch(`/api/project-groups/${group.id}`, {
        method: "DELETE",
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error((error as Error)?.message || "删除失败");
      }

      toast.success("项目组删除成功，记事本分类已同步");
      await fetchProjectGroups();

      // 清除记事本分类缓存，确保同步删除
      clearCategoriesCache();

      onProjectGroupsChange?.();
    } catch (error) {
      console.error("删除失败:", error);
      toast.error(error instanceof Error ? error.message : "删除失败");
    }
  };

  if (isLoading) {
    return (
      <Card>
        <CardContent className="p-6">
          <div className="text-center">加载中...</div>
        </CardContent>
      </Card>
    );
  }

  return (
    <>
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>项目组管理</CardTitle>
          <Button onClick={() => handleOpenDialog()}>
            <Plus className="w-4 h-4 mr-2" />
            添加项目组
          </Button>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {projectGroups.map((group) => (
              <div
                key={group.id}
                className="flex items-center justify-between p-4 border rounded-lg"
              >
                <div className="flex items-center space-x-3">
                  <GripVertical className="w-4 h-4 text-gray-400" />
                  <div>
                    <h3 className="font-medium">{group.name}</h3>
                    {group.description && (
                      <p className="text-sm text-gray-600">{group.description}</p>
                    )}
                  </div>
                </div>
                <div className="flex space-x-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleOpenDialog(group)}
                  >
                    <Edit className="w-4 h-4" />
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleDelete(group)}
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editingGroup ? "编辑项目组" : "创建项目组"}
            </DialogTitle>
            <DialogDescription>
              {editingGroup ? "修改项目组信息" : "创建一个新的项目组"}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div>
              <Label htmlFor="name">项目组名称 *</Label>
              <Input
                id="name"
                value={formData.name}
                onChange={(e) =>
                  setFormData({ ...formData, name: e.target.value })
                }
                placeholder="输入项目组名称"
              />
            </div>

            <div>
              <Label htmlFor="description">描述</Label>
              <Textarea
                id="description"
                value={formData.description}
                onChange={(e) =>
                  setFormData({ ...formData, description: e.target.value })
                }
                placeholder="输入项目组描述（可选）"
                rows={3}
              />
            </div>

            <div>
              <Label htmlFor="display_order">显示顺序</Label>
              <Input
                id="display_order"
                type="number"
                value={formData.display_order}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    display_order: parseInt(e.target.value) || 0,
                  })
                }
                placeholder="输入显示顺序"
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={handleCloseDialog}>
              <X className="w-4 h-4 mr-2" />
              取消
            </Button>
            <Button onClick={handleSubmit}>
              <Save className="w-4 h-4 mr-2" />
              {editingGroup ? "保存" : "创建"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}