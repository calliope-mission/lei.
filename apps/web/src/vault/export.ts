import type { Vault } from './vault';

/**
 * Art. 20: the decrypted vault as a file, built here and nowhere near a
 * server. Generated items carry `ai: true` — the portrait, and her turns in
 * the chat — so what lei wrote is never mistaken for what he did.
 */

export function exportOf(vault: Vault, now = new Date()) {
  return {
    ...vault,
    portrait: vault.portrait === null ? null : { text: vault.portrait, ai: true },
    chat: vault.chat.map((turn) => (turn.role === 'her' ? { ...turn, ai: true } : turn)),
    exportedAt: now.toISOString(),
  };
}

export function downloadExport(vault: Vault): void {
  const url = URL.createObjectURL(new Blob([JSON.stringify(exportOf(vault), null, 2)], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = 'lei-export.json';
  a.click();
  URL.revokeObjectURL(url);
}
