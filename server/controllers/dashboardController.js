const Project = require('../models/Project');
const Task = require('../models/Task');
const Bug = require('../models/Bug');
const ActivityLog = require('../models/ActivityLog');
const asyncHandler = require('../utils/asyncHandler');
const sendResponse = require('../utils/response');
const { isAdmin } = require('../middleware/roleMiddleware');
const { getAccessibleProjectsFilter } = require('../services/accessService');
const { calculateProjectHealth, isTaskOverdue } = require('../services/projectHealthService');

const getDashboardStats = asyncHandler(async (req, res) => {
  const projectFilter = getAccessibleProjectsFilter(req.user);
  const projects = await Project.find(projectFilter)
    .populate('owner', 'name email role')
    .populate('members', 'name email role')
    .sort({ updatedAt: -1 });

  const projectIds = projects.map((p) => p._id);

  const activityQuery = isAdmin(req.user)
    ? {}
    : {
        $or: [
          { project: { $in: projectIds } },
          { project: null, actor: req.user._id },
        ],
      };

  const [tasks, bugs, recentActivities] = await Promise.all([
    Task.find({ project: { $in: projectIds } })
      .populate('project', 'name status')
      .populate('assignedTo', 'name email')
      .sort({ dueDate: 1, createdAt: -1 }),
    Bug.find({ project: { $in: projectIds } })
      .select('project severity status createdAt')
      .lean(),
    ActivityLog.find(activityQuery)
      .populate('actor', 'name email role')
      .populate('project', 'name')
      .sort({ createdAt: -1 })
      .limit(10),
  ]);

  const now = new Date();

  const projectSummary = {
    total: projects.length,
    active: projects.filter((p) => p.status === 'Active').length,
    completed: projects.filter((p) => p.status === 'Completed').length,
    onHold: projects.filter((p) => p.status === 'On Hold').length,
  };

  const overdueTaskDocs = tasks.filter((t) => isTaskOverdue(t, now));

  const taskSummary = {
    total: tasks.length,
    completed: tasks.filter((t) => t.status === 'Done').length,
    inProgress: tasks.filter((t) => t.status === 'In Progress').length,
    pending: tasks.filter((t) => t.status === 'To Do').length,
    overdue: overdueTaskDocs.length,
  };

  const bugSummary = {
    total: bugs.length,
    open: bugs.filter((b) => b.status === 'Open').length,
    inProgress: bugs.filter((b) => b.status === 'In Progress').length,
    resolved: bugs.filter((b) => b.status === 'Resolved').length,
    critical: bugs.filter((b) => b.severity === 'Critical').length,
    criticalOpen: bugs.filter((b) => b.severity === 'Critical' && b.status === 'Open').length,
  };

  const tasksByProject = new Map();
  const bugsByProject = new Map();

  for (const t of tasks) {
    const pid = String(t.project?._id || t.project);
    if (!tasksByProject.has(pid)) tasksByProject.set(pid, []);
    tasksByProject.get(pid).push(t);
  }

  for (const b of bugs) {
    const pid = String(b.project);
    if (!bugsByProject.has(pid)) bugsByProject.set(pid, []);
    bugsByProject.get(pid).push(b);
  }

  const recentProjects = projects.slice(0, 5).map((p) => {
    const pid = String(p._id);
    const pTasks = tasksByProject.get(pid) || [];
    const pBugs = bugsByProject.get(pid) || [];
    const completed = pTasks.filter((t) => t.status === 'Done').length;
    const progress = pTasks.length === 0 ? 0 : Math.round((completed / pTasks.length) * 100);

    return {
      _id: p._id,
      name: p.name,
      description: p.description,
      status: p.status,
      deadline: p.deadline,
      owner: p.owner,
      memberCount: p.members.length,
      progress,
      taskCount: pTasks.length,
      completedTaskCount: completed,
      openBugCount: pBugs.filter((b) => b.status !== 'Resolved').length,
      health: calculateProjectHealth(pTasks, pBugs, now),
    };
  });

  const overdueTasks = overdueTaskDocs.slice(0, 6).map((t) => ({
    ...t.toJSON(),
    isOverdue: true,
  }));

  return sendResponse(res, {
    statusCode: 200,
    message: 'Dashboard statistics retrieved successfully.',
    data: {
      projects: projectSummary,
      tasks: taskSummary,
      bugs: bugSummary,
      recentProjects,
      recentActivities,
      overdueTasks,
    },
  });
});

const getDashboardAnalytics = asyncHandler(async (req, res) => {
  const projectFilter = getAccessibleProjectsFilter(req.user);
  const projects = await Project.find(projectFilter)
    .select('name status deadline')
    .sort({ createdAt: -1 })
    .lean();

  const projectIds = projects.map((p) => p._id);

  const [tasks, bugs] = await Promise.all([
    Task.find({ project: { $in: projectIds } })
      .select('project status priority dueDate createdAt updatedAt')
      .lean(),
    Bug.find({ project: { $in: projectIds } })
      .select('project severity status createdAt')
      .lean(),
  ]);

  const now = new Date();

  const taskStatusBreakdown = [
    { name: 'To Do', value: tasks.filter((t) => t.status === 'To Do').length, color: '#9AA0A6' },
    {
      name: 'In Progress',
      value: tasks.filter((t) => t.status === 'In Progress').length,
      color: '#4285F4',
    },
    { name: 'Done', value: tasks.filter((t) => t.status === 'Done').length, color: '#34A853' },
  ];

  const bugSeverityBreakdown = [
    { name: 'Low', value: bugs.filter((b) => b.severity === 'Low').length, color: '#4285F4' },
    { name: 'Medium', value: bugs.filter((b) => b.severity === 'Medium').length, color: '#FBBC04' },
    { name: 'High', value: bugs.filter((b) => b.severity === 'High').length, color: '#F97316' },
    {
      name: 'Critical',
      value: bugs.filter((b) => b.severity === 'Critical').length,
      color: '#EA4335',
    },
  ];

  const tasksByProject = new Map();
  const bugsByProject = new Map();
  for (const t of tasks) {
    const pid = String(t.project);
    if (!tasksByProject.has(pid)) tasksByProject.set(pid, []);
    tasksByProject.get(pid).push(t);
  }
  for (const b of bugs) {
    const pid = String(b.project);
    if (!bugsByProject.has(pid)) bugsByProject.set(pid, []);
    bugsByProject.get(pid).push(b);
  }

  const projectProgress = projects.slice(0, 8).map((p) => {
    const pid = String(p._id);
    const pTasks = tasksByProject.get(pid) || [];
    const pBugs = bugsByProject.get(pid) || [];
    const completed = pTasks.filter((t) => t.status === 'Done').length;
    const progress = pTasks.length === 0 ? 0 : Math.round((completed / pTasks.length) * 100);
    const health = calculateProjectHealth(pTasks, pBugs, now);

    return {
      id: p._id,
      name: p.name.length > 20 ? `${p.name.slice(0, 18)}…` : p.name,
      fullName: p.name,
      status: p.status,
      progress,
      completedTasks: completed,
      totalTasks: pTasks.length,
      healthScore: health.score,
      healthStatus: health.status,
    };
  });

  // 7-day task creation & completion trend based strictly on real MongoDB timestamps
  const dayBuckets = [];
  for (let offset = 6; offset >= 0; offset -= 1) {
    const dayDate = new Date(now);
    dayDate.setHours(0, 0, 0, 0);
    dayDate.setDate(dayDate.getDate() - offset);
    const nextDay = new Date(dayDate);
    nextDay.setDate(nextDay.getDate() + 1);

    const createdCount = tasks.filter((t) => {
      const ts = new Date(t.createdAt).getTime();
      return ts >= dayDate.getTime() && ts < nextDay.getTime();
    }).length;

    const completedCount = tasks.filter((t) => {
      if (t.status !== 'Done') return false;
      const ts = new Date(t.updatedAt || t.createdAt).getTime();
      return ts >= dayDate.getTime() && ts < nextDay.getTime();
    }).length;

    dayBuckets.push({
      date: dayDate.toISOString().slice(0, 10),
      label: dayDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      created: createdCount,
      completed: completedCount,
    });
  }

  return sendResponse(res, {
    statusCode: 200,
    message: 'Dashboard analytics retrieved successfully.',
    data: {
      taskStatusBreakdown,
      bugSeverityBreakdown,
      projectProgress,
      taskCompletionTrend: dayBuckets,
    },
  });
});

module.exports = {
  getDashboardStats,
  getDashboardAnalytics,
};
