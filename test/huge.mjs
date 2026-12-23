// 30 MB 的书；系统深色；浏览器禁用存储
import { launch, sleep, U, OUT, T, done, openFile, until, guide } from './lib.mjs';
const b = await launch();
try {
  const p = await b.page(U); await guide(p); await p.click('.bar [data-do=set]'); await sleep(150); await p.click('.bar [data-do=home]'); await until(p, `!document.querySelector('#home').hidden`); await p.click('#cover'); await until(p, `!!document.querySelector('#text section')`); await sleep(200);
  T('面板开着回书架，再开书时面板已关', await p.ev(`document.querySelector('#set').hidden&&!document.body.classList.contains('set')`)); await p.shot(OUT + 'default.png');
  await p.click('.bar [data-do=home]'); let t = Date.now(); await openFile(p, 'huge.txt', 20000); T('30 MB、1524 万字能打开', true, `${Date.now() - t} ms，${await p.ev(`document.querySelector('#tocN').textContent`)}，${await p.ev(`(performance.memory.usedJSHeapSize/1e6).toFixed(0)`)} MB`);
  await p.ev(`(()=>{const B=document.querySelectorAll('#toc button');B[B.length-1].click()})()`); await sleep(400); T('30 MB 跳到最后一章', await p.ev(`document.querySelector('#now').textContent===[...document.querySelectorAll('#toc button')].at(-1).textContent`));
  t = Date.now(); await p.ev(`(()=>{const e=document.querySelector('#q');e.value='那封信';e.dispatchEvent(new Event('input'))})()`); await until(p, `/共/.test(document.querySelector('#qN').textContent)`); T('30 MB 全文搜索', Date.now() - t < 3000, `${Date.now() - t} ms ${await p.ev(`document.querySelector('#qN').textContent`)}`); done(p);
  // 系统深色
  const d = await b.page(); await d.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'dark' }] }); await d.send('Page.addScriptToEvaluateOnNewDocument', { source: `try{localStorage.removeItem('txtr.set');localStorage.removeItem('txtr.last')}catch{}` }); await d.goto(U); await until(d, `!document.querySelector('#home').hidden`); T('没选过背景时跟随系统深色', await d.ev(`getComputedStyle(document.body).backgroundColor`) === 'rgb(39, 41, 43)'); await sleep(200); await d.shot(OUT + 'dark.png'); done(d);
  // 存储全部被禁用
  const n = await b.page(); await n.send('Page.addScriptToEvaluateOnNewDocument', { source: `for(const k of['localStorage','indexedDB'])Object.defineProperty(window,k,{get(){throw new DOMException('denied','SecurityError')}})` }); await n.goto(U); await guide(n); await n.ev(`document.querySelector('.bar [data-do=home]').click()`); await until(n, `!document.querySelector('#home').hidden`); await openFile(n, 'enc_gbk.txt'); const tip = await n.ev(`document.querySelector('#toast').textContent`); await n.ev(`document.querySelectorAll('#toc button')[3].click()`); await sleep(300); await n.ev(`document.querySelector('.bar [data-do=home]').click()`); await sleep(200);
  T('存储被禁用时照常能读，并说明不会保留', /不会留在书架/.test(tip) && await n.ev(`document.querySelectorAll('#shelf li').length`) === 2 && /%/.test(await n.ev(`document.querySelector('#shelf .row i').textContent`)), tip); done(n);
} finally { await b.close(); }
