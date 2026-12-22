import React from 'react';
import { Card } from '../../ui/Card';
import { ButtonLink } from '../../ui/Button';

export interface AccessGateProps {
  icon: React.ReactNode;
  title: string;
  description: string;
  actionLabel: string;
  actionTo: string;
  actionVariant?: 'primary' | 'brand';
}

export function AccessGate({
  icon,
  title,
  description,
  actionLabel,
  actionTo,
  actionVariant = 'primary',
}: AccessGateProps) {
  return (
    <div className="max-w-lg mx-auto px-4 py-12">
      <Card padding="lg" className="text-center space-y-4">
        <div className="w-14 h-14 rounded-2xl bg-[var(--accent-soft)] text-[var(--accent-primary)] flex items-center justify-center mx-auto">
          {icon}
        </div>
        <h1 className="text-2xl font-bold font-heading text-[var(--text-primary)]">{title}</h1>
        <p className="text-sm text-[var(--text-secondary)] leading-relaxed">{description}</p>
        <div className="pt-1">
          <ButtonLink to={actionTo} variant={actionVariant} size="lg">
            {actionLabel}
          </ButtonLink>
        </div>
      </Card>
    </div>
  );
}
