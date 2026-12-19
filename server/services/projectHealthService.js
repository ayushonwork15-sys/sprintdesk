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
