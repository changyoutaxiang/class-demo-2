# AI 助手模块 - 使用示例

本文档提供多种场景下的实际使用示例。

## 🎯 场景 1: 快速创建任务

### 用户输入
```
明天下午3点和张经理开会，讨论Q4季度销售目标，记得准备上季度数据
```

### AI 分析输出
```json
{
  "title": "Q4季度销售目标讨论会",
  "description": "明天下午3点与张经理开会，需要准备上季度数据",
  "status": "todo",
  "priority": "high",
  "due_date": "2025-09-27",
  "suggested_project": null
}
```

### 代码实现
```typescript
const { data } = await supabase.functions.invoke('ai-task-analyzer', {
  body: {
    text: "明天下午3点和张经理开会，讨论Q4季度销售目标，记得准备上季度数据",
    type: "task"
  }
});

// 创建任务
await supabase.from('tasks').insert({
  ...data.result,
  user_id: currentUserId
});
```

---

## 🚀 场景 2: 从项目描述创建项目

### 用户输入
```
开发一个内部知识库系统，需要支持文档上传、全文搜索、权限管理和评论功能
```

### AI 分析输出
```json
{
  "title": "内部知识库系统",
  "description": "开发支持文档上传、全文搜索、权限管理和评论功能的知识管理平台",
  "color": "#3b82f6"
}
```

### 代码实现
```typescript
const { data } = await supabase.functions.invoke('ai-task-analyzer', {
  body: {
    text: "开发一个内部知识库系统，需要支持文档上传、全文搜索、权限管理和评论功能",
    type: "project"
  }
});

// 创建项目
const project = await supabase.from('projects').insert({
  ...data.result,
  user_id: currentUserId
}).select().single();
```

---

## 📝 场景 3: 记录学习笔记

### 用户输入
```
今天学习了 TypeScript 的高级类型系统，包括联合类型、交叉类型、类型守卫和条件类型。
特别是条件类型配合 infer 关键字可以实现很强大的类型推导。
记录一个示例：type ReturnType<T> = T extends (...args: any[]) => infer R ? R : any
```

### AI 分析输出
```json
{
  "title": "TypeScript 高级类型系统学习笔记",
  "content": "今天学习了 TypeScript 的高级类型系统...",
  "tags": ["TypeScript", "类型系统", "前端", "编程", "学习"],
  "is_favorite": false
}
```

### 代码实现
```typescript
const { data } = await supabase.functions.invoke('ai-task-analyzer', {
  body: {
    text: userInputText,
    type: "note"
  }
});

// 创建笔记
await supabase.from('notes').insert({
  ...data.result,
  user_id: currentUserId
});
```

---

## 🤖 场景 4: 智能判断 - 复杂输入

### 用户输入
```
给 FSD原子场景 项目添加一个新功能，支持用户自定义配置参数，下周五之前要完成
```

### AI 分析输出
```json
{
  "type": "task",
  "confidence": 0.95,
  "data": {
    "title": "FSD原子场景项目 - 添加用户自定义配置功能",
    "description": "为FSD原子场景项目开发用户自定义配置参数功能",
    "status": "todo",
    "priority": "high",
    "due_date": "2025-10-03",
    "suggested_project": "FSD原子场景"
  },
  "reason": "输入包含明确的任务描述、截止时间和项目关联，适合创建为任务",
  "suggestions": null
}
```

### 代码实现（含智能项目匹配）
```typescript
const { data } = await supabase.functions.invoke('ai-task-analyzer', {
  body: {
    text: "给 FSD原子场景 项目添加一个新功能...",
    type: "auto"
  }
});

const result = data.result;

// 智能匹配项目
let projectId = null;
if (result.data.suggested_project) {
  const { data: projects } = await supabase
    .from('projects')
    .select('*')
    .ilike('title', `%${result.data.suggested_project}%`)
    .limit(1);

  if (projects && projects.length > 0) {
    projectId = projects[0].id;
  }
}

// 创建任务并关联项目
await supabase.from('tasks').insert({
  ...result.data,
  project_id: projectId,
  user_id: currentUserId
});
```

---

## 🎨 场景 5: 多任务识别

### 用户输入
```
明天要做三件事：1) 早上9点参加晨会 2) 下午完成代码审查 3) 晚上写周报
```

### AI 分析输出
```json
{
  "title": "参加晨会",
  "description": "早上9点参加晨会",
  "status": "todo",
  "priority": "medium",
  "due_date": "2025-09-27",
  "suggested_project": null,
  "additional_info": "输入包含多个任务：晨会、代码审查、写周报。当前为第一个任务，建议分别创建其他任务。"
}
```

### 处理建议
```typescript
// 方式1: 提示用户分别创建
if (result.additional_info) {
  toast({
    title: "检测到多个任务",
    description: "建议您分别输入每个任务以获得更好的分析结果"
  });
}

// 方式2: 循环处理（需要额外实现分割逻辑）
const tasks = splitTasks(userInput);
for (const task of tasks) {
  await analyzeAndCreate(task);
}
```

---

## 📊 场景 6: 工作日报生成

### 用户输入
```
【进展】
- 完成了用户登录模块的开发和测试
- 修复了3个高优先级bug
- 优化了数据库查询性能，响应时间减少40%

【问题】
- Redis缓存配置遇到问题，需要运维协助
- 第三方支付接口文档不清晰

【计划】
- 明天对接支付模块
- 下周开始做权限系统
```

### AI 分析输出（格式化文本）
```markdown
### 一、今日核心成果 (Progress)
- **用户认证模块上线**：完成登录功能的完整开发和测试，确保系统安全性
- **系统稳定性提升**：修复3个高优先级bug，保障核心功能正常运行
- **性能显著优化**：数据库查询响应时间优化40%，用户体验明显提升

### 二、遇到的问题与思考 (Problem & Reflection)
- 问题：Redis缓存配置存在技术障碍，已联系运维团队协助解决
- 问题：第三方支付接口文档不完善，建议与供应商沟通获取详细技术文档

### 三、明日工作计划 (Plan)
- P0：完成支付模块对接，确保交易流程畅通
- P1：启动权限系统设计和开发工作
```

### 代码实现
```typescript
const { data } = await supabase.functions.invoke('ai-task-analyzer', {
  body: {
    text: workContent,
    type: "report"
  }
});

// data.result 直接是格式化的文本
const formattedReport = data.result;

// 保存报告
await supabase.from('reports').insert({
  report_date: new Date().toISOString().split('T')[0],
  report_type: 'daily',
  content: { raw: workContent, formatted: formattedReport },
  summary: extractSummary(formattedReport),
  user_id: currentUserId
});
```

---

## 🔗 场景 7: 与现有系统集成

### React Hook 封装

```typescript
// hooks/useAIAnalyzer.ts
import { useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

export const useAIAnalyzer = () => {
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const { toast } = useToast();

  const analyze = async (text: string, type: ContentType) => {
    setIsAnalyzing(true);
    try {
      const { data, error } = await supabase.functions.invoke('ai-task-analyzer', {
        body: { text, type }
      });

      if (error) throw error;
      if (!data.success) throw new Error(data.error);

      toast({
        title: "分析完成",
        description: "AI 已成功分析您的内容"
      });

      return data.result;
    } catch (error) {
      toast({
        title: "分析失败",
        description: error.message,
        variant: "destructive"
      });
      throw error;
    } finally {
      setIsAnalyzing(false);
    }
  };

  return { analyze, isAnalyzing };
};

// 使用
function MyComponent() {
  const { analyze, isAnalyzing } = useAIAnalyzer();

  const handleSubmit = async (text: string) => {
    const result = await analyze(text, 'auto');
    console.log(result);
  };

  return (
    <button onClick={() => handleSubmit(userInput)} disabled={isAnalyzing}>
      {isAnalyzing ? "分析中..." : "开始分析"}
    </button>
  );
}
```

### 批量处理

```typescript
// 批量创建任务
async function batchCreateTasks(textList: string[]) {
  const results = [];

  for (const text of textList) {
    try {
      const { data } = await supabase.functions.invoke('ai-task-analyzer', {
        body: { text, type: 'task' }
      });

      if (data.success) {
        results.push(data.result);
      }
    } catch (error) {
      console.error(`Failed to analyze: ${text}`, error);
    }
  }

  // 批量插入数据库
  const { data: { user } } = await supabase.auth.getUser();
  const tasksToInsert = results.map(task => ({
    ...task,
    user_id: user?.id
  }));

  const { data: insertedTasks } = await supabase
    .from('tasks')
    .insert(tasksToInsert)
    .select();

  return insertedTasks;
}
```

---

## 🎯 场景 8: 移动端语音输入

```typescript
// 结合 Web Speech API
function VoiceAIAssistant() {
  const [transcript, setTranscript] = useState('');
  const { analyze } = useAIAnalyzer();

  const startListening = () => {
    const recognition = new webkitSpeechRecognition();
    recognition.lang = 'zh-CN';

    recognition.onresult = (event) => {
      const text = event.results[0][0].transcript;
      setTranscript(text);

      // 自动分析
      analyze(text, 'auto').then(result => {
        // 处理结果
      });
    };

    recognition.start();
  };

  return (
    <div>
      <button onClick={startListening}>🎤 语音输入</button>
      <p>{transcript}</p>
    </div>
  );
}
```

---

## 💡 最佳实践

### 1. 错误重试机制

```typescript
async function analyzeWithRetry(text: string, type: ContentType, maxRetries = 3) {
  for (let i = 0; i < maxRetries; i++) {
    try {
      const { data, error } = await supabase.functions.invoke('ai-task-analyzer', {
        body: { text, type }
      });

      if (error) throw error;
      if (data.success) return data.result;

      throw new Error(data.error);
    } catch (error) {
      if (i === maxRetries - 1) throw error;

      // 指数退避
      await new Promise(resolve =>
        setTimeout(resolve, Math.pow(2, i) * 1000)
      );
    }
  }
}
```

### 2. 结果缓存

```typescript
// 使用 React Query 缓存
import { useQuery } from '@tanstack/react-query';

function useAIAnalysis(text: string, type: ContentType) {
  return useQuery({
    queryKey: ['ai-analysis', text, type],
    queryFn: async () => {
      const { data } = await supabase.functions.invoke('ai-task-analyzer', {
        body: { text, type }
      });
      return data.result;
    },
    staleTime: 5 * 60 * 1000, // 5分钟内使用缓存
    enabled: !!text && !!type
  });
}
```

### 3. 离线处理

```typescript
// 将任务存储到本地，网络恢复后处理
import { useNetworkState } from 'react-use';

function useOfflineAI() {
  const { online } = useNetworkState();
  const [pendingTasks, setPendingTasks] = useState([]);

  const queueAnalysis = (text: string, type: ContentType) => {
    if (!online) {
      setPendingTasks(prev => [...prev, { text, type }]);
      return;
    }

    analyze(text, type);
  };

  useEffect(() => {
    if (online && pendingTasks.length > 0) {
      pendingTasks.forEach(task => analyze(task.text, task.type));
      setPendingTasks([]);
    }
  }, [online]);

  return { queueAnalysis };
}
```

---

## 🧪 测试用例

```typescript
// 测试不同类型的输入
const testCases = [
  {
    input: "明天提交报告",
    expected: { type: "task", hasDate: true }
  },
  {
    input: "启动新项目开发",
    expected: { type: "project" }
  },
  {
    input: "学习笔记：React Hooks原理",
    expected: { type: "note", hasTags: true }
  }
];

testCases.forEach(async ({ input, expected }) => {
  const result = await analyze(input, 'auto');
  console.assert(result.type === expected.type);
});
```

---

**更多示例和用法，请参考主文档。**