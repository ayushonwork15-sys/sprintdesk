import { getInitials } from '../../utils/formatters';

const PALETTES = [
  'bg-blue-100 text-[#1A73E8] border-blue-200',
  'bg-emerald-100 text-emerald-700 border-emerald-200',
  'bg-amber-100 text-amber-800 border-amber-200',
  'bg-red-100 text-red-700 border-red-200',
  'bg-sky-100 text-sky-700 border-sky-200',
  'bg-teal-100 text-teal-700 border-teal-200',
];

const SIZES = {
  xs: 'w-6 h-6 text-[10px]',
  sm: 'w-7 h-7 text-xs',
  md: 'w-9 h-9 text-xs',
  lg: 'w-11 h-11 text-sm',
};

const hashName = (name = '') => {
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) {
    hash = (hash << 5) - hash + name.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash);
};

export default function Avatar({ name = '', size = 'md', className = '' }) {
  const palette = PALETTES[hashName(name) % PALETTES.length];
  return (
    <div
      title={name}
      className={`inline-flex items-center justify-center rounded-full font-semibold border shrink-0 select-none ${palette} ${SIZES[size] || SIZES.md} ${className}`}
    >
      {getInitials(name)}
    </div>
  );
}
