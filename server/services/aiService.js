const Project = require('../models/Project');
const Task = require('../models/Task');
const Bug = require('../models/Bug');
const { getAccessibleProjectsFilter } = require('./accessService');
const { calculateProjectHealth, isTaskOverdue } = require('./projectHealthService');

const DEFAULT_GEMINI_MODEL = 'gemini-flash-lite-latest';
const FALLBACK_GEMINI_MODELS = [
  'gemini-flash-lite-latest',
  'gemini-flash-latest',
  'gemini-3.5-flash',
];

const isGeminiConfigured = () => {
  const key = process.env.GEMINI_API_KEY;
  return Boolean(key && key.trim().length > 10 && !key.includes('your_gemini_api_key'));
};

const getConfiguredModel = () => (process.env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL).trim();

const buildWorkspaceContext = async (user) => {
  const projectFilter = getAccessibleProjectsFilter(user);
  const projects = await Project.find(projectFilter)
    .populate('owner', 'name email role')
    .populate('members', 'name email role jobTitle')
    .sort({ updatedAt: -1 })
    .lean();

  const projectIds = projects.map((p) => p._id);

  const [tasks, bugs] = await Promise.all([
    Task.find({ project: { $in: projectIds } })
      .populate('project', 'name status')
      .populate('assignedTo', 'name email role')
      .sort({ dueDate: 1, createdAt: -1 })
      .lean(),
    Bug.find({ project: { $in: projectIds } })
      .populate('project', 'name')
      .populate('assignedTo', 'name email')
      .populate('reportedBy', 'name')
      .sort({ createdAt: -1 })
      .lean(),
  ]);

  const now = new Date();
  const tasksByProject = new Map();
  const bugsByProject = new Map();

  for (const t of tasks) {
    const pid = String(t.project?._id || t.project);
    if (!tasksByProject.has(pid)) tasksByProject.set(pid, []);
    tasksByProject.get(pid).push(t);
  }
  for (const b of bugs) {
    const pid = String(b.project?._id || b.project);
    if (!bugsByProject.has(pid)) bugsByProject.set(pid, []);
    bugsByProject.get(pid).push(b);
  }

  const projectSummaries = projects.map((p) => {
    const pid = String(p._id);
    const pTasks = tasksByProject.get(pid) || [];
    const pBugs = bugsByProject.get(pid) || [];
    const completed = pTasks.filter((t) => t.status === 'Done').length;
    const overdue = pTasks.filter((t) => isTaskOverdue(t, now)).length;
    const openBugs = pBugs.filter((b) => b.status !== 'Resolved').length;
    const criticalOpen = pBugs.filter((b) => b.severity === 'Critical' && b.status === 'Open').length;
    const health = calculateProjectHealth(pTasks, pBugs, now);

    return {
      name: p.name,
      status: p.status,
      owner: p.owner?.name || 'Unknown',
      deadline: p.deadline ? new Date(p.deadline).toISOString().slice(0, 10) : null,
      progressPct: pTasks.length === 0 ? 0 : Math.round((completed / pTasks.length) * 100),
      totalTasks: pTasks.length,
      completedTasks: completed,
      overdueTasks: overdue,
      openBugs,
      criticalOpenBugs: criticalOpen,
      healthScore: health.score,
      healthStatus: health.status,
    };
  });

  const overdueTasks = tasks
    .filter((t) => isTaskOverdue(t, now))
    .slice(0, 12)
    .map((t) => ({
      title: t.title,
      project: t.project?.name || 'Unknown',
      priority: t.priority,
      status: t.status,
      assignedTo: t.assignedTo?.name || 'Unassigned',
      dueDate: t.dueDate ? new Date(t.dueDate).toISOString().slice(0, 10) : null,
    }));

  const openBugs = bugs
    .filter((b) => b.status !== 'Resolved')
    .slice(0, 12)
    .map((b) => ({
      title: b.title,
      project: b.project?.name || 'Unknown',
      severity: b.severity,
      status: b.status,
      assignedTo: b.assignedTo?.name || 'Unassigned',
      reportedBy: b.reportedBy?.name || 'Unknown',
    }));

  // Compute workload map across accessible projects
  const workloadMap = new Map();
  for (const t of tasks) {
    const name = t.assignedTo?.name || 'Unassigned';
    if (!workloadMap.has(name)) {
      workloadMap.set(name, { name, totalTasks: 0, doneTasks: 0, inProgressTasks: 0, overdueTasks: 0, openBugs: 0 });
    }
    const entry = workloadMap.get(name);
    entry.totalTasks += 1;
    if (t.status === 'Done') entry.doneTasks += 1;
    if (t.status === 'In Progress') entry.inProgressTasks += 1;
    if (isTaskOverdue(t, now)) entry.overdueTasks += 1;
  }
  for (const b of bugs) {
    if (b.status === 'Resolved') continue;
    const name = b.assignedTo?.name || 'Unassigned';
    if (!workloadMap.has(name)) {
      workloadMap.set(name, { name, totalTasks: 0, doneTasks: 0, inProgressTasks: 0, overdueTasks: 0, openBugs: 0 });
    }
    workloadMap.get(name).openBugs += 1;
  }

  const avgHealth =
    projectSummaries.length === 0
      ? 100
      : Math.round(projectSummaries.reduce((acc, p) => acc + p.healthScore, 0) / projectSummaries.length);

  return {
    viewer: {
      name: user.name,
      role: user.role,
      jobTitle: user.jobTitle || 'Software Engineer',
    },
    stats: {
      totalProjects: projectSummaries.length,
      activeProjects: projectSummaries.filter((p) => p.status === 'Active').length,
      totalTasks: tasks.length,
      completedTasks: tasks.filter((t) => t.status === 'Done').length,
      inProgressTasks: tasks.filter((t) => t.status === 'In Progress').length,
      overdueTasks: overdueTasks.length,
      totalBugs: bugs.length,
      openBugs: openBugs.length,
      criticalOpenBugs: bugs.filter((b) => b.severity === 'Critical' && b.status === 'Open').length,
      avgHealthScore: avgHealth,
    },
    projects: projectSummaries,
    overdueTasks,
    openBugs,
    workload: Array.from(workloadMap.values()),
  };
};

const callGeminiApi = async ({ message, history = [], workspaceContext }) => {
  const apiKey = process.env.GEMINI_API_KEY.trim();
  const preferred = getConfiguredModel();
  const modelsToTry = [preferred, ...FALLBACK_GEMINI_MODELS.filter((m) => m !== preferred)];

  const systemPrompt = [
    'You are the SprintDesk Workspace Assistant, a practical engineering project management & bug triage assistant inside SprintDesk.',
    'You have access to the authenticated user\'s live, RBAC-scoped MongoDB workspace snapshot below.',
    'Rules:',
    '1. Ground your answers strictly in the provided workspace snapshot — cite exact project names, task titles, bug titles, health scores, and assignees.',
    '2. Never invent projects, tasks, bugs, or metrics that do not exist in the snapshot.',
    '3. Keep responses concise, structured with clean Markdown headings or bullet points, and actionable. Use plain text for formulas (do not use LaTeX $...$ notation).',
    '4. Remind the user when relevant that Health Score = 0.6*Completion + 0.2*OnTime + 0.2*BugStability.',
    '5. Only Admins can assign/reassign tasks in SprintDesk; respect the viewer\'s role.',
    '',
    'LIVE WORKSPACE SNAPSHOT (JSON):',
    JSON.stringify(workspaceContext),
  ].join('\n');

  const safeHistory = Array.isArray(history)
    ? history
        .slice(-10)
        .filter((m) => m && typeof m.content === 'string' && ['user', 'assistant'].includes(m.role))
        .map((m) => ({
          role: m.role === 'assistant' ? 'model' : 'user',
          parts: [{ text: m.content.slice(0, 2000) }],
        }))
    : [];

  const payload = {
    systemInstruction: {
      parts: [{ text: systemPrompt }],
    },
    contents: [
      ...safeHistory,
      {
        role: 'user',
        parts: [{ text: message }],
      },
    ],
    generationConfig: {
      temperature: 0.4,
      maxOutputTokens: 1024,
    },
  };

  let lastError = null;

  for (const model of modelsToTry) {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    const data = await response.json().catch(() => ({}));

    if (response.ok) {
      const text = data?.candidates?.[0]?.content?.parts
        ?.map((p) => p.text || '')
        .join('')
        .trim();

      if (text) {
        return {
          reply: text,
          mode: 'gemini',
          model,
        };
      }
    }

    const errMsg = data?.error?.message || `Gemini API returned HTTP ${response.status}`;
    lastError = new Error(errMsg);

    // If authentication or invalid key error, stop trying fallback models immediately
    if (response.status === 400 || response.status === 401 || response.status === 403) {
      break;
    }
  }

  throw lastError || new Error('Unable to generate response from Gemini API.');
};

// Honest deterministic DB-grounded assistant used only when GEMINI_API_KEY is not configured yet
const generateLocalWorkspaceReply = ({ message, workspaceContext }) => {
  const q = message.toLowerCase();
  const { stats, projects, overdueTasks, openBugs, workload, viewer } = workspaceContext;

  if (q.includes('standup') || q.includes('update') || q.includes('summary')) {
    const lines = [
      `### Daily Standup Draft (${viewer.name})`,
      `- **Portfolio Overview:** ${stats.activeProjects} active projects (${stats.totalProjects} total) with an average health score of **${stats.avgHealthScore}/100**.`,
      `- **Sprint Execution:** **${stats.completedTasks}/${stats.totalTasks}** tasks completed, **${stats.inProgressTasks}** currently in progress.`,
      `- **Blockers & Risks:** ${stats.overdueTasks} overdue tasks and ${stats.criticalOpenBugs} critical open bugs.`,
    ];
    if (overdueTasks.length > 0) {
      lines.push(
        '',
        '**Priority Follow-ups:**',
        ...overdueTasks
          .slice(0, 4)
          .map((t) => `- **${t.title}** (${t.project}) — *${t.priority}*, assigned to ${t.assignedTo}, due ${t.dueDate}`)
      );
    }
    if (openBugs.length > 0) {
      lines.push(
        '',
        '**Open Defects to Watch:**',
        ...openBugs
          .slice(0, 3)
          .map((b) => `- **[${b.severity}] ${b.title}** (${b.project}) — ${b.status}, assigned to ${b.assignedTo}`)
      );
    }
    return lines.join('\n');
  }

  if (q.includes('bug') || q.includes('critical') || q.includes('defect')) {
    if (openBugs.length === 0) {
      return `Great news — there are currently **0 open bugs** across your ${stats.totalProjects} accessible projects!`;
    }
    const lines = [
      `### Open Defect Triage (${stats.openBugs} Open · ${stats.criticalOpenBugs} Critical)`,
      ...openBugs.map(
        (b) =>
          `- **[${b.severity}] ${b.title}** — *${b.project}* · Status: \`${b.status}\` · Assignee: **${b.assignedTo}**`
      ),
      '',
      '**Recommendation:** Resolve `Critical + Open` bugs first because they directly reduce the `Bug Stability (20%)` component of your Project Health Score.',
    ];
    return lines.join('\n');
  }

  if (q.includes('health') || q.includes('risk') || q.includes('overdue') || q.includes('priority') || q.includes('first')) {
    const sorted = [...projects].sort((a, b) => a.healthScore - b.healthScore);
    const lines = [
      `### Workspace Risk & Health Audit (Avg: ${stats.avgHealthScore}/100)`,
      '',
      '**Projects Ranked by Risk (Lowest Health First):**',
      ...sorted.map(
        (p) =>
          `- **${p.name}** — Health: **${p.healthScore}/100 (${p.healthStatus})** · Progress: ${p.progressPct}% · Overdue: ${p.overdueTasks} · Critical Open Bugs: ${p.criticalOpenBugs}`
      ),
    ];
    if (overdueTasks.length > 0) {
      lines.push(
        '',
        '**Overdue Tasks Requiring Immediate Action:**',
        ...overdueTasks.map(
          (t) => `- **${t.title}** (*${t.project}*) — Assigned to **${t.assignedTo}**, due \`${t.dueDate}\``
        )
      );
    }
    return lines.join('\n');
  }

  if (q.includes('team') || q.includes('workload') || q.includes('balance') || q.includes('assign')) {
    if (workload.length === 0) {
      return 'No tasks or open bugs are currently assigned across your workspace.';
    }
    const lines = [
      '### Live Team Workload Distribution',
      ...workload.map(
        (w) =>
          `- **${w.name}:** ${w.doneTasks}/${w.totalTasks} tasks done (${w.inProgressTasks} in progress, ${w.overdueTasks} overdue) · ${w.openBugs} open bugs`
      ),
      '',
      viewer.role === 'Admin'
        ? '*As an Admin, you can rebalance task assignments directly from the Tasks board.*'
        : '*Note: Only Workspace Admins can reassign tasks between team members.*',
    ];
    return lines.join('\n');
  }

  return [
    `### SprintDesk Live Workspace Snapshot`,
    `Here is your current live status from MongoDB Atlas:`,
    `- **Projects:** ${stats.totalProjects} total (${stats.activeProjects} Active) · Avg Health: **${stats.avgHealthScore}/100**`,
    `- **Tasks:** ${stats.completedTasks}/${stats.totalTasks} completed · ${stats.inProgressTasks} in progress · **${stats.overdueTasks} overdue**`,
    `- **Bugs:** ${stats.openBugs} open (${stats.criticalOpenBugs} critical open) out of ${stats.totalBugs} total`,
    '',
    'Try asking about **workspace risks**, **overdue tasks**, **critical bugs**, a **daily standup draft**, or **team workload**. *(Add `GEMINI_API_KEY` to `server/.env` to unlock full free-form Google Gemini AI reasoning.)*',
  ].join('\n');
};

const generateCopilotReply = async ({ message, history, user }) => {
  const workspaceContext = await buildWorkspaceContext(user);

  if (isGeminiConfigured()) {
    const geminiResult = await callGeminiApi({ message, history, workspaceContext });
    return {
      ...geminiResult,
      contextSummary: workspaceContext.stats,
    };
  }

  return {
    reply: generateLocalWorkspaceReply({ message, workspaceContext }),
    mode: 'local-insights',
    model: 'MongoDB Live Insights',
    contextSummary: workspaceContext.stats,
  };
};

module.exports = {
  isGeminiConfigured,
  getConfiguredModel,
  buildWorkspaceContext,
  generateCopilotReply,
};
