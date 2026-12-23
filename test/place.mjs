// 改版面、刷新、退出浏览器再开，都停在原来那一行
import { launch, sleep, U, T, done, openFile, TOP, NOW } from './lib.mjs';
const b = await launch();
try {
  const p = await b.page(U); await openFile(p, 'big_gb18030.txt'); await p.ev(`document.querySelectorAll('#toc button')[523].click()`); await sleep(250); await p.wheel(870, 450, 777); await sleep(400);
  const was = await p.ev(TOP), same = (x, y, d = 3) => x && y && x.t === y.t && Math.abs(x.y - y.y) <= d;
  await p.click('.bar [data-do=set]'); await sleep(400); const pan = await p.ev(TOP); T('开设置面板（正文变窄）位置不变', was.t === pan.t, JSON.stringify([was, pan]));
  const sl = await p.ev(`(async()=>{const set=async(id,v)=>{const e=document.getElementById(id),t=performance.now();e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}));await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));return performance.now()-t};const ms=[];
     for(let v=20;v<=44;v+=2)ms.push(await set('cs',v));for(let v=44;v>=20;v-=2)ms.push(await set('cs',v));for(let v=1;v<=3;v+=.2)ms.push(await set('lh',v));await set('lh',1.9);for(let v=400;v<=900;v+=50)ms.push(await set('tw',v));await set('tw',760);for(let v=20;v<=40;v+=4)ms.push(await set('es',v));await set('es',20);ms.sort((a,b)=>a-b);return[ms[ms.length>>1],ms.at(-1)].map(x=>Math.round(x))})()`);
  const mid = await p.ev(TOP); T('来回拖 50 多次滑块，停在同一行', same(pan, mid), JSON.stringify([pan, mid])); T('拖滑块跟手', sl[0] < 50, `中位 ${sl[0]} ms（含等两帧 33 ms），最慢 ${sl[1]} ms`);
  await p.click('#set header button'); await sleep(400); const aft = await p.ev(TOP); T('关面板后回到原位', same(was, aft, 14), JSON.stringify([was, aft]));
  await p.key('t', { code: 'KeyT', vk: 84 }); await sleep(300); await p.key('t', { code: 'KeyT', vk: 84 }); await sleep(400); T('开关目录栏位置不变', same(aft, await p.ev(TOP), 14));
  for (let i = 0; i < 5; i++) await p.key('+', { code: 'Equal', vk: 187 }); await sleep(100); const sz = await p.ev(`getComputedStyle(document.querySelector('#text')).fontSize`); for (let i = 0; i < 5; i++) await p.key('-', { code: 'Minus', vk: 189 }); await sleep(400);
  T('+ / − 键同时改两种字号', sz === '25px' && await p.ev(`getComputedStyle(document.querySelector('#text')).fontSize`) === '20px', sz);
  const n0 = await p.ev(NOW), t0 = await p.ev(TOP); const t = Date.now(); await p.reload(); for (let i = 0; i < 100 && !(await p.ev(`!!document.querySelector('#text section')`)); i++) await sleep(30);
  const ms = Date.now() - t; await sleep(400); const t1 = await p.ev(TOP); T('刷新后直接回到原来那一行', n0 === await p.ev(NOW) && same(t0, t1), `${ms} ms ${JSON.stringify([t0, t1])}`);
  // 真正退出浏览器再开：同一个 profile 重新启动
  await sleep(1500); await b.close(true); const b2 = await launch({ profile: b.dir }); const p2 = await b2.page(U); for (let i = 0; i < 100 && !(await p2.ev(`!!document.querySelector('#text section')`)); i++) await sleep(50); await sleep(400);
  T('退出浏览器再打开，仍在原来那一行', same(t0, await p2.ev(TOP)), JSON.stringify(await p2.ev(TOP))); done(p2); await b2.close();
} finally { await b.close(); }
