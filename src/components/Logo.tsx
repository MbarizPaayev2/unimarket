import { useState } from 'react';
import { cn } from '../lib/cn';

interface LogoProps {
  size?: 'sm' | 'md' | 'lg';
  showWordmark?: boolean;
  className?: string;
}

export function Logo({ size = 'md', showWordmark = true, className }: LogoProps) {
  const [imgFailed, setImgFailed] = useState(false);

  const iconSize = size === 'lg' ? 44 : size === 'sm' ? 28 : 34;
  const textClass =
    size === 'lg' ? 'text-3xl' : size === 'sm' ? 'text-lg' : 'text-xl';

  return (
    <span className={cn('inline-flex items-center gap-2 select-none', className)}>
      {!imgFailed ? (
        <picture className="shrink-0">
          <source srcSet="/logo.webp" type="image/webp" />
          <img
            src="/logo.png"
            alt="UniMarket"
            width={iconSize}
            height={iconSize}
            decoding="async"
            className="object-contain rounded-lg shrink-0 block"
            style={{ width: iconSize, height: iconSize }}
            onError={() => setImgFailed(true)}
          />
        </picture>
      ) : (
        <span
          aria-hidden="true"
          className="rounded-xl bg-[var(--brand-action)] text-white font-heading font-bold flex items-center justify-center shrink-0"
          style={{ width: iconSize, height: iconSize, fontSize: Math.round(iconSize * 0.5) }}
        >
          U
        </span>
      )}
      {showWordmark && (
        <span className={cn('font-heading font-bold tracking-tight leading-none', textClass)}>
          <span className="text-[var(--text-primary)]">Uni</span>
          <span className="text-[var(--brand-logo-accent)]">Market</span>
        </span>
      )}
    </span>
  );
}
