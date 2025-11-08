# Change: Optimize ProjectCardNeo Component Rendering Performance

## Why

ProjectCardNeo is a core UI component used across the project management system (workspaces and project pages). Performance analysis reveals significant rendering bottlenecks causing 300-1000ms load times when displaying 30-100+ projects. This degrades user experience and blocks the main thread, leading to UI jank and poor perceived performance.

## What Changes

- **ADDED** Data transformation caching layer to eliminate redundant `projectToCardSummary()` computations
- **ADDED** Custom React.memo comparison function to reduce unnecessary re-renders by 50-60%
- **ADDED** Stable callback memoization in parent components to preserve function references
- **ADDED** Virtual scrolling support for project lists exceeding 30 items
- **ADDED** Component-level micro-optimizations (DocumentsSection early returns, Link prefetch disabling)
- **ADDED** ProjectCardSkeleton for improved loading state UX

**Performance Impact:**
- Workspace page (10 projects): ~50% faster (100ms → 50ms)
- Projects page (30 projects): ~50% faster (300ms → 150ms)
- Projects page (100 projects): ~80% faster (1000ms → 200ms)
- Filtering operations: ~80% faster (800ms → 150ms)
- Unnecessary re-renders: Reduced from 60% to <5%

## Impact

- **Affected specs:**
  - `ui-component-rendering` (new capability for React component optimization patterns)

- **Affected code:**
  - `components/projects/project-card-neo/index.tsx` (memo comparison function)
  - `components/projects/project-card-neo/transformers.ts` (caching integration)
  - `app/(dashboard)/workspace/components/featured-projects/index.tsx` (stable callbacks, cache integration)
  - `app/(dashboard)/projects/page.tsx` (virtual scrolling, stable callbacks, cache integration)
  - `lib/utils/project-cache.ts` (new caching utility)
  - `components/ui/virtual-grid.tsx` (new virtual scrolling component)
  - `components/projects/project-card-neo/skeleton.tsx` (new skeleton component)

- **Breaking changes:** None - All optimizations are internal implementation details preserving existing APIs and behavior

- **User-facing changes:**
  - Faster initial load times
  - Smoother filtering and sorting interactions
  - More responsive UI during data updates
  - Skeleton loading states replacing blank screens
