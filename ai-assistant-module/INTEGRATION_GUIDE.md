# AI 助手模块 - 集成指南

本指南详细说明如何将 AI 助手模块集成到你的现有项目中。

## 📋 前置检查清单

在开始集成之前，请确保：

- [ ] 已有 React + TypeScript 项目
- [ ] 已配置 Supabase 项目
- [ ] 已安装 Supabase CLI（用于部署函数）
- [ ] 已获取 OpenRouter API Key
- [ ] 项目中已有基本的项目/任务/笔记管理功能

## 🔧 详细集成步骤

### 步骤 1: 准备数据结构

确保你的数据库有以下表结构（或类似结构）：

#### Projects 表
```sql
CREATE TABLE projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID,
  title TEXT NOT NULL,
  description TEXT,
  color TEXT DEFAULT '#6366f1',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);
```

#### Tasks 表
```sql
CREATE TABLE tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID,
  title TEXT NOT NULL,
  description TEXT,
  status TEXT NOT NULL DEFAULT 'todo',
  priority TEXT DEFAULT 'medium',
  project_id UUID REFERENCES projects(id),
  due_date TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);
```

#### Notes 表
```sql
CREATE TABLE notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID,
  title TEXT NOT NULL,
  content TEXT,
  tags TEXT[] DEFAULT '{}',
  is_favorite BOOLEAN DEFAULT false,
  project_id UUID REFERENCES projects(id),
  task_id UUID REFERENCES tasks(id),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);
```

### 步骤 2: 创建自定义 Hooks

如果你的项目还没有这些 Hooks，需要创建它们：

#### useProjects Hook 示例

```typescript
// hooks/useProjects.ts
import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';

export const useProjects = () => {
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchProjects = async () => {
    const { data, error } = await supabase
      .from('projects')
      .select('*')
      .order('created_at', { ascending: false });

    if (!error) setProjects(data || []);
    setLoading(false);
  };

  const createProject = async (projectData) => {
    const { data: { user } } = await supabase.auth.getUser();

    const { data, error } = await supabase
      .from('projects')
      .insert([{ ...projectData, user_id: user?.id }])
      .select()
      .single();

    if (!error) {
      setProjects([data, ...projects]);
      return data;
    }
    throw error;
  };

  useEffect(() => {
    fetchProjects();
  }, []);

  return { projects, loading, createProject };
};
```

#### useTasks Hook 示例

```typescript
// hooks/useTasks.ts
import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';

export const useTasks = () => {
  const [tasks, setTasks] = useState([]);

  const createTask = async (taskData) => {
    const { data: { user } } = await supabase.auth.getUser();

    const { data, error } = await supabase
      .from('tasks')
      .insert([{ ...taskData, user_id: user?.id }])
      .select()
      .single();

    if (!error) {
      setTasks([data, ...tasks]);
      return data;
    }
    throw error;
  };

  return { tasks, createTask };
};
```

#### useNotes Hook 示例

```typescript
// hooks/useNotes.ts
import { useState } from 'react';
import { supabase } from '@/integrations/supabase/client';

export const useNotes = () => {
  const [notes, setNotes] = useState([]);

  const createNote = async (noteData) => {
    const { data: { user } } = await supabase.auth.getUser();

    const { data, error } = await supabase
      .from('notes')
      .insert([{ ...noteData, user_id: user?.id }])
      .select()
      .single();

    if (!error) {
      setNotes([data, ...notes]);
      return data;
    }
    throw error;
  };

  return { notes, createNote };
};
```

### 步骤 3: 安装 UI 组件

使用 shadcn/ui 安装所需组件：

```bash
npx shadcn-ui@latest add button
npx shadcn-ui@latest add textarea
npx shadcn-ui@latest add card
npx shadcn-ui@latest add badge
npx shadcn-ui@latest add input
npx shadcn-ui@latest add label
npx shadcn-ui@latest add select
```

### 步骤 4: 调整前端组件导入

打开 `AIAssistant.tsx`，根据你的项目结构调整导入路径：

```typescript
// 调整这些导入路径以匹配你的项目结构
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useProjects } from "@/hooks/useProjects";
import { useTasks } from "@/hooks/useTasks";
import { useNotes } from "@/hooks/useNotes";
```

如果你的项目没有 Navigation 组件，可以删除或注释掉相关代码：

```typescript
// 删除或注释这些行
import { Navigation } from "@/components/ui/navigation";

// 在组件中删除 Navigation 相关的 JSX
```

### 步骤 5: 部署 Supabase Function

```bash
# 1. 确保已登录 Supabase CLI
supabase login

# 2. 链接到你的项目
supabase link --project-ref your-project-ref

# 3. 部署函数
supabase functions deploy ai-task-analyzer

# 4. 设置环境变量
supabase secrets set OPENROUTER_API_KEY=your_api_key_here
```

### 步骤 6: 配置 OpenRouter API

1. 访问 https://openrouter.ai/
2. 注册账号并获取 API Key
3. 在 Supabase Dashboard 中设置：
   - 进入 `Settings` → `Functions` → `Secrets`
   - 添加 `OPENROUTER_API_KEY`

### 步骤 7: 添加路由

在你的路由配置中添加：

```typescript
// App.tsx 或 router.tsx
import AIAssistant from "@/pages/AIAssistant";

// 在路由配置中添加
<Route path="/ai-assistant" element={<AIAssistant />} />
```

### 步骤 8: 测试

1. 启动开发服务器：`npm run dev`
2. 访问 `/ai-assistant` 路径
3. 输入测试文本，如："明天下午开会讨论项目"
4. 选择类型并点击"开始AI分析"
5. 检查结果是否正确解析

## 🔍 常见问题排查

### 问题 1: "Could not find the table 'public.projects'"

**原因**: 数据库表未创建

**解决**: 运行数据库迁移脚本或手动创建表

### 问题 2: "OpenRouter API key not configured"

**原因**: 环境变量未设置

**解决**:
```bash
supabase secrets set OPENROUTER_API_KEY=your_key
```

### 问题 3: UI 组件样式不正确

**原因**: Tailwind CSS 配置问题

**解决**: 确保 `tailwind.config.js` 包含正确的内容路径：
```javascript
module.exports = {
  content: [
    "./src/**/*.{js,jsx,ts,tsx}",
  ],
  // ...
}
```

### 问题 4: Hook 导入错误

**原因**: Hook 路径不匹配

**解决**: 根据你的项目结构调整导入路径

### 问题 5: CORS 错误

**原因**: Supabase Function CORS 配置

**解决**: 检查函数中的 `corsHeaders` 配置是否正确

## 🎯 最小化集成方案

如果你只想快速体验功能，可以创建一个最小化版本：

1. **只复制核心逻辑**：提取 AI 调用和结果处理逻辑
2. **简化 UI**：使用基础 HTML 表单元素
3. **直接创建**：跳过 Hooks，直接使用 Supabase Client

示例：

```typescript
// MinimalAIAssistant.tsx
import { useState } from 'react';
import { supabase } from '@/integrations/supabase/client';

export const MinimalAIAssistant = () => {
  const [text, setText] = useState('');
  const [result, setResult] = useState(null);

  const analyze = async () => {
    const { data } = await supabase.functions.invoke('ai-task-analyzer', {
      body: { text, type: 'auto' }
    });
    setResult(data.result);
  };

  const create = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    await supabase.from('tasks').insert([{
      ...result.data,
      user_id: user?.id
    }]);
    alert('创建成功！');
  };

  return (
    <div>
      <textarea value={text} onChange={e => setText(e.target.value)} />
      <button onClick={analyze}>分析</button>
      {result && (
        <>
          <pre>{JSON.stringify(result, null, 2)}</pre>
          <button onClick={create}>创建</button>
        </>
      )}
    </div>
  );
};
```

## 📚 下一步

- 查看 `docs/API.md` 了解 API 详情
- 查看 `docs/DEPENDENCIES.md` 了解依赖说明
- 根据需要自定义 AI 提示词和 UI

---

如有问题，请参考主 README 或提交 Issue。