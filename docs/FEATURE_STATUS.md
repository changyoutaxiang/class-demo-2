# Feature Status Dashboard

## Legend
- 🟢 Stable: Production-ready, fully tested
- 🟡 Beta: Working but may have edge cases
- 🟠 Experimental: In development, use with caution
- 🔴 Deprecated: Planned removal, migrate away

---

## Core Features

### Project Management ✅
- **Project CRUD**: 🟢 Stable
- **Project Groups**: 🟢 Stable
- **OKR Support**: 🟢 Stable (added 2025-10-14)
- **Project Members**: 🟢 Stable (migrated 2025-10-21)

### Task Management ✅
- **Task CRUD**: 🟢 Stable
- **Task Status**: 🟢 Stable (6 states)
- **Task Assignment**: 🟢 Stable (UUID-based)
- **Subtasks**: 🟢 Stable

### Kanban Board ✅
- **Drag & Drop**: 🟢 Stable
- **Column Management**: 🟢 Stable
- **Task Cards**: 🟢 Stable

### Notebooks ✅
- **Markdown Editor**: 🟢 Stable (2 editor options)
- **Version Control**: 🟢 Stable
- **Templates**: 🟢 Stable
- **Tiptap Editor**: 🟡 Beta (flag: NOTEBOOK_TIPTAP_ENABLED)

### AI Features 🟡
- **Global AI Assistant**: 🟢 Stable
- **Project Generation**: 🟢 Stable
- **Progress Analysis**: 🟢 Stable
- **Chat & Q&A**: 🟢 Stable
- **Knowledge Sync**: 🟡 Beta
- **Smart Recommendations**: 🟡 Beta

### Budget Tracking ✅
- **Budget CRUD**: 🟢 Stable
- **Expense Tracking**: 🟢 Stable
- **Alerts**: 🟢 Stable

### File Management 🟡
- **File Upload**: 🟢 Stable
- **Storage Integration**: 🟢 Stable (Supabase)
- **File Versions**: 🟠 Experimental (TODO in storage-client.ts)

---

## Architecture & Migrations

### ✅ Completed Migrations

**1. Owner Field Migration (2025-10-21)**
- Migrated from TEXT `owner` to UUID references
- Removed deprecated `owner` fields from projects/tasks/subtasks
- **Migration**: `20251021_drop_deprecated_owner_fields.sql`
- **New Schema**:
  - **Projects**: Ownership via `project_members` table (UUID FK to `users`)
  - **Tasks**: Assignment via `assigned_to` field (UUID FK to `users`)
  - **Subtasks**: Assignment via `assigned_to` field (UUID FK to `users`)
- **Benefits**:
  - ✅ True foreign key constraints (referential integrity)
  - ✅ Multi-member projects supported
  - ✅ Consistent UUID references throughout schema
  - ✅ RLS policies work correctly with `auth.users` table

**2. OKR Implementation (2025-10-14)**
- Added OKR fields to support Objectives and Key Results
- **Migration**: `20251014_add_okr_fields_to_projects.sql`
- **Fields**:
  - `okr_objective` (TEXT): Main OKR objective text
  - `okr_key_results` (JSONB): Array of key results with metrics
- **Features**:
  - Set OKR objectives for projects
  - Add multiple Key Results per project
  - Track KR achievement status
  - Data persistence verified
- **API**: `PATCH /api/projects/[id]/okr/key-results/[krId]`

**3. AI Configuration System (2025-09-27)**
- Dynamic feature toggles per user
- A/B testing support
- Usage analytics
- **Migration**: `20250927_ai_config_system.sql`

**4. Performance Optimization Phase 1-2 (2025-10-06)**
- Intelligent code splitting (30+ chunks → 5-7 major chunks)
- Bundle optimization via `optimizePackageImports`
- Lazy loading for Monaco Editor and Markdown preview
- LCP improved: 6.20s → <2s
- CLS improved: 0.29 → 0

### 🔄 In Progress

**5. Performance Optimization Phase 3 (Target: 2025-11)**
- Further reduce bundle size
- Optimize heavy components (Kanban, Gantt)
- Implement virtual scrolling for long lists
- Status: Ongoing

**6. Team Collaboration Enhancements (Phase 4)**
- Real-time collaboration features
- Advanced permission system
- Workload balancing
- Status: Planned, some foundations in place

### 📋 Planned

**7. Offline Mode** (Phase 0)
- See `docs/阶段0-离线版本开发计划.md`
- Background sync
- Local storage fallback
- Status: Design phase

**8. Advanced Analytics Dashboard**
- Custom reporting
- Advanced filtering
- Data export (PDF, Excel)
- Status: Requirements gathering

---

## Feature Flags & Configuration

See **CLAUDE.md** "Optional Feature Flags" section for detailed configuration:

### AI & Embeddings
- `USE_HIGH_PERFORMANCE_EMBEDDINGS` (default: false)
- `EMBEDDING_MODEL` (default: text-embedding-v4)
- `EMBEDDING_DIMENSIONS` (default: 1024)

### Editor Features
- `NOTEBOOK_TIPTAP_ENABLED` (default: false) - Beta
- `NEXT_PUBLIC_ENABLE_TIPTAP_EDITOR` (default: true)

### UI Components
- `NEXT_PUBLIC_USE_PROJECT_CARD_NEO` (default: true)

---

## Deprecated Features

### 🔴 Removed

**`/ai/assistant` Page**
- Replaced by Global AI Assistant (悬浮球 + 统一侧边栏)
- Removed: 2025-10-06
- Migration: Use unified AI assistant components

**`owner` Fields (TEXT)**
- Replaced by UUID foreign keys (`owner_id`)
- Removed: 2025-10-21
- Migration: See `20251021_drop_deprecated_owner_fields.sql`

**Legacy Task Status: `planning`**
- Replaced by clearer status workflow
- Removed: 2025-10-30
- Migration: See `20251030_remove_planning_task_status.sql`

---

## Test Coverage

### Current Status

**E2E Tests**: Playwright
- Location: `tests/e2e/`
- Focus: User relationship system migration
- **Suite**: `migration-validation.spec.ts` (7 test cases)
- Coverage: Authentication, project members, task assignment, RLS policies

**Unit Tests**: Vitest
- **333+ test files** across codebase
- Framework: Vitest + React Testing Library
- Commands:
  - `npm run test`                  # Run unit tests
  - `npm run test:coverage`         # Coverage report
  - `npm run test:e2e`              # E2E tests

**Test Data Management**:
- Test user: `test@example.com` (configurable via env)
- Setup: `npm run create-test-user`
- Backup/restore: `npm run backup:test-data`

### Coverage Goals

| Module | Unit Tests | E2E Tests | Target |
|--------|------------|-----------|--------|
| Auth | ✅ Good | ✅ Good | 90%+ |
| Projects | ✅ Good | ⚠️ Partial | 85%+ |
| Tasks | ✅ Good | ⚠️ Partial | 85%+ |
| Kanban | ⚠️ Partial | ⚠️ Partial | 80%+ |
| Notebooks | ✅ Good | ❌ None | 75%+ |
| AI Features | ⚠️ Partial | ❌ None | 70%+ |

---

## CI/CD & Deployment

### Vercel Deployment ✅
- **Status**: Production-ready
- **Features**:
  - Automatic deployments from Git
  - Optimized Next.js config (see `vercel.json`)
  - Web Vitals tracking enabled
  - Deploy Hooks configured (see `scripts/README.md`)

### GitHub Actions 🟡
- **Status**: Configured but not enforced
- **E2E Tests**: Ready for CI/CD integration
- See `tests/README.md` for configuration examples

### Database Deployments ✅
- **Migrations**: 54 migration files managed
- **Process**: Manual via Supabase dashboard
- **Safety**: Migration scripts include validation and rollback checks

---

## Performance Metrics

### Current Performance (2025-11)

| Metric | Value | Target | Status |
|--------|-------|--------|--------|
| LCP (Largest Contentful Paint) | <2s | <2s | ✅ Met |
| CLS (Cumulative Layout Shift) | 0 | 0 | ✅ Met |
| Bundle Size (Entrypoint) | 2.87MB | <3MB | ✅ Met |
| Skipped Chunks | 5-7 | 3-5 | 🟡 Good |
| First Load JS | ~779KB | <1MB | ✅ Met |

### Bundle Optimization Wins

**Before Optimization** (Early 2025):
- 30+ chunks
- LCP: 6.20s
- CLS: 0.29
- Entrypoint: ~5MB

**After Optimization** (2025-10):
- 5-7 major chunks
- LCP: <2s (70% improvement)
- CLS: 0 (100% improvement)
- Entrypoint: 2.87MB (43% reduction)

### Code Splitting Strategy

See **CLAUDE.md** for detailed webpack configuration:

```typescript
splitChunks: {
  framework: 'framework',      // React, Next.js
  ui: 'ui-components',         // Radix UI, shadcn/ui
  editor: 'editor',            // Monaco Editor
  libs: 'libs',                // date-fns, zustand
  dndkit: 'dndkit',           // @dnd-kit/*
  vendor: 'vendor',           // Other node_modules
  common: 'common'            // Shared code
}
```

---

## Last Updated

- **Document Created**: 2025-11-11
- **Last Review**: 2025-11-11
- **Next Review**: 2025-12-01
- **Maintainer**: Claude Code

## References

- **CLAUDE.md**: Main development documentation
- **AGENTS.md**: AI assistant instructions (OpenSpec)
- **tests/README.md**: Testing guide and E2E setup
- **scripts/README.md**: Deployment and scripts documentation
- **supabase/migrations/**: All database migration files
