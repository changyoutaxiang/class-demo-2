# AI 助手模块 - 5分钟快速开始

这是一个超快速的入门指南，帮助你在 5 分钟内集成 AI 助手功能。

## ✅ 检查清单

在开始之前，确保你有：

- [ ] React + TypeScript 项目
- [ ] Supabase 账号和项目
- [ ] OpenRouter API Key（[免费注册](https://openrouter.ai/)）

## 🚀 5 步完成集成

### 第 1 步：复制文件 (30秒)

```bash
# 复制前端组件
cp ai-assistant-module/frontend/AIAssistant.tsx your-project/src/pages/

# 复制后端函数
cp -r ai-assistant-module/backend/ai-task-analyzer your-project/supabase/functions/
```

### 第 2 步：安装依赖 (1分钟)

```bash
cd your-project

# 安装 UI 组件
npx shadcn-ui@latest add button textarea card badge input label select

# 如果还没有安装 Supabase
npm install @supabase/supabase-js
```

### 第 3 步：部署函数 (1分钟)

```bash
# 登录 Supabase（只需一次）
supabase login

# 链接你的项目
supabase link --project-ref your-project-ref

# 部署函数
supabase functions deploy ai-task-analyzer

# 设置 API Key
supabase secrets set OPENROUTER_API_KEY=your_openrouter_key
```

获取 OpenRouter Key：https://openrouter.ai/keys

### 第 4 步：创建 Hooks (2分钟)

创建 `src/hooks/useProjects.ts`：

```typescript
import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';

export const useProjects = () => {
  const [projects, setProjects] = useState([]);

  useEffect(() => {
    supabase.from('projects').select('*').then(({ data }) => {
      setProjects(data || []);
    });
  }, []);

  const createProject = async (projectData) => {
    const { data: { user } } = await supabase.auth.getUser();
    const { data } = await supabase
      .from('projects')
      .insert([{ ...projectData, user_id: user?.id }])
      .select()
      .single();
    setProjects([data, ...projects]);
    return data;
  };

  return { projects, createProject };
};
```

创建 `src/hooks/useTasks.ts`：

```typescript
import { supabase } from '@/integrations/supabase/client';

export const useTasks = () => {
  const createTask = async (taskData) => {
    const { data: { user } } = await supabase.auth.getUser();
    const { data } = await supabase
      .from('tasks')
      .insert([{ ...taskData, user_id: user?.id }])
      .select()
      .single();
    return data;
  };

  return { createTask };
};
```

创建 `src/hooks/useNotes.ts`：

```typescript
import { supabase } from '@/integrations/supabase/client';

export const useNotes = () => {
  const createNote = async (noteData) => {
    const { data: { user } } = await supabase.auth.getUser();
    const { data } = await supabase
      .from('notes')
      .insert([{ ...noteData, user_id: user?.id }])
      .select()
      .single();
    return data;
  };

  return { createNote };
};
```

### 第 5 步：添加路由 (30秒)

在你的路由文件中：

```typescript
import AIAssistant from '@/pages/AIAssistant';

// 在路由配置中添加
<Route path="/ai-assistant" element={<AIAssistant />} />
```

## 🎉 完成！

现在访问 `http://localhost:5173/ai-assistant` 开始使用！

## 🧪 测试

输入这个测试文本：

```
明天下午2点开会讨论新产品设计，需要准备PPT
```

选择"任务"类型，点击"开始AI分析"，你应该看到：

```
标题：新产品设计讨论会
描述：明天下午2点开会，需要准备PPT
截止日期：2025-09-27
优先级：高
```

## 🔧 可选：调整导入路径

如果你的项目结构不同，打开 `AIAssistant.tsx` 调整导入：

```typescript
// 根据你的项目调整这些路径
import { Button } from "@/components/ui/button";           // ← 调整这里
import { supabase } from "@/integrations/supabase/client"; // ← 调整这里
import { useProjects } from "@/hooks/useProjects";         // ← 调整这里
```

## 🚨 常见问题

### 问题：找不到 Supabase Client

创建 `src/integrations/supabase/client.ts`：

```typescript
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

export const supabase = createClient(supabaseUrl, supabaseKey);
```

在 `.env` 中添加：

```bash
VITE_SUPABASE_URL=your_supabase_url
VITE_SUPABASE_PUBLISHABLE_KEY=your_supabase_anon_key
```

### 问题：UI 组件样式不对

确保在 `src/index.css` 或 `src/App.css` 中有 Tailwind 指令：

```css
@tailwind base;
@tailwind components;
@tailwind utilities;
```

### 问题：数据库表不存在

运行数据库迁移 SQL（在 Supabase SQL Editor 中）：

```sql
-- 创建 projects 表
CREATE TABLE projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID,
  title TEXT NOT NULL,
  description TEXT,
  color TEXT DEFAULT '#6366f1',
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- 创建 tasks 表
CREATE TABLE tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID,
  title TEXT NOT NULL,
  description TEXT,
  status TEXT DEFAULT 'todo',
  priority TEXT DEFAULT 'medium',
  project_id UUID REFERENCES projects(id),
  due_date TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- 创建 notes 表
CREATE TABLE notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID,
  title TEXT NOT NULL,
  content TEXT,
  tags TEXT[] DEFAULT '{}',
  is_favorite BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- 启用 RLS
ALTER TABLE projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE notes ENABLE ROW LEVEL SECURITY;

-- 创建 RLS 策略
CREATE POLICY "Users can manage their own data" ON projects
  FOR ALL USING (auth.uid() = user_id);

CREATE POLICY "Users can manage their own data" ON tasks
  FOR ALL USING (auth.uid() = user_id);

CREATE POLICY "Users can manage their own data" ON notes
  FOR ALL USING (auth.uid() = user_id);
```

## 📚 下一步

- 查看 [EXAMPLE.md](./EXAMPLE.md) 了解更多使用场景
- 查看 [API.md](./docs/API.md) 了解 API 详情
- 查看 [INTEGRATION_GUIDE.md](./INTEGRATION_GUIDE.md) 了解详细集成步骤

## 💬 需要帮助？

- 查看完整文档：[README.md](./README.md)
- 查看依赖说明：[DEPENDENCIES.md](./docs/DEPENDENCIES.md)

---

**享受 AI 助手带来的便捷！🎉**