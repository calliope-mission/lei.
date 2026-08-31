/**
 * Serve `apps/web/dist` the way Cloudflare Pages does, for the checks that can
 * only be made against the built app: the CSP in `public/_headers`, which the
 * dev server ignores, and the service worker, which only registers in a
 * production build.
 *
 * Shared by `scripts/csp_check.mjs` and `scripts/offline_check.mjs` so the two
 * cannot drift into serving subtly different things and disagreeing about why.
 */
import { execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
};

/** Walk up until the repo root is under foot, so a script runs from anywhere. */
export function repoRoot(from = import.meta.url) {
  let dir = dirname(fileURLToPath(from));
  for (let i = 0; i < 6; i += 1) {
    if (existsSync(join(dir, 'apps', 'web', 'public', '_headers'))) return dir;
    dir = dirname(dir);
  }
  throw new Error(`repo root not found from ${fileURLToPath(from)}`);
}

/** The `/*` block of Pages' `_headers`, parsed rather than retyped. */
export function pagesHeaders(root) {
  const lines = readFileSync(join(root, 'apps', 'web', 'public', '_headers'), 'utf8').split('\n');
  const out = {};
  let inGlob = false;
  for (const line of lines) {
    if (!line.trim() || line.trimStart().startsWith('#')) continue;
    if (!line.startsWith(' ') && !line.startsWith('\t')) {
      inGlob = line.trim() === '/*';
      continue;
    }
    if (!inGlob) continue;
    const at = line.indexOf(':');
    if (at > 0) out[line.slice(0, at).trim()] = line.slice(at + 1).trim();
  }
  return out;
}

/**
 * Production-shaped and deliberately not real: a build carrying a developer's
 * `http://127.0.0.1` Supabase URL trips `connect-src` for a reason that will
 * not exist in production and hides the ones that will.
 */
export const BUILD_ENV = {
  VITE_SUPABASE_URL: 'https://project.supabase.co',
  VITE_SUPABASE_ANON_KEY: 'sb_publishable_local_check',
  VITE_GATEWAY_URL: 'https://gateway.example.workers.dev',
};

export function buildWeb(root) {
  execFileSync('npm', ['run', 'build:web'], {
    cwd: root,
    env: { ...process.env, ...BUILD_ENV },
    stdio: 'ignore',
    shell: process.platform === 'win32',
  });
}

/** Serve the build on `port` with the given headers. Resolves `{ base, close }`. */
export async function serveDist(root, { port, headers = {} }) {
  const dist = join(root, 'apps', 'web', 'dist');
  const server = createServer(async (req, res) => {
    const url = new URL(req.url ?? '/', `http://127.0.0.1:${port}`);
    let path = join(dist, normalize(decodeURIComponent(url.pathname)).replace(/^(\.\.[/\\])+/, ''));
    // Any unknown path is the SPA shell, as Pages' default routing does.
    if (!existsSync(path) || path.endsWith('/') || path.endsWith('\\')) path = join(dist, 'index.html');
    try {
      const body = await readFile(path);
      res.writeHead(200, { ...headers, 'Content-Type': TYPES[extname(path)] ?? 'application/octet-stream' });
      res.end(body);
    } catch {
      res.writeHead(404, headers).end('not found');
    }
  });
  await new Promise((resolve) => server.listen(port, '127.0.0.1', resolve));
  return {
    base: `http://127.0.0.1:${port}`,
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}
