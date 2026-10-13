import { t, type Lang } from '../i18n';
import { local } from '../local';
import { Card } from '../ui/Card';
import { Pill } from '../ui/Pill';
import { Wordmark } from '../ui/Wordmark';

export const DISCLOSED_KEY = 'lei.disclosed';

export function isDisclosed(): boolean {
  return local.get(DISCLOSED_KEY) === '1';
}

/** First open, before anything else: AI Act Art. 50(1) in one card, one button. */
export function Disclosure({ lang, onDone }: { lang: Lang; onDone: () => void }) {
  const accept = () => {
    // storage blocked: shown again next open, which is the safe direction
    local.set(DISCLOSED_KEY, '1');
    onDone();
  };
  return (
    <div className="gate">
      <Wordmark />
      <Card title={t(lang, 'disclosure.title')}>
        <p className="plain">{t(lang, 'disclosure.body')}</p>
        <Pill onClick={accept}>{t(lang, 'disclosure.cta')}</Pill>
      </Card>
    </div>
  );
}
