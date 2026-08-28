import { useSyncExternalStore } from 'react';
import esUi from '@lei/content/es/ui.json';
import enUi from '@lei/content/en/ui.json';
import itUi from '@lei/content/it/ui.json';
import esPhases from '@lei/content/es/phases.json';
import enPhases from '@lei/content/en/phases.json';
import itPhases from '@lei/content/it/phases.json';
import esMoves from '@lei/content/es/moves.json';
import enMoves from '@lei/content/en/moves.json';
import itMoves from '@lei/content/it/moves.json';
import esBed from '@lei/content/es/bed.json';
import enBed from '@lei/content/en/bed.json';
import itBed from '@lei/content/it/bed.json';
import esChat from '@lei/content/es/chat.json';
import enChat from '@lei/content/en/chat.json';
import itChat from '@lei/content/it/chat.json';

export const LANGS = ['es', 'en', 'it'] as const;
export type Lang = (typeof LANGS)[number];

type Ui = typeof esUi;
const ui: Record<Lang, Ui> = { es: esUi, en: enUi, it: itUi };

/** The corpus, one shape for the three languages; parity.test.ts keeps it so. */
export interface Corpus {
  phases: typeof esPhases;
  moves: typeof esMoves;
  bed: typeof esBed;
  chat: typeof esChat;
}
export type Move = Corpus['moves'][number];

export const corpus: Record<Lang, Corpus> = {
  es: { phases: esPhases, moves: esMoves, bed: esBed, chat: esChat },
  en: { phases: enPhases, moves: enMoves, bed: enBed, chat: enChat },
  it: { phases: itPhases, moves: itMoves, bed: itBed, chat: itChat },
};

// Dotted paths to the string leaves of ui.json, e.g. 'tabs.today'.
type Paths<T, P extends string = ''> = T extends string
  ? P
  : { [K in keyof T & string]: Paths<T[K], P extends '' ? K : `${P}.${K}`> }[keyof T & string];
export type UiKey = Paths<Ui>;

export type Vars = Readonly<Record<string, string | number>>;

/** `{name}`, `{day}`, `{n}` in the string are filled from `vars`; an unknown placeholder is left visible. */
export function t(lang: Lang, key: UiKey, vars?: Vars): string {
  let node: unknown = ui[lang];
  for (const part of key.split('.')) node = (node as Record<string, unknown>)[part];
  const text = typeof node === 'string' ? node : key;
  if (!vars) return text;
  return text.replace(/\{(\w+)\}/gu, (m, k: string) => (k in vars ? String(vars[k]) : m));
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
  if (typeof document !== 'undefined') document.documentElement.lang = lang;
  try {
    localStorage.setItem(LANG_KEY, lang);
  } catch {
    // storage blocked: the choice lives for this session only
  }
}

// One language for the whole tree, without threading it through every screen.
let current: Lang = readLang();
const listeners = new Set<() => void>();
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
};

export function setLang(lang: Lang): void {
  current = lang;
  saveLang(lang);
  for (const fn of listeners) fn();
}

export function useLang(): Lang {
  return useSyncExternalStore(subscribe, () => current);
}

saveLang(current);
