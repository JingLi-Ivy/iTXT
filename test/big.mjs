// 508 万字：打开、目录跳转、滚动、拖滚动条
import { launch, sleep, U, T, done, openFile, HOLE } from './lib.mjs';
const b = await launch();
try {
  const p = await b.page(U); let t = Date.now(); await openFile(p, 'big_gb18030.txt', 20000); T('一加载就打开 508 万字', Date.now() - t < 9000, `${Date.now() - t} ms`);
  T('目录 1414 条', await p.ev(`document.querySelectorAll('#toc button').length`) === 1414);
  const r = await p.ev(`(async()=>{const B=[...document.querySelectorAll('#toc button')],out=[],ms=[];for(let i=0;i<40;i++){const k=i<36?Math.floor(i*39.3):B.length-1-(i-36);const t=performance.now();B[k].click();ms.push(performance.now()-t);await new Promise(r=>setTimeout(r,230));
     const h=[...document.querySelectorAll('#text h2')].find(e=>e.textContent===B[k].textContent&&Math.abs(e.getBoundingClientRect().top-56)<=1.5);if((!h&&k>0)||document.querySelector('#now').textContent!==B[k].textContent||!B[k].hasAttribute('aria-current'))out.push([k,B[k].textContent,document.querySelector('#now').textContent])}return{out,max:Math.max(...ms).toFixed(0)}})()`);
  T('40 次目录跳转准确', !r.out.length, `最慢 ${r.max} ms ${JSON.stringify(r.out)}`);
  await p.ev(`document.querySelectorAll('#toc button')[700].click()`); await sleep(300);
  const track = async (dy, n) => { let jump = 0, hole = 0; for (let i = 0; i < n; i++) {
      const q = await p.ev(`(()=>{const e=[...document.querySelectorAll('#text section>*')].find(e=>{const r=e.getBoundingClientRect();return r.top>${dy > 0 ? 500 : 80}&&r.height});window.__e=e;return e.getBoundingClientRect().top})()`);
      await p.wheel(870, 450, dy); await sleep(i % 5 === 4 ? 320 : 60); const z = await p.ev(`window.__e.isConnected?window.__e.getBoundingClientRect().top:null`);
      if (z !== null && Math.abs(q - z) > Math.abs(dy) + 3) jump = Math.max(jump, Math.abs(q - z - dy)); hole = Math.max(hole, await p.ev(HOLE)); } return { jump: Math.round(jump), hole }; };
  const d = await track(420, 40), u = await track(-420, 60); T('滚轮上下 100 次不跳不露白', d.jump <= 3 && u.jump <= 3 && d.hole < 130 && u.hole < 130, JSON.stringify([d, u]));
  const bar = await p.ev(`(async()=>{const out=[];for(const f of[.9,.1,.5,.99,.02,.73]){scrollTo(0,(document.documentElement.scrollHeight-innerHeight)*f);await new Promise(r=>setTimeout(r,350));out.push([f*100,parseFloat(document.querySelector('#pct').textContent),${HOLE}])}return out})()`);
  T('拖滚动条', bar.every(x => Math.abs(x[0] - x[1]) < 1.5 && x[2] < 130), JSON.stringify(bar)); done(p);
} finally { await b.close(); }
