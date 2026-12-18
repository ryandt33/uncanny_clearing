// Keep the last two starts on this origin. A report-only visit never rotates them.
export function diagnostics(reportOnly, live, record) {
  const key = 'meadow-starts-v1';
  let runs = [], storage = true;
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (Array.isArray(saved)) runs = saved.slice(0, 2);
  } catch { storage = false; }
  const current = { started: new Date().toISOString(), browser: navigator.userAgent, steps: [] };
  if (!reportOnly) runs = [current, ...runs.slice(0, 1)];
  const start = performance.now();
  let output;
  function show() {
    if (!output) return;
    output.textContent = (storage ? '' : 'Local storage unavailable\n') +
      (runs.length ? runs.map(run => JSON.stringify(run, null, 2)).join('\n\n') : 'No saved starts yet.');
  }
  if (live || reportOnly) {
    const panel = document.createElement('details');
    panel.id = 'diagnostics';
    panel.open = reportOnly;
    panel.innerHTML = '<summary>Meadow diagnostics</summary><button type="button">Copy report</button><pre></pre>';
    document.body.append(panel);
    output = panel.querySelector('pre');
    const button = panel.querySelector('button');
    button.onclick = async () => {
      try {
        await navigator.clipboard.writeText(output.textContent);
        button.textContent = 'Copied';
      } catch { button.textContent = 'Select the text below to copy'; }
    };
    show();
  }
  return (step, data) => {
    Object.assign(current, data);
    if (step) {
      current.steps.push(Math.round(performance.now() - start) + ' ms  ' + step);
      if (record) {
        try { localStorage.setItem(key, JSON.stringify(runs)); }
        catch { storage = false; }
      }
    }
    show();
  };
}
