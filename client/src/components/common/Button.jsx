import { Loader2 } from 'lucide-react';

const VARIANTS = {
  primary: 'bg-[#1A73E8] text-white hover:bg-[#1557B0] shadow-xs border border-transparent',
  secondary:
    'bg-slate-900 text-white hover:bg-slate-800 border border-transparent dark:bg-[#303134] dark:hover:bg-[#3C4043] dark:border-[#5F6368]',
  outline: 'bg-white text-slate-700 hover:bg-slate-50 border border-slate-200',
  ghost: 'bg-transparent text-slate-600 hover:bg-slate-100 hover:text-slate-900 border border-transparent',
  danger: 'bg-[#EA4335] text-white hover:bg-[#D93025] border border-transparent',
  dangerOutline: 'bg-white text-[#EA4335] hover:bg-red-50 border border-red-200',
};

const SIZES = {
  xs: 'h-7 px-2.5 text-xs gap-1.5',
  sm: 'h-8 px-3 text-xs gap-1.5',
  md: 'h-9 px-4 text-sm gap-2',
  lg: 'h-11 px-5 text-sm gap-2',
};

export default function Button({
  children,
  type = 'button',
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  className = '',
  ...props
}) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center font-medium rounded-lg transition-colors duration-150 focus:outline-none focus:ring-2 focus:ring-[#1A73E8]/30 focus:ring-offset-1 disabled:opacity-60 ${VARIANTS[variant] || VARIANTS.primary} ${SIZES[size] || SIZES.md} ${className}`}
      {...props}
    >
      {loading && <Loader2 className="w-4 h-4 animate-spin shrink-0" />}
      {children}
    </button>
  );
}
