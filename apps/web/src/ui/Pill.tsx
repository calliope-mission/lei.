import type { ReactNode } from 'react';

export type PillVariant = 'primary' | 'secondary' | 'ghost';

export interface PillProps {
  variant?: PillVariant;
  /** A link when given; a button otherwise. A disabled link renders as a disabled button. */
  href?: string;
  disabled?: boolean;
  onClick?: () => void;
  type?: 'button' | 'submit';
  pressed?: boolean;
  /** For the end-to-end suite, which drives the account flows by role and by hook. */
  testId?: string;
  children: ReactNode;
}

export function Pill({ variant = 'primary', href, disabled, onClick, type = 'button', pressed, testId, children }: PillProps) {
  const className = `pill pill-${variant}`;
  if (href !== undefined && !disabled) {
    return (
      <a className={className} href={href} data-testid={testId}>
        {children}
      </a>
    );
  }
  return (
    <button type={type} className={className} disabled={disabled} onClick={onClick} aria-pressed={pressed} data-testid={testId}>
      {children}
    </button>
  );
}
