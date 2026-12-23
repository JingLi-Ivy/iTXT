// 打不开的文件、大小上限、给 Mac 应用的入口、刚滚完就关
import { launch, sleep, U, DATA, T, done, openFile, until, guide, TOP } from './lib.mjs';
const b = await launch();
try { const p = await b.page(U); await guide(p); await p.ev(`document.querySelector('.bar [data-do=home]').click()`); await until(p, `!document.querySelector('#home').hidden`);
  // 解析时出错（相当于文件大到处理不了）
  await p.ev(`window.__p=Core.parse;Core.parse=(...a)=>{if(a[0].length>1e6)throw new RangeError('x');return __p(...a)}`); await p.files('#file', [DATA + 'big_gb18030.txt']); await until(p, `/打不开/.test(document.querySelector('#toast').textContent)`);
  T('处理不了的文件：回书架并说明', await p.ev(`!document.querySelector('#home').hidden&&document.querySelector('#busy').hidden`), await p.ev(`document.querySelector('#toast').textContent`)); T('没有记成上次那本', await p.ev(`JSON.parse(localStorage['txtr.last']||'null')`) === null);
  await p.goto(U); await until(p, `!document.querySelector('#home').hidden`); T('下次启动正常', true); await openFile(p, 'enc_gbk.txt'); T('之后照常能开别的书', await p.ev(`document.querySelectorAll('#toc button').length`) > 2);
  T('给应用的入口在', await p.ev(`typeof openTxt`) === 'function'); T('超过 200 MB 直接说明', /太大了，最多能打开 200 MB/.test(await p.ev(`(async()=>{const f=new File(['x'],'大.txt');Object.defineProperty(f,'size',{value:3e8});await openTxt([f]);return document.querySelector('#toast').textContent})()`)) && await p.ev(`document.querySelector('#busy').hidden`));
  await p.ev(`document.querySelector('.bar [data-do=home]').click()`); await openFile(p, 'huge.txt', 20000); const q = JSON.parse(await p.ev(`(()=>{scrollTo(0,scrollY+(document.documentElement.scrollHeight*.4|0));return JSON.stringify([scrollY])})()`));
  await p.ev(`dispatchEvent(new Event('pagehide'))`); const a = JSON.stringify(await p.ev(TOP)); await p.goto(U); await until(p, `!!document.querySelector('#text section')`, 20000); await sleep(400); const c = JSON.stringify(await p.ev(TOP)); T('大跳一下立刻关掉，重开仍在那一行', JSON.parse(a).t === JSON.parse(c).t && Math.abs(JSON.parse(a).y - JSON.parse(c).y) < 4, `${a.slice(0, 40)} → ${c.slice(0, 40)}`); done(p);
} finally { await b.close(); }
