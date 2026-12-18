const inputStructureClasses =
  'w-full rounded-lg border bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:outline-none focus:ring-2 disabled:bg-slate-50 disabled:text-slate-500';

export const inputBaseClasses =
  `${inputStructureClasses} border-slate-200 focus:border-[#1A73E8] focus:ring-[#1A73E8]/15`;

export const inputErrorClasses =
  'border-red-500 focus:border-red-500 focus:ring-red-500/20';

export const getInputClasses = (hasError, extra = '') =>
  `${inputStructureClasses} ${
    hasError ? inputErrorClasses : 'border-slate-200 focus:border-[#1A73E8] focus:ring-[#1A73E8]/15'
  } ${extra}`.trim();

export default function FormField({ label, htmlFor, error, required = false, hint, children }) {
  return (
    <div className="space-y-1.5">
      {label && (
        <label htmlFor={htmlFor} className="block text-xs font-semibold text-slate-700">
          {label}
          {required && <span className="text-red-500 ml-0.5">*</span>}
        </label>
      )}
      {children}
      {hint && !error && <p className="text-xs text-slate-400">{hint}</p>}
      {error && <p className="text-xs text-red-600 font-medium">{error}</p>}
    </div>
  );
}
