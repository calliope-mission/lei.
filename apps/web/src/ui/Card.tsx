import type { ReactNode } from 'react';

export interface CardProps {
  /** Gold mono micro-label above the title. */
  label?: string;
  title?: string;
  gradient?: boolean;
  children?: ReactNode;
}

export function Card({ label, title, gradient, children }: CardProps) {
  return (
    <section className={gradient ? 'card card-gradient' : 'card'}>
      {label && <div className="label mono">{label}</div>}
      {title && <h2 className="card-title">{title}</h2>}
      {children}
    </section>
  );
}
