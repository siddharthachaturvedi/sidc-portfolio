// Share image for /resume: the constellation view at 1200x630 (2x, downscale with sips -z 630 1200).
// Needs the local server on 3107. Usage: node tools/resume/shoot_og.mjs out@2x.png
import { tmpdir } from 'node:os'; import { join } from 'node:path';
import { spawn } from 'node:child_process';
import { writeFileSync, mkdtempSync } from 'node:fs';
const out = process.argv[2], port = 9339;
const prof = mkdtempSync(join(tmpdir(), 'og-'));
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${prof}`, '--hide-scrollbars', '--no-first-run', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let targets;
for (let i = 0; i < 50; i++) { try { targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); break; } catch { await sleep(200); } }
const ws = new WebSocket(targets.find((t) => t.type === 'page').webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener('open', r));
let id = 0; const wait = new Map();
ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); if (wait.has(m.id)) { wait.get(m.id)(m); wait.delete(m.id); } });
const send = (method, params = {}) => new Promise((r) => { const i = ++id; wait.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
await send('Emulation.setDeviceMetricsOverride', { width: 1200, height: 630, deviceScaleFactor: 2, mobile: false });
await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
const css = `
html, body { background: #08262d !important; overflow: hidden !important; }
body > *:not(#og):not(#graph-canvas) { visibility: hidden !important; }
#graph-canvas { position: fixed !important; left: 500px !important; top: 0 !important; margin: 0 !important; transform: none !important; width: 700px !important; height: 630px !important; min-height: 0 !important; z-index: 4; display: block !important; visibility: visible !important; }
#og { position: fixed; left: 72px; top: 0; bottom: 0; width: 470px; display: flex; flex-direction: column; justify-content: center; color: #efe6d2; z-index: 5; }
#og .k { font: 500 15px/1 'JetBrains Mono', monospace; letter-spacing: .2em; text-transform: uppercase; color: #8bb99b; }
#og h1 { font: 400 64px/1.02 Fraunces, serif; margin: 22px 0 22px; letter-spacing: -.01em; }
#og p { font: 400 24px/1.4 'Source Serif 4', serif; color: #c9c2b0; margin: 0; }
#og .u { margin-top: 34px; font: 500 16px/1 'JetBrains Mono', monospace; letter-spacing: .12em; color: #e2b067; }`;
const js = `addEventListener('DOMContentLoaded', () => {
  document.documentElement.dataset.view = 'graph';
  const s = document.createElement('style'); s.textContent = ${JSON.stringify(css)}; document.head.append(s);
  const d = document.createElement('div'); d.id = 'og';
  d.innerHTML = '<div class="k">Resume · knowledge graph</div><h1>Siddhartha Chaturvedi</h1><p>From the first executive conversation to production and measurable impact.</p><div class="u">sidc.ai/resume</div>';
  document.body.append(d); document.body.append(document.getElementById('graph-canvas'));
});`;
await send('Page.enable');
await send('Page.addScriptToEvaluateOnNewDocument', { source: js });
await send('Page.navigate', { url: 'http://localhost:3107/resume/#graph' });
await sleep(3500);
await send('Runtime.evaluate', { expression: "document.fonts.ready.then(()=>{dispatchEvent(new Event('resize')); document.dispatchEvent(new CustomEvent('resume:view',{detail:'graph'}))})", awaitPromise: true });
await sleep(2500);
const shot = await send('Page.captureScreenshot', { format: 'png' });
writeFileSync(out, Buffer.from(shot.result.data, 'base64'));
ws.close(); chrome.kill();
