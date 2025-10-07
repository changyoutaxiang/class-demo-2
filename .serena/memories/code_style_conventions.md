# 代码风格和约定

## TypeScript 约定

### 类型定义
```typescript
// ✅ 推荐: 使用类型辅助工具
import { Project, ProjectInsert, ProjectUpdate } from '@/lib/supabase/types'

// ❌ 避免: 直接从 database.types 导入冗长类型
import { Database } from '@/lib/supabase/database.types'
type Project = Database['public']['Tables']['projects']['Row']
```

### 避免 any
```typescript
// ✅ 推荐: 使用具体类型或 unknown
const data = response as ProjectInsert

// ⚠️ 临时可接受: 添加 TODO 注释
const data = response as any // TODO: 需要认证重构获取 user_id

// ❌ 避免: 无注释的 as any
const data = response as any
```

### 命名约定
- **组件**: PascalCase (`ProjectCard`, `TaskItem`)
- **函数**: camelCase (`getUserData`, `createProject`)
- **常量**: UPPER_SNAKE_CASE (`API_URL`, `MAX_FILE_SIZE`)
- **类型/接口**: PascalCase (`Project`, `TaskStatus`)
- **文件名**: 
  - 组件: PascalCase (`ProjectCard.tsx`)
  - 工具: kebab-case (`data-import.ts`)

## React 约定

### 组件结构
```typescript
// 1. Imports
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import type { Project } from '@/lib/supabase/types'

// 2. Types
interface ProjectCardProps {
  project: Project
  onEdit: (id: string) => void
}

// 3. Component
export function ProjectCard({ project, onEdit }: ProjectCardProps) {
  // Hooks
  const [isOpen, setIsOpen] = useState(false)
  
  // Handlers
  const handleClick = () => {
    // ...
  }
  
  // Render
  return (
    // ...
  )
}
```

### 状态管理层次
1. **服务器状态**: TanStack Query
2. **全局客户端状态**: Zustand
3. **本地组件状态**: useState/useReducer

## API 路由模式

```typescript
import { createClient } from '@/lib/supabase/server'
import { NextRequest, NextResponse } from 'next/server'

export async function GET(req: NextRequest) {
  try {
    const supabase = await createClient()
    
    // 1. 认证检查
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }
    
    // 2. 数据查询 (RLS 自动过滤)
    const { data, error } = await supabase
      .from('projects')
      .select('*')
      .eq('created_by', user.id)
    
    if (error) throw error
    
    // 3. 返回响应
    return NextResponse.json({ data })
  } catch (error) {
    console.error('API error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
```

## 导入顺序
1. React/Next.js imports
2. 第三方库
3. 本地组件 (`@/components`)
4. 本地库 (`@/lib`)
5. 类型定义 (`@/types`)
6. 样式

## Tailwind CSS 约定
- 使用 Tailwind v4 CSS 变量
- 移动优先响应式设计
- 使用 shadcn/ui 组件变体
- 深色主题为默认主题