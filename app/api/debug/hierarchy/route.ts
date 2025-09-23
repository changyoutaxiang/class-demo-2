import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function GET() {
  try {
    const supabase = await createClient();

    // 获取所有数据
    const [notebooksResult, projectsResult, tasksResult] = await Promise.all([
      supabase.from('notebooks').select('*'),
      supabase.from('projects').select('*'),
      supabase.from('tasks').select('*')
    ]);

    const notebooks = notebooksResult.data || [];
    const projects = projectsResult.data || [];
    const tasks = tasksResult.data || [];

    // 项目组映射
    const projectGroupMapping = {
      '0e4ac155-0274-4d7b-b7e5-0875949a112a': 'ai-training',
      'c9295761-72de-49d5-b417-f12811c428c2': 'team-building',
      '7e46112c-ca09-451a-a74c-890e3ecbbbf7': 'fsd-atomic',
      'cf140996-0364-4d9b-85fb-07a8962f6313': 'fsd-infra',
      '5': 'daily-project'
    };

    // 分析数据关联
    const analysis = {
      totalNotebooks: notebooks.length,
      totalProjects: projects.length,
      totalTasks: tasks.length,

      // 按category分组的记事本
      notebooksByCategory: {},

      // 项目组映射
      projectGroupMapping,

      // 项目分组
      projectsByGroup: {},

      // 记事本关联分析
      notebooksWithValidProject: 0,
      notebooksWithValidTask: 0,
      notebooksWithInvalidProject: [],
      notebooksWithInvalidTask: [],
      orphanNotebooks: [],

      // 详细数据
      notebooks: notebooks.map(n => ({
        id: n.id,
        title: n.title,
        category: n.category,
        project_id: n.project_id,
        task_id: n.task_id,
        hasValidProject: projects.some(p => p.id === n.project_id),
        hasValidTask: tasks.some(t => t.id === n.task_id)
      })),

      projects: projects.map(p => ({
        id: p.id,
        name: p.name,
        project_group_id: p.project_group_id,
        category: projectGroupMapping[p.project_group_id] || 'unknown'
      })),

      tasks: tasks.map(t => ({
        id: t.id,
        name: t.name,
        project_id: t.project_id
      }))
    };

    // 分析记事本分组
    notebooks.forEach(notebook => {
      // 按category分组
      const cat = notebook.category || 'uncategorized';
      if (!analysis.notebooksByCategory[cat]) {
        analysis.notebooksByCategory[cat] = [];
      }
      analysis.notebooksByCategory[cat].push({
        id: notebook.id,
        title: notebook.title,
        project_id: notebook.project_id,
        task_id: notebook.task_id
      });

      // 检查关联有效性
      if (notebook.project_id) {
        const validProject = projects.find(p => p.id === notebook.project_id);
        if (validProject) {
          analysis.notebooksWithValidProject++;
        } else {
          analysis.notebooksWithInvalidProject.push({
            notebook_id: notebook.id,
            notebook_title: notebook.title,
            invalid_project_id: notebook.project_id
          });
        }
      }

      if (notebook.task_id) {
        const validTask = tasks.find(t => t.id === notebook.task_id);
        if (validTask) {
          analysis.notebooksWithValidTask++;
        } else {
          analysis.notebooksWithInvalidTask.push({
            notebook_id: notebook.id,
            notebook_title: notebook.title,
            invalid_task_id: notebook.task_id
          });
        }
      }

      // 孤儿记事本（没有任何关联）
      if (!notebook.project_id && !notebook.task_id) {
        analysis.orphanNotebooks.push({
          id: notebook.id,
          title: notebook.title,
          category: notebook.category
        });
      }
    });

    // 按项目组分组项目
    projects.forEach(project => {
      const groupId = project.project_group_id;
      if (!analysis.projectsByGroup[groupId]) {
        analysis.projectsByGroup[groupId] = [];
      }
      analysis.projectsByGroup[groupId].push({
        id: project.id,
        name: project.name
      });
    });

    // 构建层级结构
    const hierarchy = {};

    // 遍历每个项目组
    Object.entries(projectGroupMapping).forEach(([groupId, categoryId]) => {
      const groupProjects = projects.filter(p => p.project_group_id === groupId);
      const categoryNotebooks = notebooks.filter(n => n.category === categoryId);

      hierarchy[categoryId] = {
        groupId,
        projects: groupProjects.map(project => {
          const projectNotebooks = categoryNotebooks.filter(n =>
            n.project_id === project.id && !n.task_id
          );
          const projectTasks = tasks.filter(t => t.project_id === project.id);

          return {
            id: project.id,
            name: project.name,
            notebooks: projectNotebooks.map(n => ({
              id: n.id,
              title: n.title
            })),
            tasks: projectTasks.map(task => {
              const taskNotebooks = categoryNotebooks.filter(n =>
                n.task_id === task.id
              );
              return {
                id: task.id,
                name: task.name,
                notebooks: taskNotebooks.map(n => ({
                  id: n.id,
                  title: n.title
                }))
              };
            })
          };
        }),
        unassignedNotebooks: categoryNotebooks.filter(n => {
          // 没有project_id和task_id
          if (!n.project_id && !n.task_id) return true;

          // 有project_id但项目不存在于该组
          if (n.project_id && !groupProjects.some(p => p.id === n.project_id)) return true;

          // 有task_id但任务不存在
          if (n.task_id && !tasks.some(t => t.id === n.task_id)) return true;

          return false;
        }).map(n => ({
          id: n.id,
          title: n.title,
          project_id: n.project_id,
          task_id: n.task_id,
          reason: !n.project_id && !n.task_id ? 'no_association' :
                  n.project_id ? 'invalid_project' : 'invalid_task'
        }))
      };
    });

    return NextResponse.json({
      analysis,
      hierarchy,
      timestamp: new Date().toISOString()
    }, {
      headers: {
        'Content-Type': 'application/json',
      }
    });
  } catch (error) {
    console.error('Debug hierarchy error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch hierarchy data', details: error.message },
      { status: 500 }
    );
  }
}