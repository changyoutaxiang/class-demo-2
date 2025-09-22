"use client";

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export default function TestTasksPage() {
  const [projects, setProjects] = useState<any[]>([]);
  const [tasks, setTasks] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadData = async () => {
      setLoading(true);

      // 加载所有项目
      const { data: projectsData, error: projectsError } = await supabase
        .from('projects')
        .select('*')
        .order('name');

      if (projectsData) {
        setProjects(projectsData);
        console.log('Projects loaded:', projectsData);
      }

      if (projectsError) {
        console.error('Error loading projects:', projectsError);
      }

      // 加载所有任务
      const { data: tasksData, error: tasksError } = await supabase
        .from('tasks')
        .select('*')
        .order('created_at', { ascending: false });

      if (tasksData) {
        setTasks(tasksData);
        console.log('Tasks loaded:', tasksData);
      }

      if (tasksError) {
        console.error('Error loading tasks:', tasksError);
      }

      setLoading(false);
    };

    loadData();
  }, []);

  if (loading) {
    return <div className="text-white p-4">加载中...</div>;
  }

  return (
    <div className="space-y-6 p-4">
      <h1 className="text-2xl font-bold text-white">数据测试页面</h1>

      <Card className="bg-[#1e293b] border-[#475569]">
        <CardHeader>
          <CardTitle className="text-white">项目列表 ({projects.length}个)</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {projects.map(project => (
            <div key={project.id} className="text-gray-300 p-2 bg-[#0f172a] rounded">
              <div className="font-semibold">{project.name}</div>
              <div className="text-xs text-gray-500">
                ID: {project.id} | 状态: {project.status} | 优先级: {project.priority}
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card className="bg-[#1e293b] border-[#475569]">
        <CardHeader>
          <CardTitle className="text-white">任务列表 ({tasks.length}个)</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {tasks.map(task => (
            <div key={task.id} className="text-gray-300 p-2 bg-[#0f172a] rounded">
              <div className="font-semibold">{task.name}</div>
              <div className="text-xs text-gray-500">
                ID: {task.id} | 项目ID: {task.project_id} | 状态: {task.status} | 优先级: {task.priority}
              </div>
              {task.description && (
                <div className="text-xs text-gray-400 mt-1">{task.description}</div>
              )}
            </div>
          ))}
        </CardContent>
      </Card>

      <Card className="bg-[#1e293b] border-[#475569]">
        <CardHeader>
          <CardTitle className="text-white">按项目分组的任务</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {projects.map(project => {
            const projectTasks = tasks.filter(t => t.project_id === project.id);
            return (
              <div key={project.id} className="space-y-2">
                <div className="text-white font-semibold">
                  {project.name} ({projectTasks.length}个任务)
                </div>
                <div className="pl-4 space-y-1">
                  {projectTasks.map(task => (
                    <div key={task.id} className="text-gray-400 text-sm">
                      • {task.name} - {task.status}
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>
    </div>
  );
}