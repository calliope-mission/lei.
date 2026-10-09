/**
 * Public preview: the built app on Cloudflare Pages, everything else on this PC.
 *
 * Starts the backend, the gateway (CORS opened to the Pages origin) and two
 * quick tunnels (gateway, Supabase), builds the web against the tunnel URLs,
 * adds them to `connect-src` in the built `_headers`, and deploys to the Pages
 * branch `preview`. Keeps everything running until Ctrl+C.
 *
 *   supabase start            (first, if not running)
 *   node scripts/preview.mjs
 *
 * Do not run `npm run dev` at the same time: both want :8787 and :8081.
 * Quick-tunnel URLs change on every start, hence the rebuild each time.
 */
import { execFileSync, execSync, spawn } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { repoRoot } from './lib/serve.mjs';

const ROOT = repoRoot(import.meta.url);
const PROJECT = 'lei';
const BRANCH = 'preview';
const ORIGIN = process.env.PREVIEW_ORIGIN ?? `https://${BRANCH}.lei-3vv.pages.dev`;
const win = process.platform === 'win32';

const children = [];
function run(name, cmd, args, cwd, onLine) {
  const child = spawn(cmd, args, { cwd, shell: win, env: process.env });
  children.push(child);
  const pipe = (stream) => {
    let buf = '';
    stream.on('data', (d) => {
      buf += d;
      const lines = buf.split('\n');
      buf = lines.pop();
      for (const line of lines) {
        console.log(`[${name}] ${line}`);
        onLine?.(line);
      }
    });
  };
  pipe(child.stdout);
  pipe(child.stderr);
  child.on('exit', (code) => console.log(`[${name}] exited ${code}`));
  return child;
}

function stopAll() {
  for (const c of children) {
    if (c.exitCode !== null) continue;
    try {
      if (win) execSync(`taskkill /pid ${c.pid} /T /F`, { stdio: 'ignore' });
      else c.kill();
    } catch {}
  }
  process.exit(0);
}
process.on('SIGINT', stopAll);

function tunnel(name, port) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`${name} tunnel: no URL after 60 s`)), 60_000);
    run(name, 'cloudflared', ['tunnel', '--no-autoupdate', '--url', `http://127.0.0.1:${port}`], ROOT, (line) => {
      const m = line.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/);
      if (m) {
        clearTimeout(timer);
        resolve(m[0]);
      }
    });
  });
}

try {
  run('backend', 'uv', ['run', 'python', '-m', 'lei.main'], join(ROOT, 'apps', 'backend'));
  run('gateway', 'npx', ['wrangler', 'dev', '--local', '--port', '8787', '--var', `ALLOWED_ORIGIN:${ORIGIN}`], join(ROOT, 'apps', 'gateway'));
  const [gateway, supabase] = await Promise.all([tunnel('tunnel-gw', 8787), tunnel('tunnel-sb', 55321)]);
  console.log(`gateway  ${gateway}\nsupabase ${supabase}`);

  console.log('building…');
  execFileSync('npm', ['run', 'build:web'], {
    cwd: ROOT,
    stdio: 'inherit',
    shell: win,
    env: { ...process.env, VITE_GATEWAY_URL: gateway, VITE_SUPABASE_URL: supabase },
  });
  const headers = join(ROOT, 'apps', 'web', 'dist', '_headers');
  writeFileSync(headers, readFileSync(headers, 'utf8').replace("connect-src 'self'", `connect-src 'self' ${gateway} ${supabase}`));

  console.log('deploying…');
  execFileSync('npx', ['wrangler', 'pages', 'deploy', 'apps/web/dist', `--project-name=${PROJECT}`, `--branch=${BRANCH}`, '--commit-dirty=true'], {
    cwd: ROOT,
    stdio: 'inherit',
    shell: win,
  });
  console.log(`\nlive: ${ORIGIN}\nCtrl+C stops the backend, gateway and tunnels.`);
} catch (e) {
  console.error(String(e));
  stopAll();
}
