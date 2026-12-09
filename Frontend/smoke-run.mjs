import { JSDOM } from 'jsdom';
const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', { url: 'http://localhost/' });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.navigator = dom.window.navigator;
globalThis.localStorage = dom.window.localStorage;
globalThis.HTMLElement = dom.window.HTMLElement;
globalThis.Element = dom.window.Element;
globalThis.Node = dom.window.Node;
globalThis.SVGElement = dom.window.SVGElement;
globalThis.getComputedStyle = dom.window.getComputedStyle;
globalThis.matchMedia = () => ({ matches: false, addListener(){}, removeListener(){}, addEventListener(){}, removeEventListener(){} });
globalThis.ResizeObserver = class { observe(){} unobserve(){} disconnect(){} };
globalThis.IntersectionObserver = class { observe(){} unobserve(){} disconnect(){} };
dom.window.matchMedia = globalThis.matchMedia;
dom.window.ResizeObserver = globalThis.ResizeObserver;
// seed role sessions one at a time via the context default fallbacks
const { createServer } = await import('vite');
const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
try {
  const mod = await vite.ssrLoadModule('/smoke-entry.tsx');
  const results = mod.run();
  const failed = results.filter(r => !r.ok);
  results.forEach(r => console.log((r.ok ? 'PASS' : 'FAIL') + '  ' + r.name.padEnd(30) + ' ' + (r.ok ? r.len + ' chars' : r.error)));
  console.log(`\n${results.length - failed.length}/${results.length} pages rendered`);
  process.exit(failed.length ? 1 : 0);
} catch (e) {
  console.error('LOAD ERROR', e);
  process.exit(2);
} finally { await vite.close(); }
