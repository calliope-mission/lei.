/**
 * `localStorage` without a try/catch at every call site.
 *
 * Reading or writing it throws outright in a blocked third-party context, in
 * some private modes, and when the quota is full. Nothing kept here is worth
 * failing a render over — every key is a convenience whose loss costs one
 * repeated prompt or one forgotten preference — so a blocked store reads empty
 * and writes nothing. What that costs is a comment at each caller.
 *
 * This is for our own small keys. Anything that must survive is in the vault.
 */
export const local = {
  get(key: string): string | null {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  set(key: string, value: string): void {
    try {
      localStorage.setItem(key, value);
    } catch {
      // blocked: the caller's fallback stands
    }
  },
  del(key: string): void {
    try {
      localStorage.removeItem(key);
    } catch {
      // blocked: nothing was stored to remove
    }
  },
};
