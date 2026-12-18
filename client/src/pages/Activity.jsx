import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  History as HistoryIcon,
  FolderKanban,
  CheckSquare,
  Bug,
  User as UserIcon,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { dashboardService } from '../services/dashboardService';
import { projectService } from '../services/projectService';
import PageHeader from '../components/common/PageHeader';
import Card from '../components/common/Card';
import Button from '../components/common/Button';
import Badge from '../components/common/Badge';
import Avatar from '../components/common/Avatar';
import EmptyState from '../components/common/EmptyState';
import { SectionLoader, ErrorBanner } from '../components/common/Loader';
import { describeActivity, formatDate, formatRelativeTime } from '../utils/formatters';

const ENTITY_ICONS = {
  Project: { icon: FolderKanban, bg: 'bg-[#E8F0FE]', color: 'text-[#1A73E8]' },
  Task: { icon: CheckSquare, bg: 'bg-blue-50', color: 'text-blue-600' },
  Bug: { icon: Bug, bg: 'bg-red-50', color: 'text-red-600' },
  User: { icon: UserIcon, bg: 'bg-emerald-50', color: 'text-emerald-600' },
};

export default function Activity() {
  const [activities, setActivities] = useState([]);
  const [projects, setProjects] = useState([]);
  const [meta, setMeta] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [entityType, setEntityType] = useState('');
  const [projectFilter, setProjectFilter] = useState('');
  const [page, setPage] = useState(1);

  const loadActivities = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [actRes, projRes] = await Promise.all([
        dashboardService.getActivities({
          entityType: entityType || undefined,
          project: projectFilter || undefined,
          page,
          limit: 25,
        }),
        projectService.getAll({ limit: 100 }),
      ]);
      setActivities(actRes.data || []);
      setMeta(actRes.meta || { page: 1, totalPages: 1, total: 0 });
      setProjects(projRes.data || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [entityType, projectFilter, page]);

  useEffect(() => {
    loadActivities();
  }, [loadActivities]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Activity History"
        subtitle="Audit trail of backend-recorded project, task, bug, and team actions in chronological order."
      />

      {/* Filters */}
      <Card padding="p-4">
        <div className="flex flex-col sm:flex-row gap-3">
          <select
            aria-label="Filter by entity type"
            value={entityType}
            onChange={(e) => {
              setEntityType(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700"
          >
            <option value="">All Categories</option>
            <option value="Project">Projects</option>
            <option value="Task">Tasks</option>
            <option value="Bug">Bugs</option>
            <option value="User">Users</option>
          </select>

          <select
            aria-label="Filter by project"
            value={projectFilter}
            onChange={(e) => {
              setProjectFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700"
          >
            <option value="">All Projects</option>
            {projects.map((p) => (
              <option key={p._id} value={p._id}>
                {p.name}
              </option>
            ))}
          </select>

          <div className="sm:ml-auto flex items-center text-xs text-slate-500">
            {meta.total} recorded {meta.total === 1 ? 'event' : 'events'}
          </div>
        </div>
      </Card>

      {error && <ErrorBanner message={error} onRetry={loadActivities} />}

      {loading ? (
        <SectionLoader message="Loading activity history..." />
      ) : activities.length === 0 ? (
        <EmptyState
          icon={HistoryIcon}
          title="No activity logs found"
          description="Actions performed on projects, tasks, and bugs will appear here automatically."
        />
      ) : (
        <Card padding="p-0" className="divide-y divide-slate-100">
          {activities.map((item) => {
            const style = ENTITY_ICONS[item.entityType] || ENTITY_ICONS.Project;
            const Icon = style.icon;

            return (
              <div
                key={item._id}
                className="px-5 py-4 flex items-start justify-between gap-4 hover:bg-slate-50/60 transition-colors"
              >
                <div className="flex items-start gap-3.5 min-w-0">
                  <div
                    className={`w-9 h-9 rounded-xl ${style.bg} flex items-center justify-center shrink-0 mt-0.5`}
                  >
                    <Icon className={`w-4 h-4 ${style.color}`} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm text-slate-800 leading-snug">{describeActivity(item)}</p>
                    <div className="flex flex-wrap items-center gap-2 mt-1.5 text-xs text-slate-400">
                      <span className="inline-flex items-center gap-1.5 text-slate-600">
                        <Avatar name={item.actor?.name} size="xs" />
                        {item.actor?.name || 'System'}
                      </span>
                      {item.project && (
                        <>
                          <span>·</span>
                          <Link
                            to={`/projects/${item.project._id}`}
                            className="text-[#1A73E8] hover:underline font-medium"
                          >
                            {item.project.name}
                          </Link>
                        </>
                      )}
                      <span>·</span>
                      <span title={new Date(item.createdAt).toLocaleString()}>
                        {formatRelativeTime(item.createdAt)} ({formatDate(item.createdAt)})
                      </span>
                    </div>
                  </div>
                </div>
                <Badge tone="neutral">{item.entityType}</Badge>
              </div>
            );
          })}
        </Card>
      )}

      {/* Pagination */}
      {meta.totalPages > 1 && (
        <div className="flex items-center justify-between">
          <p className="text-xs text-slate-500">
            Page {meta.page} of {meta.totalPages}
          </p>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              <ChevronLeft className="w-4 h-4" />
              Previous
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={page >= meta.totalPages}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
              <ChevronRight className="w-4 h-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
