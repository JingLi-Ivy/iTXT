// 字体、字号、行距、段距、宽度、缩进、对齐
import { launch, sleep, U, OUT, T, done, until, guide } from './lib.mjs';
const b = await launch();
try {
  const p = await b.page(U); await guide(p); await p.click('.bar [data-do=set]'); await until(p, `!document.querySelector('#set').hidden`);
  const cs = (sel, k) => p.ev(`getComputedStyle(document.querySelector(${JSON.stringify(sel)}))[${JSON.stringify(k)}]`);
  const span = `(()=>{const e=[...document.querySelectorAll('#text p:not(.en) span')].find(x=>/TXT/.test(x.textContent));return getComputedStyle(e)})()`;
  await p.click('[data-font=cf]'); await sleep(900); const nc = await p.ev(`document.querySelectorAll('#cfL input[type=radio]').length`), g = await p.ev(`[...document.querySelectorAll('#cfL h4')].map(x=>x.textContent).join(' / ')`); T('中文字体列表', nc >= 50, `${nc} 种：${g}`);
  await p.shot(OUT + 'fonts-zh.png');
  await p.ev(`document.querySelector('#cfL input[value="Kaiti SC"]').click()`); await sleep(100); T('换中文字体，只动中文', /^"?Kaiti SC/.test(await cs('#text', 'fontFamily')) && /^"?Palatino/.test(await p.ev(span + '.fontFamily')), await p.ev(`document.querySelector('[data-font=cf]').textContent`));
  await p.click('[data-font=cf]'); await p.click('[data-font=ef]'); await sleep(900); const ne = await p.ev(`document.querySelectorAll('#efL input[type=radio]').length`); T('英文字体列表', ne >= 60, ne + ' 种'); await p.shot(OUT + 'fonts-en.png');
  await p.ev(`document.querySelector('#efL input[value="Georgia"]').click()`); await sleep(100); T('换英文字体，只动英文', /^"?Kaiti SC/.test(await cs('#text', 'fontFamily')) && /^"?Georgia/.test(await p.ev(span + '.fontFamily')));
  await p.ev(`(()=>{const f=document.querySelector('#efO');f.value='没有这个字体';f.form.requestSubmit()})()`); T('输入不存在的字体会说明', /没找到/.test(await p.ev(`document.querySelector('#efL form p').textContent`)));
  await p.ev(`(()=>{const f=document.querySelector('#efO');f.value='Krungthep';f.form.requestSubmit()})()`); T('输入列表外已装的字体能用', /Krungthep/.test(await p.ev(span + '.fontFamily')) && await p.ev(`document.querySelector('#efL h4').textContent`) === '自己添加的');
  await p.ev(`document.querySelector('#efL input[value="Charter"]').click()`); await p.click('[data-font=ef]');
  const slide = (id, v) => p.ev(`(async()=>{const e=document.getElementById('${id}');e.value=${v};e.dispatchEvent(new Event('input',{bubbles:true}));await new Promise(r=>setTimeout(r,80));return e.previousElementSibling.textContent})()`);
  await slide('cs', 26); await slide('es', 18); T('中英文字号互不影响', await cs('#text', 'fontSize') === '26px' && await p.ev(span + '.fontSize') === '18px');
  const lh = []; for (const v of [1.2, 2, 3]) { await slide('lh', v); lh.push(await cs('#text', 'lineHeight')); } T('行距', lh.join() === '31px,52px,78px', lh.join(' '));
  // 英文行内元素不能把某些行撑高：逐行量间距
  await slide('es', 24); await slide('lh', 1.8); await p.ev(`document.querySelectorAll('#toc button')[4].click()`); await sleep(200);
  T('中英混排行距均匀', await p.ev(`(()=>{const e=[...document.querySelectorAll('#text p')].find(x=>/U\\+6C38/.test(x.textContent)),L=parseFloat(getComputedStyle(e).lineHeight),n=e.getBoundingClientRect().height/L;return Math.abs(n-Math.round(n))<.01&&n>=2})()`));
  await slide('ps', 2); T('段距', await p.ev(`getComputedStyle(document.querySelector('#text p')).marginBottom`) === '52px'); T('正文宽度', /500 px/.test(await slide('tw', 500)) && await p.ev(`Math.round(document.querySelector('#text').getBoundingClientRect().width)`) === 500);
  await p.ev(`document.querySelector('#ind').click()`); await sleep(80); T('首行缩进开关', await p.ev(`getComputedStyle(document.querySelector('#text p')).textIndent`) === '0px'); await p.ev(`document.querySelector('#jus').click()`); await sleep(80); T('两端对齐开关', await cs('#text', 'textAlign') === 'start');
  done(p);
} finally { await b.close(); }
