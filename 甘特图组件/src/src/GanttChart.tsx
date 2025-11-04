import React, { useEffect, useState, useRef } from 'react';
import { format, addDays, differenceInDays, isWithinInterval, isToday, startOfDay, isSameDay } from 'date-fns';
import { ChevronRight, ChevronDown, Plus, Minus, Calendar } from 'lucide-react';
type Task = {
  id: string;
  name: string;
  startDate: Date;
  endDate: Date;
  progress: number;
  dependencies?: string[];
  color?: string;
  collapsed?: boolean;
  subtasks?: Task[];
};
type GanttChartProps = {
  tasks: Task[];
  startDate?: Date;
  endDate?: Date;
  onTaskUpdate?: (task: Task) => void;
  'data-id'?: string;
};
export const GanttChart = ({
  tasks,
  startDate: propStartDate,
  endDate: propEndDate,
  onTaskUpdate,
  'data-id': dataId
}: GanttChartProps) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(1);
  const [draggingTask, setDraggingTask] = useState<string | null>(null);
  const [dragType, setDragType] = useState<'move' | 'resize-start' | 'resize-end' | null>(null);
  const [dragStartX, setDragStartX] = useState(0);
  const [draggedDays, setDraggedDays] = useState(0);
  const [expandedTasks, setExpandedTasks] = useState<Record<string, boolean>>({});
  // Calculate the date range for the chart
  const calculateDateRange = () => {
    if (propStartDate && propEndDate) {
      return {
        startDate: propStartDate,
        endDate: propEndDate
      };
    }
    let minDate = new Date();
    let maxDate = new Date();
    const findDateBoundaries = (taskList: Task[]) => {
      taskList.forEach(task => {
        if (task.startDate < minDate) minDate = task.startDate;
        if (task.endDate > maxDate) maxDate = task.endDate;
        if (task.subtasks) {
          findDateBoundaries(task.subtasks);
        }
      });
    };
    findDateBoundaries(tasks);
    // Add some padding
    minDate = addDays(minDate, -3);
    maxDate = addDays(maxDate, 3);
    return {
      startDate: minDate,
      endDate: maxDate
    };
  };
  const {
    startDate,
    endDate
  } = calculateDateRange();
  const totalDays = differenceInDays(endDate, startDate) + 1;
  // Generate dates for the timeline
  const generateDates = () => {
    const dates = [];
    for (let i = 0; i < totalDays; i++) {
      dates.push(addDays(startDate, i));
    }
    return dates;
  };
  const dates = generateDates();
  // Handle task toggling (expand/collapse)
  const toggleTask = (taskId: string) => {
    setExpandedTasks(prev => ({
      ...prev,
      [taskId]: !prev[taskId]
    }));
  };
  // Flatten tasks for rendering
  const flattenTasks = (taskList: Task[], level = 0, visible = true): {
    task: Task;
    level: number;
    visible: boolean;
  }[] => {
    return taskList.reduce((acc, task) => {
      const isExpanded = expandedTasks[task.id] !== false;
      const taskVisible = visible;
      acc.push({
        task,
        level,
        visible: taskVisible
      });
      if (task.subtasks && task.subtasks.length > 0 && isExpanded) {
        acc.push(...flattenTasks(task.subtasks, level + 1, taskVisible));
      }
      return acc;
    }, [] as {
      task: Task;
      level: number;
      visible: boolean;
    }[]);
  };
  const flattenedTasks = flattenTasks(tasks);
  // Handle drag start
  const handleDragStart = (e: React.MouseEvent, taskId: string, type: 'move' | 'resize-start' | 'resize-end') => {
    e.stopPropagation();
    setDraggingTask(taskId);
    setDragType(type);
    setDragStartX(e.clientX);
    setDraggedDays(0);
  };
  // Handle drag move
  const handleDragMove = (e: MouseEvent) => {
    if (!draggingTask || !dragType) return;
    const deltaX = e.clientX - dragStartX;
    const daysChange = Math.round(deltaX / (40 * zoom));
    if (daysChange !== draggedDays) {
      setDraggedDays(daysChange);
    }
  };
  // Handle drag end
  const handleDragEnd = () => {
    if (!draggingTask || !dragType || draggedDays === 0) {
      setDraggingTask(null);
      setDragType(null);
      setDraggedDays(0);
      return;
    }
    // Find and update the task
    const findAndUpdateTask = (taskList: Task[]): Task | null => {
      for (const task of taskList) {
        if (task.id === draggingTask) {
          let updatedTask = {
            ...task
          };
          if (dragType === 'move') {
            updatedTask.startDate = addDays(task.startDate, draggedDays);
            updatedTask.endDate = addDays(task.endDate, draggedDays);
          } else if (dragType === 'resize-start') {
            const newStartDate = addDays(task.startDate, draggedDays);
            if (newStartDate <= task.endDate) {
              updatedTask.startDate = newStartDate;
            }
          } else if (dragType === 'resize-end') {
            const newEndDate = addDays(task.endDate, draggedDays);
            if (newEndDate >= task.startDate) {
              updatedTask.endDate = newEndDate;
            }
          }
          return updatedTask;
        }
        if (task.subtasks) {
          const found = findAndUpdateTask(task.subtasks);
          if (found) return found;
        }
      }
      return null;
    };
    const updatedTask = findAndUpdateTask(tasks);
    if (updatedTask && onTaskUpdate) {
      onTaskUpdate(updatedTask);
    }
    setDraggingTask(null);
    setDragType(null);
    setDraggedDays(0);
  };
  // Add and remove event listeners
  useEffect(() => {
    if (draggingTask) {
      document.addEventListener('mousemove', handleDragMove);
      document.addEventListener('mouseup', handleDragEnd);
      return () => {
        document.removeEventListener('mousemove', handleDragMove);
        document.removeEventListener('mouseup', handleDragEnd);
      };
    }
  }, [draggingTask, dragType, dragStartX, draggedDays]);
  // Handle zoom in/out
  const handleZoomIn = () => {
    setZoom(prev => Math.min(prev + 0.2, 2));
  };
  const handleZoomOut = () => {
    setZoom(prev => Math.max(prev - 0.2, 0.5));
  };
  // Get task display position (considering drag preview)
  const getTaskPosition = (task: Task) => {
    let displayStartDate = task.startDate;
    let displayEndDate = task.endDate;
    if (draggingTask === task.id && draggedDays !== 0) {
      if (dragType === 'move') {
        displayStartDate = addDays(task.startDate, draggedDays);
        displayEndDate = addDays(task.endDate, draggedDays);
      } else if (dragType === 'resize-start') {
        const newStartDate = addDays(task.startDate, draggedDays);
        if (newStartDate <= task.endDate) {
          displayStartDate = newStartDate;
        }
      } else if (dragType === 'resize-end') {
        const newEndDate = addDays(task.endDate, draggedDays);
        if (newEndDate >= task.startDate) {
          displayEndDate = newEndDate;
        }
      }
    }
    const taskStartDay = differenceInDays(displayStartDate, startDate);
    const taskDuration = differenceInDays(displayEndDate, displayStartDate) + 1;
    const left = `${taskStartDay * 40 * zoom}px`;
    const width = `${taskDuration * 40 * zoom}px`;
    return {
      left,
      width,
      displayStartDate,
      displayEndDate
    };
  };
  // Render task bar
  const renderTaskBar = (task: Task, level: number) => {
    const {
      left,
      width
    } = getTaskPosition(task);
    const isCurrentlyDragging = draggingTask === task.id;
    const taskColor = task.color || '#3b82f6';
    return <div className={`relative h-6 rounded cursor-move group ${isCurrentlyDragging ? 'opacity-70' : ''}`} style={{
      left,
      width
    }} onMouseDown={e => handleDragStart(e, task.id, 'move')}>
        <div className="absolute inset-0 rounded shadow-sm group-hover:shadow-md transition-shadow" style={{
        backgroundColor: taskColor
      }}>
          {/* Progress bar */}
          <div className="h-full rounded opacity-70" style={{
          width: `${task.progress}%`,
          backgroundColor: 'rgba(255, 255, 255, 0.3)'
        }} />
          {/* Task name */}
          <div className="absolute inset-0 px-2 text-xs font-medium text-white truncate flex items-center pointer-events-none">
            {task.name}
          </div>
          {/* Drag handles */}
          <div className="absolute left-0 top-0 bottom-0 w-2 cursor-ew-resize opacity-0 group-hover:opacity-100 bg-white bg-opacity-30 hover:bg-opacity-50" onMouseDown={e => {
          e.stopPropagation();
          handleDragStart(e, task.id, 'resize-start');
        }} />
          <div className="absolute right-0 top-0 bottom-0 w-2 cursor-ew-resize opacity-0 group-hover:opacity-100 bg-white bg-opacity-30 hover:bg-opacity-50" onMouseDown={e => {
          e.stopPropagation();
          handleDragStart(e, task.id, 'resize-end');
        }} />
        </div>
      </div>;
  };
  // Render dependency lines
  const renderDependencyLines = () => {
    // This would be a complex SVG drawing function for dependencies
    return null; // Simplified for this example
  };
  return <div className="border rounded-lg shadow-sm bg-white w-full overflow-hidden" data-id={dataId}>
      <div className="flex items-center justify-between p-4 border-b">
        <h3 className="text-lg font-medium">项目甘特图</h3>
        <div className="flex items-center space-x-2">
          <button className="p-2 rounded hover:bg-gray-100 transition-colors" onClick={handleZoomOut} title="缩小">
            <Minus size={16} />
          </button>
          <span className="text-xs text-gray-500 min-w-12 text-center">
            {Math.round(zoom * 100)}%
          </span>
          <button className="p-2 rounded hover:bg-gray-100 transition-colors" onClick={handleZoomIn} title="放大">
            <Plus size={16} />
          </button>
          <div className="text-sm text-gray-500 ml-4">
            <Calendar size={16} className="inline mr-1" />
            {format(startDate, 'yyyy/MM/dd')} - {format(endDate, 'yyyy/MM/dd')}
          </div>
        </div>
      </div>
      <div className="flex">
        {/* Task list */}
        <div className="w-64 min-w-64 border-r">
          <div className="p-3 font-medium text-sm border-b bg-gray-50">
            任务名称
          </div>
          <div className="overflow-y-auto">
            {flattenedTasks.map(({
            task,
            level,
            visible
          }) => <div key={task.id} className={`flex items-center p-3 border-b hover:bg-gray-50 ${!visible ? 'hidden' : ''}`}>
                <div style={{
              paddingLeft: `${level * 20}px`
            }} className="flex items-center w-full">
                  {task.subtasks && task.subtasks.length > 0 ? <button className="mr-1 p-1 rounded hover:bg-gray-200 transition-colors" onClick={() => toggleTask(task.id)}>
                      {expandedTasks[task.id] !== false ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                    </button> : <span className="w-6" />}
                  <span className="text-sm truncate">{task.name}</span>
                </div>
              </div>)}
          </div>
        </div>
        {/* Timeline */}
        <div className="flex-1 overflow-auto" ref={containerRef}>
          {/* Timeline header */}
          <div className="sticky top-0 z-10 bg-gray-50">
            <div className="flex border-b">
              {dates.map((date, index) => <div key={index} className={`text-center border-r text-xs p-1 flex-shrink-0 ${isToday(date) ? 'bg-blue-50 font-medium' : ''}`} style={{
              width: `${40 * zoom}px`
            }}>
                  {format(date, 'MM/dd')}
                </div>)}
            </div>
          </div>
          {/* Timeline grid and tasks */}
          <div className="relative">
            {/* Grid */}
            <div className="absolute inset-0 pointer-events-none">
              {dates.map((date, index) => <div key={index} className={`absolute top-0 bottom-0 border-r ${isToday(date) ? 'border-blue-300' : 'border-gray-200'} ${format(date, 'E') === 'Sat' || format(date, 'E') === 'Sun' ? 'bg-gray-50' : ''}`} style={{
              left: `${index * 40 * zoom}px`,
              width: `${40 * zoom}px`
            }} />)}
            </div>
            {/* Today line */}
            {dates.findIndex(date => isToday(date)) >= 0 && <div className="absolute top-0 bottom-0 w-0.5 bg-red-500 z-10 pointer-events-none" style={{
            left: `${dates.findIndex(date => isToday(date)) * 40 * zoom + 40 * zoom / 2}px`
          }} />}
            {/* Tasks */}
            {flattenedTasks.map(({
            task,
            level,
            visible
          }, index) => <div key={task.id} className={`relative h-10 border-b flex items-center ${!visible ? 'hidden' : ''}`}>
                {renderTaskBar(task, level)}
              </div>)}
            {/* Dependency lines */}
            {renderDependencyLines()}
          </div>
        </div>
      </div>
    </div>;
};