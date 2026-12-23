// 模拟网页版的运行环境：沙盒 + 内容安全策略，只在本机回环地址上起服务
import http from 'node:http'; import fs from 'node:fs';
import { launch, sleep, PAGE, T, done, openFile, until, guide, TOP } from './lib.mjs';
const html = fs.readFileSync(PAGE);
const csp = x => `sandbox allow-scripts allow-forms allow-popups${x}; default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; connect-src 'self'`;
const srv = http.createServer((q, r) => { if (q.url === '/favicon.ico') { r.writeHead(204); return r.end(); } r.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'content-security-policy': csp(q.url === '/same' ? ' allow-same-origin' : '') }); r.end(html); });
await new Promise(r => srv.listen(0, '127.0.0.1', r)); const base = `http://127.0.0.1:${srv.address().port}`;
const b = await launch(), home = async p => { await p.ev(`document.querySelector('.bar [data-do=home]').click()`); await until(p, `!document.querySelector('#home').hidden`); };
const jump = async (p, k) => { await p.ev(`document.querySelectorAll('#toc button')[${k}].click()`); await sleep(260); return p.ev(`(()=>{const t=document.querySelectorAll('#toc button')[${k}].textContent;return [...document.querySelectorAll('#text h2')].some(e=>e.textContent===t&&Math.abs(e.getBoundingClientRect().top-56)<2)})()`); };
try {
  const p = await b.page(base + '/box'); await guide(p);
  T('存储被沙盒禁用（测试条件成立）', await p.ev(`(()=>{try{localStorage.length;return false}catch{return true}})()`));
  await home(p); await openFile(p, 'big_gb18030.txt', 20000); const n = await p.ev(`document.querySelectorAll('#toc button').length`); T('508 万字能打开并识别目录', n >= 1404, `${n} 条`);
  const ks = await p.ev(`JSON.stringify([5,400,700,1000,1400].map(k=>{const B=[...document.querySelectorAll('#toc button')];while(!/章/.test(B[k].textContent))k++;return k}))`), bad = []; for (const k of JSON.parse(ks)) if (!await jump(p, k)) bad.push(k); T('目录跳转', !bad.length, bad.join());
  const bg = await p.ev(`getComputedStyle(document.body).backgroundColor`); await p.click('.bar [data-do=set]'); await sleep(200);
  await p.ev(`(()=>{const s=(i,v)=>{const e=document.getElementById(i);e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}))};s('cs',28);s('lh',2.4);document.querySelectorAll('#pp input')[3].click()})()`); await sleep(300);
  const st = await p.ev(`(()=>{const c=getComputedStyle(document.querySelector('#text'));return [c.fontSize,getComputedStyle(document.body).backgroundColor].join(' ')})()`); T('字号和背景生效', st.startsWith('28px') && !st.endsWith(bg), st);
  await p.ev(`(()=>{const e=document.querySelector('#q');e.value='iphone 15';e.dispatchEvent(new Event('input'))})()`); await until(p, `/共/.test(document.querySelector('#qN').textContent)`); T('搜索', /共 2882 处/.test(await p.ev(`document.querySelector('#qN').textContent`)));
  await home(p); await sleep(200); T('回书架，进度还在', await p.ev(`document.querySelectorAll('#shelf li').length`) === 2 && /%/.test(await p.ev(`document.querySelector('#shelf .row i').textContent`))); done(p);
  const s = await b.page(base + '/same'); await guide(s); await home(s); await openFile(s, 'big_gb18030.txt', 20000); await jump(s, 900); await s.ev(`scrollBy(0,500)`); await sleep(900); const a = JSON.stringify(await s.ev(TOP));
  await s.goto(base + '/same'); await until(s, `!!document.querySelector('#text section')`); await sleep(500); const c = JSON.stringify(await s.ev(TOP)); T('存储可用时，刷新后回到原来那一行', a === c, `${a} → ${c}`); done(s);
} finally { await b.close(); srv.close(); }
