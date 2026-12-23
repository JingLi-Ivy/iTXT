// 数据库连得很慢时，书也要存进去
import { launch, sleep, U, T, done, openFile } from './lib.mjs';
const b = await launch();
try {
  const p = await b.page(U); await openFile(p, 'big_gb18030.txt'); const go = async s => { await p.ev(`(()=>{const e=document.getElementById('cs');e.value=${s};e.dispatchEvent(new Event('input',{bubbles:true}))})()`); await sleep(300); await p.ev(`document.querySelectorAll('#toc button')[3].click()`); await sleep(250); await p.ev(`scrollTo(0,1e9)`); await sleep(500); return p.ev(`[document.querySelector('#pct').textContent,document.querySelector('#now').textContent]`); };
  const x = await go(20), y = await go(60); T('一把拖到底就是全书结尾（20px / 60px）', x[0] === '100.0%' && y[0] === '100.0%', JSON.stringify([x, y])); done(p);
  // 数据库连接特别慢时，书也要补存进去
  const q = await b.page(); await q.send('Page.addScriptToEvaluateOnNewDocument', { source: `{const o=IDBFactory.prototype.open;IDBFactory.prototype.open=function(){const r=o.apply(this,arguments);let f;Object.defineProperty(r,'onsuccess',{set(v){f=v},get(){return f}});r.addEventListener('success',()=>setTimeout(()=>f&&f.call(r,{target:r}),5500));return r}}` });
  await q.goto(U); await sleep(900); const tip = await q.ev(`document.querySelector('#busy').hidden?'':document.querySelector('#busy').textContent`); await openFile(q, 'enc_gbk.txt', 9000); await sleep(2500);
  T('数据库慢 5.5 秒：先提示、照常能读、连上后补存', tip === '正在取书架' && await q.ev(`(async()=>{const r=indexedDB.open('txtr',1);const db=await new Promise(a=>r.addEventListener('success',()=>a(r.result)));const g=db.transaction('data').objectStore('data').getAllKeys();await new Promise(a=>g.onsuccess=a);return g.result.some(x=>x.startsWith('enc_gbk'))})()`), tip); done(q);
} finally { await b.close(); }
