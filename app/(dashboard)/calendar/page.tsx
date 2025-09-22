"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, Repeat } from "lucide-react";
import { supabase } from "@/lib/supabase/client";
import { CalendarEnhanced } from "@/components/calendar/calendar-enhanced";
import { RecurringTaskDialog } from "@/components/calendar/recurring-task-dialog";
import { TaskCreateDialog } from "@/components/task/task-create-dialog";

interface Task {
  id: string;
  name: string;
  status: string;
  priority: string;
  due_date: string | null;
  start_date: string | null;
  project: {
    id: string;
    name: string;
    project_group: {
      name: string;
    };
  };
}

interface CalendarEvent {
  id: string;
  title: string;
  date: Date;
  type: 'start' | 'due';
  status: string;
  priority: string;
  projectName: string;
  groupName: string;
}

const priorityColors = {
  low: "bg-green-500",
  medium: "bg-yellow-500",
  high: "bg-orange-500",
  urgent: "bg-red-500"
};

const statusColors = {
  todo: "bg-gray-500",
  in_progress: "bg-blue-500",
  done: "bg-green-500",
  blocked: "bg-red-500"
};

export default function CalendarPage() {
  const [selectedProject, setSelectedProject] = useState<string>("all");
  const [projects, setProjects] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [createTaskOpen, setCreateTaskOpen] = useState(false);
  const [recurringTaskOpen, setRecurringTaskOpen] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);


  useEffect(() => {
    fetchProjects();
  }, []);

  useEffect(() => {
    setLoading(false);
  }, [refreshKey]);

  const fetchProjects = async () => {
    try {
      const { data, error } = await supabase
        .from('projects')
        .select(`
          id,
          name,
          project_group:project_groups(name)
        `)
        .order('name');

      if (error) throw error;
      setProjects(data || []);
      setLoading(false);
    } catch (error) {
      console.error('Error fetching projects:', error);
      setLoading(false);
    }
  };

  const handleTaskCreated = () => {
    setRefreshKey(prev => prev + 1);
    setCreateTaskOpen(false);
  };

  const handleRecurringTaskCreated = () => {
    setRefreshKey(prev => prev + 1);
    setRecurringTaskOpen(false);
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <div>
            <h2 className="text-3xl font-bold text-white">日历视图</h2>
            <p className="text-gray-400 mt-1">查看任务时间安排</p>
          </div>
        </div>
        <div className="flex items-center justify-center py-12">
          <div className="h-8 w-8 text-[#3b82f6] animate-spin">⟳</div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* 页面标题和筛选 */}
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-3xl font-bold text-white">日历视图</h2>
          <p className="text-gray-400 mt-1">管理任务时间安排，支持多种视图模式</p>
        </div>

        <div className="flex items-center gap-4">
          <Select value={selectedProject} onValueChange={setSelectedProject}>
            <SelectTrigger className="w-[200px] bg-[#1e293b] border-[#475569] text-white">
              <SelectValue placeholder="选择项目" />
            </SelectTrigger>
            <SelectContent className="bg-[#1e293b] border-[#475569]">
              <SelectItem value="all" className="text-white hover:bg-[#475569]">
                所有项目
              </SelectItem>
              {projects.map((project) => (
                <SelectItem
                  key={project.id}
                  value={project.id}
                  className="text-white hover:bg-[#475569]"
                >
                  {project.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Button
            onClick={() => setRecurringTaskOpen(true)}
            variant="outline"
            className="bg-[#10b981] border-[#10b981] text-white hover:bg-[#059669]"
          >
            <Repeat className="h-4 w-4 mr-2" />
            重复任务
          </Button>

          <Button
            onClick={() => setCreateTaskOpen(true)}
            className="bg-[#3b82f6] border-[#3b82f6] text-white hover:bg-[#2563eb]"
          >
            <Plus className="h-4 w-4 mr-2" />
            新建任务
          </Button>
        </div>
      </div>

      {/* 增强的日历组件 */}
      <CalendarEnhanced key={refreshKey} />

      {/* 创建任务对话框 */}
      {createTaskOpen && (
        <TaskCreateDialog
          open={createTaskOpen}
          onOpenChange={setCreateTaskOpen}
          onSuccess={handleTaskCreated}
          projectId={selectedProject !== "all" ? selectedProject : undefined}
        />
      )}

      {/* 重复任务对话框 */}
      <RecurringTaskDialog
        open={recurringTaskOpen}
        onOpenChange={setRecurringTaskOpen}
        onSuccess={handleRecurringTaskCreated}
        projectId={selectedProject !== "all" ? selectedProject : projects[0]?.id}
      />
    </div>
  );
}