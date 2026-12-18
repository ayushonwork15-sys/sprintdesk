export default function Card({ children, className = '', padding = 'p-5', hover = false, ...props }) {
  return (
    <div
      className={`bg-white border border-slate-200/90 rounded-2xl shadow-[0_1px_2px_rgba(15,23,42,0.03),0_1px_1px_rgba(15,23,42,0.02)] ${
        hover
          ? 'transition-all duration-200 hover:-translate-y-0.5 hover:border-slate-300/90 hover:shadow-[0_10px_24px_-6px_rgba(15,23,42,0.08)]'
          : ''
      } ${padding} ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}
