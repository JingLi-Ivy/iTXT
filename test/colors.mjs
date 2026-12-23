// 背景和文字颜色、设置的保存和复原
import { launch, sleep, U, T, done, until, guide } from './lib.mjs';
const b = await launch();
try {
  const p = await b.page(U); await guide(p); await p.click('.bar [data-do=set]'); await until(p, `!document.querySelector('#set').hidden`);
  const cs = (sel, k) => p.ev(`getComputedStyle(document.querySelector(${JSON.stringify(sel)}))[${JSON.stringify(k)}]`);
  const span = `(()=>{const e=[...document.querySelectorAll('#text p:not(.en) span')].find(x=>/TXT/.test(x.textContent));return getComputedStyle(e)})()`;
  await p.ev(`(async()=>{document.querySelector('[data-font=cf]').click();await new Promise(r=>setTimeout(r,50));document.querySelector('#cfL input[value="Kaiti SC"]').click();document.querySelector('[data-font=cf]').click();const e=document.getElementById('cs');e.value=26;e.dispatchEvent(new Event('input',{bubbles:true}))})()`);
  // 颜色：每种背景都量对比度
  const con = await p.ev(`(async()=>{const lum=c=>{const v=c.match(/[\\d.]+/g).slice(0,3).map(x=>{x=/^color/.test(c)?+x:x/255;return x<=.03928?x/12.92:((x+.055)/1.055)**2.4});return .2126*v[0]+.7152*v[1]+.0722*v[2]},R=(a,b)=>{const x=lum(a),y=lum(b);return(Math.max(x,y)+.05)/(Math.min(x,y)+.05)};const out=[];
     for(const r of document.querySelectorAll('#pp input')){r.click();await new Promise(r=>setTimeout(r,30));const bg=getComputedStyle(document.body).backgroundColor,S=getComputedStyle(document.querySelector('#side')).backgroundColor;out.push([r.nextElementSibling.nextElementSibling.textContent,R(getComputedStyle(document.querySelector('#text')).color,bg),R(getComputedStyle(document.querySelector('.bar')).color,bg),R(getComputedStyle(document.querySelector('#tabF')).color,S),R(getComputedStyle(document.querySelector('#toc [aria-current]')).color,S)].map(x=>x.toFixed?+x.toFixed(1):x))}return out})()`);
  T('10 种背景：正文≥7，次要文字和当前章≥4.5', con.length === 10 && con.every(x => x[1] >= 7 && x[2] >= 4.5 && x[3] >= 4.5 && x[4] >= 4.5), JSON.stringify(con));
  const pick = (id, v) => p.ev(`(()=>{const e=document.querySelector('${id}');e.value='${v}';e.dispatchEvent(new Event('input',{bubbles:true}));return [getComputedStyle(document.body).backgroundColor,getComputedStyle(document.querySelector('#text')).color,document.documentElement.style.colorScheme].join(' ')})()`);
  T('自选深色背景，文字自动变浅', /^rgb\(60, 20, 40\) rgb\(2\d\d, .*dark$/.test(await pick('#paperC', '#3c1428')), await pick('#paperC', '#3c1428')); T('自选浅色背景，文字自动变深', /light$/.test(await pick('#paperC', '#ffe9a8')), await pick('#paperC', '#ffe9a8'));
  T('自选文字颜色', /rgb\(10, 60, 90\)/.test(await pick('#inkC', '#0a3c5a'))); await p.ev(`document.querySelector('#inkX').click()`); T('文字恢复自动', !/rgb\(10, 60, 90\)/.test(await cs('#text', 'color')) && await p.ev(`document.querySelector('#inkX').hidden`));
  await p.reload(); await until(p, `!!document.querySelector('#text section')`); T('设置都记住了', /^"?Kaiti SC/.test(await cs('#text', 'fontFamily')) && await cs('#text', 'fontSize') === '26px' && await cs('body', 'backgroundColor') === 'rgb(255, 233, 168)');
  await p.click('.bar [data-do=set]'); await p.click('[data-do=reset]'); await sleep(150); T('恢复默认', /^"?Songti SC/.test(await cs('#text', 'fontFamily')) && await cs('#text', 'fontSize') === '20px'); done(p);
} finally { await b.close(); }
