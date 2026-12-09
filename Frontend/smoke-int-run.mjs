import { JSDOM } from 'jsdom';
const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/' });
for (const k of ['window','document','navigator','localStorage','HTMLElement','Element','Node','SVGElement','MutationObserver']) globalThis[k] = dom.window[k];
globalThis.getComputedStyle = dom.window.getComputedStyle;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
globalThis.matchMedia = () => ({ matches:false, addListener(){}, removeListener(){}, addEventListener(){}, removeEventListener(){} });
globalThis.ResizeObserver = class { observe(){} unobserve(){} disconnect(){} };
dom.window.matchMedia = globalThis.matchMedia;
const { createServer } = await import('vite');
const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
try {
  const mod = await vite.ssrLoadModule('/smoke-interactions.tsx');
  const results = await mod.runInteractions();
  results.forEach(([name, ok, extra]) => console.log((ok ? 'PASS' : 'FAIL') + '  ' + name + (ok ? '' : '  [' + (extra || '') + ']')));
  const failed = results.filter((r) => !r[1]).length;
  console.log(`\n${results.length - failed}/${results.length} interaction checks passed`);
  process.exit(failed ? 1 : 0);
} catch (e) { console.error('ERROR', e); process.exit(2); } finally { await vite.close(); }
