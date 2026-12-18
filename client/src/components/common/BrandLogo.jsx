export function BrandMark({ size = 32, className = '' }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      <rect width="32" height="32" rx="7.5" fill="#FFFFFF" />
      <rect
        x="0.75"
        y="0.75"
        width="30.5"
        height="30.5"
        rx="6.75"
        stroke="#DADCE0"
        strokeWidth="1.5"
      />
      <rect x="6" y="7.5" width="12.5" height="4" rx="2" fill="#4285F4" />
      <rect x="20.5" y="7.5" width="5.5" height="4" rx="2" fill="#EA4335" />
      <rect x="9.5" y="14" width="16.5" height="4" rx="2" fill="#FBBC04" />
      <rect x="6" y="20.5" width="5.5" height="4" rx="2" fill="#4285F4" />
      <rect x="13.5" y="20.5" width="12.5" height="4" rx="2" fill="#34A853" />
    </svg>
  );
}

export default function BrandLogo({ size = 32, showSubtitle = false, stacked = false }) {
  if (stacked) {
    return (
      <div className="inline-flex flex-col items-center gap-2.5">
        <BrandMark size={size} className="shadow-xs" />
        <span className="text-lg font-bold tracking-tight text-slate-900 leading-none">
          Sprint<span className="text-[#1A73E8]">Desk</span>
        </span>
      </div>
    );
  }

  return (
    <div className="inline-flex items-center gap-2.5">
      <BrandMark size={size} className="shadow-xs" />
      <div className="leading-none">
        <span className="text-[15px] font-bold tracking-tight text-slate-900 block">
          Sprint<span className="text-[#1A73E8]">Desk</span>
        </span>
        {showSubtitle && (
          <span className="text-[11px] font-medium text-slate-400 block mt-0.5">
            Project &amp; Bug Tracker
          </span>
        )}
      </div>
    </div>
  );
}
