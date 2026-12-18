import { useTheme } from '../../context/ThemeContext';

export default function HealthGauge({ score = 100, status = 'Healthy', size = 112 }) {
  const { isDark } = useTheme();
  const strokeWidth = 9;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, Number(score) || 0));
  const offset = circumference - (clamped / 100) * circumference;

  let strokeColor = '#EA4335';
  let trackColor = isDark ? 'rgba(239, 68, 68, 0.18)' : '#FEE2E2';
  let textColor = 'text-red-600';

  if (clamped >= 80) {
    strokeColor = '#34A853';
    trackColor = isDark ? 'rgba(16, 185, 129, 0.18)' : '#DCFCE7';
    textColor = 'text-emerald-600';
  } else if (clamped >= 60) {
    strokeColor = '#FBBC04';
    trackColor = isDark ? 'rgba(245, 158, 11, 0.18)' : '#FEF3C7';
    textColor = 'text-amber-600';
  }

  return (
    <div className="relative inline-flex items-center justify-center shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={trackColor}
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={strokeColor}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{ transition: 'stroke-dashoffset 500ms cubic-bezier(0.16, 1, 0.3, 1)' }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-3">
        <span className="text-2xl font-bold tracking-tight text-slate-900 tabular-nums leading-none">
          {clamped}
        </span>
        <span className={`text-[9.5px] font-semibold leading-[1.15] mt-1 max-w-[66px] ${textColor}`}>
          {status}
        </span>
      </div>
    </div>
  );
}
