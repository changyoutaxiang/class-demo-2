# Gantt Chart Enhancement - Design Document

## Architecture Overview

### Current State Analysis

**Current Implementation** (`ProjectGanttChart.tsx`):
- Simple list view of tasks on a horizontal timeline
- No interactivity (view-only)
- No dependency visualization
- Manual date calculation
- Fixed row height
- No zoom control

**Pain Points**:
1. Users cannot adjust task dates by dragging (must edit task dialog)
2. No visibility into task dependencies
3. Difficult to understand project critical path
4. Not scalable for large projects (no virtualization)
5. Limited export capabilities

### Proposed Architecture

#### 1. Component Hierarchy

```
ProjectGanttChart (Container)
├── GanttHeader (Time scale + controls)
│   ├── ZoomControls (day/week/month toggle)
│   └── TodayIndicator
├── GanttTimeline (Static time scale)
│   └── TimeTicks (calculated based on zoom level)
├── GanttTaskList (Virtualized task rows)
│   ├── TaskRow
│   │   ├── TaskLabel (task name, dates)
│   │   └── TaskBar (draggable)
│   │       ├── ProgressBar
│   │       ├── DependencyArrows
│   │       └── MilestoneMarker
│   └── SubtaskRow (collapsible, indented)
└── GanttFooter (Export, Legend)
```

#### 2. Data Flow

```
Database (Supabase)
    ↓
Tasks Query (useQuery)
    ↓
Data Adapter (gantt-adapter.ts)
    ↓
Normalized Gantt Data
    ↓
Local State (Zustand store)
    ↓
Component Rendering
    ↓
User Interaction (drag, zoom)
    ↓
Optimistic Update
    ↓
Database Sync (PATCH /api/tasks)
    ↓
On success: Keep data
On failure: Rollback to previous state
```

## Technical Decisions

### 1. Drag & Drop Library Selection

**Option A: Native HTML5 Drag and Drop**
- ✅ Built into browser, no dependencies
- ❌ Limited customization
- ❌ Poor mobile support
- ❌ Complex visual feedback

**Option B: @dnd-kit (CHOSEN)**
- ✅ Excellent TypeScript support
- ✅ Built-in accessibility
- ✅ Mobile-friendly
- ✅ Extensible and customizable
- ✅ Already in project dependencies
- ❌ Additional bundle size (~50KB)

**Decision**: Use `@dnd-kit/core` with custom sensors for mouse and touch.

### 2. Virtualization Strategy

**Option A: No Virtualization**
- Simple implementation
- ❌ Performance issues with 50+ tasks
- ❌ Memory usage grows linearly

**Option B: React Virtualized**
- Full-featured virtualization library
- ❌ Large bundle size (~200KB)
- ❌ Complex API

**Option C: React Window (CHOSEN)**
- Lightweight (~5KB)
- Good TypeScript support
- Sufficient for simple lists
- ✅ Minimal bundle impact
- ❌ Limited features (but sufficient for our use case)

**Decision**: Use `react-window` with `FixedSizeList` for task rows.

### 3. Dependency Rendering Approach

**Option A: SVG Overlay**
- Precise control over arrow paths
- Scalable and responsive
- ✅ Clean separation from DOM
- ❌ Requires SVG positioning calculation

**Option B: CSS with Pseudo-elements**
- Simple to implement
- ❌ Limited styling options
- ❌ Difficult to position accurately

**Option C: SVG Lines with Arrow Markers (CHOSEN)**
- Scalable and crisp at any zoom
- Easy to style and animate
- Arrow markers for clarity
- Can add tooltips and events

**Decision**: Use SVG overlay with absolute positioning over the task timeline.

### 4. Zoom Level Implementation

**Approach**:
```typescript
enum ZoomLevel {
  DAY = 'day',    // 1 day = 40px
  WEEK = 'week',  // 1 week = 30px
  MONTH = 'month' // 1 month = 25px
}
```

- Base scale: 40px per day (adjustable)
- Task bar height scales with zoom (6px → 12px → 18px)
- Time tick density adjusts automatically
- Label format changes based on zoom

### 5. Critical Path Algorithm

**Implementation** (PERT method):

```typescript
interface TaskMetrics {
  earliestStart: Date
  earliestFinish: Date
  latestStart: Date
  latestFinish: Date
  slack: number  // difference between latest and earliest start
}

function calculateCriticalPath(tasks: GanttTask[]): {
  tasks: Array<GanttTask & TaskMetrics>
  isCritical: boolean[]
}
```

**Steps**:
1. Topological sort to establish order
2. Forward pass: calculate earliest start/finish
3. Backward pass: calculate latest start/finish
4. Identify tasks with slack = 0 as critical

**Performance**: O(V + E) where V = tasks, E = dependencies

### 6. Export Implementation

**PNG Export**:
```typescript
// Use html2canvas to capture DOM
const canvas = await html2canvas(ganttElement, {
  scale: 2, // High DPI
  backgroundColor: '#1e293b'
})

canvas.toBlob((blob) => {
  // Download as PNG
})
```

**PDF Export**:
```typescript
// Use jsPDF to create PDF
const pdf = new jsPDF({
  orientation: 'landscape',
  unit: 'px',
  format: 'a4'
})

// Add image to PDF
pdf.addImage(canvas, 'PNG', 0, 0, width, height)

// Download PDF
```

## State Management

### Local Component State (useState/useReducer)
- Task row heights
- Expanded/collapsed subtasks
- Zoom level
- Export options

### Global State (Zustand)
- User preferences (default zoom level, visible columns)
- Drag state (isDragging, preview dates)
- Error state (sync failures)

### Server State (TanStack Query)
- Task data (cached)
- Task dependencies
- Subtask data

## Performance Optimizations

### 1. Memoization Strategy

```typescript
// Time scale calculation - memoized by zoom level
const timeScale = useMemo(() => {
  return generateTimeScale(timeRange, zoomLevel)
}, [timeRange.start, timeRange.end, zoomLevel])

// Task bar positioning - memoized by task and time range
const taskBarStyle = useMemo(() => {
  return calculateTaskBarPosition(task, timeRange)
}, [task.startDate, task.endDate, timeRange])
```

### 2. Debounced Updates

```typescript
// Debounce drag updates to prevent excessive re-renders
const debouncedUpdate = useMemo(
  () => debounce((updates) => {
    updateTasks(updates)
  }, 500),
  []
)
```

### 3. Virtual Scrolling

```typescript
<FixedSizeList
  height={400}
  itemCount={tasks.length}
  itemSize={getRowHeight()}
  overscanCount={5}
>
  {TaskRow}
</FixedSizeList>
```

### 4. Lazy Loading

```typescript
// Lazy load dependency calculations
const { data: dependencies } = useQuery({
  queryKey: ['dependencies', projectId],
  enabled: showDependencies,
  staleTime: 5 * 60 * 1000 // 5 minutes
})
```

## Accessibility Considerations

### 1. Keyboard Navigation
- Tab through task bars
- Arrow keys to navigate between tasks
- Enter to open task edit dialog
- Space to expand/collapse subtasks

### 2. Screen Reader Support
```typescript
<TaskBar
  role="button"
  aria-label={`Task: ${task.name}, due ${formatDate(task.endDate)}`}
  aria-describedby={`task-${task.id}-description`}
>
```

### 3. Visual Accessibility
- High contrast mode support
- Color + pattern differentiation (not color alone)
- Minimum 44px touch targets
- Focus indicators visible (2px outline)

## Error Handling

### 1. Data Fetching Errors
```typescript
if (error) {
  return (
    <ErrorState
      title="Failed to load tasks"
      message={error.message}
      onRetry={refetch}
    />
  )
}
```

### 2. Drag Validation Errors
```typescript
// Validate dates during drag
if (newStartDate < projectStartDate) {
  showToast('Cannot drag before project start date')
  revertToOriginalPosition()
}
```

### 3. Sync Errors
```typescript
try {
  await updateTaskDates(taskId, newDates)
} catch (error) {
  showToast('Failed to update task', { variant: 'error' })
  rollbackOptimisticUpdate()
  refetch()
}
```

## Testing Strategy

### Unit Tests
- Data adapter functions
- Critical path algorithm
- Date calculations
- Zoom level calculations

### Integration Tests
- Drag and drop interactions
- Database sync
- Virtualization behavior
- Export functionality

### E2E Tests
- Complete user workflows
- Cross-browser compatibility
- Mobile responsiveness
- Performance benchmarks

## Risks & Mitigations

### Risk 1: Performance with Large Projects
**Mitigation**: Implement virtualization, memoization, and lazy loading

### Risk 2: Complex Dependency Calculations
**Mitigation**: Thorough algorithm testing, edge case handling, visual debugging tools

### Risk 3: Mobile Drag Interactions
**Mitigation**: Use @dnd-kit touch sensors, extensive mobile testing

### Risk 4: Browser Compatibility
**Mitigation**: Progressive enhancement, polyfills, thorough testing matrix

## Alternative Approaches Considered

### 1. Using Existing Gantt Libraries
**Evaluation**:
- `gantt-elastic` - Outdated, poor TypeScript support
- `dhtmlx-gantt` - Commercial license required
- `Frappe Gantt` - Limited customization
- Custom solution (CHOSEN) - Full control, TypeScript native, no external dependencies

### 2. Canvas vs DOM Rendering
**Canvas**:
- ❌ Difficult to make interactive
- ❌ Accessibility challenges
- ❌ No native DOM features

**DOM (CHOSEN)**:
- ✅ Native interactivity
- ✅ Built-in accessibility
- ✅ Easy to style and theme
- ✅ Better developer experience

## Success Metrics

### Functional Metrics
- User can drag tasks to change dates: 100% success rate
- Dependency visualization accuracy: 100%
- Critical path calculation: Correct in all test cases
- Export quality: High DPI, correct layout

### Performance Metrics
- Initial render: <100ms (50 tasks)
- Drag latency: <16ms (60fps)
- Memory usage: <50MB (500 tasks)
- Bundle size increase: <200KB (including dependencies)

### User Experience Metrics
- Task completion rate: Measure via user testing
- Error rate: <1% of interactions
- Mobile usability: Pass all touch tests
- Accessibility: WCAG 2.1 AA compliant

---

**Review Status**: Draft
**Last Updated**: 2025-11-06
**Authors**: Project Team