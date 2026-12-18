import { COARSE, TEST } from './core/flags';
import { diagnostics } from './ui/diagnostics';

const params = new URLSearchParams(location.search);
const report = params.has('report');
const live = params.has('debug');
const record = !TEST && (COARSE || live || params.get('quality') === 'low');
const log = report || record ? diagnostics(report, live, record) : () => {};

if (report) {
  document.getElementById('loadt').textContent = 'Rendering paused for diagnostics';
} else {
  log('Loading engine');
  import('./index').then(({ boot }) => boot(log)).catch(e => {
    log('Engine failed', { error: e.message });
    document.getElementById('loadt').textContent = e.message;
  });
}
