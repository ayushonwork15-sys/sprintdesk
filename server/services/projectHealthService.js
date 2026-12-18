/**
 * Custom Project Health Analytics Service
 *
 * Formula:
 *   Health Score = (0.6 * C) + (0.2 * D) + (0.2 * B)
 *
 * Where:
 *   C = percentage of completed tasks (status === 'Done')
 *   D = percentage of tasks that are NOT overdue (dueDate in past & status !== 'Done')
 *   B = percentage of bugs that are NOT both Critical and Open
 *
 * Assumptions & Safe Edge-Case Handling:
 *   - This is a custom, explainable SprintDesk engineering metric (not an industry-standard index).
 *   - If a project has 0 tasks, C and D default to 100 (no overdue or incomplete work yet).
 *   - If a project has 0 bugs, B defaults to 100 (no critical open defects).
 *   - Tasks without a dueDate are treated as not overdue.
 *   - Scores are clamped to [0, 100] and rounded to the nearest integer.
 *
 * Interpretation:
 *   80-100: Healthy
 *   60-79:  Needs Attention
 *   0-59:   At Risk
 */

const isTaskOverdue = (task, now = new Date()) => {
  if (!task || !task.dueDate || task.status === 'Done') {
    return false;
  }
  return new Date(task.dueDate).getTime() < now.getTime();
};

const calculateProjectHealth = (tasks = [], bugs = [], now = new Date()) => {
  const totalTasks = tasks.length;
  const completedTasks = tasks.filter((t) => t.status === 'Done').length;
  const overdueTasks = tasks.filter((t) => isTaskOverdue(t, now)).length;
  const onTimeTasks = totalTasks - overdueTasks;

  const totalBugs = bugs.length;
  const criticalOpenBugs = bugs.filter(
    (b) => b.severity === 'Critical' && b.status === 'Open'
  ).length;
  const nonCriticalOpenBugs = totalBugs - criticalOpenBugs;

  const C = totalTasks === 0 ? 100 : (completedTasks / totalTasks) * 100;
  const D = totalTasks === 0 ? 100 : (onTimeTasks / totalTasks) * 100;
  const B = totalBugs === 0 ? 100 : (nonCriticalOpenBugs / totalBugs) * 100;

  const rawScore = 0.6 * C + 0.2 * D + 0.2 * B;
  const score = Math.max(0, Math.min(100, Math.round(rawScore)));

  let status = 'At Risk';
  if (score >= 80) {
    status = 'Healthy';
  } else if (score >= 60) {
    status = 'Needs Attention';
  }

  return {
    score,
    status,
    breakdown: {
      completionRate: Math.round(C),
      onTimeRate: Math.round(D),
      bugStabilityRate: Math.round(B),
      totalTasks,
      completedTasks,
      overdueTasks,
      totalBugs,
      criticalOpenBugs,
    },
    formulaNote:
      'Custom SprintDesk metric: Health Score = (0.6 × Task Completion %) + (0.2 × On-Time Task %) + (0.2 × Non-Critical Open Bug %). Empty task/bug sets default their component to 100%.',
  };
};

module.exports = { calculateProjectHealth, isTaskOverdue };
