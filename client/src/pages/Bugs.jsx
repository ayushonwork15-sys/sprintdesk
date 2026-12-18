import { useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Plus, Search, Bug as BugIcon, AlertTriangle, Pencil, Trash2, MessageSquare, Download, UserCheck } from 'lucide-react';
import toast from 'react-hot-toast';
import { bugService } from '../services/bugService';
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
import BugFormModal from '../components/bugs/BugFormModal';
import { formatDate } from '../utils/formatters';
import { downloadCsv } from '../utils/exportCsv';

export default function Bugs() {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const [bugs, setBugs] = useState([]);
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [search, setSearch] = useState('');
  const [projectFilter, setProjectFilter] = useState('');
  const [severityFilter, setSeverityFilter] = useState(searchParams.get('severity') || '');
  const [statusFilter, setStatusFilter] = useState(searchParams.get('status') || '');
  const [assignedToMe, setAssignedToMe] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingBug, setEditingBug] = useState(null);
  const [inspectingBug, setInspectingBug] = useState(null);
  const [deletingBug, setDeletingBug] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [updatingBugId, setUpdatingBugId] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [bugsRes, projectsRes] = await Promise.all([
        bugService.getAll({
          search: search.trim() || undefined,
          project: projectFilter || undefined,
          severity: severityFilter || undefined,
          status: statusFilter || undefined,
          assignedTo: assignedToMe && user?._id ? user._id : undefined,
        }),
        projectService.getAll({ limit: 100 }),
      ]);
      setBugs(bugsRes.data || []);
      setProjects(projectsRes.data || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [search, projectFilter, severityFilter, statusFilter, assignedToMe, user?._id]);

  useEffect(() => {
    const timer = setTimeout(loadData, 160);
    return () => clearTimeout(timer);
  }, [loadData]);

  const handleStatusChange = async (bug, nextStatus) => {
    if (bug.status === nextStatus || updatingBugId === bug._id) return;
    setUpdatingBugId(bug._id);
    try {
      const updated = await bugService.updateStatus(bug._id, nextStatus);
      setBugs((prev) => prev.map((b) => (b._id === bug._id ? updated : b)));
      toast.success(`Bug status updated to ${nextStatus}`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setUpdatingBugId(null);
    }
  };

  const handleDelete = async () => {
    if (!deletingBug) return;
    setDeleteLoading(true);
    try {
      await bugService.remove(deletingBug._id);
      toast.success('Bug report deleted.');
      setDeletingBug(null);
      loadData();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setDeleteLoading(false);
    }
  };

  const handleExportCsv = () => {
    if (!bugs.length) {
      toast.error('No bugs available to export.');
      return;
    }
    downloadCsv(
      `sprintdesk-bugs-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        { label: 'Bug Title', key: 'title' },
        { label: 'Project', value: (b) => b.project?.name || '' },
        { label: 'Severity', key: 'severity' },
        { label: 'Status', key: 'status' },
        { label: 'Assigned To', value: (b) => b.assignedTo?.name || 'Unassigned' },
        { label: 'Reported By', value: (b) => b.reportedBy?.name || '' },
        { label: 'Created', value: (b) => formatDate(b.createdAt) },
      ],
      bugs
    );
    toast.success(`Exported ${bugs.length} bugs to CSV.`);
  };

  const criticalOpenBugs = bugs.filter((b) => b.severity === 'Critical' && b.status === 'Open');
  const openCount = bugs.filter((b) => b.status === 'Open').length;
  const inProgressCount = bugs.filter((b) => b.status === 'In Progress').length;
  const resolvedCount = bugs.filter((b) => b.status === 'Resolved').length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Bug Tracker"
        subtitle="Log, prioritize, assign, and resolve software defects across your engineering projects."
        actions={
          <div className="flex items-center gap-2.5">
            <Button variant="outline" onClick={handleExportCsv} disabled={bugs.length === 0}>
              <Download className="w-4 h-4" />
              <span className="hidden sm:inline">Export CSV</span>
            </Button>
            <Button
              disabled={projects.length === 0}
              title={projects.length === 0 ? 'Create a project first to report a bug' : undefined}
              onClick={() => {
                setEditingBug(null);
                setModalOpen(true);
              }}
            >
              <Plus className="w-4 h-4" />
              Report Bug
            </Button>
          </div>
        }
      />

      {/* Critical Open Bug Alert Banner */}
      {criticalOpenBugs.length > 0 && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-4 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-[#EA4335] shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-semibold text-red-900">
              Critical Defect Alert — {criticalOpenBugs.length} Critical Open{' '}
              {criticalOpenBugs.length === 1 ? 'Bug' : 'Bugs'}
            </p>
            <p className="text-xs text-red-700 mt-0.5">
              Unresolved critical defects actively reduce project health scores. Assign an owner or
              move to In Progress to triage.
            </p>
          </div>
        </div>
      )}

      {/* Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <Card padding="p-4">
          <p className="text-xs font-medium text-slate-500">Total Shown</p>
          <p className="text-xl font-bold text-slate-900 tabular-nums mt-1">{bugs.length}</p>
        </Card>
        <Card padding="p-4">
          <p className="text-xs font-medium text-slate-500">Open</p>
          <p className="text-xl font-bold text-red-600 tabular-nums mt-1">{openCount}</p>
        </Card>
        <Card padding="p-4">
          <p className="text-xs font-medium text-slate-500">In Progress</p>
          <p className="text-xl font-bold text-blue-600 tabular-nums mt-1">{inProgressCount}</p>
        </Card>
        <Card padding="p-4">
          <p className="text-xs font-medium text-slate-500">Resolved</p>
          <p className="text-xl font-bold text-emerald-600 tabular-nums mt-1">{resolvedCount}</p>
        </Card>
      </div>

      {/* Quick Triage Filter Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
        <div className="flex items-center gap-2 flex-wrap">
          {[
            { label: 'All Bugs', severity: '', status: '' },
            { label: 'Critical', severity: 'Critical', status: '' },
            { label: 'Open', severity: '', status: 'Open' },
            { label: 'In Progress', severity: '', status: 'In Progress' },
            { label: 'Resolved', severity: '', status: 'Resolved' },
          ].map((preset) => {
            const active = severityFilter === preset.severity && statusFilter === preset.status;
            return (
              <button
                key={preset.label}
                type="button"
                onClick={() => {
                  setSeverityFilter(preset.severity);
                  setStatusFilter(preset.status);
                }}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-all ${
                  active
                    ? 'bg-[#1A73E8] text-white border-[#1A73E8] shadow-xs'
                    : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300 hover:text-slate-900'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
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

      {/* Filters */}
      <Card padding="p-4">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="relative lg:col-span-2">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search bugs by title or description..."
              className="w-full pl-10 pr-4 py-2 text-sm rounded-lg border border-slate-200 focus:border-[#1A73E8] focus:outline-none focus:ring-2 focus:ring-[#1A73E8]/15"
            />
          </div>

          <select
            aria-label="Filter by project"
            value={projectFilter}
            onChange={(e) => setProjectFilter(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700"
          >
            <option value="">All Projects</option>
            {projects.map((p) => (
              <option key={p._id} value={p._id}>
                {p.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by severity"
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700"
          >
            <option value="">All Severities</option>
            <option value="Critical">Critical</option>
            <option value="High">High</option>
            <option value="Medium">Medium</option>
            <option value="Low">Low</option>
          </select>

          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700"
          >
            <option value="">All Statuses</option>
            <option value="Open">Open</option>
            <option value="In Progress">In Progress</option>
            <option value="Resolved">Resolved</option>
          </select>
        </div>
      </Card>

      {error && <ErrorBanner message={error} onRetry={loadData} />}

      {loading ? (
        <SectionLoader message="Loading bug reports..." />
      ) : bugs.length === 0 ? (
        <EmptyState
          icon={BugIcon}
          title={
            search || projectFilter || severityFilter || statusFilter
              ? 'No bugs match your filters'
              : 'No bugs reported yet'
          }
          description={
            projects.length === 0
              ? 'Create a project first before logging defects.'
              : 'Log bugs with severity levels so your team can triage and resolve issues quickly.'
          }
          action={
            projects.length > 0 && (
              <Button
                onClick={() => {
                  setEditingBug(null);
                  setModalOpen(true);
                }}
              >
                <Plus className="w-4 h-4" />
                Report Bug
              </Button>
            )
          }
        />
      ) : (
        <Card padding="p-0" className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  <th className="py-3 px-5">Bug</th>
                  <th className="py-3 px-4">Project</th>
                  <th className="py-3 px-4">Severity</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Assigned To</th>
                  <th className="py-3 px-4">Reported</th>
                  <th className="py-3 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {bugs.map((bug) => (
                  <tr
                    key={bug._id}
                    className={`hover:bg-slate-50/70 transition-colors ${
                      bug.severity === 'Critical' && bug.status === 'Open' ? 'bg-red-50/30' : ''
                    }`}
                  >
                    <td className="py-3.5 px-5 max-w-sm">
                      <button
                        type="button"
                        onClick={() => setInspectingBug(bug)}
                        className="text-left group"
                      >
                        <p className="font-semibold text-slate-900 group-hover:text-[#1A73E8] transition-colors">
                          {bug.title}
                        </p>
                      </button>
                      {bug.description && (
                        <p className="text-xs text-slate-500 line-clamp-1 mt-0.5">
                          {bug.description}
                        </p>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-600">{bug.project?.name}</td>
                    <td className="py-3.5 px-4">
                      <Badge value={bug.severity} dot>
                        {bug.severity}
                      </Badge>
                    </td>
                    <td className="py-3.5 px-4">
                      <select
                        aria-label={`Update status for ${bug.title}`}
                        value={bug.status}
                        disabled={updatingBugId === bug._id}
                        onChange={(e) => handleStatusChange(bug, e.target.value)}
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
                    <td className="py-3.5 px-4 text-xs text-slate-500">
                      <p className="text-slate-700">{bug.reportedBy?.name || 'Unknown'}</p>
                      <p className="text-[11px] text-slate-400 tabular-nums">
                        {formatDate(bug.createdAt)}
                      </p>
                    </td>
                    <td className="py-3.5 px-5 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setInspectingBug(bug)}
                          aria-label={`Inspect and discuss ${bug.title}`}
                          title="Details & comments"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-[#1A73E8] hover:bg-[#E8F0FE]"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingBug(bug);
                            setModalOpen(true);
                          }}
                          aria-label={`Edit ${bug.title}`}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingBug(bug)}
                          aria-label={`Delete ${bug.title}`}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <BugFormModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        bug={editingBug}
        projects={projects}
        onSaved={loadData}
      />

      <DetailDrawer
        isOpen={Boolean(inspectingBug)}
        onClose={() => setInspectingBug(null)}
        entityType="Bug"
        item={inspectingBug}
        onEdit={(bugItem) => {
          setInspectingBug(null);
          setEditingBug(bugItem);
          setModalOpen(true);
        }}
      />

      <ConfirmDialog
        isOpen={Boolean(deletingBug)}
        onClose={() => setDeletingBug(null)}
        onConfirm={handleDelete}
        loading={deleteLoading}
        title="Delete Bug Report"
        message={`Are you sure you want to permanently delete "${deletingBug?.title}"?`}
        confirmLabel="Delete Bug"
      />
    </div>
  );
}
