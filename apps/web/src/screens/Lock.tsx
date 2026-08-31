import { t, type Lang } from '../i18n';
import { unlock } from '../lock';
import { Card } from '../ui/Card';
import { Pill } from '../ui/Pill';
import { Wordmark } from '../ui/Wordmark';

/** The gate over the whole app. Nothing of hers renders behind it. */
export function Lock({ lang, onUnlocked }: { lang: Lang; onUnlocked: () => void }) {
  return (
    <div className="gate">
      <Wordmark />
      <Card title={t(lang, 'lock.title')}>
        <p className="plain">{t(lang, 'lock.body')}</p>
        <Pill testId="lock-unlock" onClick={() => void unlock().then((ok) => ok && onUnlocked())}>
          {t(lang, 'lock.unlock')}
        </Pill>
      </Card>
    </div>
  );
}
