import { useState, useEffect, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  FolderKanban,
  CheckCircle2,
  Bug,
  Clock,
  AlertTriangle,
  Plus,
  ArrowUpRight,
  RefreshCw,
  Check,
  TrendingUp,
  BarChart3,
  Layers,
  History,
  User as UserIcon,
  Calendar,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import toast from 'react-hot-toast';
import { dashboardService } from '../services/dashboardService';
import { projectService } from '../services/projectService';
import { taskService } from '../services/taskService';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import Card from '../components/common/Card';
import Button from '../components/common/Button';
import Badge from '../components/common/Badge';
import Avatar from '../components/common/Avatar';
import HealthBadge from '../components/common/HealthBadge';
import HealthGauge from '../components/common/HealthGauge';
import EmptyState from '../components/common/EmptyState';
import { SectionLoader, ErrorBanner } from '../components/common/Loader';
import ProjectFormModal from '../components/projects/ProjectFormModal';
import TaskFormModal from '../components/tasks/TaskFormModal';
import BugFormModal from '../components/bugs/BugFormModal';
import { describeActivity, formatDate, formatRelativeTime } from '../utils/formatters';

const getGreeting = () => {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
};

const getDaysOverdue = (dueDate) => {
  if (!dueDate) return 0;
  const diff = Date.now() - new Date(dueDate).getTime();
  return Math.max(1, Math.floor(diff / (1000 * 60 * 60 * 24)));
};

function CustomTooltip({ active, payload, label, isDark, unit = '' }) {
  if (!active || !payload?.length) return null;
  return (
    <div
      className={`rounded-xl border px-3.5 py-2.5 shadow-lg text-xs ${
        isDark
          ? 'bg-[#202124] border-[#3C4043] text-[#E8EAED]'
          : 'bg-white border-slate-200 text-slate-800'
      }`}
    >
      {label && <p className="font-semibold mb-1.5 text-slate-900">{label}</p>}
      <div className="space-y-1">
        {payload.map((entry) => (
          <div key={entry.name} className="flex items-center justify-between gap-4">
            <span className="inline-flex items-center gap-1.5 text-slate-500">
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: entry.color || entry.fill }}
              />
              {entry.name}
            </span>
            <span className="font-semibold tabular-nums text-slate-900">
              {entry.value}
              {unit}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

function SegmentedBar({ segments = [] }) {
  const total = segments.reduce((sum, s) => sum + (s.value || 0), 0);
  if (total === 0) {
    return <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden" />;
  }
  return (
    <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden flex gap-0.5">
      {segments.map(
        (seg) =>
          seg.value > 0 && (
            <div
              key={seg.label}
              title={`${seg.label}: ${seg.value}`}
              className={`h-full first:rounded-l-full last:rounded-r-full transition-all duration-500 ${seg.colorClass}`}
              style={{ width: `${(seg.value / total) * 100}%` }}
            />
          )
      )}
    </div>
  );
}

function BentoKpiCard({ title, value, pill, pillTone = 'neutral', subtitle, icon: Icon, iconBg, iconColor, segments, to }) {
  return (
    <Link to={to} className="block group focus:outline-none">
      <Card hover className="h-full flex flex-col justify-between gap-4 relative overflow-hidden">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-medium text-slate-500">{title}</p>
            <div className="flex items-baseline gap-2.5 mt-2">
              <p className="text-[28px] leading-none font-bold tracking-tight text-slate-900 tabular-nums">
                {value}
              </p>
              {pill && <Badge tone={pillTone}>{pill}</Badge>}
            </div>
          </div>
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105 ${iconBg}`}
          >
            <Icon className={`w-5 h-5 ${iconColor}`} />
          </div>
        </div>

        <div className="space-y-2">
          {segments && <SegmentedBar segments={segments} />}
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs text-slate-500 truncate">{subtitle}</p>
            <ArrowUpRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-[#1A73E8] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all shrink-0" />
          </div>
        </div>
      </Card>
    </Link>
  );
}

const ACTIVITY_DOT = {
  Project: { icon: FolderKanban, bg: 'bg-[#E8F0FE]', color: 'text-[#1A73E8]' },
  Task: { icon: CheckCircle2, bg: 'bg-blue-50', color: 'text-blue-600' },
  Bug: { icon: Bug, bg: 'bg-red-50', color: 'text-red-600' },
  User: { icon: UserIcon, bg: 'bg-emerald-50', color: 'text-emerald-600' },
};

export default function Dashboard() {
  const { user } = useAuth();
  const { isDark } = useTheme();

  const [stats, setStats] = useState(null);
  const [analytics, setAnalytics] = useState(null);
  const [allProjects, setAllProjects] = useState([]);
  const [teamMembers, setTeamMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  const [velocityChartType, setVelocityChartType] = useState('area'); // 'area' | 'bar'
  const [portfolioView, setPortfolioView] = useState('cards'); // 'cards' | 'chart'
  const [completingTaskId, setCompletingTaskId] = useState(null);

  const [projectModalOpen, setProjectModalOpen] = useState(false);
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [bugModalOpen, setBugModalOpen] = useState(false);

  const fetchDashboard = useCallback(async (isSilent = false) => {
    if (isSilent) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setError(null);
    try {
      const [statsData, analyticsData, projectsRes, teamRes] = await Promise.all([
        dashboardService.getStats(),
        dashboardService.getAnalytics(),
        projectService.getAll({ limit: 100 }),
        dashboardService.getTeam(),
      ]);
      setStats(statsData);
      setAnalytics(analyticsData);
      setAllProjects(projectsRes.data || []);
      setTeamMembers(teamRes.data || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboard(false);
  }, [fetchDashboard]);

  const handleQuickCompleteTask = async (task) => {
    if (completingTaskId === task._id) return;
    setCompletingTaskId(task._id);
    try {
      await taskService.updateStatus(task._id, 'Done');
      toast.success(`Marked "${task.title}" as Done!`);
      fetchDashboard(true);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setCompletingTaskId(null);
    }
  };

  const projects = stats?.projects || { total: 0, active: 0, completed: 0, onHold: 0 };
  const tasks = stats?.tasks || { total: 0, completed: 0, inProgress: 0, pending: 0, overdue: 0 };
  const bugs = stats?.bugs || { total: 0, open: 0, inProgress: 0, resolved: 0, critical: 0, criticalOpen: 0 };
  const taskCompletionPct = tasks.total > 0 ? Math.round((tasks.completed / tasks.total) * 100) : 0;
  const onTimePct = tasks.total > 0 ? Math.round(((tasks.total - tasks.overdue) / tasks.total) * 100) : 100;

  const portfolioHealth = useMemo(() => {
    const list = stats?.recentProjects || [];
    if (!list.length) return { score: 100, status: 'Healthy' };
    const avg = Math.round(
      list.reduce((acc, p) => acc + (p.health?.score ?? 100), 0) / list.length
    );
    const status = avg >= 80 ? 'Healthy' : avg >= 60 ? 'Needs Attention' : 'At Risk';
    return { score: avg, status };
  }, [stats?.recentProjects]);

  if (loading) {
    return <SectionLoader message="Loading live engineering metrics from MongoDB..." />;
  }

  if (error) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-bold text-slate-900">Dashboard</h1>
        <ErrorBanner message={error} onRetry={() => fetchDashboard(false)} />
      </div>
    );
  }

  const taskStatusAll = analytics?.taskStatusBreakdown || [];
  const taskBreakdown = taskStatusAll.filter((d) => d.value > 0);
  const bugBreakdown = analytics?.bugSeverityBreakdown || [];
  const projectProgress = analytics?.projectProgress || [];
  const trendData = analytics?.taskCompletionTrend || [];

  const gridStroke = isDark ? '#1E293B' : '#E2E8F0';
  const tickColor = isDark ? '#94A3B8' : '#64748B';
  const todayFormatted = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });

  return (
    <div className="space-y-6">
      {/* 1. Executive Workspace Command Hero */}
      <Card padding="p-0" className="overflow-hidden">
        {/* Signature 4-Color Google Accent Hairline */}
        <div className="h-[3px] w-full grid grid-cols-4">
          <div className="bg-[#4285F4]" />
          <div className="bg-[#EA4335]" />
          <div className="bg-[#FBBC04]" />
          <div className="bg-[#34A853]" />
        </div>
        <div className="p-6 sm:p-7 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <div className="flex items-center gap-2.5 flex-wrap">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-[11px] font-semibold text-emerald-700">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                Live MongoDB Atlas Telemetry
              </span>
              <span className="text-xs text-slate-400 inline-flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5" />
                {todayFormatted}
              </span>
            </div>

            <div>
              <h1 className="text-2xl sm:text-[28px] font-bold tracking-tight text-slate-900">
                {getGreeting()}, {user?.name?.split(' ')[0] || 'Engineer'}
              </h1>
              <p className="text-sm text-slate-500 mt-1">
                {projects.active} active {projects.active === 1 ? 'project' : 'projects'},{' '}
                {tasks.inProgress} tasks in progress, and{' '}
                {bugs.criticalOpen > 0
                  ? `${bugs.criticalOpen} critical open ${bugs.criticalOpen === 1 ? 'bug' : 'bugs'} needing attention.`
                  : 'zero critical open blockers across your workspace.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <Button size="sm" onClick={() => setProjectModalOpen(true)}>
                <Plus className="w-4 h-4" />
                New Project
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={allProjects.length === 0}
                onClick={() => setTaskModalOpen(true)}
              >
                <Plus className="w-3.5 h-3.5" />
                Add Task
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={allProjects.length === 0}
                onClick={() => setBugModalOpen(true)}
              >
                <Bug className="w-3.5 h-3.5 text-red-500" />
                Report Bug
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => fetchDashboard(true)}
                disabled={refreshing}
              >
                <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
                Sync
              </Button>
            </div>
          </div>

          {/* Right: Live Portfolio Health Gauge */}
          <div className="flex items-center gap-5 px-5 py-4 rounded-2xl bg-slate-50/90 border border-slate-200/80 shrink-0">
            <HealthGauge score={portfolioHealth.score} status={portfolioHealth.status} size={96} />
            <div className="space-y-1.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Portfolio Health
              </p>
              <p className="text-sm font-bold text-slate-900">
                {portfolioHealth.score}/100 · {portfolioHealth.status}
              </p>
              <p className="text-xs text-slate-500 max-w-[180px] leading-snug">
                Weighted average across {projects.total}{' '}
                {projects.total === 1 ? 'project' : 'projects'}
              </p>
            </div>
          </div>
        </div>

        {/* Integrated Critical Alert Strip (if any critical open bugs exist) */}
        {bugs.criticalOpen > 0 && (
          <div className="px-6 py-3 bg-red-50 border-t border-red-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <AlertTriangle className="w-4 h-4 text-[#EA4335] shrink-0" />
              <p className="text-xs font-medium text-red-800">
                <span className="font-bold">Critical Defect Alert:</span> {bugs.criticalOpen}{' '}
                unresolved critical {bugs.criticalOpen === 1 ? 'bug is' : 'bugs are'} lowering
                project stability scores.
              </p>
            </div>
            <Link
              to="/bugs?severity=Critical&status=Open"
              className="text-xs font-semibold text-[#EA4335] hover:underline inline-flex items-center gap-1 shrink-0"
            >
              Triage critical bugs
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        )}
      </Card>

      {/* 2. Bento KPI Metric Strip with Live Segmented Micro-Bars */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <BentoKpiCard
          title="Projects"
          value={projects.total}
          pill={`${projects.active} Active`}
          pillTone="purple"
          subtitle={`${projects.completed} completed · ${projects.onHold} on hold`}
          icon={FolderKanban}
          iconBg="bg-[#E8F0FE]"
          iconColor="text-[#1A73E8]"
          to="/projects"
          segments={[
            { label: 'Active', value: projects.active, colorClass: 'bg-[#1A73E8]' },
            { label: 'Completed', value: projects.completed, colorClass: 'bg-emerald-500' },
            { label: 'On Hold', value: projects.onHold, colorClass: 'bg-amber-400' },
          ]}
        />
        <BentoKpiCard
          title="Sprint Completion"
          value={`${taskCompletionPct}%`}
          pill={`${tasks.completed}/${tasks.total}`}
          pillTone="green"
          subtitle={`${tasks.inProgress} in progress · ${tasks.pending} in backlog`}
          icon={CheckCircle2}
          iconBg="bg-emerald-50"
          iconColor="text-emerald-600"
          to="/tasks"
          segments={[
            { label: 'Done', value: tasks.completed, colorClass: 'bg-emerald-500' },
            { label: 'In Progress', value: tasks.inProgress, colorClass: 'bg-[#1A73E8]' },
            { label: 'To Do', value: tasks.pending, colorClass: 'bg-slate-300' },
          ]}
        />
        <BentoKpiCard
          title="Defect Tracker"
          value={bugs.total}
          pill={bugs.criticalOpen > 0 ? `${bugs.criticalOpen} Critical` : `${bugs.open} Open`}
          pillTone={bugs.criticalOpen > 0 ? 'red' : bugs.open > 0 ? 'amber' : 'green'}
          subtitle={`${bugs.open} open · ${bugs.inProgress} triaging · ${bugs.resolved} resolved`}
          icon={Bug}
          iconBg="bg-red-50"
          iconColor="text-[#EA4335]"
          to="/bugs"
          segments={[
            { label: 'Open', value: bugs.open, colorClass: 'bg-red-500' },
            { label: 'In Progress', value: bugs.inProgress, colorClass: 'bg-amber-400' },
            { label: 'Resolved', value: bugs.resolved, colorClass: 'bg-emerald-500' },
          ]}
        />
        <BentoKpiCard
          title="Schedule Adherence"
          value={`${onTimePct}%`}
          pill={tasks.overdue > 0 ? `${tasks.overdue} Overdue` : 'On Track'}
          pillTone={tasks.overdue > 0 ? 'red' : 'green'}
          subtitle={
            tasks.overdue > 0
              ? `${tasks.overdue} ${tasks.overdue === 1 ? 'task' : 'tasks'} past due date`
              : 'Zero overdue deliverables'
          }
          icon={Clock}
          iconBg={tasks.overdue > 0 ? 'bg-amber-50' : 'bg-emerald-50'}
          iconColor={tasks.overdue > 0 ? 'text-amber-600' : 'text-emerald-600'}
          to="/tasks"
          segments={[
            { label: 'On Time', value: Math.max(0, tasks.total - tasks.overdue), colorClass: 'bg-emerald-500' },
            { label: 'Overdue', value: tasks.overdue, colorClass: 'bg-red-500' },
          ]}
        />
      </div>

      {/* 3. Analytics Row: 7-Day Task Velocity (Area/Bar Toggle) + Interactive Task Status Donut */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2 flex flex-col justify-between">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-semibold text-slate-900">7-Day Sprint Velocity</h2>
                <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                  Real Timestamps
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Daily tasks created vs. completed across your accessible projects
              </p>
            </div>

            <div className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-50 p-0.5 self-start">
              <button
                type="button"
                onClick={() => setVelocityChartType('area')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-lg transition-all ${
                  velocityChartType === 'area'
                    ? 'bg-white text-[#1A73E8] shadow-2xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <TrendingUp className="w-3.5 h-3.5" />
                Area
              </button>
              <button
                type="button"
                onClick={() => setVelocityChartType('bar')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-lg transition-all ${
                  velocityChartType === 'bar'
                    ? 'bg-white text-[#1A73E8] shadow-2xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <BarChart3 className="w-3.5 h-3.5" />
                Bar
              </button>
            </div>
          </div>

          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              {velocityChartType === 'area' ? (
                <AreaChart data={trendData} margin={{ top: 8, right: 12, left: -22, bottom: 0 }}>
                  <defs>
                    <linearGradient id="gradCreated" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#1A73E8" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="#1A73E8" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="gradCompleted" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#34A853" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="#34A853" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 12, fill: tickColor }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: tickColor }} axisLine={false} tickLine={false} />
                  <Tooltip content={<CustomTooltip isDark={isDark} />} />
                  <Area
                    type="monotone"
                    dataKey="created"
                    name="Created"
                    stroke="#1A73E8"
                    strokeWidth={2.5}
                    fill="url(#gradCreated)"
                    activeDot={{ r: 5 }}
                  />
                  <Area
                    type="monotone"
                    dataKey="completed"
                    name="Completed"
                    stroke="#34A853"
                    strokeWidth={2.5}
                    fill="url(#gradCompleted)"
                    activeDot={{ r: 5 }}
                  />
                </AreaChart>
              ) : (
                <BarChart data={trendData} margin={{ top: 8, right: 12, left: -22, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 12, fill: tickColor }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: tickColor }} axisLine={false} tickLine={false} />
                  <Tooltip content={<CustomTooltip isDark={isDark} />} />
                  <Bar dataKey="created" name="Created" fill="#1A73E8" radius={[6, 6, 0, 0]} maxBarSize={24} />
                  <Bar dataKey="completed" name="Completed" fill="#34A853" radius={[6, 6, 0, 0]} maxBarSize={24} />
                </BarChart>
              )}
            </ResponsiveContainer>
          </div>

          <div className="flex items-center gap-5 pt-4 mt-2 border-t border-slate-100 text-xs text-slate-500">
            <span className="inline-flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[#1A73E8]" />
              Tasks Created
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[#34A853]" />
              Tasks Completed
            </span>
          </div>
        </Card>

        {/* Task Status Donut with Center KPI Counter + Stat Breakdown */}
        <Card className="flex flex-col justify-between">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Workflow Distribution</h2>
            <p className="text-xs text-slate-500 mt-0.5">Live task split across Kanban stages</p>
          </div>

          {taskBreakdown.length === 0 ? (
            <div className="py-12 text-center">
              <p className="text-xs text-slate-400">No tasks created yet.</p>
              <Button
                variant="outline"
                size="xs"
                className="mt-3"
                disabled={allProjects.length === 0}
                onClick={() => setTaskModalOpen(true)}
              >
                Create first task
              </Button>
            </div>
          ) : (
            <>
              <div className="h-48 relative my-2">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={taskBreakdown}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={56}
                      outerRadius={78}
                      paddingAngle={4}
                      stroke="none"
                    >
                      {taskBreakdown.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip content={<CustomTooltip isDark={isDark} />} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                  <span className="text-2xl font-bold text-slate-900 tabular-nums leading-none">
                    {tasks.total}
                  </span>
                  <span className="text-[11px] font-medium text-slate-400 mt-1">Total Tasks</span>
                </div>
              </div>

              <div className="space-y-2.5 pt-2 border-t border-slate-100">
                {taskStatusAll.map((item) => {
                  const pct = tasks.total > 0 ? Math.round((item.value / tasks.total) * 100) : 0;
                  return (
                    <div key={item.name} className="flex items-center justify-between text-xs">
                      <span className="inline-flex items-center gap-2 text-slate-600 font-medium">
                        <span
                          className="w-2.5 h-2.5 rounded-full"
                          style={{ backgroundColor: item.color }}
                        />
                        {item.name}
                      </span>
                      <span className="tabular-nums text-slate-500">
                        <strong className="text-slate-900">{item.value}</strong> ({pct}%)
                      </span>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </Card>
      </div>

      {/* 4. Portfolio Health & Delivery Matrix + Bug Severity Meter Card */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2" padding="p-0">
          <div className="px-6 py-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Portfolio Health &amp; Delivery</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Compare sprint progress and explainable health scores across projects
              </p>
            </div>
            <div className="flex items-center gap-2.5">
              <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-0.5">
                <button
                  type="button"
                  onClick={() => setPortfolioView('cards')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-lg transition-all ${
                    portfolioView === 'cards'
                      ? 'bg-white text-[#1A73E8] shadow-2xs'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" />
                  Overview
                </button>
                <button
                  type="button"
                  onClick={() => setPortfolioView('chart')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-lg transition-all ${
                    portfolioView === 'chart'
                      ? 'bg-white text-[#1A73E8] shadow-2xs'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <BarChart3 className="w-3.5 h-3.5" />
                  Chart
                </button>
              </div>
              <Link
                to="/projects"
                className="text-xs font-semibold text-[#1A73E8] hover:underline whitespace-nowrap"
              >
                All →
              </Link>
            </div>
          </div>

          {(stats?.recentProjects || []).length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={FolderKanban}
                title="No projects yet"
                description="Launch your first engineering project to track tasks, bugs, and real-time health."
                action={
                  <Button size="sm" onClick={() => setProjectModalOpen(true)}>
                    <Plus className="w-4 h-4" />
                    Create Project
                  </Button>
                }
              />
            </div>
          ) : portfolioView === 'cards' ? (
            <div className="divide-y divide-slate-100">
              {stats.recentProjects.map((project) => (
                <Link
                  key={project._id}
                  to={`/projects/${project._id}`}
                  className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors group"
                >
                  <div className="flex items-start gap-3.5 min-w-0 flex-1">
                    <div className="w-10 h-10 rounded-xl bg-[#E8F0FE] border border-[#D2E3FC] text-[#1A73E8] font-bold text-xs flex items-center justify-center shrink-0 mt-0.5">
                      {project.name.slice(0, 2).toUpperCase()}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-semibold text-slate-900 group-hover:text-[#1A73E8] transition-colors truncate">
                          {project.name}
                        </span>
                        <Badge value={project.status} dot>
                          {project.status}
                        </Badge>
                      </div>
                      <div className="flex flex-wrap items-center gap-3 mt-1.5 text-xs text-slate-500">
                        <span className="inline-flex items-center gap-1.5">
                          <Avatar name={project.owner?.name} size="xs" />
                          {project.owner?.name}
                        </span>
                        <span>·</span>
                        <span>
                          {project.completedTaskCount}/{project.taskCount} tasks
                        </span>
                        <span>·</span>
                        <span>{project.openBugCount} open bugs</span>
                        <span>·</span>
                        <span className="tabular-nums">Due {formatDate(project.deadline)}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-4 sm:w-56 shrink-0">
                    <div className="flex-1">
                      <div className="flex items-center justify-between text-[11px] mb-1">
                        <span className="text-slate-400 font-medium">Progress</span>
                        <span className="font-semibold text-slate-800 tabular-nums">
                          {project.progress}%
                        </span>
                      </div>
                      <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[#1A73E8] rounded-full transition-all duration-500"
                          style={{ width: `${project.progress}%` }}
                        />
                      </div>
                    </div>
                    <HealthBadge health={project.health} showLabel={false} />
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <div className="p-6 h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={projectProgress} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: tickColor }} axisLine={false} tickLine={false} />
                  <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 11, fill: tickColor }} axisLine={false} tickLine={false} />
                  <Tooltip content={<CustomTooltip isDark={isDark} unit="%" />} />
                  <Bar dataKey="progress" name="Delivery Progress" fill="#1A73E8" radius={[6, 6, 0, 0]} maxBarSize={26} />
                  <Bar dataKey="healthScore" name="Health Score" fill="#34A853" radius={[6, 6, 0, 0]} maxBarSize={26} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        {/* Bug Severity Interactive Meter Card */}
        <Card className="flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-5">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">Bug Severity Radar</h2>
                <p className="text-xs text-slate-500 mt-0.5">Click a severity to triage</p>
              </div>
              <Link to="/bugs" className="text-xs font-semibold text-[#1A73E8] hover:underline">
                Tracker →
              </Link>
            </div>

            {bugs.total === 0 ? (
              <div className="py-12 text-center">
                <p className="text-xs text-slate-400">Zero bugs logged across your workspace.</p>
              </div>
            ) : (
              <div className="space-y-4">
                {[...bugBreakdown].reverse().map((item) => {
                  const pct = bugs.total > 0 ? Math.round((item.value / bugs.total) * 100) : 0;
                  return (
                    <Link
                      key={item.name}
                      to={`/bugs?severity=${item.name}`}
                      className="block group"
                    >
                      <div className="flex items-center justify-between text-xs mb-1.5">
                        <span className="inline-flex items-center gap-2 font-semibold text-slate-700 group-hover:text-[#1A73E8] transition-colors">
                          <span
                            className="w-2.5 h-2.5 rounded-full"
                            style={{ backgroundColor: item.color }}
                          />
                          {item.name}
                        </span>
                        <span className="tabular-nums text-slate-500">
                          <strong className="text-slate-900">{item.value}</strong> ({pct}%)
                        </span>
                      </div>
                      <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{ width: `${Math.max(item.value > 0 ? 6 : 0, pct)}%`, backgroundColor: item.color }}
                        />
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>

          <div className="grid grid-cols-3 gap-2 pt-5 mt-5 border-t border-slate-100 text-center">
            <div className="rounded-xl bg-red-50/70 py-2.5 px-2">
              <p className="text-base font-bold text-red-700 tabular-nums">{bugs.open}</p>
              <p className="text-[11px] text-slate-500 font-medium">Open</p>
            </div>
            <div className="rounded-xl bg-blue-50 py-2.5 px-2">
              <p className="text-base font-bold text-blue-700 tabular-nums">{bugs.inProgress}</p>
              <p className="text-[11px] text-slate-500 font-medium">Fixing</p>
            </div>
            <div className="rounded-xl bg-emerald-50 py-2.5 px-2">
              <p className="text-base font-bold text-emerald-700 tabular-nums">{bugs.resolved}</p>
              <p className="text-[11px] text-slate-500 font-medium">Resolved</p>
            </div>
          </div>
        </Card>
      </div>

      {/* 5. Action Center: Overdue Quick-Resolve Queue + Connected Activity Timeline */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Overdue Action Queue */}
        <Card padding="p-0" className="overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Overdue Action Queue</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Mark overdue deliverables Done right from the dashboard
              </p>
            </div>
            <Badge tone={tasks.overdue > 0 ? 'red' : 'green'}>
              {tasks.overdue} {tasks.overdue === 1 ? 'task' : 'tasks'}
            </Badge>
          </div>

          <div className="divide-y divide-slate-100">
            {(stats?.overdueTasks || []).length === 0 ? (
              <div className="py-12 px-6 text-center">
                <div className="w-10 h-10 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto mb-3">
                  <Check className="w-5 h-5" />
                </div>
                <p className="text-sm font-semibold text-slate-800">All caught up!</p>
                <p className="text-xs text-slate-400 mt-1">
                  No overdue tasks right now. Great sprint execution.
                </p>
              </div>
            ) : (
              stats.overdueTasks.map((task) => {
                const daysLate = getDaysOverdue(task.dueDate);
                return (
                  <div
                    key={task._id}
                    className="px-6 py-3.5 flex items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-semibold text-slate-900 truncate">{task.title}</p>
                        <Badge value={task.priority}>{task.priority}</Badge>
                      </div>
                      <div className="flex items-center gap-2 mt-1 text-xs text-slate-500">
                        <span className="truncate">{task.project?.name}</span>
                        <span>·</span>
                        <span className="text-red-600 font-semibold tabular-nums shrink-0">
                          {daysLate}d overdue
                        </span>
                        {task.assignedTo && (
                          <>
                            <span>·</span>
                            <span className="truncate">{task.assignedTo.name}</span>
                          </>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={completingTaskId === task._id}
                      onClick={() => handleQuickCompleteTask(task)}
                      title="Mark task as Done"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-emerald-50 hover:border-emerald-200 hover:text-emerald-700 text-xs font-semibold text-slate-600 transition-colors shrink-0 disabled:opacity-50"
                    >
                      <Check className="w-3.5 h-3.5" />
                      Done
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </Card>

        {/* Connected Activity Timeline */}
        <Card padding="p-0" className="overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Engineering Activity Stream</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Live backend-recorded updates across your workspace
              </p>
            </div>
            <Link to="/activity" className="text-xs font-semibold text-[#1A73E8] hover:underline">
              Full log →
            </Link>
          </div>

          <div className="p-6">
            {(stats?.recentActivities || []).length === 0 ? (
              <div className="py-8 text-center">
                <History className="w-6 h-6 text-slate-300 mx-auto mb-2" />
                <p className="text-xs text-slate-400">No workspace events recorded yet.</p>
              </div>
            ) : (
              <ol className="relative space-y-4 before:absolute before:left-[15px] before:top-2 before:bottom-2 before:w-px before:bg-slate-200">
                {stats.recentActivities.slice(0, 6).map((act) => {
                  const style = ACTIVITY_DOT[act.entityType] || ACTIVITY_DOT.Project;
                  const Icon = style.icon;
                  return (
                    <li key={act._id} className="relative pl-10">
                      <span
                        className={`absolute left-0 top-0.5 w-8 h-8 rounded-full ${style.bg} ring-4 ring-white flex items-center justify-center`}
                      >
                        <Icon className={`w-3.5 h-3.5 ${style.color}`} />
                      </span>
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-slate-800 leading-relaxed">
                            {describeActivity(act)}
                          </p>
                          <p className="text-[11px] text-slate-400 mt-0.5">
                            {formatRelativeTime(act.createdAt)}
                            {act.project?.name ? ` · ${act.project.name}` : ''}
                          </p>
                        </div>
                        <Badge tone="neutral">{act.entityType}</Badge>
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
          </div>
        </Card>
      </div>

      {/* Quick Action Modals directly from Dashboard */}
      <ProjectFormModal
        isOpen={projectModalOpen}
        onClose={() => setProjectModalOpen(false)}
        teamMembers={teamMembers}
        onSaved={() => fetchDashboard(true)}
      />
      <TaskFormModal
        isOpen={taskModalOpen}
        onClose={() => setTaskModalOpen(false)}
        projects={allProjects}
        onSaved={() => fetchDashboard(true)}
      />
      <BugFormModal
        isOpen={bugModalOpen}
        onClose={() => setBugModalOpen(false)}
        projects={allProjects}
        onSaved={() => fetchDashboard(true)}
      />
    </div>
  );
}
