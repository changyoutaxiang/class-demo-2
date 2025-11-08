## Context

### Performance Bottleneck Analysis

ProjectCardNeo is a rich, interactive component displaying project metadata, progress, OKRs, tasks, risks, and document links. Initial analysis identified four critical performance issues:

1. **Data Transformation Cost**: `projectToCardSummary()` performs expensive computations (date calculations, budget processing, task filtering) every render, even when underlying data hasn't changed
2. **Memoization Ineffectiveness**: Default React.memo shallow comparison breaks down with 11 callback props that change on every render
3. **Deep Component Tree**: 6-level nesting with ~70-100 React nodes per card creates reconciliation overhead
4. **Unbounded Rendering**: All cards render regardless of visibility, causing O(n) performance degradation

### Current Scale
- Workspace: ≤10 projects (manageable)
- Projects page: 30-100+ projects (problematic)
- Filtering operations: 100% re-render rate
- First Contentful Paint: 300-1000ms depending on count

### Stakeholders
- **End Users**: Experience slow page loads and UI jank
- **Developers**: Need maintainable performance optimizations
- **Product**: Requires zero functional regressions

## Goals / Non-Goals

### Goals
- Reduce initial render time by 50-80% across all project counts
- Eliminate unnecessary re-renders (reduce from 60% to <5%)
- Improve perceived performance with skeleton loading states
- Maintain 100% functional parity with existing behavior
- Zero breaking changes to component APIs
- Server-side rendering compatibility

### Non-Goals
- **Not** changing ProjectCardNeo design or user-facing features
- **Not** rewriting component in a different framework
- **Not** implementing server-side data caching (focus on client-side)
- **Not** optimizing backend query performance (separate concern)
- **Not** changing data model or database schema
- **Not** adding new animation or visual effects

## Decisions

### Decision 1: In-Memory Data Caching
**Chosen**: Implement Map-based caching with 5s TTL for `projectToCardSummary()` results

**Rationale**:
- Cost of transformation is high (5-10ms per project)
- Data changes infrequently relative to render frequency
- Cache invalidation is straightforward (on project updates)
- Memory overhead is minimal (~5MB for 100 cached summaries)
- 5s TTL balances performance and data freshness

**Alternatives Considered**:
- **React Query caching**: Would cache at network layer, but our bottleneck is transformation, not fetching
- **Memoized selectors (reselect)**: Good for Redux, but we're transforming props, not global state
- **No caching**: Would leave 80% performance gain on the table

**Trade-offs**:
- **Pro**: 50-80% reduction in CPU time
- **Con**: Slight memory increase, potential for stale data (mitigated by TTL and explicit invalidation)
- **Mitigation**: Cache cleared on all update operations

### Decision 2: Custom React.memo Comparison
**Chosen**: Write custom comparator focusing on critical data fields, not callback references

**Rationale**:
- Project data structure is complex but comparison can be optimized
- Callback functions are made stable via parent memoization
- Deep equality on data fields + stable callbacks = minimal re-renders
- Default shallow comparison fails with inline arrow function props

**Implementation Strategy**:
```typescript
(prev, next) => {
  // Compare critical data fields (deep)
  if (prev.data.id !== next.data.id) return false;
  if (prev.data.progress.taskProgress !== next.data.progress.taskProgress) return false;
  // ... other fields

  // Callbacks assumed stable via parent memoization
  return true;
}
```

**Alternatives Considered**:
- **React.PureComponent**: Same issues as default memo
- **useMemo at parent**: Would cache entire card, but prevents Virtual DOM diffing optimizations
- **Immutable data + reference equality**: Would require larger refactoring

**Trade-offs**:
- **Pro**: 50-60% reduction in unnecessary renders
- **Con**: Added comparison overhead (~0.1ms per check, negligible)
- **Mitigation**: Comparator is simple and focused on identifiable fields

### Decision 3: Parent-Level Callback Stability
**Chosen**: Use `useCallback` and `useRef` cache in parent components, not in ProjectCardNeo

**Rationale**:
- ProjectCardNeo receives 11 callbacks, making internal memoization complex
- Parents have better context for dependency arrays
- Single source of truth for callback generation
- Easier to test and reason about

**Pattern**:
```typescript
// Parent component
const stableCallbacks = useRef(new Map());
const getCallbacks = (project) => {
  if (!stableCallbacks.current.has(project.id)) {
    stableCallbacks.current.set(project.id, {
      onEdit: () => { /* stable reference */ },
      // ... other callbacks
    });
  }
  return stableCallbacks.current.get(project.id);
};
```

**Alternatives Considered**:
- **Callback memoization in ProjectCardNeo**: Would require passing project ID and router as props, breaking encapsulation
- **useMemo with dependency arrays in parent**: More idiomatic but more verbose
- **No stabilization**: Would defeat memoization efforts

**Trade-offs**:
- **Pro**: Clean separation, efficient memory usage
- **Con**: Parent components more complex
- **Mitigation**: Parents are already managing state, callbacks are natural extension

### Decision 4: Virtual Scrolling with Row-Based Strategy
**Chosen**: Use `@tanstack/react-virtual` with row-based virtualization for horizontal grid

**Rationale**:
- Projects page uses 3-column grid layout
- Row-based virtualization easier to implement than cell-based
- Only render ~6 rows (18 cards) vs 100 cards = 80% reduction
- TanStack Virtual is battle-tested with 100k+ weekly downloads
- Built-in overscan and smooth scrolling

**Implementation**:
```typescript
const virtualizer = useVirtualizer({
  count: Math.ceil(items.length / columns),
  estimateSize: () => ESTIMATED_CARD_HEIGHT,
  overscan: 5,
});
```

**Alternatives Considered**:
- **react-window**: Lighter but less flexible, harder to customize
- **react-virtualized**: Heavier, older, larger bundle
- **IntersectionObserver**: Manual implementation, more complex
- **No virtualization**: Accept O(n) performance degradation

**Trade-offs**:
- **Pro**: Massive performance gain at scale (80% for 100 projects)
- **Con**: Added dependency (+5KB gzip), slight complexity increase
- **Mitigation**: Only activate for >30 projects, fallback to simple grid

### Decision 5: Conditional Virtualization (30 Project Threshold)
**Chosen**: Use simple grid for ≤30 projects, virtual scrolling for >30

**Rationale**:
- Virtualization adds overhead (calculations, DOM measurements)
- For small datasets (≤30), simple grid is faster
- Avoid premature optimization on manageable scales
- Seamless transition reduces complexity risk

**Implementation**:
```typescript
const shouldVirtualize = projects.length > 30;
return shouldVirtualize ? <VirtualGrid /> : <SimpleGrid />;
```

**Alternatives Considered**:
- **Always virtualize**: Would add 5KB overhead to every projects view
- **Never virtualize**: Would keep performance issues at scale
- **User toggle**: Too complex, users shouldn't care

**Trade-offs**:
- **Pro**: Optimal performance at all scales
- **Con**: Two code paths to maintain
- **Mitigation**: Shared renderItem logic, minimal duplication

### Decision 6: Component-Level Micro-Optimizations
**Chosen**: Implement early returns, prefetch disabling, and icon lazy loading

**Rationale**:
- DocumentsSection renders 4 Links even when no documents present
- Next.js Link prefetching adds network overhead for rarely-clicked links
- Dynamic imports for icons reduce initial bundle
- Each optimization small but cumulative impact measurable

**Specifics**:
```typescript
// Early return optimization
if (!documents.length) return null;

// Prefetch optimization
<Link prefetch={false} />

// Icon lazy loading
const EditIcon = dynamic(() => import('lucide-react').then(m => m.Edit));
```

**Alternatives Considered**:
- **Skip optimizations**: Individually small, but combined save ~7-10ms per card
- **Implement in micro-task library**: Over-engineering for this scope
- **No icon lazy loading**: Icons are small but every KB counts

**Trade-offs**:
- **Pro**: 5-10% additional improvement, better UX
- **Con**: More dynamic imports, slightly complex import structure
- **Mitigation**: Clear comments explaining why

### Decision 7: Skeleton Loading State (Perceived Performance)
**Chosen**: Create dedicated skeleton component matching card dimensions

**Rationale**:
- Perceived performance matters as much as actual performance
- Skeleton prevents layout shift (reduces CLS)
- Users see progress vs blank screen
- Follows modern UX best practices (YouTube, LinkedIn, etc.)

**Implementation**:
- Height: 320px (matches average card)
- Color: Same gradient base (reduces visual jump)
- Animated: Subtle pulse (indicates loading)

**Alternatives Considered**:
- **Spinner**: Worse perceived performance
- **Blank screen**: Layout shift, poor UX
- **Delayed rendering**: Would delay interactivity

**Trade-offs**:
- **Pro**: Better perceived performance, reduced CLS
- **Con**: Additional component to maintain
- **Mitigation**: Skeleton is simple, unlikely to change

## Risks / Trade-offs

### Risk 1: Cache Staleness
**Description**: Users may see outdated project data if cache isn't invalidated properly

**Likelihood**: Medium (if developer forgets to clear cache)
**Impact**: High (shows wrong data to user)

**Mitigation**:
- Explicit cache clearing in all update handlers (featured toggle, archive, delete, KR update)
- TTL of 5s provides automatic fallback
- Monitoring in development mode shows cache hits/misses
- Cache keys include `updated_at` timestamp for automatic invalidation on server updates

**Rollback**: Can disable caching by commenting out one line in both parent components

### Risk 2: Virtual Scrolling Height Miscalculation
**Description**: If card heights vary significantly, scroll position may jump

**Likelihood**: Low (cards have consistent height)
**Impact**: Medium (janky scroll experience)

**Mitigation**:
- Estimate 320px based on measured average
- Use overscan of 5 rows (15 cards) to buffer
- Accept minor jump trade-off for 80% performance gain
- Design has limited variability (max 350px, min 280px tested)

**Rollback**: Can increase threshold to 50 or disable virtualization entirely

### Risk 3: Over-Memoization (Stale Closure Bugs)
**Description**: Stable callbacks might capture stale state if dependencies incorrect

**Likelihood**: Low (simple dependencies: project.id + router)
**Impact**: High (bugs hard to debug)

**Mitigation**:
- Extensive testing of all interactive elements
- React DevTools Profiler validation
- Review dependency arrays carefully
- E2E tests for critical paths (toggle featured, edit project)

**Rollback**: Revert to inline callbacks if issues found (accepts performance cost)

### Risk 4: Memory Leak in Callback Cache
**Description**: Map in useRef could grow unbounded if projects frequently change

**Likelihood**: Very Low (Map cleared on refresh, limited project churn)
**Impact**: Low (slow memory growth, affects long sessions)

**Mitigation**:
- Only caches callbacks (lightweight objects)
- Cleared on page refresh
- Limited to visible projects (100 max)
- Projects don't change IDs

**Rollback**: Can switch to useCallback without cache if profiling shows issue

### Risk 5: SSR Hydration Mismatch
**Description**: Virtual scrolling or caching may cause server/client render mismatch

**Likelihood**: Low (both components marked 'use client')
**Impact**: Medium (hydration errors, poor UX)

**Mitigation**:
- Both parent components are client components
- Virtual scrolling only runs client-side
- Cache empty during SSR, populated after hydration
- Skeleton states ensure consistent initial render

**Rollback**: Can disable virtualization on SSR, enable after mount

### Risk 6: Breaking Existing Functionality
**Description**: Complex changes might inadvertently break features

**Likelihood**: Low (extensive testing plan)
**Impact**: High (user-facing bugs)

**Mitigation**:
- 100% functional regression test checklist (in tasks.md)
- Incremental rollout (staging → production)
- Feature flag capability (can disable optimizations)
- Snapshot tests for component output

**Rollback**: Git revert or feature flag disable

## Migration Plan

### Phase 1: Implementation (Week 1)
1. **Data caching layer** - No user impact, purely internal
2. **Callback stabilization** - No user impact, internal refactoring
3. **Cache invalidation** - Verify data consistency across operations
4. **Internal testing** - Performance metrics collection

**Validation**: All existing tests pass, no console errors, metrics show improvement

### Phase 2: Component Optimization (Week 2)
1. **Memo comparison function** - Deploy behind feature flag initially
2. **Virtual scrolling** - Conditionally enabled (30+ projects), can toggle off
3. **Performance validation** - Staging environment with production data
4. **User acceptance testing** - Internal team testing

**Validation**: Feature flags allow instant rollback, UAT confirms functionality

### Phase 3: Polish & Release (Week 3)
1. **Micro-optimizations** - Low risk, high confidence changes
2. **Skeleton loading states** - UX improvement, no functional change
3. **Documentation** - Update docs, inline comments
4. **Production deployment** - Gradual rollout (10% → 50% → 100%)

**Validation**: Monitoring dashboards, error tracking, performance budgets

### Rollback Strategy

**Immediate**:
- Feature flags: `ENABLE_CARD_MEMO`, `ENABLE_VIRTUAL_SCROLL`
- Toggle off and redeploy (5 minutes)

**Short-term**:
- Git revert: `git revert commit-hash`
- Redeploy previous version

**Long-term**:
- If issues discovered post-deployment, create hotfix removing optimizations
- Root cause analysis and targeted fix

### Data Migration
**None required** - This is a pure frontend optimization with no data model changes.

## Open Questions

1. **Q: Should we implement a more sophisticated caching strategy (LRU, time-based eviction)?**
   - Current: Simple Map with MAX_CACHE_SIZE (100 entries)
   - Consideration: Only beneficial if users regularly view >100 different projects in single session
   - Decision: Start simple, measure cache hit rate, optimize if needed

2. **Q: Should we add performance monitoring in production?**
   - Web Vitals already configured
   - Consider: Custom metrics for cache hit rate, re-render rate
   - Decision: Add after deployment if staging metrics look promising

3. **Q: Should we virtualize other list components?**
   - This pattern applies to Kanban cards, task lists, notebook lists
   - Consideration: Additional implementation effort, different use cases
   - Decision: Measure performance impact here first, then decide on others

4. **Q: Should we implement progressive loading (load more button)?**
   - Virtual scrolling handles large datasets well
   - Consideration: Progressive loading simpler but less smooth UX
   - Decision: Virtual scrolling is superior UX, keep current approach

5. **Q: How will this affect low-end devices?**
   - Optimizations particularly benefit low-end devices (less CPU work)
   - Consideration: Virtual scrolling may have minor scroll jank on very old devices
   - Decision: Accept trade-off, 80% performance gain outweighs minor scroll artifacts
