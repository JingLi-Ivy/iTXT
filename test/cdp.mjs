// 极简 CDP 驱动：独立临时 profile 的无头 Chrome，只结束自己启动的进程
import { spawn } from 'node:child_process';
import { mkdtempSync, existsSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const BIN = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
export const sleep = ms => new Promise(r => setTimeout(r, ms));
export async function launch({ width = 1440, height = 900, dpr = 1, profile, flags = [] } = {}) {
  const dir = profile || mkdtempSync(join(tmpdir(), 'txtr-'));
  const portFile = join(dir, 'DevToolsActivePort');
  if (existsSync(portFile)) rmSync(portFile);
  const proc = spawn(BIN, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${dir}`, '--no-first-run', '--no-default-browser-check',
    '--disable-extensions', '--disable-sync', '--disable-background-networking', '--hide-scrollbars=false', `--window-size=${width},${height}`, ...flags, 'about:blank'], { stdio: 'ignore' });
  for (let i = 0; i < 300 && !existsSync(portFile); i++) await sleep(100);      // 电脑忙的时候，Chrome 要十几秒才起得来
  if (!existsSync(portFile)) { proc.kill('SIGTERM'); if (!profile) rmSync(dir, { recursive: true, force: true }); throw new Error('Chrome 没有启动'); }
  await sleep(100);
  const [port] = readFileSync(portFile, 'utf8').split('\n');
  const page = async (url) => {
    const t = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json();
    const ws = new WebSocket(t.webSocketDebuggerUrl);
    await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
    let id = 0; const wait = new Map(), errs = [], subs = new Map();
    ws.onmessage = m => { const d = JSON.parse(m.data);
      if (d.id) { const w = wait.get(d.id); wait.delete(d.id); d.error ? w[1](new Error(d.error.message)) : w[0](d.result); }
      else { if (d.method === 'Runtime.exceptionThrown') errs.push(d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text);
             if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') errs.push('console.error: ' + d.params.args.map(a => a.value ?? a.description).join(' '));
             if (d.method === 'Log.entryAdded' && d.params.entry.level === 'error') errs.push('log: ' + d.params.entry.text);
             subs.get(d.method)?.forEach(f => f(d.params)); } };
    const send = (method, params = {}) => new Promise((r, j) => { const n = ++id; wait.set(n, [r, j]); ws.send(JSON.stringify({ id: n, method, params })); });
    const once = ev => new Promise(r => { const f = p => { subs.get(ev).delete(f); r(p); }; (subs.get(ev) || subs.set(ev, new Set()).get(ev)).add(f); });
    await send('Page.enable'); await send('Runtime.enable'); await send('DOM.enable'); await send('Log.enable');
    const size = (w, h, s = dpr) => send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: s, mobile: false });
    await size(width, height);
    const P = { send, once, errs, size, targetId: t.id,
      async goto(u) { const l = once('Page.loadEventFired'); await send('Page.navigate', { url: u }); await l; },
      async reload() { const l = once('Page.loadEventFired'); await send('Page.reload'); await l; },
      async ev(expr, gesture = true) { const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true, userGesture: gesture });
        if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; },
      async shot(path, clip) { const r = await send('Page.captureScreenshot', { format: 'png', ...(clip ? { clip: { ...clip, scale: 1 } } : {}) }); writeFileSync(path, Buffer.from(r.data, 'base64')); return path; },
      async files(sel, paths) { const { root } = await send('DOM.getDocument'); const { nodeId } = await send('DOM.querySelector', { nodeId: root.nodeId, selector: sel }); await send('DOM.setFileInputFiles', { files: paths, nodeId }); },
      async key(key, { code = key, vk = 0, mods = 0, text } = {}) { await send('Input.dispatchKeyEvent', { type: text ? 'keyDown' : 'rawKeyDown', key, code, windowsVirtualKeyCode: vk, modifiers: mods, text }); await send('Input.dispatchKeyEvent', { type: 'keyUp', key, code, windowsVirtualKeyCode: vk, modifiers: mods }); },
      async type(s) { await send('Input.insertText', { text: s }); },
      async click(sel) { const b = await P.ev(`(()=>{const e=document.querySelector(${JSON.stringify(sel)});if(!e)return null;e.scrollIntoView({block:'nearest'});const r=e.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()`); if (!b) throw new Error('no element ' + sel);
        for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x: b[0], y: b[1], button: type === 'mouseMoved' ? 'none' : 'left', clickCount: type === 'mouseMoved' ? 0 : 1 }); },
      async wheel(x, y, dy) { await send('Input.dispatchMouseEvent', { type: 'mouseWheel', x, y, deltaX: 0, deltaY: dy }); },
      close: () => ws.close() };
    if (url) await P.goto(url);
    return P;
  };
  return { page, dir, port, close: async (keep) => { const gone = new Promise(r => proc.once('exit', r)); proc.kill('SIGTERM'); await Promise.race([gone, sleep(3000)]); if (!keep) try { rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); } catch {} } };
}
