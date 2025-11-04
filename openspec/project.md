# Project Context

## Purpose
个人项目管理系统 - A comprehensive project management system with AI-powered features. Provides users with intelligent project tracking, task management, Kanban boards, knowledge base (notebooks), budget management, and AI assistant capabilities. Built for individual productivity and team collaboration with advanced AI-driven insights.

## Tech Stack
- **Frontend**: Next.js 15.5.3 (App Router), React 18, TypeScript 5
- **UI Components**: Radix UI + shadcn/ui (New York style), Tailwind CSS 4
- **State Management**: Zustand (global state), TanStack Query (server state), Immer (immutability)
- **Backend**: Supabase (PostgreSQL + Auth + Storage + RLS)
- **AI Integration**: OpenRouter API (DeepSeek Chat v3.1 primary, Claude Sonnet 4 backup)
- **Additional Tools**: Monaco Editor, react-markdown, Gantt charts, drag-and-drop (@dnd-kit)

## Project Conventions

### Code Style
- **TypeScript**: Strict mode enabled, full type safety
- **Component Naming**: PascalCase for components (e.g., `ProjectCard.tsx`)
- **Import Aliases**: Use `@/` prefix for absolute imports (configured in tsconfig.json)
- **Path Structure**: Avoid relative imports like `../../..`
- **Component Organization**: Group related components in subdirectories under `components/`
- **File Naming**: Descriptive names like `KanbanCard.tsx` not generic `Card.tsx`

### Architecture Patterns
- **Three-tier State Architecture**:
  1. Server State (TanStack Query): All Supabase data with automatic caching
  2. Global Client State (Zustand): UI state and cross-component communication
  3. Local Component State (useState/useReducer): Form inputs and temporary data

- **Authentication Multi-layer Security**:
  - Middleware: JWT token validation, session management
  - Supabase RLS: Row-level security on all tables
  - Service role key: Used only in server-side API routes

- **API Route Pattern**:
  - All routes in `app/api/` directory (58 endpoints)
  - Consistent error handling with try-catch blocks
  - Proper HTTP status codes and user-friendly error messages

- **Component Categories**:
  - `ui/`: Atomic components from shadcn/ui
  - `layout/`: Layout components (sidebar, header)
  - `[feature]/`: Feature-specific components
  - `common/`: Shared components across features

### Testing Strategy
- **Current State**: No automated tests yet (0 test files)
- **Recommended**: Vitest + Testing Library for unit/integration, Playwright for E2E
- **Priority Testing Areas**:
  1. API Routes (all 58 endpoints)
  2. AI Integration (mock OpenRouter API)
  3. Database Operations (RLS policies, cascading deletes)
  4. Critical User Flows (login, project creation, task management)
  5. Complex Components (Kanban, Gantt, Monaco Editor)

### Git Workflow
- **Commit Convention**: Clear, imperative messages describing the change
- **Branch Strategy**: Feature branches from main
- **File Management**: No secrets in git (`.env.local` in `.gitignore`)
- **Documentation**: Keep CLAUDE.md updated with project changes

## Domain Context
- **Data Hierarchy**: `project_groups` → `projects` → `tasks` → `subtasks`
- **Task States**: planning, todo, in_progress, done, blocked, pending
- **Key Features**:
  - AI-powered project generation from natural language
  - Multi-turn AI conversations with context
  - Rich Markdown notebook system with version control
  - Budget tracking and time management
  - File management with Supabase Storage
  - Drag-and-drop Kanban boards
  - Gantt chart visualization
  - AI assistant with floating bubble (draggable, multi-mode)

## Important Constraints
- **TypeScript Build**: `ignoreBuildErrors: true` in next.config.ts (legacy code migration in progress)
- **@dnd-kit Bundle**: NOT in `optimizePackageImports` due to compatibility issues
- **Monaco Editor**: Requires custom webpack config for WASM files
- **Supabase Client**: Browser client uses Proxy pattern, throws error if used on server
- **OKR Fields**: Production database missing `okr_objective` and `okr_key_results` fields - requires migration
- **Performance Budget**: Max asset size 2MB, LCP target <2s

## External Dependencies
- **Supabase**: Primary backend (PostgreSQL, Auth, Storage, RLS)
  - Project ID: zdgszsstnijidrcmnoqj
  - 54 migration files in `supabase/migrations/`
  - Storage bucket: `project-files` for file management

- **OpenRouter AI**: AI model access
  - Primary: `deepseek/deepseek-chat-v3.1` (fast, cost-effective)
  - Backup: `anthropic/claude-sonnet-4` (high quality)
  - 15+ AI-related API endpoints

- **UI Libraries**:
  - shadcn/ui component library
  - Radix UI primitives
  - Lucide React icons

## Database Schema
- **Core Tables**: project_groups, projects, tasks, subtasks, notebooks, project_budgets, time_entries
- **AI Tables**: ai_conversations, ai_feature_configs
- **Security**: Every table has `created_by UUID` linking to `auth.users`
- **Pattern**: Cascading deletes, soft delete via `archived` status
