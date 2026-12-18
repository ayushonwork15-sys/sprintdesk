const TONES = {
  neutral: 'bg-slate-100 text-slate-700 border-slate-200',
  purple: 'bg-[#E8F0FE] text-[#1A73E8] border-[#D2E3FC]',
  green: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  amber: 'bg-amber-50 text-amber-700 border-amber-200',
  orange: 'bg-orange-50 text-orange-700 border-orange-200',
  red: 'bg-red-50 text-red-700 border-red-200',
  blue: 'bg-blue-50 text-blue-700 border-blue-200',
};

const VALUE_TONE_MAP = {
  // Project Statuses
  Active: 'purple',
  Completed: 'green',
  'On Hold': 'amber',
  // Task Statuses
  'To Do': 'neutral',
  'In Progress': 'blue',
  Done: 'green',
  // Task Priorities
  Low: 'neutral',
  Medium: 'amber',
  High: 'orange',
  // Bug Severities & Statuses
  Critical: 'red',
  Open: 'red',
  Resolved: 'green',
  // Roles
  Admin: 'purple',
  Member: 'neutral',
  // Health
  Healthy: 'green',
  'Needs Attention': 'amber',
  'At Risk': 'red',
};

export default function Badge({ children, tone, value, dot = false, className = '' }) {
  const resolvedTone = tone || VALUE_TONE_MAP[value || children] || 'neutral';
  const dotColorMap = {
    neutral: 'bg-slate-400',
    purple: 'bg-[#1A73E8]',
    green: 'bg-emerald-500',
    amber: 'bg-amber-500',
    orange: 'bg-orange-500',
    red: 'bg-red-500',
    blue: 'bg-blue-500',
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 text-xs font-medium rounded-full border whitespace-nowrap ${TONES[resolvedTone] || TONES.neutral} ${className}`}
    >
      {dot && <span className={`w-1.5 h-1.5 rounded-full ${dotColorMap[resolvedTone] || dotColorMap.neutral}`} />}
      {children}
    </span>
  );
}
