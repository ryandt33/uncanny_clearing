// Start the same local development build and six full-resolution camera routes on each machine.
import { createServer } from 'vite';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import process from 'node:process';
import { existsSync } from 'node:fs';

const { values: options } = parseArgs({
  options: {
    backend: { type: 'string', default: 'gpu' },
    frames: { type: 'string', default: '300' },
    seconds: { type: 'string', default: '0' },
    sizes: { type: 'string', default: '1920x1080' },
    fps: { type: 'string', default: '60' },
    quality: { type: 'string', default: 'ultra' },
    views: { type: 'string', default: 'routes' },
    cases: { type: 'string' },
    visible: { type: 'boolean' },
    timers: { type: 'boolean' },
  },
});
if (process.platform === 'darwin') {
  const chrome = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
  if (!existsSync(chrome))
    throw Error('Install Google Chrome or set CHROME to the full path of the Chrome executable.');
  if (process.arch !== 'arm64')
    console.warn('Use native arm64 Node and Chrome on Apple silicon for comparable timings.');
}
const stamp = new Date().toISOString().replaceAll(':', '-');
const out = resolve('.bench', 'm1', stamp);
const args = [
  'tools/bench/suite.mjs',
  '--mode',
  'motion',
  '--out',
  out,
];
for (const [name, value] of Object.entries(options)) {
  if (value === true) args.push('--' + name);
  else if (typeof value === 'string') args.push('--' + name, value);
}
const server = await createServer({
  server: { host: '127.0.0.1', port: 0, hmr: false, watch: null },
  logLevel: 'error',
});
try {
  await server.listen();
  const url = server.resolvedUrls.local[0];
  console.log('Testing', options.sizes, options.quality, 'at', options.fps, 'fps on', process.platform, process.arch);
  const child = spawn(process.execPath, [...args, '--url', url], { stdio: 'inherit' });
  const [code] = await once(child, 'exit');
  if (code !== 0) {
    process.exitCode = code ?? 1;
    console.error('Benchmark incomplete. Check the browser error above.');
  } else {
    console.log('Report', join(out, 'index.html'));
    console.log('Measurements', join(out, 'results.json'));
  }
} finally {
  await server.close();
}
