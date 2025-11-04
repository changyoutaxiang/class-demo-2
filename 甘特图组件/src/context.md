## Overview
A reusable Gantt chart component that renders hierarchical tasks on a timeline with drag-to-move/resize capabilities, expand/collapse of subtasks, and adjustable zoom. Use it to visualize project plans, track progress, and interactively adjust task dates within a single, cohesive view.

## Available Imports
**Components:**
- `GanttChart` - (named export) Reusable Gantt chart that renders tasks on a timeline with drag-to-move/resize, expand/collapse, and zoom features.

**Types:**
- None exported

**Hooks/Utils:**
- None exported

IMPORT SYNTAX BASED ON EXPORT TYPE:
- Named exports: import { GanttChart } from './GanttChart'

## Component Props & Types
The GanttChart component accepts the following props. The structure below reflects the actual prop shapes used by the component.

```typescript
interface Task {
  id: string
  name: string
  startDate: Date
  endDate: Date
  progress: number
  dependencies?: string[]
  color?: string
  collapsed?: boolean
  subtasks?: Task[]
}

interface GanttChartProps {
  tasks: Task[]
  startDate?: Date
  endDate?: Date
  onTaskUpdate?: (task: Task) => void
  'data-id'?: string
}
```

- Task
  - id: string (required) Unique identifier for the task
  - name: string (required) Display name of the task
  - startDate: Date (required) Start date of the task
  - endDate: Date (required) End date of the task
  - progress: number (required) Completion percentage (0-100)
  - dependencies?: string[] (optional) IDs of dependent tasks
  - color?: string (optional) Hex or CSS color for the task bar
  - collapsed?: boolean (optional) Whether subtasks are collapsed by default
  - subtasks?: Task[] (optional) Nested subtasks

- GanttChartProps
  - tasks: Task[] (required) The hierarchical list of tasks to render
  - startDate?: Date (optional) Explicit chart start date; if omitted, the component derives a range from tasks
  - endDate?: Date (optional) Explicit chart end date; if omitted, the component derives a range from tasks
  - onTaskUpdate?: (task: Task) => void (optional) Callback fired when a task is updated via drag/resize
  - 'data-id'?: string (optional) Custom data-id attribute placed on the root container

- Notes
  - There is no default export. Use the named export GanttChart.
  - The component’s props shapes are defined inline within the source and are not re-exported as separate types.

## Import Patterns
- Single named export
import { GanttChart } from './GanttChart'

- Combined imports (if other named exports existed in this module)
import { GanttChart } from './GanttChart'
import type { SomeOtherType } from './GanttChart'

- Default export variants are not applicable here (no default export)

## Usage Requirements
- No special React context providers are required.
- The component manages its own internal layout and interactions (drag, resize, expand/collapse, zoom) without external state beyond the provided props.
- If you want to react to user-driven changes, supply onTaskUpdate: (task) => void to handle updates (e.g., persisting changes or syncing with external state).
- The component accepts a data-id prop to attach a data attribute to the root container for testing or automation purposes.
- There is no public className prop; styling is determined by internal Tailwind classes and inline styles used by the component.

## How It Works
- Renders a two-column layout: a task list on the left and a horizontal timeline on the right.
- Users can drag a task to move it along the timeline or drag the start/end handles to resize the task duration.
- Tasks with subtasks can be expanded or collapsed using the disclosure chevrons.
- A zoom control allows increasing or decreasing the timeline scale, effectively changing the width of each timeline day.
- The timeline header shows dates; a red indicator marks the current day. Task progress is visualized as a translucent overlay on each task bar.
- When a task is updated via drag/resize, onTaskUpdate is invoked with the updated task object.

## Layout & Appearance
- The component renders a bordered, rounded white card with a left task list and a right timeline.
- The left column has a fixed width (roughly 256px) listing task names with indentation representing nesting levels.
- The right timeline is scrollable horizontally and vertically; each day is rendered as a vertical column with a width that scales with the current zoom level.
- Dates are shown in the header with a compact daily grid; the current day is highlighted.
- Colors can be customized per task via the color prop; the component uses inline styles for the task bars.

## Styling & Theming
- The component relies on internal classNames (Tailwind-based) for layout and visuals.
- There is no public className prop to customize styling from outside; to adjust appearance, you would modify the component’s styling directly or wrap/override with global CSS.
- Per-task color customization is supported through the color prop on each Task.

## Code Examples

### Example 1: Basic Usage
```typescript
// Show the absolute minimum required to use the component
import { GanttChart } from './GanttChart'

function App() {
  const today = new Date()
  const tasks = [
    {
      id: 't1',
      name: 'Initial planning',
      startDate: today,
      endDate: new Date(today.getTime() + 1000 * 60 * 60 * 24 * 3),
      progress: 20,
    },
  ]

  return (
    <div className="p-4">
      <GanttChart tasks={tasks} />
    </div>
  )
}
```

### Example 2: Common Use Case
```typescript
import { GanttChart } from './GanttChart'

function App() {
  const today = new Date()
  const tasks = [
    {
      id: 't1',
      name: 'Planning',
      startDate: today,
      endDate: new Date(today.getTime() + 4 * 24 * 3600 * 1000),
      progress: 40,
      color: '#4f46e5',
      subtasks: [
        {
          id: 't1-1',
          name: 'Requirements',
          startDate: today,
          endDate: new Date(today.getTime() + 2 * 24 * 3600 * 1000),
          progress: 100,
          color: '#8b5cf6',
        },
        {
          id: 't1-2',
          name: 'Scope Definition',
          startDate: new Date(today.getTime() + 2 * 24 * 3600 * 1000),
          endDate: new Date(today.getTime() + 3 * 24 * 3600 * 1000),
          progress: 50,
          color: '#8b5cf6',
        },
      ],
    },
  ]

  return (
    <div className="p-4">
      <GanttChart tasks={tasks} />
    </div>
  )
}
```

### Example 3: With Task Updates
```typescript
import { GanttChart } from './GanttChart'

function App() {
  const today = new Date()
  const initialTasks = [
    {
      id: 't1',
      name: 'Design',
      startDate: today,
      endDate: new Date(today.getTime() + 4 * 24 * 3600 * 1000),
      progress: 50,
    },
  ]

  const handleTaskUpdate = (updatedTask: any) => {
    console.log('Updated task:', updatedTask)
  }

  return (
    <div className="p-4">
      <GanttChart tasks={initialTasks} onTaskUpdate={handleTaskUpdate} data-id="gantt-1" />
    </div>
  )
}
```

### Example 4: Nested Tasks
```typescript
import { GanttChart } from './GanttChart'

function App() {
  const today = new Date()
  const tasks = [
    {
      id: 'p1',
      name: 'Platform Upgrade',
      startDate: today,
      endDate: new Date(today.getTime() + 7 * 24 * 3600 * 1000),
      progress: 30,
      subtasks: [
        {
          id: 'p1-1',
          name: 'Backend Migration',
          startDate: today,
          endDate: new Date(today.getTime() + 3 * 24 * 3600 * 1000),
          progress: 60,
        },
        {
          id: 'p1-2',
          name: 'Frontend Integration',
          startDate: new Date(today.getTime() + 2 * 24 * 3600 * 1000),
          endDate: new Date(today.getTime() + 6 * 24 * 3600 * 1000),
          progress: 20,
        },
      ],
    },
  ]

  return (
    <div className="p-4">
      <GanttChart tasks={tasks} />
    </div>
  )
}
```