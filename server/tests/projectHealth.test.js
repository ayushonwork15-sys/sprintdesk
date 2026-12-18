const { calculateProjectHealth } = require('../services/projectHealthService');

describe('Project Health Analytics Formula', () => {
  test('handles projects with zero tasks and zero bugs safely (defaults to 100 / Healthy)', () => {
    const result = calculateProjectHealth([], []);
    expect(result.score).toBe(100);
    expect(result.status).toBe('Healthy');
    expect(result.breakdown.completionRate).toBe(100);
    expect(result.breakdown.onTimeRate).toBe(100);
    expect(result.breakdown.bugStabilityRate).toBe(100);
  });

  test('computes weighted score accurately for mixed tasks and critical open bugs', () => {
    const now = new Date('2026-06-15T12:00:00Z');
    const tasks = [
      { status: 'Done', dueDate: '2026-06-10T00:00:00Z' },
      { status: 'Done', dueDate: '2026-06-20T00:00:00Z' },
      { status: 'In Progress', dueDate: '2026-06-01T00:00:00Z' }, // overdue
      { status: 'To Do', dueDate: '2026-06-30T00:00:00Z' },
    ];
    // C = 2/4 = 50%
    // D = 3/4 = 75% (only 1 overdue)
    const bugs = [
      { severity: 'Critical', status: 'Open' },
      { severity: 'High', status: 'Open' },
    ];
    // B = 1/2 = 50%
    // Score = 0.6*50 + 0.2*75 + 0.2*50 = 30 + 15 + 10 = 55 => At Risk
    const result = calculateProjectHealth(tasks, bugs, now);
    expect(result.score).toBe(55);
    expect(result.status).toBe('At Risk');
    expect(result.breakdown.overdueTasks).toBe(1);
    expect(result.breakdown.criticalOpenBugs).toBe(1);
  });

  test('classifies Needs Attention (60-79) accurately', () => {
    const now = new Date('2026-06-15T12:00:00Z');
    const tasks = [
      { status: 'Done', dueDate: '2026-06-20T00:00:00Z' },
      { status: 'In Progress', dueDate: '2026-06-25T00:00:00Z' },
    ];
    // C = 50, D = 100, B = 100 => 30 + 20 + 20 = 70 => Needs Attention
    const result = calculateProjectHealth(tasks, [], now);
    expect(result.score).toBe(70);
    expect(result.status).toBe('Needs Attention');
  });
});
