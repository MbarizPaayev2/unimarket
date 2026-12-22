import { cn } from '../../lib/cn';

export interface AvatarProps {
  src?: string | null;
  name: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_CLASSES = {
  sm: 'w-7 h-7 text-xs',
  md: 'w-9 h-9 text-sm',
  lg: 'w-11 h-11 text-base',
  xl: 'w-16 h-16 text-2xl',
};

function getAvatarToneClass(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) {
    hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  }
  return `um-avatar-${hash % 4}`;
}

export function Avatar({ src, name, size = 'md', className }: AvatarProps) {
  const initial = (name.trim().charAt(0) || 'U').toUpperCase();
  const toneClass = src ? 'bg-[var(--bg-subtle)]' : getAvatarToneClass(name);
  return (
    <span
      className={cn(
        'inline-flex items-center justify-center rounded-full font-semibold overflow-hidden shrink-0 select-none',
        toneClass,
        SIZE_CLASSES[size],
        className
      )}
    >
      {src ? (
        <img src={src} alt={name} decoding="async" className="w-full h-full object-cover" />
      ) : (
        <span aria-hidden="true">{initial}</span>
      )}
    </span>
  );
}
