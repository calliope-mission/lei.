import type { ReactNode } from 'react';
import { t, type Lang } from '../i18n';

export function Chip({ children, tone }: { children: ReactNode; tone?: 'ember' | 'gold' | 'oxblood' }) {
  return <span className={tone ? `chip chip-${tone}` : 'chip'}>{children}</span>;
}

/** Marks generated content, visibly and machine-readably (AI Act Art. 50(2)). Rendered beside every generated element from Phase 4. */
export function AiChip({ lang }: { lang: Lang }) {
  return (
    <span className="chip chip-ai mono" data-ai-generated="true">
      {t(lang, 'ai.chip')}
    </span>
  );
}
