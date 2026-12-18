import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Plus,
  Search,
  FolderKanban,
  Calendar,
  Bug,
  CheckSquare,
  Pencil,
  Trash2,
  ArrowUpRight,
  Download,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { projectService } from '../services/projectService';
import { dashboardService } from '../services/dashboardService';
import PageHeader from '../components/common/PageHeader';
import Card from '../components/common/Card';
import Button from '../components/common/Button';
import Badge from '../components/common/Badge';
import Avatar from '../components/common/Avatar';
import HealthBadge from '../components/common/HealthBadge';
import EmptyState from '../components/common/EmptyState';
import ConfirmDialog from '../components/common/ConfirmDialog';
import { SectionLoader, ErrorBanner } from '../components/common/Loader';
import ProjectFormModal from '../components/projects/ProjectFormModal';
import { formatDate } from '../utils/formatters';
import { downloadCsv } from '../utils/exportCsv';

export default function Projects() {
  const [projects, setProjects] = useState([]);
  const [teamMembers, setTeamMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [sort, setSort] = useState('newest');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState(null);
  const [deletingProject, setDeletingProject] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const loadProjects = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [projRes, teamRes] = await Promise.all([
        projectService.getAll({
          search: search.trim() || undefined,
          status: statusFilter || undefined,
          sort,
        }),
        dashboardService.getTeam(),
      ]);
      setProjects(projRes.data || []);
      setTeamMembers(teamRes.data || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, sort]);

  useEffect(() => {
    const timer = setTimeout(loadProjects, 180);
    return () => clearTimeout(timer);
  }, [loadProjects]);

  const handleOpenCreate = () => {
    setEditingProject(null);
    setModalOpen(true);
  };

  const handleOpenEdit = (project) => {
    setEditingProject(project);
    setModalOpen(true);
  };

  const handleDelete = async () => {
    if (!deletingProject) return;
    setDeleteLoading(true);
    try {
      await projectService.remove(deletingProject._id);
      toast.success(`Project "${deletingProject.name}" deleted.`);
      setDeletingProject(null);
      loadProjects();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setDeleteLoading(false);
    }
  };

  const handleExportCsv = () => {
    if (!projects.length) {
      toast.error('No projects available to export.');
      return;
    }
    downloadCsv(
      `sprintdesk-projects-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        { label: 'Project Name', key: 'name' },
        { label: 'Status', key: 'status' },
        { label: 'Owner', value: (p) => p.owner?.name || '' },
        { label: 'Progress (%)', key: 'progress' },
        { label: 'Health Score', value: (p) => p.health?.score ?? '' },
        { label: 'Health Status', value: (p) => p.health?.status ?? '' },
        { label: 'Tasks Completed', value: (p) => `${p.taskStats?.completed || 0}/${p.taskStats?.total || 0}` },
        { label: 'Open Bugs', value: (p) => p.bugStats?.open || 0 },
        { label: 'Deadline', value: (p) => formatDate(p.deadline) },
      ],
      projects
    );
    toast.success(`Exported ${projects.length} projects to CSV.`);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Projects"
        subtitle="Create, organize, and track engineering projects, deadlines, and team ownership."
        actions={
          <div className="flex items-center gap-2.5">
            <Button variant="outline" onClick={handleExportCsv} disabled={projects.length === 0}>
              <Download className="w-4 h-4" />
              <span className="hidden sm:inline">Export CSV</span>
            </Button>
            <Button onClick={handleOpenCreate}>
              <Plus className="w-4 h-4" />
              New Project
            </Button>
          </div>
        }
      />

      {/* Filter & Search Bar */}
      <Card padding="p-4">
        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search projects by name or description..."
              className="w-full pl-10 pr-4 py-2 text-sm rounded-lg border border-slate-200 focus:border-[#1A73E8] focus:outline-none focus:ring-2 focus:ring-[#1A73E8]/15"
            />
          </div>

          <div className="flex flex-wrap sm:flex-nowrap gap-3">
            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:border-[#1A73E8] focus:outline-none"
            >
              <option value="">All Statuses</option>
              <option value="Active">Active</option>
              <option value="On Hold">On Hold</option>
              <option value="Completed">Completed</option>
            </select>

            <select
              aria-label="Sort projects"
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:border-[#1A73E8] focus:outline-none"
            >
              <option value="newest">Newest First</option>
              <option value="oldest">Oldest First</option>
              <option value="deadline_asc">Deadline: Soonest</option>
              <option value="deadline_desc">Deadline: Latest</option>
              <option value="name_asc">Name: A to Z</option>
            </select>
          </div>
        </div>
      </Card>

      {error && <ErrorBanner message={error} onRetry={loadProjects} />}

      {loading ? (
        <SectionLoader message="Loading projects..." />
      ) : projects.length === 0 ? (
        <EmptyState
          icon={FolderKanban}
          title={search || statusFilter ? 'No matching projects found' : 'No projects created yet'}
          description={
            search || statusFilter
              ? 'Try clearing your search term or status filter.'
              : 'Create your first project to start assigning sprint tasks and tracking bugs.'
          }
          action={
            search || statusFilter ? (
              <Button
                variant="outline"
                onClick={() => {
                  setSearch('');
                  setStatusFilter('');
                }}
              >
                Clear Filters
              </Button>
            ) : (
              <Button onClick={handleOpenCreate}>
                <Plus className="w-4 h-4" />
                Create Project
              </Button>
            )
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {projects.map((project) => {
            const topStripe =
              project.status === 'Completed'
                ? 'bg-emerald-500'
                : project.status === 'On Hold'
                ? 'bg-amber-400'
                : 'bg-[#1A73E8]';

            return (
              <Card
                key={project._id}
                hover
                padding="p-0"
                className="flex flex-col justify-between overflow-hidden group"
              >
                <div className={`h-1 w-full ${topStripe}`} />
                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-9 h-9 rounded-xl bg-[#E8F0FE] border border-[#D2E3FC] text-[#1A73E8] font-bold text-xs flex items-center justify-center shrink-0">
                          {project.name.slice(0, 2).toUpperCase()}
                        </div>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <Badge value={project.status} dot>
                            {project.status}
                          </Badge>
                          <HealthBadge health={project.health} showLabel={false} />
                        </div>
                      </div>
                      {project.canManage && (
                        <div className="flex items-center gap-0.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleOpenEdit(project)}
                            aria-label={`Edit ${project.name}`}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingProject(project)}
                            aria-label={`Delete ${project.name}`}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>

                    <Link to={`/projects/${project._id}`} className="mt-4 block">
                      <h3 className="text-base font-bold text-slate-900 group-hover:text-[#1A73E8] transition-colors inline-flex items-center gap-1">
                        {project.name}
                        <ArrowUpRight className="w-4 h-4 opacity-0 group-hover:opacity-100 transition-opacity" />
                      </h3>
                      <p className="text-xs text-slate-500 mt-1 line-clamp-2 min-h-[32px] leading-relaxed">
                        {project.description || 'No project description provided.'}
                      </p>
                    </Link>

                    {/* Progress Bar */}
                    <div className="mt-4">
                      <div className="flex items-center justify-between text-xs mb-1.5">
                        <span className="font-medium text-slate-500">Delivery Progress</span>
                        <span className="font-bold text-slate-900 tabular-nums">{project.progress}%</span>
                      </div>
                      <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${topStripe}`}
                          style={{ width: `${project.progress}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Footer Meta */}
                  <div className="pt-4 border-t border-slate-100 space-y-3">
                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span className="inline-flex items-center gap-1.5">
                        <CheckSquare className="w-3.5 h-3.5 text-slate-400" />
                        {project.taskStats?.completed || 0}/{project.taskStats?.total || 0} tasks
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <Bug className="w-3.5 h-3.5 text-slate-400" />
                        {project.bugStats?.open || 0} open bugs
                      </span>
                      <span className="inline-flex items-center gap-1.5 tabular-nums">
                        <Calendar className="w-3.5 h-3.5 text-slate-400" />
                        {formatDate(project.deadline)}
                      </span>
                    </div>

                    <div className="flex items-center justify-between">
                      <div className="flex items-center -space-x-2">
                        {(project.members || []).slice(0, 4).map((member) => (
                          <Avatar
                            key={member._id}
                            name={member.name}
                            size="xs"
                            className="ring-2 ring-white"
                          />
                        ))}
                        {(project.members?.length || 0) > 4 && (
                          <span className="w-6 h-6 rounded-full bg-slate-100 border border-slate-200 ring-2 ring-white text-[10px] font-semibold text-slate-600 inline-flex items-center justify-center">
                            +{project.members.length - 4}
                          </span>
                        )}
                      </div>
                      <Link
                        to={`/projects/${project._id}`}
                        className="text-xs font-semibold text-[#1A73E8] hover:underline"
                      >
                        Open workspace →
                      </Link>
                    </div>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <ProjectFormModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        project={editingProject}
        teamMembers={teamMembers}
        onSaved={loadProjects}
      />

      <ConfirmDialog
        isOpen={Boolean(deletingProject)}
        onClose={() => setDeletingProject(null)}
        onConfirm={handleDelete}
        loading={deleteLoading}
        title="Delete Project"
        message={`Are you sure you want to delete "${deletingProject?.name}"? All tasks and bugs belonging to this project will also be permanently deleted.`}
        confirmLabel="Delete Project"
      />
    </div>
  );
}
