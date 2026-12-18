export default function EmptyState({ icon: Icon, title, description, action, className = '' }) {
  return (
    <div
      className={`flex flex-col items-center justify-center text-center py-12 px-6 bg-white border border-dashed border-slate-200 rounded-xl ${className}`}
    >
      {Icon && (
        <div className="w-12 h-12 rounded-xl bg-[#E8F0FE] border border-[#D2E3FC] flex items-center justify-center mb-4">
          <Icon className="w-6 h-6 text-[#1A73E8]" />
        </div>
      )}
      <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
      {description && <p className="text-sm text-slate-500 max-w-sm mt-1.5">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
