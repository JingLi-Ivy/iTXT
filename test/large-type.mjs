// 60 px 大字读 508 万字
import { launch, sleep, U, T, done, openFile, HOLE } from './lib.mjs';
const b = await launch();
try {
  const p = await b.page(U); await openFile(p, 'big_gb18030.txt');
  await p.ev(`(()=>{const e=document.getElementById('cs');e.value=60;e.dispatchEvent(new Event('input',{bubbles:true}))})()`); await sleep(400);
  const big = await p.ev(`(async()=>{const B=[...document.querySelectorAll('#toc button')],bad=[];for(const k of[1413,1200,900,300,1412,1]){B[k].click();await new Promise(r=>setTimeout(r,350));const h=[...document.querySelectorAll('#text h2')].some(e=>e.textContent===B[k].textContent&&Math.abs(e.getBoundingClientRect().top-56)<2);if(!h||document.querySelector('#now').textContent!==B[k].textContent)bad.push(k)}return{bad,h:document.documentElement.scrollHeight}})()`);
  T('60px 大字：跳到最后几章也准确，页高没超过浏览器上限', !big.bad.length && big.h < 33e6, JSON.stringify(big));
  await p.ev(`document.querySelectorAll('#toc button')[800].click()`); await sleep(300); let worst = 0, hole = 0;
  for (let i = 0; i < 70; i++) { const dy = i < 35 ? -420 : 420; const q = await p.ev(`(()=>{const e=[...document.querySelectorAll('#text section>*')].find(e=>{const r=e.getBoundingClientRect();return r.top>${dy > 0 ? 430 : 60}&&r.height});if(!e)return null;window.__e=e;return e.getBoundingClientRect().top})()`);
    await p.wheel(870, 450, dy); await sleep(i % 5 === 4 ? 300 : 60); if (q === null) continue; const z = await p.ev(`window.__e.isConnected?window.__e.getBoundingClientRect().top:null`); if (z !== null && Math.abs(q - z) > 424) worst = Math.max(worst, Math.abs(q - z - dy)); hole = Math.max(hole, await p.ev(HOLE)); }
  T('大字时滚动不跳不露白', worst <= 3 && hole < 260, JSON.stringify({ worst, hole }));
  const bar = await p.ev(`(async()=>{const out=[];for(const f of[.9,.1,.5,.99]){scrollTo(0,(document.documentElement.scrollHeight-innerHeight)*f);await new Promise(r=>setTimeout(r,350));out.push([f*100,parseFloat(document.querySelector('#pct').textContent)])}return out})()`); T('大字时拖滚动条', bar.every(x => Math.abs(x[0] - x[1]) < 2), JSON.stringify(bar));
  // 滚到全书末尾
  await p.ev(`scrollTo(0,1e9)`); await sleep(500); T('滚到底显示 100%', await p.ev(`document.querySelector('#pct').textContent`) === '100.0%');
  T('内存', true, await p.ev(`(performance.memory.usedJSHeapSize/1e6).toFixed(0)+' MB'`)); done(p);
} finally { await b.close(); }
