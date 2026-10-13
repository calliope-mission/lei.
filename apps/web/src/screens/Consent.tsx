import { useSyncExternalStore } from 'react';
import esConsent from '@lei/content/es/consent.json';
import enConsent from '@lei/content/en/consent.json';
import itConsent from '@lei/content/it/consent.json';
import { t, type Lang } from '../i18n';
import type { Consent as Receipt, Vault } from '../vault/vault';
import { Card } from '../ui/Card';
import { Pill } from '../ui/Pill';
import { Wordmark } from '../ui/Wordmark';

/**
 * The two versioned consents, each a full-screen card at the moment it
 * matters: `her-data` before the first anchor save, `her-context-to-ai`
 * before the first model call of any kind. A receipt lands in the vault;
 * for an anonymous user that is the only copy (Art. 7(1)).
 *
 * The gate is a promise: a screen calls `ensureConsent` and continues only
 * on `true`. The App renders the card over the tree, so the screen that
 * asked stays mounted and its flow resumes where it was.
 */

export type ConsentKind = Receipt['kind'];

const texts: Record<Lang, typeof esConsent> = { es: esConsent, en: enConsent, it: itConsent };

function textFor(lang: Lang, kind: ConsentKind) {
  const found = texts[lang].find((c) => c.kind === kind);
  if (!found) throw new Error(`consent.json lacks ${kind}`);
  return found;
}

/** The version that must be on file: the one in consent.json. A newer text re-asks. */
export function hasConsent(vault: Vault, kind: ConsentKind): boolean {
  const { version } = textFor('es', kind);
  return vault.consents.some((c) => c.kind === kind && c.version === version);
}

export function withConsent(kind: ConsentKind): (prev: Vault) => Vault {
  const { version } = textFor('es', kind);
  return (prev) => (hasConsent(prev, kind) ? prev : { ...prev, consents: [...prev.consents, { kind, version, at: new Date().toISOString() }] });
}

// One pending request at a time, outside React so any screen can ask.
interface Pending {
  kind: ConsentKind;
  resolve: (ok: boolean) => void;
}
let pending: Pending | null = null;
const listeners = new Set<() => void>();
const notify = () => {
  for (const fn of listeners) fn();
};
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
};

/** Resolves `true` once the card is accepted; `false` on "Not now". */
export function requestConsent(kind: ConsentKind): Promise<boolean> {
  if (pending) pending.resolve(false);
  return new Promise((resolve) => {
    pending = { kind, resolve };
    notify();
  });
}

export function settleConsent(ok: boolean): void {
  const p = pending;
  pending = null;
  notify();
  p?.resolve(ok);
}

/** Already on file, or asked now. The caller proceeds only on `true`. */
export function ensureConsent(vault: Vault, kind: ConsentKind): Promise<boolean> {
  return hasConsent(vault, kind) ? Promise.resolve(true) : requestConsent(kind);
}

export function usePendingConsent(): ConsentKind | null {
  return useSyncExternalStore(subscribe, () => pending?.kind ?? null);
}

export function Consent({ lang, kind, onAccept, onDecline }: { lang: Lang; kind: ConsentKind; onAccept: () => void; onDecline: () => void }) {
  const text = textFor(lang, kind);
  return (
    <div className="gate gate-over" data-testid="consent" data-kind={kind} role="dialog" aria-modal="true" aria-label={text.title}>
      <Wordmark />
      <Card title={text.title}>
        <p className="plain">{text.body}</p>
        <p className="mono muted small">{text.version}</p>
        <div className="row">
          <Pill onClick={onAccept}>
            <span data-testid="consent-accept">{t(lang, 'consent.accept')}</span>
          </Pill>
          <Pill variant="ghost" onClick={onDecline}>
            {t(lang, 'consent.notNow')}
          </Pill>
        </div>
      </Card>
    </div>
  );
}
