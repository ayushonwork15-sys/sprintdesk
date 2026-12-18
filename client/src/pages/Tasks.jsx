import { useState, useEffect, useCallback } from 'react';
import {
  Plus,
  Search,
  LayoutGrid,
  List,
  Clock,
  Calendar,
  Pencil,
  Trash2,
  ArrowRight,
  ArrowLeft,
  CheckSquare,
  MessageSquare,
  Download,
  UserCheck,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { taskService } from '../services/taskService';
import { projectService } from '../services/projectService';
import { useAuth } from '../context/AuthContext';
import PageHeader from '../components/common/PageHeader';
import Card from '../components/common/Card';
import Button from '../components/common/Button';
import Badge from '../components/common/Badge';
import Avatar from '../components/common/Avatar';
import EmptyState from '../components/common/EmptyState';
import ConfirmDialog from '../components/common/ConfirmDialog';
import DetailDrawer from '../components/common/DetailDrawer';
import { SectionLoader, ErrorBanner } from '../components/common/Loader';
import TaskFormModal from '../components/tasks/TaskFormModal';
import { formatDate } from '../utils/formatters';
import { downloadCsv } from '../utils/exportCsv';

const COLUMNS = [
  { id: 'To Do', label: 'To Do', dotColor: 'bg-slate-400', bg: 'bg-slate-50/80' },
  { id: 'In Progress', label: 'In Progress', dotColor: 'bg-[#1A73E8]', bg: 'bg-[#E8F0FE]/40' },
  { id: 'Done', label: 'Done', dotColor: 'bg-emerald-500', bg: 'bg-emerald-50/40' },
];

const STATUS_ORDER = ['To Do', 'In Progress', 'Done'];

export default function Tasks() {
  const { user } = useAuth();
  const [tasks, setTasks] = useState([]);
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [viewMode, setViewMode] = useState('kanban');
  const [search, setSearch] = useState('');
  const [projectFilter, setProjectFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [assignedToMe, setAssignedToMe] = useState(false);
  const [sort, setSort] = useState('dueDate_asc');

  const [modalOpen, setModalOpen] = useState(false);
  const [defaultModalStatus, setDefaultModalStatus] = useState('To Do');
  const [editingTask, setEditingTask] = useState(null);
  const [inspectingTask, setInspectingTask] = useState(null);
  const [deletingTask, setDeletingTask] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [updatingTaskId, setUpdatingTaskId] = useState(null);
  const [draggedTaskId, setDraggedTaskId] = useState(null);
  const [dragOverColumn, setDragOverColumn] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [tasksRes, projectsRes] = await Promise.all([
        taskService.getAll({
          search: search.trim() || undefined,
          project: projectFilter || undefined,
          priority: priorityFilter || undefined,
          status: statusFilter || undefined,
          overdue: overdueOnly ? 'true' : undefined,
          assignedTo: assignedToMe && user?._id ? user._id : undefined,
          sort,
        }),
        projectService.getAll({ limit: 100 }),
      ]);
      setTasks(tasksRes.data || []);
      setProjects(projectsRes.data || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [search, projectFilter, priorityFilter, statusFilter, overdueOnly, assignedToMe, user?._id, sort]);

  useEffect(() => {
    const timer = setTimeout(loadData, 160);
    const handleExportCsv = () => {
    if (!tasks.length) {
      toast.error('No tasks available to export.');
      return;
    }
    downloadCsv(
      `sprintdesk-tasks-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        { label: 'Title', key: 'title' },
        { label: 'Project', value: (t) => t.project?.name || '' },
        { label: 'Status', key: 'status' },
        { label: 'Priority', key: 'priority' },
        { label: 'Assigned To', value: (t) => t.assignedTo?.name || 'Unassigned' },
        { label: 'Due Date', value: (t) => (t.dueDate ? formatDate(t.dueDate) : '') },
        { label: 'Overdue', value: (t) => (t.isOverdue ? 'Yes' : 'No') },
      ],
      tasks
    );
    toast.success(`Exported ${tasks.length} tasks to CSV.`);
  };

  return () => clearTimeout(timer);
  }, [loadData]);

  const handleStatusTransition = async (task, nextStatus) => {
    if (task.status === nextStatus || updatingTaskId === task._id) return;
    setUpdatingTaskId(task._id);
    try {
      const updated = await taskService.updateStatus(task._id, nextStatus);
      setTasks((prev) => prev.map((t) => (t._id === task._id ? updated : t)));
      toast.success(`Moved "${task.title}" to ${nextStatus}`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setUpdatingTaskId(null);
    }
  };

  const handleDeleteTask = async () => {
    if (!deletingTask) return;
    setDeleteLoading(true);
    try {
      await taskService.remove(deletingTask._id);
      toast.success('Task deleted.');
      setDeletingTask(null);
      loadData();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setDeleteLoading(false);
    }
  };

  const handleDropOnColumn = (columnStatus) => {
    setDragOverColumn(null);
    if (!draggedTaskId) return;
    const task = tasks.find((t) => t._id === draggedTaskId);
    setDraggedTaskId(null);
    if (task && task.status !== columnStatus) {
      handleStatusTransition(task, columnStatus);
    }
  };

  const openCreateWithStatus = (status = 'To Do') => {
    setEditingTask(null);
    setDefaultModalStatus(status);
    setModalOpen(true);
  };

  const handleExportCsv = () => {
    if (!tasks.length) {
      toast.error('No tasks available to export.');
      return;
    }
    downloadCsv(
      `sprintdesk-tasks-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        { label: 'Title', key: 'title' },
        { label: 'Project', value: (t) => t.project?.name || '' },
        { label: 'Status', key: 'status' },
        { label: 'Priority', key: 'priority' },
        { label: 'Assigned To', value: (t) => t.assignedTo?.name || 'Unassigned' },
        { label: 'Due Date', value: (t) => (t.dueDate ? formatDate(t.dueDate) : '') },
        { label: 'Overdue', value: (t) => (t.isOverdue ? 'Yes' : 'No') },
      ],
      tasks
    );
    toast.success(`Exported ${tasks.length} tasks to CSV.`);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Tasks"
        subtitle="Track sprint deliverables across Kanban stages, assignees, priorities, and deadlines."
        actions={
          <div className="flex items-center gap-2.5">
            <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5">
              <button
                type="button"
                onClick={() => setViewMode('kanban')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors ${
                  viewMode === 'kanban'
                    ? 'bg-[#E8F0FE] text-[#1A73E8]'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                Board
              </button>
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors ${
                  viewMode === 'list'
                    ? 'bg-[#E8F0FE] text-[#1A73E8]'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <List className="w-3.5 h-3.5" />
                List
              </button>
            </div>
            <Button variant="outline" size="md" onClick={handleExportCsv} disabled={tasks.length === 0}>
              <Download className="w-4 h-4" />
              <span className="hidden sm:inline">Export CSV</span>
            </Button>
            <Button
              disabled={projects.length === 0}
              title={projects.length === 0 ? 'Create a project first to add tasks' : undefined}
              onClick={() => openCreateWithStatus('To Do')}
            >
              <Plus className="w-4 h-4" />
              New Task
            </Button>
          </div>
        }
      />

      {/* Quick Filter Pills */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => {
              setAssignedToMe(false);
              setOverdueOnly(false);
              setPriorityFilter('');
              setStatusFilter('');
            }}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-all ${
              !assignedToMe && !overdueOnly && !priorityFilter && !statusFilter
                ? 'bg-[#1A73E8] text-white border-[#1A73E8] shadow-xs'
                : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300 hover:text-slate-900'
            }`}
          >
            All Tasks
          </button>
          <button
            type="button"
            onClick={() => setPriorityFilter((prev) => (prev === 'High' ? '' : 'High'))}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-all ${
              priorityFilter === 'High'
                ? 'bg-[#1A73E8] text-white border-[#1A73E8] shadow-xs'
                : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300 hover:text-slate-900'
            }`}
          >
            High Priority
          </button>
          <button
            type="button"
            onClick={() => setOverdueOnly((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-all ${
              overdueOnly
                ? 'bg-red-50 text-red-700 border-red-200'
                : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300 hover:text-slate-900'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            Overdue Only
          </button>
        </div>

        <button
          type="button"
          onClick={() => setAssignedToMe((prev) => !prev)}
          className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-all self-start sm:self-auto ${
            assignedToMe
              ? 'bg-[#E8F0FE] text-[#1A73E8] border-[#D2E3FC]'
              : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300 hover:text-slate-900'
          }`}
        >
          <UserCheck className="w-3.5 h-3.5" />
          Assigned to Me
        </button>
      </div>

      {/* Filter Controls */}
      <Card padding="p-4">
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-6 gap-3">
          <div className="relative xl:col-span-2">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search tasks by title or description..."
              className="w-full h-10 pl-10 pr-4 text-sm rounded-lg border border-slate-200 focus:border-[#1A73E8] focus:outline-none focus:ring-2 focus:ring-[#1A73E8]/15"
            />
          </div>

          <select
            aria-label="Filter by project"
            value={projectFilter}
            onChange={(e) => setProjectFilter(e.target.value)}
            className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700 focus:border-[#1A73E8] focus:outline-none"
          >
            <option value="">All Projects</option>
            {projects.map((p) => (
              <option key={p._id} value={p._id}>
                {p.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by priority"
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700 focus:border-[#1A73E8] focus:outline-none"
          >
            <option value="">All Priorities</option>
            <option value="High">High Priority</option>
            <option value="Medium">Medium Priority</option>
            <option value="Low">Low Priority</option>
          </select>

          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700 focus:border-[#1A73E8] focus:outline-none"
          >
            <option value="">All Statuses</option>
            <option value="To Do">To Do</option>
            <option value="In Progress">In Progress</option>
            <option value="Done">Done</option>
          </select>

          <select
            aria-label="Sort tasks"
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700 focus:border-[#1A73E8] focus:outline-none"
          >
            <option value="dueDate_asc">Due Date ↑</option>
            <option value="dueDate_desc">Due Date ↓</option>
            <option value="newest">Newest First</option>
          </select>
        </div>
      </Card>

      {error && <ErrorBanner message={error} onRetry={loadData} />}

      {loading ? (
        <SectionLoader message="Loading sprint board..." />
      ) : projects.length === 0 ? (
        <EmptyState
          icon={CheckSquare}
          title="Create a project first"
          description="Tasks live inside projects. Create a project on the Projects page to start organizing your Kanban board."
        />
      ) : viewMode === 'kanban' ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
          {COLUMNS.map((col) => {
            const colTasks = tasks.filter((t) => t.status === col.id);
            const colIdx = STATUS_ORDER.indexOf(col.id);
            const isDropTarget = dragOverColumn === col.id;
            const priorityStripe = {
              High: 'border-l-orange-500',
              Medium: 'border-l-amber-400',
              Low: 'border-l-slate-300',
            };

            return (
              <div
                key={col.id}
                onDragOver={(e) => {
                  e.preventDefault();
                  if (dragOverColumn !== col.id) setDragOverColumn(col.id);
                }}
                onDragLeave={() => {
                  if (dragOverColumn === col.id) setDragOverColumn(null);
                }}
                onDrop={() => handleDropOnColumn(col.id)}
                className={`rounded-2xl border p-3.5 min-h-[420px] flex flex-col transition-all duration-150 ${
                  isDropTarget
                    ? 'border-[#1A73E8] bg-[#E8F0FE]/70 ring-2 ring-[#1A73E8]/20'
                    : `border-slate-200/90 ${col.bg}`
                }`}
              >
                <div className="flex items-center justify-between px-1 pb-3 mb-3 border-b border-slate-200/70">
                  <div className="flex items-center gap-2">
                    <span className={`w-2.5 h-2.5 rounded-full ${col.dotColor}`} />
                    <h2 className="text-sm font-semibold text-slate-800">{col.label}</h2>
                  </div>
                  <span className="text-xs font-semibold text-slate-500 bg-white border border-slate-200 px-2 py-0.5 rounded-full tabular-nums">
                    {colTasks.length}
                  </span>
                </div>

                <div className="space-y-3 flex-1">
                  {colTasks.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-slate-200 bg-white/50 py-10 px-4 text-center text-xs text-slate-400">
                      Drop a task here or add one below
                    </div>
                  ) : (
                    colTasks.map((task) => (
                      <div
                        key={task._id}
                        draggable
                        onDragStart={() => setDraggedTaskId(task._id)}
                        onDragEnd={() => {
                          setDraggedTaskId(null);
                          setDragOverColumn(null);
                        }}
                        className={`bg-white rounded-xl border border-slate-200/90 border-l-[3px] ${
                          priorityStripe[task.priority] || priorityStripe.Medium
                        } p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)] hover:border-slate-300 hover:shadow-[0_6px_16px_-4px_rgba(15,23,42,0.08)] transition-all duration-150 cursor-grab active:cursor-grabbing ${
                          draggedTaskId === task._id ? 'opacity-50 scale-[0.98]' : ''
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <Badge value={task.priority}>{task.priority}</Badge>
                            {task.isOverdue && (
                              <Badge tone="red">
                                <Clock className="w-3 h-3" />
                                Overdue
                              </Badge>
                            )}
                          </div>
                          <div className="flex items-center gap-0.5">
                            <button
                              type="button"
                              onClick={() => setInspectingTask(task)}
                              aria-label={`Inspect and discuss ${task.title}`}
                              title="Details & comments"
                              className="p-1 rounded-md text-slate-400 hover:text-[#1A73E8] hover:bg-[#E8F0FE]"
                            >
                              <MessageSquare className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingTask(task);
                                setModalOpen(true);
                              }}
                              aria-label={`Edit ${task.title}`}
                              className="p-1 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeletingTask(task)}
                              aria-label={`Delete ${task.title}`}
                              className="p-1 rounded-md text-slate-400 hover:text-red-600 hover:bg-red-50"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => setInspectingTask(task)}
                          className="text-left block w-full mt-2.5 group"
                        >
                          <h3 className="text-sm font-semibold text-slate-900 group-hover:text-[#1A73E8] transition-colors leading-snug">
                            {task.title}
                          </h3>
                        </button>
                        {task.description && (
                          <p className="text-xs text-slate-500 mt-1 line-clamp-2">
                            {task.description}
                          </p>
                        )}

                        <div className="mt-3 flex items-center justify-between text-[11px] text-slate-500">
                          <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 font-medium truncate max-w-[150px]">
                            {task.project?.name || 'Project'}
                          </span>
                          {task.dueDate && (
                            <span
                              className={`inline-flex items-center gap-1 tabular-nums ${
                                task.isOverdue ? 'text-red-600 font-semibold' : ''
                              }`}
                            >
                              <Calendar className="w-3 h-3" />
                              {formatDate(task.dueDate)}
                            </span>
                          )}
                        </div>

                        <div className="mt-3.5 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            {task.assignedTo ? (
                              <>
                                <Avatar name={task.assignedTo.name} size="xs" />
                                <span className="text-xs text-slate-600 truncate">
                                  {task.assignedTo.name}
                                </span>
                              </>
                            ) : (
                              <span className="text-xs text-slate-400">Unassigned</span>
                            )}
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            {colIdx > 0 && (
                              <button
                                type="button"
                                disabled={updatingTaskId === task._id}
                                onClick={() =>
                                  handleStatusTransition(task, STATUS_ORDER[colIdx - 1])
                                }
                                title={`Move to ${STATUS_ORDER[colIdx - 1]}`}
                                className="p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:text-[#1A73E8] hover:border-[#D2E3FC] hover:bg-[#E8F0FE] transition-colors disabled:opacity-50"
                              >
                                <ArrowLeft className="w-3.5 h-3.5" />
                              </button>
                            )}
                            {colIdx < STATUS_ORDER.length - 1 && (
                              <button
                                type="button"
                                disabled={updatingTaskId === task._id}
                                onClick={() =>
                                  handleStatusTransition(task, STATUS_ORDER[colIdx + 1])
                                }
                                title={`Move to ${STATUS_ORDER[colIdx + 1]}`}
                                className="p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:text-[#1A73E8] hover:border-[#D2E3FC] hover:bg-[#E8F0FE] transition-colors disabled:opacity-50"
                              >
                                <ArrowRight className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => openCreateWithStatus(col.id)}
                  className="mt-3 w-full py-2 rounded-xl border border-dashed border-slate-300/80 text-xs font-medium text-slate-500 hover:text-[#1A73E8] hover:border-[#1A73E8]/50 hover:bg-white transition-colors inline-flex items-center justify-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add to {col.label}
                </button>
              </div>
            );
          })}
        </div>
      ) : tasks.length === 0 ? (
        <EmptyState
          icon={CheckSquare}
          title="No tasks match your filters"
          description="Try broadening your filters or create a new task."
        />
      ) : (
        <Card padding="p-0" className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  <th className="py-3 px-5">Task</th>
                  <th className="py-3 px-4">Project</th>
                  <th className="py-3 px-4">Assignee</th>
                  <th className="py-3 px-4">Priority</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Due Date</th>
                  <th className="py-3 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {tasks.map((task) => (
                  <tr key={task._id} className="hover:bg-slate-50/70">
                    <td className="py-3.5 px-5">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setInspectingTask(task)}
                          className="font-medium text-slate-900 hover:text-[#1A73E8] transition-colors text-left"
                        >
                          {task.title}
                        </button>
                        {task.isOverdue && <Badge tone="red">Overdue</Badge>}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-600">{task.project?.name}</td>
                    <td className="py-3.5 px-4">
                      {task.assignedTo ? (
                        <div className="flex items-center gap-2">
                          <Avatar name={task.assignedTo.name} size="xs" />
                          <span className="text-xs text-slate-700">{task.assignedTo.name}</span>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400">Unassigned</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      <Badge value={task.priority}>{task.priority}</Badge>
                    </td>
                    <td className="py-3.5 px-4">
                      <select
                        value={task.status}
                        disabled={updatingTaskId === task._id}
                        onChange={(e) => handleStatusTransition(task, e.target.value)}
                        className="text-xs font-medium rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-slate-700"
                      >
                        <option value="To Do">To Do</option>
                        <option value="In Progress">In Progress</option>
                        <option value="Done">Done</option>
                      </select>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-600 tabular-nums">
                      {formatDate(task.dueDate)}
                    </td>
                    <td className="py-3.5 px-5 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setInspectingTask(task)}
                          aria-label={`Inspect and discuss ${task.title}`}
                          title="Details & comments"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-[#1A73E8] hover:bg-[#E8F0FE]"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                        </button>
                        <Button
                          variant="ghost"
                          size="xs"
                          onClick={() => {
                            setEditingTask(task);
                            setModalOpen(true);
                          }}
                        >
                          Edit
                        </Button>
                        <Button
                          variant="ghost"
                          size="xs"
                          className="text-red-600 hover:bg-red-50"
                          onClick={() => setDeletingTask(task)}
                        >
                          Delete
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <TaskFormModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        task={editingTask}
        projects={projects}
        defaultStatus={defaultModalStatus}
        onSaved={loadData}
      />

      <DetailDrawer
        isOpen={Boolean(inspectingTask)}
        onClose={() => setInspectingTask(null)}
        entityType="Task"
        item={inspectingTask}
        onEdit={(taskItem) => {
          setInspectingTask(null);
          setEditingTask(taskItem);
          setModalOpen(true);
        }}
      />

      <ConfirmDialog
        isOpen={Boolean(deletingTask)}
        onClose={() => setDeletingTask(null)}
        onConfirm={handleDeleteTask}
        loading={deleteLoading}
        title="Delete Task"
        message={`Are you sure you want to delete "${deletingTask?.title}"?`}
        confirmLabel="Delete Task"
      />
    </div>
  );
}
