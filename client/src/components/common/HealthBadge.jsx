import { Activity } from 'lucide-react';

export default function HealthBadge({ health, showLabel = true }) {
  if (!health) return null;

  const { score, status } = health;
  let styles = 'bg-red-50 text-red-700 border-red-200';
  let barColor = 'bg-red-500';

  if (score >= 80) {
    styles = 'bg-emerald-50 text-emerald-700 border-emerald-200';
    barColor = 'bg-emerald-500';
  } else if (score >= 60) {
    styles = 'bg-amber-50 text-amber-700 border-amber-200';
    barColor = 'bg-amber-500';
  }

  return (
    <span
      title={health.formulaNote || `Health Score: ${score}/100 (${status})`}
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 text-xs font-semibold rounded-full border tabular-nums ${styles}`}
    >
      <Activity className="w-3 h-3" />
      <span>{score}</span>
      {showLabel && <span className="font-medium opacity-90">· {status}</span>}
      <span className="sr-only">{barColor}</span>
    </span>
  );
}
