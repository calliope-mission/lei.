/**
 * Public preview: the built app on Cloudflare Pages, everything else on this PC.
 *
 * Starts the backend, the gateway (CORS opened to the Pages origin) and the
 * named tunnel `lei-preview` (gateway and Supabase on fixed leiapp.app hosts),
 * builds the web against those hosts, adds them to `connect-src` in the built
 * `_headers`, and deploys to the Pages branch `preview`. Keeps everything
 * running until Ctrl+C.
 *
 *   supabase start            (first, if not running)
 *   node scripts/preview.mjs
 *   node scripts/preview.mjs --trace   content traces to a local Phoenix,
 *                                      http://localhost:6006 (docs/plans/evals.md).
 *                                      Tell testers before you use it.
 *
 * Do not run `npm run dev` at the same time: both want :8787 and :8081.
 */
import { execFileSync, execSync, spawn } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { repoRoot } from './lib/serve.mjs';

const ROOT = repoRoot(import.meta.url);
const PROJECT = 'lei';
// PREVIEW_BRANCH=main PREVIEW_ORIGIN=https://leiapp.app serves the production domain from this PC
// (docs/plans/production.md); the gateway allows one origin, so the preview URL loses the API meanwhile.
const BRANCH = process.env.PREVIEW_BRANCH ?? 'preview';
const ORIGIN = process.env.PREVIEW_ORIGIN ?? `https://${BRANCH}.lei-3vv.pages.dev`;
const win = process.platform === 'win32';
const TRACE = process.argv.includes('--trace');
// Fixed hostnames, routed by scripts/preview-tunnel.yml.
const gateway = 'https://preview-api.leiapp.app';
const supabase = 'https://preview-auth.leiapp.app';

const children = [];
function run(name, cmd, args, cwd, env = process.env) {
  const child = spawn(cmd, args, { cwd, shell: win, env });
  children.push(child);
  const pipe = (stream) => {
    let buf = '';
    stream.on('data', (d) => {
      buf += d;
      const lines = buf.split('\n');
      buf = lines.pop();
      for (const line of lines) {
        console.log(`[${name}] ${line}`);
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

try {
  const backend = join(ROOT, 'apps', 'backend');
  if (TRACE) {
    run('phoenix', 'uv', ['run', '--group', 'trace', 'phoenix', 'serve'], backend);
    run('backend', 'uv', ['run', '--group', 'trace', 'python', '-m', 'lei.main'], backend, { ...process.env, LEI_TRACE_CONTENT: '1' });
  } else {
    run('backend', 'uv', ['run', 'python', '-m', 'lei.main'], backend);
  }
  run('gateway', 'npx', ['wrangler', 'dev', '--local', '--port', '8787', '--var', `ALLOWED_ORIGIN:${ORIGIN}`, ...(TRACE ? ['--var', 'TRACE_FEEDBACK:1'] : [])], join(ROOT, 'apps', 'gateway'));
  run('tunnel', 'cloudflared', ['tunnel', '--no-autoupdate', '--config', join(ROOT, 'scripts', 'preview-tunnel.yml'), 'run'], ROOT);

  console.log('building…');
  execFileSync('npm', ['run', 'build:web'], {
    cwd: ROOT,
    stdio: 'inherit',
    shell: win,
    env: { ...process.env, VITE_GATEWAY_URL: gateway, VITE_SUPABASE_URL: supabase, ...(TRACE ? { VITE_TRACE_FEEDBACK: '1' } : {}) },
  });
  const headers = join(ROOT, 'apps', 'web', 'dist', '_headers');
  writeFileSync(headers, readFileSync(headers, 'utf8').replace("connect-src 'self'", `connect-src 'self' ${gateway} ${supabase}`));

  console.log('deploying…');
  execFileSync('npx', ['wrangler', 'pages', 'deploy', 'apps/web/dist', `--project-name=${PROJECT}`, `--branch=${BRANCH}`, '--commit-dirty=true'], {
    cwd: ROOT,
    stdio: 'inherit',
    shell: win,
  });
  console.log(`\nlive: ${ORIGIN}${TRACE ? '\ntraces: http://localhost:6006' : ''}\nCtrl+C stops the backend, gateway and tunnels.`);
} catch (e) {
  console.error(String(e));
  stopAll();
}
