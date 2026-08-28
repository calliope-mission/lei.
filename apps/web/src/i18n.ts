import es from '@lei/content/es/ui.json';
import en from '@lei/content/en/ui.json';
import it from '@lei/content/it/ui.json';

export const LANGS = ['es', 'en', 'it'] as const;
export type Lang = (typeof LANGS)[number];

type Ui = typeof es;
const ui: Record<Lang, Ui> = { es, en, it };

// Dotted paths to the string leaves of ui.json, e.g. 'tabs.today'.
type Paths<T, P extends string = ''> = T extends string
  ? P
  : { [K in keyof T & string]: Paths<T[K], P extends '' ? K : `${P}.${K}`> }[keyof T & string];
export type UiKey = Paths<Ui>;

export function t(lang: Lang, key: UiKey): string {
  let node: unknown = ui[lang];
  for (const part of key.split('.')) node = (node as Record<string, unknown>)[part];
  return typeof node === 'string' ? node : key;
}

const LANG_KEY = 'lei.lang';
const isLang = (v: unknown): v is Lang => (LANGS as readonly unknown[]).includes(v);

export function readLang(): Lang {
  try {
    const stored = localStorage.getItem(LANG_KEY);
    if (isLang(stored)) return stored;
  } catch {
    // storage blocked: fall through to the browser language
  }
  const nav = navigator.language.slice(0, 2).toLowerCase();
  return isLang(nav) ? nav : 'en';
}

export function saveLang(lang: Lang): void {
  try {
    localStorage.setItem(LANG_KEY, lang);
  } catch {
    // storage blocked: the choice lives for this session only
  }
}
