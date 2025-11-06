# Spec: Kanban Gantt Chart Enhancement

## ADDED Requirements

### 1. Interactive Task Dragging

#### 1.1 Drag & Drop Task Time Adjustment

**Requirement**: Users can drag task bars horizontally to adjust task start and end dates.

**Details**:
- Task bar must be draggable horizontally only (vertical drag disabled)
- Drag gesture constrained to project timeline boundaries
- Visual feedback during drag (opacity change, shadow, preview dates)
- Real-time date calculation and display
- Snap to day/week/month grid based on current zoom level
- Support both mouse and touch input

**Scenarios**:
```
Scenario: Drag task to extend duration
Given task A with dates 2025-01-01 to 2025-01-05
When user drags the right edge of task A to 2025-01-07
Then task A updates to 2025-01-01 to 2025-01-07
And the drag preview shows "New: Jan 01 - Jan 07"
And the duration increases from 5 to 7 days

Scenario: Drag task to move start date
Given task B with dates 2025-01-10 to 2025-01-15
When user drags the task bar left by 2 days
Then task B updates to 2025-01-08 to 2025-01-13
And the timeline scrollbar adjusts if needed
And all dependent tasks remain unchanged

Scenario: Prevent drag beyond project boundaries
Given project start date 2025-01-01 and task C dated 2025-01-05 to 2025-01-10
When user attempts to drag task C to start 2024-12-20
Then the task is constrained to 2025-01-05 minimum
And a tooltip shows "Cannot move before project start"
```

#### 1.2 Optimistic UI Updates

**Requirement**: Task date changes must update the UI immediately and sync to database asynchronously.

**Details**:
- Use TanStack Query mutation with `optimisticUpdates: true`
- Show loading state during database sync
- On success: Commit optimistic update
- On failure: Rollback to original state and show error toast
- Maintain visual consistency between optimistic and server states

**Scenarios**:
```
Scenario: Successful date update
Given task D has been dragged to new dates
When database update completes successfully
Then the optimistic update becomes permanent
And the task bar stays in new position
And no error message is shown

Scenario: Failed database update
Given task E has been dragged and optimistic update applied
When database returns 500 error
Then the task rolls back to original dates
And an error toast shows "Failed to update task dates"
And the task bar animates back to original position
```

#### 1.3 Drag Constraints & Validation

**Requirement**: All drag operations must be validated to prevent invalid date ranges.

**Details**:
- Minimum duration: 1 day
- Cannot overlap with locked/milestone tasks (if applicable)
- Cannot exceed project end date (if project has end date)
- Cannot start before project start date (if project has start date)
- Visual indicators for constraint violations
- Prevent drop on validation failure

**Scenarios**:
```
Scenario: Validate minimum duration
Given task F has 3-day duration
When user attempts to make it 0.5 day
Then the drag is constrained to minimum 1 day
And task F maintains 1-day duration

Scenario: Cannot overlap milestone
Given task G and milestone M at 2025-01-15
When user drags task G to 2025-01-14 to 2025-01-16
Then task G cannot overlap milestone M
And task G is constrained to end at 2025-01-14
```

### 2. Time Scale Zoom Control

#### 2.1 Zoom Level Control

**Requirement**: Users can switch between day, week, and month views to see different levels of detail.

**Details**:
- Three zoom levels: DAY, WEEK, MONTH
- Toggle buttons in header (+/- or 1x, 2x, 4x)
- Smooth transition between zoom levels
- Maintain task position and state during zoom change
- Remember zoom level in user preferences

**Scenarios**:
```
Scenario: Zoom from day to week
Given current view shows day-level time ticks
When user clicks "Week" button
Then the time scale changes to show weeks
And task bars adjust to week granularity
And time tick labels change from "01/15" to "W2"

Scenario: Zoom out for project overview
Given project spans 6 months with 20 tasks
When user switches to month view
Then all 20 tasks fit on screen
And each task shows month-level precision
And user can see entire project at once

Scenario: Zoom in for detailed planning
Given user needs to adjust task by day
When user switches to day view
Then time ticks show each day
And user can drag tasks with day precision
```

#### 2.2 Time Tick Generation

**Requirement**: Time scale must automatically generate appropriate tick marks and labels for each zoom level.

**Details**:
- DAY view: Tick for each day, label "MM/DD"
- WEEK view: Tick for each Monday, label "W##"
- MONTH view: Tick for first of each month, label "YYYY-MM"
- Automatic padding (2-3 days/weeks before/after)
- Today indicator line at correct position
- Vertical grid lines for visual alignment

**Scenarios**:
```
Scenario: Generate day-level ticks
Given project from 2025-01-01 to 2025-01-31
When DAY view is active
Then 31 daily ticks are generated
And labels show "01/01", "01/02", ..., "01/31"
And grid lines align with each task bar

Scenario: Generate week-level ticks
Given project from 2025-01-01 to 2025-03-31
When WEEK view is active
Then ~13 weekly ticks are generated
And labels show "W1", "W2", ..., "W13"
And ticks align with Monday dates
```

### 3. Task Dependency Visualization

#### 3.1 Dependency Arrows

**Requirement**: Task dependencies must be visualized with directional arrows connecting related tasks.

**Details**:
- Arrow from successor to predecessor (or vice versa based on preference)
- Curved or straight lines (prefers curved for clarity)
- Arrowhead at end of line
- Different styles for different dependency types (finish-to-start, start-to-start, etc.)
- Color coding: green (on track), red (blocked), amber (at risk)
- Semi-transparent to not obstruct task bars

**Scenarios**:
```
Scenario: Simple finish-to-start dependency
Given task H depends on task G completion
When tasks are displayed
Then an arrow connects G to H
And arrow direction is from G to H
And arrow color is green (on track)

Scenario: Dependency with lag time
Given task J depends on task I with 2-day lag
When tasks are displayed
Then arrow shows from I to J
And label shows "Lag: 2 days"
```

#### 3.2 Dependency Status

**Requirement**: Dependencies must show their status and impact on task readiness.

**Details**:
- Green: Predecessor complete, task ready to start
- Red: Predecessor incomplete, task blocked
- Amber: Predecessor at risk of delay
- Tooltip on hover showing dependency details
- Status updates in real-time

**Scenarios**:
```
Scenario: Ready task
Given task K depends on task L
When task L is marked done
Then task K shows green ready status
And tooltips show "Ready to start"
And task K has green border accent

Scenario: Blocked task
Given task M depends on task N
When task N is not done and overdue
Then task M shows red blocked status
And tooltips show "Blocked by N (overdue)"
And task M has red border accent
```

### 4. Subtask Hierarchy

#### 4.1 Expandable Parent Tasks

**Requirement**: Parent tasks must support expand/collapse to show/hide subtasks.

**Details**:
- Expand/collapse toggle icon (▸ / ▾) in task label area
- Indentation for subtask rows (16px per level)
- Aggregated progress for collapsed parent task
- Smooth expand/collapse animation
- State persistence during zoom changes

**Scenarios**:
```
Scenario: Collapse parent with 3 subtasks
Given parent task P with subtasks P1, P2, P3 (progress 50%, 50%, 100%)
When user clicks collapse toggle
Then P1, P2, P3 are hidden
And parent P shows aggregated progress 67%
And toggle changes from ▾ to ▸

Scenario: Expand parent task
Given parent task Q is collapsed
When user clicks expand toggle
Then subtasks Q1, Q2 are shown
And each subtask is indented
And toggle changes from ▸ to ▾
```

#### 4.2 Subtask Progress Aggregation

**Requirement**: Parent task progress must reflect the average or weighted progress of all subtasks.

**Details**:
- Calculate average subtask progress
- Display as single progress bar on parent task bar
- Update in real-time when subtasks change
- Different visual style from regular task bars (striped or pattern)

**Scenarios**:
```
Scenario: Update aggregated progress
Given parent task R with subtasks (30%, 60%, 90%)
When parent is collapsed
Then progress bar shows 60% (average)
And tooltip shows "Subtasks: 30%, 60%, 90%"

Scenario: Subtask completion updates parent
Given parent task S with 4 subtasks at 25% each
When one subtask changes to 100%
Then parent progress updates to 43.75%
And progress bar reflects new percentage
```

### 5. Critical Path Analysis

#### 5.1 Critical Path Calculation

**Requirement**: System must automatically calculate and highlight the critical path through the project.

**Details**:
- Use PERT method (Forward Pass + Backward Pass)
- Identify tasks with zero slack time
- Highlight critical tasks (e.g., orange color)
- Display total project duration
- Show critical path as overlay

**Scenarios**:
```
Scenario: Identify critical tasks
Given 5 tasks with dependencies forming two paths
When critical path is calculated
Then tasks on longest path show as critical (orange)
And other tasks show normal color
And tooltip shows "Critical path task - 0 days slack"

Scenario: Calculate project duration
Given critical path length is 30 days
When project start is 2025-01-01
Then project end date is calculated as 2025-01-31
And total duration is displayed in header
```

#### 5.2 Slack Time Display

**Requirement**: Each task must show its slack time (flexibility) in the schedule.

**Details**:
- Calculate slack time (latest start - earliest start)
- Display as badge or tooltip on task bar
- Color code: red (critical, 0 slack), green (>5 days slack)
- Update automatically when dependencies change

**Scenarios**:
```
Scenario: Display slack on task
Given task T has 3 days slack
When task is rendered
Then badge shows "3d slack"
And badge color is green
And hovering shows "Can delay up to 3 days"

Scenario: Critical task slack
Given task U is on critical path (0 slack)
When task is rendered
Then badge shows "0d slack"
And badge color is red
And task is highlighted as critical
```

### 6. Milestone Support

#### 6.1 Milestone Visualization

**Requirement**: Milestone tasks must be visually distinct from regular tasks.

**Details**:
- Display as diamond shape (◆) instead of bar
- Size: 16x16 pixels
- Color coding by status (gray=not started, green=completed, red=overdue)
- Label showing milestone name
- Tooltip with date and status

**Scenarios**```
Scenario: Upcoming milestone
Given milestone "Beta Release" on 2025-02-15
When current date is before 2025-02-15
Then milestone shows as gray diamond
And label shows "Beta Release"
And tooltip shows "Feb 15, 2025 - Upcoming"

Scenario: Completed milestone
Given milestone "Alpha Complete" on 2025-01-10
When marked as completed
Then milestone shows as green diamond
And checkmark overlay is visible
And tooltip shows "Jan 10, 2025 - Completed"
```

### 7. Export Functionality

#### 7.1 PNG Export

**Requirement**: Users must be able to export the gantt chart as a high-quality PNG image.

**Details**:
- Trigger via "Export" button in header
- Capture entire gantt chart (all tasks visible)
- High DPI (2x scale) for crisp output
- Include legend, project title, and date range
- Automatic filename: `[ProjectName]_Gantt_[YYYY-MM-DD].png`

**Scenarios**```
Scenario: Export to PNG
Given gantt chart with 15 tasks
When user clicks "Export PNG"
Then PNG file downloads automatically
And filename is "MyProject_Gantt_2025-01-15.png"
And image includes all tasks and time scale
```

#### 7.2 PDF Export

**Requirement**: Users must be able to export the gantt chart as a PDF document.

**Details**:
- Landscape orientation for better visibility
- A4 or Letter size (user selectable)
- Include metadata (project name, date range, legend)
- High-resolution rendering
- Automatic filename: `[ProjectName]_Gantt_[YYYY-MM-DD].pdf`

**Scenarios**```
Scenario: Export to PDF
Given gantt chart spanning 3 months
When user selects "Export PDF"
Then PDF downloads with landscape orientation
And all tasks are visible on multiple pages if needed
And filename is "ProjectX_Gantt_2025-01-15.pdf"
```

### 8. Responsive Design

#### 8.1 Mobile Layout

**Requirement**: Gantt chart must be usable on mobile devices with touch input.

**Details**:
- Vertical stacking on screens < 768px
- Time scale above task list (not side-by-side)
- Touch-optimized drag gestures
- Minimum 44px touch targets
- Horizontal scroll for task timeline
- Zoom controls easily accessible

**Scenarios**```
Scenario: Mobile view
Given screen width is 375px
When gantt chart loads
Then layout switches to vertical mode
And time scale is above tasks
And drag gestures work with touch input
And all controls are reachable by thumb
```

#### 8.2 Virtualization

**Requirement**: Performance must be maintained for projects with 100+ tasks.

**Details**:
- Render only visible tasks (windowing)
- Fixed row height for efficiency
- Buffer rows for smooth scrolling
- Maintain scroll position during updates
- Initial render < 200ms for 200 tasks

**Scenarios**```
Scenario: Large project performance
Given project with 500 tasks
When gantt chart loads
Then only 20-30 tasks are rendered initially
And scrolling reveals remaining tasks smoothly
And total memory usage remains reasonable
```

## MODIFIED Requirements

### 1. Existing Task Display

**Modified Requirement**: Current task display must be enhanced to support new features while maintaining backward compatibility.

**Details**:
- Existing `ProjectGanttChartProps` interface extended with optional props
- Default behavior unchanged when new props not provided
- Existing task color coding preserved
- Timeline calculation enhanced for zoom levels

**Scenarios**```
Scenario: Backward compatibility
Given existing code uses ProjectGanttChart
When new version is deployed
Then existing usage continues to work
And no breaking changes in behavior
And optional features activated via new props
```

## REMOVED Requirements

### None

This specification only adds enhancements without removing existing functionality.

---

**Spec ID**: kanban-gantt-enhancement
**Version**: 1.0.0
**Status**: Draft
**Last Updated**: 2025-11-06