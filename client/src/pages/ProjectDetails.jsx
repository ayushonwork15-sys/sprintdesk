import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Calendar,
  Pencil,
  Trash2,
  Plus,
  UserPlus,
  UserMinus,
  CheckSquare,
  Bug,
  Users,
  History,
  Info,
  Clock,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { projectService } from '../services/projectService';
import { taskService } from '../services/taskService';
import { bugService } from '../services/bugService';
import { dashboardService } from '../services/dashboardService';
import PageHeader from '../components/common/PageHeader';
import Card from '../components/common/Card';
import Button from '../components/common/Button';
import Badge from '../components/common/Badge';
import Avatar from '../components/common/Avatar';
import HealthBadge from '../components/common/HealthBadge';
import HealthGauge from '../components/common/HealthGauge';
import EmptyState from '../components/common/EmptyState';
import ConfirmDialog from '../components/common/ConfirmDialog';
import { SectionLoader, ErrorBanner } from '../components/common/Loader';
import ProjectFormModal from '../components/projects/ProjectFormModal';
import TaskFormModal from '../components/tasks/TaskFormModal';
import BugFormModal from '../components/bugs/BugFormModal';
import { describeActivity, formatDate, formatRelativeTime } from '../utils/formatters';

export default function ProjectDetails() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [project, setProject] = useState(null);
  const [allUsers, setAllUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeTab, setActiveTab] = useState('tasks');

  const [editProjectOpen, setEditProjectOpen] = useState(false);
  const [deleteProjectOpen, setDeleteProjectOpen] = useState(false);
  const [deletingProject, setDeletingProject] = useState(false);

  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [bugModalOpen, setBugModalOpen] = useState(false);
  const [editingBug, setEditingBug] = useState(null);

  const [selectedUserId, setSelectedUserId] = useState('');
  const [addingMember, setAddingMember] = useState(false);
  const [memberToRemove, setMemberToRemove] = useState(null);
  const [removingMember, setRemovingMember] = useState(false);

  const loadProject = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [projectData, teamRes] = await Promise.all([
        projectService.getById(id),
        dashboardService.getTeam(),
      ]);
      setProject(projectData);
      setAllUsers(teamRes.data || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadProject();
  }, [loadProject]);

  const handleDeleteProject = async () => {
    setDeletingProject(true);
    try {
      await projectService.remove(project._id);
      toast.success('Project deleted successfully.');
      navigate('/projects', { replace: true });
    } catch (err) {
      toast.error(err.message);
    } finally {
      setDeletingProject(false);
    }
  };

  const handleTaskStatusChange = async (taskId, nextStatus) => {
    try {
      await taskService.updateStatus(taskId, nextStatus);
      toast.success(`Task moved to ${nextStatus}`);
      loadProject();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleBugStatusChange = async (bugId, nextStatus) => {
    try {
      await bugService.updateStatus(bugId, nextStatus);
      toast.success(`Bug status updated to ${nextStatus}`);
      loadProject();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleAddMember = async (e) => {
    e.preventDefault();
    if (!selectedUserId || addingMember) return;
    setAddingMember(true);
    try {
      await projectService.addMember(project._id, { userId: selectedUserId });
      toast.success('Team member added to project.');
      setSelectedUserId('');
      loadProject();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setAddingMember(false);
    }
  };

  const handleRemoveMember = async () => {
    if (!memberToRemove) return;
    setRemovingMember(true);
    try {
      await projectService.removeMember(project._id, memberToRemove._id);
      toast.success(`${memberToRemove.name} removed from project.`);
      setMemberToRemove(null);
      loadProject();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setRemovingMember(false);
    }
  };

  if (loading) {
    return <SectionLoader message="Loading project workspace..." />;
  }

  if (error || !project) {
    return (
      <div className="space-y-4">
        <PageHeader
          title="Project Details"
          breadcrumbs={[
            { label: 'Projects', to: '/projects' },
            { label: 'Not Found' },
          ]}
        />
        <ErrorBanner message={error || 'Project could not be loaded.'} onRetry={loadProject} />
      </div>
    );
  }

  const memberIds = new Set((project.members || []).map((m) => m._id));
  const availableUsers = allUsers.filter((u) => !memberIds.has(u._id));
  const { health } = project;

  const tabs = [
    { id: 'tasks', label: `Tasks (${project.tasks?.length || 0})`, icon: CheckSquare },
    { id: 'bugs', label: `Bugs (${project.bugs?.length || 0})`, icon: Bug },
    { id: 'team', label: `Team (${project.members?.length || 0})`, icon: Users },
    { id: 'activity', label: 'Activity', icon: History },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title={project.name}
        subtitle={project.description || 'No description provided for this project.'}
        breadcrumbs={[
          { label: 'Projects', to: '/projects' },
          { label: project.name },
        ]}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setEditingTask(null);
                setTaskModalOpen(true);
              }}
            >
              <Plus className="w-4 h-4" />
              Add Task
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setEditingBug(null);
                setBugModalOpen(true);
              }}
            >
              <Bug className="w-4 h-4" />
              Report Bug
            </Button>
            {project.canManage && (
              <>
                <Button variant="outline" size="sm" onClick={() => setEditProjectOpen(true)}>
                  <Pencil className="w-3.5 h-3.5" />
                  Edit
                </Button>
                <Button
                  variant="dangerOutline"
                  size="sm"
                  onClick={() => setDeleteProjectOpen(true)}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete
                </Button>
              </>
            )}
          </div>
        }
      />

      {/* Top Meta & Project Health Analytics */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-2.5 flex-wrap">
              <Badge value={project.status} dot>
                {project.status}
              </Badge>
              <span className="text-xs text-slate-500 inline-flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-slate-400" />
                {formatDate(project.startDate)} → {formatDate(project.deadline)}
              </span>
            </div>
            <div className="flex items-center gap-2 text-xs text-slate-600">
              <span className="text-slate-400">Owner:</span>
              <Avatar name={project.owner?.name} size="xs" />
              <span className="font-semibold text-slate-800">{project.owner?.name}</span>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between text-xs mb-2">
              <span className="font-semibold text-slate-700">Overall Task Completion</span>
              <span className="font-bold text-slate-900 tabular-nums">{project.progress}%</span>
            </div>
            <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-[#1A73E8] rounded-full transition-all duration-300"
                style={{ width: `${project.progress}%` }}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
            <div className="rounded-xl bg-slate-50 border border-slate-100 p-3">
              <p className="text-[11px] font-medium text-slate-500">Total Tasks</p>
              <p className="text-lg font-bold text-slate-900 tabular-nums mt-0.5">
                {health?.breakdown?.totalTasks ?? 0}
              </p>
            </div>
            <div className="rounded-xl bg-emerald-50/70 border border-emerald-100 p-3">
              <p className="text-[11px] font-medium text-emerald-700">Completed</p>
              <p className="text-lg font-bold text-emerald-800 tabular-nums mt-0.5">
                {health?.breakdown?.completedTasks ?? 0}
              </p>
            </div>
            <div className="rounded-xl bg-amber-50/70 border border-amber-100 p-3">
              <p className="text-[11px] font-medium text-amber-700">Overdue</p>
              <p className="text-lg font-bold text-amber-800 tabular-nums mt-0.5">
                {health?.breakdown?.overdueTasks ?? 0}
              </p>
            </div>
            <div className="rounded-xl bg-red-50/70 border border-red-100 p-3">
              <p className="text-[11px] font-medium text-red-700">Critical Open Bugs</p>
              <p className="text-lg font-bold text-red-800 tabular-nums mt-0.5">
                {health?.breakdown?.criticalOpenBugs ?? 0}
              </p>
            </div>
          </div>
        </Card>

        {/* Custom Project Health Score Card */}
        <Card className="flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-slate-900">Project Health Score</h2>
              <HealthBadge health={health} showLabel={false} />
            </div>

            <div className="mt-5 flex items-center gap-5">
              <HealthGauge
                score={health?.score ?? 100}
                status={health?.status ?? 'Healthy'}
                size={104}
              />

              <div className="flex-1 space-y-3 text-xs">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-slate-500">Completion (60%)</span>
                    <span className="font-semibold text-slate-800 tabular-nums">
                      {health?.breakdown?.completionRate ?? 100}%
                    </span>
                  </div>
                  <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#1A73E8] rounded-full transition-all duration-500"
                      style={{ width: `${health?.breakdown?.completionRate ?? 100}%` }}
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-slate-500">On-Time (20%)</span>
                    <span className="font-semibold text-slate-800 tabular-nums">
                      {health?.breakdown?.onTimeRate ?? 100}%
                    </span>
                  </div>
                  <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-emerald-500 rounded-full transition-all duration-500"
                      style={{ width: `${health?.breakdown?.onTimeRate ?? 100}%` }}
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-slate-500">Bug Stability (20%)</span>
                    <span className="font-semibold text-slate-800 tabular-nums">
                      {health?.breakdown?.bugStabilityRate ?? 100}%
                    </span>
                  </div>
                  <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-amber-500 rounded-full transition-all duration-500"
                      style={{ width: `${health?.breakdown?.bugStabilityRate ?? 100}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-5 pt-3 border-t border-slate-100 flex items-start gap-2 text-[11px] text-slate-500">
            <Info className="w-3.5 h-3.5 text-[#1A73E8] shrink-0 mt-0.5" />
            <span>
              Custom SprintDesk metric: <code className="font-mono">0.6C + 0.2D + 0.2B</code>. Empty task/bug sets default to 100%.
            </span>
          </div>
        </Card>
      </div>

      {/* Tabs Navigation */}
      <div className="border-b border-slate-200 flex items-center gap-1 overflow-x-auto">
        {tabs.map(({ id: tabId, label, icon: Icon }) => (
          <button
            key={tabId}
            type="button"
            onClick={() => setActiveTab(tabId)}
            className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
              activeTab === tabId
                ? 'border-[#1A73E8] text-[#1A73E8]'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Icon className="w-4 h-4" />
            {label}
          </button>
        ))}
      </div>

      {/* Tab Content: Tasks */}
      {activeTab === 'tasks' && (
        <div>
          {(project.tasks || []).length === 0 ? (
            <EmptyState
              icon={CheckSquare}
              title="No tasks in this project"
              description="Add tasks to organize engineering deliverables and track progress."
              action={
                <Button
                  size="sm"
                  onClick={() => {
                    setEditingTask(null);
                    setTaskModalOpen(true);
                  }}
                >
                  <Plus className="w-4 h-4" />
                  Add Task
                </Button>
              }
            />
          ) : (
            <Card padding="p-0" className="overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-100 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      <th className="py-3 px-5">Task</th>
                      <th className="py-3 px-4">Assignee</th>
                      <th className="py-3 px-4">Priority</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4">Due Date</th>
                      <th className="py-3 px-5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {project.tasks.map((task) => (
                      <tr key={task._id} className="hover:bg-slate-50/70">
                        <td className="py-3.5 px-5">
                          <div className="flex items-center gap-2">
                            <span className="font-medium text-slate-900">{task.title}</span>
                            {task.isOverdue && (
                              <Badge tone="red">
                                <Clock className="w-3 h-3" />
                                Overdue
                              </Badge>
                            )}
                          </div>
                          {task.description && (
                            <p className="text-xs text-slate-500 line-clamp-1 mt-0.5">{task.description}</p>
                          )}
                        </td>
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
                            aria-label={`Change status for ${task.title}`}
                            value={task.status}
                            onChange={(e) => handleTaskStatusChange(task._id, e.target.value)}
                            className="text-xs font-medium rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-slate-700 focus:border-[#1A73E8] focus:outline-none"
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
                          <Button
                            variant="ghost"
                            size="xs"
                            onClick={() => {
                              setEditingTask(task);
                              setTaskModalOpen(true);
                            }}
                          >
                            Edit
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}
        </div>
      )}

      {/* Tab Content: Bugs */}
      {activeTab === 'bugs' && (
        <div>
          {(project.bugs || []).length === 0 ? (
            <EmptyState
              icon={Bug}
              title="No bugs logged for this project"
              description="Report any defects here to monitor severity and resolution progress."
              action={
                <Button
                  size="sm"
                  onClick={() => {
                    setEditingBug(null);
                    setBugModalOpen(true);
                  }}
                >
                  <Plus className="w-4 h-4" />
                  Report Bug
                </Button>
              }
            />
          ) : (
            <Card padding="p-0" className="overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-100 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      <th className="py-3 px-5">Bug</th>
                      <th className="py-3 px-4">Severity</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4">Assigned To</th>
                      <th className="py-3 px-5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {project.bugs.map((bug) => (
                      <tr key={bug._id} className="hover:bg-slate-50/70">
                        <td className="py-3.5 px-5">
                          <p className="font-medium text-slate-900">{bug.title}</p>
                          <p className="text-xs text-slate-500 mt-0.5">
                            Reported by {bug.reportedBy?.name || 'Unknown'} · {formatDate(bug.createdAt)}
                          </p>
                        </td>
                        <td className="py-3.5 px-4">
                          <Badge value={bug.severity} dot>
                            {bug.severity}
                          </Badge>
                        </td>
                        <td className="py-3.5 px-4">
                          <select
                            aria-label={`Change status for ${bug.title}`}
                            value={bug.status}
                            onChange={(e) => handleBugStatusChange(bug._id, e.target.value)}
                            className="text-xs font-medium rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-slate-700 focus:border-[#1A73E8] focus:outline-none"
                          >
                            <option value="Open">Open</option>
                            <option value="In Progress">In Progress</option>
                            <option value="Resolved">Resolved</option>
                          </select>
                        </td>
                        <td className="py-3.5 px-4">
                          {bug.assignedTo ? (
                            <div className="flex items-center gap-2">
                              <Avatar name={bug.assignedTo.name} size="xs" />
                              <span className="text-xs text-slate-700">{bug.assignedTo.name}</span>
                            </div>
                          ) : (
                            <span className="text-xs text-slate-400">Unassigned</span>
                          )}
                        </td>
                        <td className="py-3.5 px-5 text-right">
                          <Button
                            variant="ghost"
                            size="xs"
                            onClick={() => {
                              setEditingBug(bug);
                              setBugModalOpen(true);
                            }}
                          >
                            Edit
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}
        </div>
      )}

      {/* Tab Content: Team Members */}
      {activeTab === 'team' && (
        <div className="space-y-4">
          {project.canManage && (
            <Card padding="p-4">
              <form onSubmit={handleAddMember} className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                <select
                  value={selectedUserId}
                  onChange={(e) => setSelectedUserId(e.target.value)}
                  className="flex-1 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-800 focus:border-[#1A73E8] focus:outline-none"
                >
                  <option value="">
                    {availableUsers.length > 0
                      ? 'Select a team member to add to this project...'
                      : 'All workspace users are already members of this project'}
                  </option>
                  {availableUsers.map((u) => (
                    <option key={u._id} value={u._id}>
                      {u.name} ({u.email}) - {u.role}
                    </option>
                  ))}
                </select>
                <Button type="submit" disabled={!selectedUserId} loading={addingMember}>
                  <UserPlus className="w-4 h-4" />
                  Add Member
                </Button>
              </form>
            </Card>
          )}

          <Card padding="p-0" className="divide-y divide-slate-100">
            {(project.members || []).map((member) => {
              const isOwner = member._id === project.owner?._id;
              return (
                <div
                  key={member._id}
                  className="px-5 py-3.5 flex items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar name={member.name} size="md" />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-semibold text-slate-900 truncate">{member.name}</p>
                        {isOwner && <Badge tone="purple">Owner</Badge>}
                        <Badge value={member.role}>{member.role}</Badge>
                      </div>
                      <p className="text-xs text-slate-500 truncate">{member.email}</p>
                    </div>
                  </div>
                  {project.canManage && !isOwner && (
                    <Button
                      variant="ghost"
                      size="xs"
                      onClick={() => setMemberToRemove(member)}
                      className="text-red-600 hover:bg-red-50 hover:text-red-700"
                    >
                      <UserMinus className="w-3.5 h-3.5" />
                      Remove
                    </Button>
                  )}
                </div>
              );
            })}
          </Card>
        </div>
      )}

      {/* Tab Content: Project Activity */}
      {activeTab === 'activity' && (
        <Card padding="p-0" className="divide-y divide-slate-100">
          {(project.recentActivities || []).length === 0 ? (
            <p className="text-sm text-slate-400 text-center py-10">No activity recorded for this project yet.</p>
          ) : (
            project.recentActivities.map((act) => (
              <div key={act._id} className="px-5 py-3.5 flex items-start justify-between gap-4">
                <div className="flex items-start gap-3">
                  <Avatar name={act.actor?.name} size="sm" />
                  <div>
                    <p className="text-sm text-slate-700">{describeActivity(act)}</p>
                    <p className="text-xs text-slate-400 mt-0.5">
                      {formatRelativeTime(act.createdAt)} · {formatDate(act.createdAt)}
                    </p>
                  </div>
                </div>
                <Badge tone="neutral">{act.entityType}</Badge>
              </div>
            ))
          )}
        </Card>
      )}

      {/* Modals */}
      <ProjectFormModal
        isOpen={editProjectOpen}
        onClose={() => setEditProjectOpen(false)}
        project={project}
        onSaved={loadProject}
      />

      <TaskFormModal
        isOpen={taskModalOpen}
        onClose={() => setTaskModalOpen(false)}
        task={editingTask}
        projects={[project]}
        defaultProjectId={project._id}
        onSaved={loadProject}
      />

      <BugFormModal
        isOpen={bugModalOpen}
        onClose={() => setBugModalOpen(false)}
        bug={editingBug}
        projects={[project]}
        defaultProjectId={project._id}
        onSaved={loadProject}
      />

      <ConfirmDialog
        isOpen={deleteProjectOpen}
        onClose={() => setDeleteProjectOpen(false)}
        onConfirm={handleDeleteProject}
        loading={deletingProject}
        title="Delete Project"
        message={`Permanently delete "${project.name}" along with all its tasks and bug reports?`}
        confirmLabel="Delete Project"
      />

      <ConfirmDialog
        isOpen={Boolean(memberToRemove)}
        onClose={() => setMemberToRemove(null)}
        onConfirm={handleRemoveMember}
        loading={removingMember}
        title="Remove Team Member"
        message={`Remove ${memberToRemove?.name} from "${project.name}"? They will lose access to this project.`}
        confirmLabel="Remove Member"
      />
    </div>
  );
}
