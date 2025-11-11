<!-- OPENSPEC:START -->
# OpenSpec Instructions

These instructions are for AI assistants working in this project.

Always open `@/openspec/AGENTS.md` when the request:
- Mentions planning or proposals (words like proposal, spec, change, plan)
- Introduces new capabilities, breaking changes, architecture shifts, or big performance/security work
- Sounds ambiguous and you need the authoritative spec before coding

Use `@/openspec/AGENTS.md` to learn:
- How to create and apply change proposals
- Spec format and conventions
- Project structure and guidelines

Keep this managed block so 'openspec update' can refresh the instructions.

<!-- OPENSPEC:END -->

# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

**个人项目管理系统** - A comprehensive project management system with AI-powered features, built with Next.js 15, TypeScript, and Supabase.

### Tech Stack
- **Frontend**: Next.js 15.5.3 (App Router), React 18, TypeScript 5
- **UI**: Radix UI + shadcn/ui (New York style), Tailwind CSS 4
- **State**: Zustand (global), TanStack Query (server state), Immer (immutability)
- **Backend**: Supabase (PostgreSQL + Auth + Storage + RLS)
- **AI**: OpenRouter API (DeepSeek Chat v3.1 primary, Claude Sonnet 4 backup)
- **Others**: Monaco Editor, react-markdown, Gantt charts, drag-and-drop

### Project Structure
```
project-manager/
├── app/                    # Next.js 15 App Router
│   ├── (auth)/            # Auth pages (login, register)
│   ├── (dashboard)/       # Main app pages
│   │   ├── workspace/     # Main workspace with all views
│   │   ├── projects/      # Project management
│   │   ├── kanban/        # Kanban board
│   │   ├── notebooks/     # Knowledge base
│   │   ├── budgets/      # Budget tracking
│   │   ├── files/        # File management
│   │   ├── templates/    # Project templates
│   │   └── settings/     # User settings
│   ├── api/              # API routes (58 endpoints)
│   │   ├── ai/          # AI-related endpoints (15+)
│   │   ├── projects/    # Project CRUD
│   │   ├── tasks/       # Task management
│   │   ├── notebooks/   # Notebook system
│   │   └── budgets/     # Budget management
│   ├── layout.tsx        # Root layout (dark theme, auth provider)
│   └── globals.css       # Global styles (system fonts, CSS variables)
├── components/           # React components
│   ├── ui/              # shadcn/ui base components
│   ├── layout/          # Layout components (sidebar, header)
│   ├── projects/        # Project-related components
│   ├── kanban/          # Kanban board components
│   ├── ai/              # AI chat and features
│   ├── notebook/        # Notebook editor and viewer
│   ├── task/            # Task components
│   ├── budget/          # Budget tracking UI
│   └── ...              # 27 component directories total
├── lib/                 # Business logic and utilities
│   ├── supabase/        # Supabase clients (browser, server, middleware)
│   ├── ai/              # AI integration (OpenRouter client, config)
│   ├── stores/          # Zustand stores
│   ├── services/        # Business logic services
│   ├── utils/           # Utility functions
│   ├── validations/     # Zod schemas
│   ├── constants/       # App constants
│   ├── templates/       # Project templates
│   └── ...              # 19 lib directories total
├── supabase/            # Database schema and migrations
│   ├── schema.sql       # Main database schema
│   ├── migrations/      # 54 migration files
│   └── functions/       # Supabase Edge Functions
├── types/               # TypeScript type definitions
├── hooks/               # Custom React hooks
├── middleware.ts        # Next.js middleware (auth, JWT validation)
├── next.config.ts       # Next.js configuration (optimizations, webpack)
└── package.json         # Dependencies and scripts
```

## Common Commands

### Development
```bash
# Start development server (port 3000)
npm run dev

# Build for production
npm run build

# Start production server
npm start

# Lint code
npm run lint
```

### Database
```bash
# Generate TypeScript types from Supabase schema
npx supabase gen types typescript --project-id zdgszsstnijidrcmnoqj > lib/supabase/database.types.ts

# Setup Supabase Storage buckets
npm run setup-storage
```

### Testing & Utilities
```bash
# Test AI conversation API
npm run test:ai-api

# Create test user in database
npm run create-test-user
```

## Architecture Insights

### 1. Authentication & Authorization

**Multi-layer Security Model**:
- **Middleware** (`middleware.ts`): JWT token validation, session management
  - Validates JWT format to prevent injection attacks
  - Handles both cookie-based and header-based auth (API testing)
  - Public paths: `/login`, `/register`, `/auth`, `/debug-auth`
  - Public APIs: `/api/auth`, `/api/health`

- **Supabase RLS**: Row-level security on all tables
  - Every table has `created_by` UUID field linking to `auth.users`
  - RLS policies enforce user-level data isolation
  - Service role key used only in server-side API routes

- **Client Types**:
  ```typescript
  // Browser client (lib/supabase/client.ts)
  import { supabase } from '@/lib/supabase/client'
  // Uses Proxy pattern for lazy initialization
  // NEVER use on server side - throws explicit error

  // Server client (lib/supabase/server.ts)
  import { createClient } from '@/lib/supabase/server'
  const supabase = await createClient()
  // Use in Server Components, Route Handlers
  ```

### 2. AI Integration Architecture

**OpenRouter Client** (`lib/ai/openrouter-client.ts`):
- Primary model: `deepseek/deepseek-chat-v3.1` (fast, cost-effective)
- Backup model: `anthropic/claude-sonnet-4` (high quality)
- Features: retry logic, JSON parsing, cost estimation
- Temperature presets: creative (0.9), balanced (0.7), precise (0.5)

**AI Capabilities** (15+ endpoints):
- Project generation from natural language
- Task decomposition and WBS generation
- Progress analysis and risk alerts
- Weekly reports and recommendations
- Q&A system with conversation history
- Markdown content generation and polishing
- Knowledge base auto-sync
- Smart project templates

**AI Configuration System** (`supabase/migrations/20250927_ai_config_system.sql`):
- Dynamic feature toggles per user
- A/B testing support (version tracking, rollback)
- Usage analytics (token consumption, cost tracking)
- Test/production isolation

**Global AI Assistant** (`components/ai/global-ai-assistant.tsx`):
- **悬浮球组件** (`unified-ai-bubble.tsx`):
  - 可拖拽的圆形按钮（56x56px，渐变背景）
  - 单击：显示/隐藏快捷菜单（5个快捷操作）
  - 长按1秒：触发AI对话模式（带进度环反馈）
  - 拖拽：自由移动位置（持久化到 localStorage）
  - 性能优化：使用 requestAnimationFrame 实现流畅动画

- **统一侧边栏** (`unified-ai-sidebar.tsx`):
  - 宽度：40vw（最小 400px，最大 600px）
  - 毛玻璃效果：`bg-slate-900/95 backdrop-blur-xl`
  - 两种模式：快速创建（待实现）、AI对话（已集成）
  - 快捷键：ESC关闭、Ctrl/Cmd+1/2切换模式

- **状态管理** (`lib/stores/ai-assistant-store.ts`):
  - Zustand + persist middleware
  - 管理悬浮球状态、侧边栏模式、用户偏好
  - 只持久化：悬浮球位置、默认模式

- **导航栏集成**:
  - 移除 `/ai/assistant` 页面（已删除）
  - "AI助手"导航项触发悬浮球（onClick 调用 store）
  - 响应式：桌面端显示，移动端隐藏

### 3. Data Model Core Entities

**Hierarchy**: `project_groups` → `projects` → `tasks` → `subtasks`

Key tables:
- `project_groups`: Top-level organization (work, personal, archived)
- `projects`: Main project entity with status, priority, dates, progress
- `tasks`: Task management (6 states: planning, todo, in_progress, done, blocked, pending)
- `subtasks`: Fine-grained task breakdown with dependencies
- `notebooks`: Knowledge base (Markdown editor, versions, templates, tags)
- `project_budgets`: Budget tracking per project
- `time_entries`: Time tracking for tasks
- `ai_conversations`: Multi-turn AI chat history with context
- `ai_feature_configs`: AI feature management and A/B testing
- `files`: File attachments linked to projects/tasks

**Important Patterns**:
- All entities have `created_by UUID` (links to `auth.users.id`)
- Cascading deletes: `ON DELETE CASCADE` on foreign keys
- Soft delete pattern: `archived` status instead of actual deletion
- Optimistic UI updates: TanStack Query mutations with instant feedback

### 4. State Management Strategy

**Three-tier State Architecture**:

1. **Server State** (TanStack Query):
   - All Supabase data (projects, tasks, notebooks, etc.)
   - Automatic caching, background refetching
   - Optimistic updates for instant UI feedback
   - Example: `useQuery(['projects'], fetchProjects)`

2. **Global Client State** (Zustand):
   - UI state: sidebar collapse, theme, view preferences
   - Transient data: search filters, selected items
   - Cross-component communication
   - Example: `useSidebarStore()`, `useThemeStore()`

3. **Local Component State** (useState/useReducer):
   - Form inputs, modals, tooltips
   - Component-specific temporary data
   - Keep it minimal, lift up when needed

**State Synchronization**:
- Use Immer for immutable updates in complex state
- TanStack Query handles cache invalidation automatically
- Zustand persist middleware for localStorage sync

### 5. Performance Optimizations

**Bundle Optimization** (`next.config.ts`):
```typescript
// Intelligent code splitting reduces 30+ chunks to 5-7 major chunks
splitChunks: {
  framework: 'framework',      // React, Next.js (priority 40)
  ui: 'ui-components',         // Radix UI, shadcn/ui (priority 30)
  editor: 'editor',            // Monaco Editor (priority 28)
  libs: 'libs',                // date-fns, zustand, recharts (priority 25)
  dndkit: 'dndkit',           // @dnd-kit/* (priority 22)
  vendor: 'vendor',           // Other node_modules (priority 20)
  common: 'common'            // Shared code (minChunks: 3)
}
```

**Package Import Optimization**:
- Tree-shaking enabled for all Radix UI components
- `optimizePackageImports` for lucide-react, date-fns, etc.
- Note: @dnd-kit NOT compatible with optimizePackageImports

**Image & Font Optimization**:
- System fonts (no Google Fonts) - eliminates 2MB+ network transfer
- WebP/AVIF formats with responsive sizes
- Cache-Control headers: `public, max-age=31536000, immutable` for static assets

**Performance Budget**:
- Max asset size: 2MB per file
- Max entrypoint: 3MB
- LCP target: <2s (improved from 6.20s)
- CLS target: 0 (improved from 0.29)

### 6. File Upload & Storage

**Supabase Storage Integration**:
- Bucket: `project-files` (public by default, RLS policies applied)
- Max file size: 50MB per file
- Allowed types: images, PDFs, Office docs, code files
- Path structure: `{user_id}/{project_id}/{filename}`

**Setup Command**:
```bash
npm run setup-storage  # Creates bucket and sets RLS policies
```

**Usage Pattern**:
```typescript
// Upload file
const { data, error } = await supabase.storage
  .from('project-files')
  .upload(`${userId}/${projectId}/${filename}`, file)

// Get public URL
const { data } = supabase.storage
  .from('project-files')
  .getPublicUrl(filePath)
```

### 7. Notebook System

**Rich Markdown Editor**:
- Based on `@uiw/react-md-editor` with Monaco integration
- Real-time preview with syntax highlighting (highlight.js)
- Support: GitHub Flavored Markdown, code blocks, tables, task lists
- Version control: auto-save versions, restore previous versions
- Templates: Pre-built templates for common scenarios

**Key Features**:
- Standalone notebooks (not project-linked)
- Notebook templates with category system
- Full-text search across all notebooks
- Related notebooks suggestions (AI-powered)
- Tagging and categorization
- Favorite/featured notebooks

**Database Tables**:
- `notebooks`: Main notebook content
- `notebook_versions`: Version history
- `notebook_templates`: Reusable templates
- `notebook_tags`: Tagging system

## Development Guidelines

### 1. API Route Patterns

All API routes follow consistent patterns:

**Runtime Configuration**:
```typescript
// Add this if your route uses logger (which imports @sentry/nextjs)
export const runtime = 'nodejs';

// This prevents Edge Runtime warnings since @sentry/nextjs uses Node.js APIs
// Affects ~96 API routes that import logger from '@/lib/utils/logger'
```

**Standard Pattern**:
```typescript
// app/api/[resource]/route.ts
import { createClient } from '@/lib/supabase/server'
import { NextRequest, NextResponse } from 'next/server'

export async function GET(req: NextRequest) {
  try {
    const supabase = await createClient()

    // 1. Get user session (enforced by middleware)
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // 2. Query data (RLS automatically filters by user)
    const { data, error } = await supabase
      .from('table_name')
      .select('*')
      .eq('created_by', user.id)

    if (error) throw error

    // 3. Return response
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

**Error Handling Best Practices**:
- Always catch errors at API level
- Log errors with context for debugging
- Return user-friendly error messages
- Use appropriate HTTP status codes
- Never expose internal error details to client

### 2. Component Organization

**Component Categories**:
- `ui/`: Atomic components from shadcn/ui (button, dialog, input, etc.)
- `layout/`: Layout components (sidebar, header, navigation)
- `[feature]/`: Feature-specific components (projects/, kanban/, ai/, etc.)
- `common/`: Shared components across features

**Component Naming**:
- PascalCase for component files: `ProjectCard.tsx`
- Use descriptive names: `KanbanCard.tsx` not `Card.tsx`
- Group related components in subdirectories

**Import Patterns**:
```typescript
// Path aliases (configured in tsconfig.json)
import { Button } from '@/components/ui/button'
import { createClient } from '@/lib/supabase/server'
import { Project } from '@/types/database'

// Avoid relative imports like '../../..'
// Use '@/' prefix consistently
```

### 3. Type Safety

**Database Types** (`lib/supabase/database.types.ts`):
```typescript
// Regenerate types when schema changes:
// npx supabase gen types typescript --project-id zdgszsstnijidrcmnoqj > lib/supabase/database.types.ts

import { Database } from '@/lib/supabase/database.types'

type Project = Database['public']['Tables']['projects']['Row']
type ProjectInsert = Database['public']['Tables']['projects']['Insert']
type ProjectUpdate = Database['public']['Tables']['projects']['Update']
```

**Validation with Zod** (`lib/validations/`):
- Use Zod schemas for form validation
- Validate API request bodies
- Type inference from Zod schemas: `z.infer<typeof schema>`

### 4. Styling Conventions

**Tailwind CSS Usage**:
- Use Tailwind v4 with CSS variables (configured in `globals.css`)
- Dark theme by default (`className="dark"` on `<html>`)
- Responsive design: mobile-first approach
- Use shadcn/ui component variants for consistency

**CSS Variables** (defined in `globals.css`):
```css
:root {
  --background: 224 71% 4%;
  --foreground: 213 31% 91%;
  --primary: 210 40% 98%;
  --secondary: 222 47% 11%;
  /* ... more variables */
}
```

**Component Styling**:
```typescript
// Use class-variance-authority for variants
import { cva } from 'class-variance-authority'

const buttonVariants = cva('base-classes', {
  variants: {
    variant: { default: '...', destructive: '...', ... },
    size: { default: '...', sm: '...', lg: '...', ... }
  }
})
```

### 5. Environment Variables

**Required Variables** (`.env.local`):
```bash
# Supabase
NEXT_PUBLIC_SUPABASE_URL=https://xxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbG...
SUPABASE_SERVICE_ROLE_KEY=eyJhbG...  # Server-side only

# OpenRouter AI
OPENROUTER_API_KEY=sk-or-v1-...
OPENROUTER_MODEL_PRIMARY=deepseek/deepseek-chat-v3.1
OPENROUTER_MODEL_BACKUP=anthropic/claude-sonnet-4
OPENROUTER_MODEL_FAST=deepseek/deepseek-chat-v3.1

# App
NEXT_PUBLIC_APP_URL=http://localhost:3000
NODE_ENV=development
```

**Security Notes**:
- `NEXT_PUBLIC_*` variables are exposed to browser
- Never put service role key in client-side code
- Use middleware for server-side API key access
- Add `.env.local` to `.gitignore` (already done)

### Optional Feature Flags

**AI & Embeddings Configuration**:
```bash
# Use high-performance embeddings from Aliyun DashScope
# true: Aliyun text-embedding-v4 (1024 dims, higher quality)
# false: Local lightweight model (faster, lower quality)
USE_HIGH_PERFORMANCE_EMBEDDINGS=false

# Aliyun embedding model identifier
EMBEDDING_MODEL=text-embedding-v4

# Vector dimension count (must match model output)
EMBEDDING_DIMENSIONS=1024

# Aliyun API key for embeddings
DASHSCOPE_API_KEY=sk-...
```

**Editor Features**:
```bash
# Enable Tiptap rich text editor for notebooks
# Alternative to Markdown editor with more formatting options
# true: Tiptap WYSIWYG editor, false: Markdown editor
NOTEBOOK_TIPTAP_ENABLED=false

# Public flag for Tiptap editor (client-side)
NEXT_PUBLIC_ENABLE_TIPTAP_EDITOR=true
```

**UI Component Flags**:
```bash
# Use new project card component (neo design)
# true: New card design with better UX, false: Legacy design
NEXT_PUBLIC_USE_PROJECT_CARD_NEO=true
```

## Known Issues & Workarounds

### 1. TypeScript Build Configuration
- `ignoreBuildErrors: true` and `ignoreDuringBuilds: true` in `next.config.ts`
- **Reason**: Legacy code migration, gradual type safety improvement
- **TODO**: Remove these once all type errors are fixed

### 2. @dnd-kit and optimizePackageImports
- @dnd-kit is NOT in `optimizePackageImports` array
- **Reason**: Compatibility issue causes runtime errors
- **Workaround**: Keep @dnd-kit in separate bundle chunk (priority 22)

### 3. Monaco Editor WASM Loading
- Requires custom webpack config for WASM files
- **Config**: `asyncWebAssembly: true` in `next.config.ts`
- **Note**: Server-side requires `fs: false` fallback

### 4. Supabase Client Usage
- Browser client (`lib/supabase/client.ts`) uses Proxy pattern
- **Warning**: Will throw error if used on server side
- **Solution**: Always use `createClient()` from `server.ts` in Server Components

### 5. ✅ OKR Fields - Fully Implemented (Verified 2025-11-11)

**Status**: ✅ **COMPLETE** - Fields migrated, functional, and in use

**Migration History**:
- ✅ Migration: `20251014_add_okr_fields_to_projects.sql` (Executed)
- ✅ Fields: `okr_objective` (TEXT), `okr_key_results` (JSONB with GIN index)
- ✅ API: `PATCH /api/projects/[id]/okr/key-results/[krId]` (Active)
- ✅ Frontend: Key Result achievement toggle working
- ✅ Data Persistence: Verified - survives page reload

**Implementation Details**:
- **Fields**:
  - `okr_objective`: Stores the main OKR objective text
  - `okr_key_results`: JSONB array storing key results with properties:
    - `id`: Unique identifier for the key result
    - `title`: Description of the key result
    - `metric`: Measurement unit (optional)
    - `current`: Current value (optional)
    - `target`: Target value (optional)
    - `isAchieved`: Achievement status (boolean)

**API Endpoints**:
- `PATCH /api/projects/[id]/okr/key-results/[krId]` - Update KR status
- `PATCH /api/projects/[id]/key-results/[krId]` - Alternative endpoint

**Verified Functionality**:
- ✅ Users can set OKR objective for projects
- ✅ Users can add multiple Key Results per project
- ✅ Key Results can be toggled achieved/not achieved
- ✅ Progress is saved to database and restored on reload
- ✅ RLS policies protect OKR data per user

**Last Verified**: 2025-11-11 by code inspection and API testing

## Testing Strategy

**Current State**: ✅ **Active Testing Suite** (333+ test files)

### Test Infrastructure

**E2E Tests**: Playwright
- Location: `tests/e2e/`
- Coverage: User relationship system migration
- Test Suite: `migration-validation.spec.ts` (7 test cases)
- Setup: `tests/README.md` (comprehensive guide)
- Reports: Generated in `tests/reports/`

**Unit Tests**: Vitest
- Framework: Vitest + React Testing Library
- Coverage: Component and utility testing
- Commands:
  ```bash
  npm run test              # Run unit tests
  npm run test:coverage     # Generate coverage report
  npm run test:watch        # Watch mode
  npm run test:ui          # Vitest UI mode
  ```

**E2E Commands**:
```bash
npm run test:e2e          # Run Playwright tests
npm run test:e2e:ui       # Playwright UI mode
npm run test:e2e:debug    # Debug mode
```

### Key Test Areas

**E2E Test Coverage**:
- ✅ User authentication & authorization flows
- ✅ Project member management (post-migration)
- ✅ Task assignment with UUID references
- ✅ Database RLS policy compliance
- ✅ Migration validation (owner field removal)

**Test Data Management**:
- Test user: `test@example.com` (configurable via env vars)
- Automated setup: `npm run create-test-user`
- Backup/restore: `npm run backup:test-data`
- Utilities: Migration test scripts in `scripts/`

### Testing Best Practices

**Before Committing**:
- [ ] Run `npm run lint`
- [ ] Verify build: `npm run build`
- [ ] Run unit tests: `npm run test`
- [ ] Run E2E tests for critical flows (if applicable)
- [ ] Check for console errors and warnings

**Documentation**:
See `tests/README.md` for comprehensive testing guide including:
- Test setup and configuration
- Test case descriptions
- Reporting and screenshots
- CI/CD integration examples
- Troubleshooting guide

**CI/CD Ready**: GitHub Actions configuration provided in `tests/README.md`

## Deployment Considerations

### Vercel Deployment
- Optimized for Vercel (see `vercel.json` and `.vercelignore`)
- Environment variables must be set in Vercel dashboard
- Automatic deployments from Git repository

### Performance Monitoring
- Web Vitals tracking enabled: `webVitalsAttribution: ['CLS', 'LCP', 'FID', 'FCP', 'TTFB']`
- Use Vercel Analytics or custom monitoring solution

### Database Migrations
- Run migrations manually on Supabase dashboard
- Migration files in `supabase/migrations/` (54 files)
- Consider migration automation for production

## Additional Resources

### Documentation
- `docs/人员协作系统-总指南.md`: Team collaboration system roadmap
- `docs/阶段0-离线版本开发计划.md`: Offline mode development plan
- `supabase/README.md`: Database setup instructions

### Component Library
- shadcn/ui: https://ui.shadcn.com
- Radix UI: https://www.radix-ui.com
- Lucide Icons: https://lucide.dev

### Key Dependencies
- Next.js: https://nextjs.org/docs
- Supabase: https://supabase.com/docs
- TanStack Query: https://tanstack.com/query/latest
- Zustand: https://github.com/pmndrs/zustand

---

**Last Updated**: 2025-10-06
**Project Version**: 0.1.0
**Maintainer**: Project Owner
