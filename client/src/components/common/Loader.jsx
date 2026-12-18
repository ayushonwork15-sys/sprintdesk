import { Loader2, AlertCircle } from 'lucide-react';
import { BrandMark } from './BrandLogo';

export function FullPageLoader({ message = 'Loading...' }) {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-[#F8FAFC] gap-4">
      <div className="relative">
        <BrandMark size={42} className="shadow-sm" />
        <span className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-white flex items-center justify-center shadow-xs">
          <Loader2 className="w-3 h-3 text-[#1A73E8] animate-spin" />
        </span>
      </div>
      <p className="text-sm text-slate-500 font-medium">{message}</p>
    </div>
  );
}

export function SectionLoader({ message = 'Loading data...' }) {
  return (
    <div className="space-y-5 animate-pulse" aria-label={message}>
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="bg-white border border-slate-200/80 rounded-xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="h-3 w-24 bg-slate-200/80 rounded" />
              <div className="h-9 w-9 bg-slate-100 rounded-xl" />
            </div>
            <div className="h-7 w-20 bg-slate-200 rounded" />
            <div className="h-3 w-36 bg-slate-100 rounded" />
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 bg-white border border-slate-200/80 rounded-xl p-5 h-64 flex flex-col justify-between">
          <div className="space-y-2">
            <div className="h-4 w-44 bg-slate-200/80 rounded" />
            <div className="h-3 w-64 bg-slate-100 rounded" />
          </div>
          <div className="grid grid-cols-7 gap-3 items-end h-36 pt-4">
            {[45, 70, 55, 90, 65, 80, 50].map((h, idx) => (
              <div key={idx} className="bg-slate-100 rounded-t-md" style={{ height: `${h}%` }} />
            ))}
          </div>
        </div>
        <div className="bg-white border border-slate-200/80 rounded-xl p-5 h-64 flex flex-col items-center justify-center gap-4">
          <div className="w-32 h-32 rounded-full border-[14px] border-slate-100" />
          <div className="h-3 w-32 bg-slate-100 rounded" />
        </div>
      </div>
    </div>
  );
}

export function ErrorBanner({ message, onRetry }) {
  return (
    <div className="bg-red-50/90 border border-red-200 rounded-xl p-4 flex items-center justify-between gap-4">
      <div className="flex items-center gap-3 min-w-0">
        <div className="w-8 h-8 rounded-lg bg-red-100 flex items-center justify-center shrink-0">
          <AlertCircle className="w-4 h-4 text-[#EA4335]" />
        </div>
        <p className="text-sm text-red-800 font-medium">{message}</p>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="text-xs font-semibold text-red-700 bg-white border border-red-200 hover:bg-red-50 px-3.5 py-1.5 rounded-lg transition-colors shrink-0 shadow-2xs"
        >
          Retry
        </button>
      )}
    </div>
  );
}
