// Перерисовать картинки: node tools/art/render.mjs <папка с playwright> [имена…]
// Результат кладётся в webapp/art/*.webp
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const [pw, ...only] = process.argv.slice(2);
const { chromium } = createRequire(path.resolve(pw, 'x.js'))('playwright');
const mime = { '.js': 'text/javascript', '.html': 'text/html' };
const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (!f.startsWith(root) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': mime[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(0, '127.0.0.1');
await new Promise(r => srv.on('listening', r));
const b = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-gl=angle', process.env.GPU ? '--use-angle=metal' : '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage(); p.on('console', m => { if (!/GPU stall/.test(m.text())) console.log(m.text()); }); p.on('pageerror', e => console.log('ERR', e.message));
await p.goto(`http://127.0.0.1:${srv.address().port}/tools/art/page.html`); await p.waitForFunction('window.READY', null, { timeout: 60000 });
const out = path.join(root, 'webapp/art'); fs.mkdirSync(out, { recursive: true });
const save = (n, d) => { const buf = Buffer.from(d.split(',')[1], 'base64'); fs.writeFileSync(path.join(out, n + '.webp'), buf); console.log(n, (buf.length / 1024).toFixed(0) + ' КБ'); };
const want = n => !only.length || only.includes(n);
for (const n of await p.evaluate('window.names')) if (want(n)) save(n, await p.evaluate(n => sprite(n), n));
for (const n of await p.evaluate('window.scenes ? Object.keys(scenes.SCENES) : []')) if (want(n)) save(n, await p.evaluate(n => scenes.SCENES[n](n), n));
await b.close(); srv.close();
