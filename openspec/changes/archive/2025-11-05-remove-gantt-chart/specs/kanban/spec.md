## REMOVED Requirements

### Requirement: Gantt Chart Components
**Reason**: Current gantt chart implementation has limited functionality, high performance overhead, and low user adoption. It needs to be removed for future refactoring.

**Migration**: Components will be completely removed. If new gantt functionality is needed, it will be re-implemented as an independent module.

#### Scenario: Delete gantt chart related files
- **WHEN** the removal change is executed
- **THEN** the following files are deleted:
  - `components/kanban/GanttChart.tsx`
  - `components/kanban/GanttChartTask.tsx`
  - `app/(dashboard)/kanban/components/GanttPlaceholder.tsx`
  - `lib/adapters/gantt-adapter.ts`

#### Scenario: Remove type definitions
- **WHEN** cleaning up type definitions
- **THEN** `GanttTask` type and related types are removed from `types/index.ts`

#### Scenario: Remove page references
- **WHEN** updating the kanban page
- **THEN** gantt-related code is removed from `app/(dashboard)/kanban/page.tsx`, including:
  - GanttPlaceholder component import
  - GanttPlaceholder component usage
  - Related comments

#### Scenario: Clean up export files
- **WHEN** updating component exports
- **THEN** GanttPlaceholder export is removed from `app/(dashboard)/kanban/components/index.ts`

#### Scenario: Verify deletion results
- **WHEN** deletion is complete
- **THEN** the kanban page only displays:
  - Project information card
  - OKR card
  - Sticky notes area
  - Task kanban board (KanbanBoard)
  - Team members card
  - AI assistant card
- **AND** no gantt chart elements are displayed
- **AND** no TypeScript compilation errors
- **AND** no runtime errors
