// 空格翻屏：没显示完整的那一行，要接着出现在下一屏最上面，一行都不能漏。顺带查屏幕下方有没有空着
import { launch, sleep, U, T, done, openFile, until, LINES, missed, TOP, HOLE } from './lib.mjs';
const b = await launch(), b2 = await launch();       // 各开各的浏览器：同一个浏览器里，后台标签页没有动画帧
const space = (p, shift) => p.key(' ', { code: 'Space', vk: 32, text: ' ', mods: shift ? 8 : 0 }), focus = p => p.ev(`document.querySelector('#text').focus({preventScroll:true})`), jump = async (p, k) => { await p.ev(`document.querySelectorAll('#toc button')[${k}].click()`); await sleep(300); await focus(p); };
const set = (p, o) => p.ev(`(async()=>{for(const[k,v]of ${JSON.stringify(Object.entries({ cs: 20, es: 20, lh: 1.9, ...o }))}){const e=document.getElementById(k);e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}))}await new Promise(r=>setTimeout(r,250))})()`);
const settle = p => p.ev(`new Promise(r=>{let y=scrollY,n=0;(function t(){if(scrollY===y){if(++n>5)return r()}else{n=0;y=scrollY}requestAnimationFrame(t)})()})`);      // 等翻屏动画停下
const flip = async (p, n, dir) => { const out = []; let a = await p.ev(LINES); for (let i = 0; i < n; i++) { await space(p, dir < 0); await settle(p); const z = await p.ev(LINES); out.push(missed(a, z, dir)); a = z; } return out; }, fine = r => r.every(x => x <= 0 && x >= -2);
const layouts = async () => {                    // 各种版面
  const p = await b.page(U); await openFile(p, 'big_gb18030.txt');
  for (const [name, o, h] of [['默认版面', {}, 900], ['矮窗口', {}, 613], ['大字、窄行距', { cs: 34, es: 34, lh: 1.2 }, 900], ['行距最小', { lh: 1 }, 740], ['宽行距', { lh: 3 }, 777], ['英文比中文大很多', { cs: 16, es: 40, lh: 1.5 }, 900]]) {
    await p.size(1440, h); await set(p, o); await jump(p, 300); const d = await flip(p, 7, 1), u = await flip(p, 7, -1); T(`${name}：往下、往回各翻 7 屏不漏行`, fine([...d, ...u]), `往下 ${d.join(' ')}，往回 ${u.join(' ')}`);
  }
  await p.size(1440, 900); let hole = 0; for (const o of [{ cs: 26, es: 26 }, { cs: 34, es: 34 }]) { await set(p, o); for (let i = 0; i < 25; i++) { await p.ev(`document.querySelectorAll('#toc button')[${100 + i * 9}].click()`); await sleep(230); hole = Math.max(hole, await p.ev(HOLE)); } } T('大字时点目录 50 次，屏幕下方都不空', hole < 200, `最大空隙 ${hole} px`);
  done(p);
};
const others = async () => {                     // 英文书、表格、连按、到头到尾、按钮、刚翻完就关、没有动画帧
  const p = await b2.page(U); await until(p, `!document.querySelector('#home').hidden`);
  await p.ev(`(async()=>{const W='the snow fell on a long quiet street while someone kept walking toward lights'.split(' '),s=(i,n)=>Array.from({length:n},(_,k)=>W[(i*7+k*5+(k*k%11))%W.length]+(k%9===8?'-'+i+k:'')).join(' ')+'.';
    await openTxt([new File([Array.from({length:30},(_,i)=>'Chapter '+(i+1)+'\\n\\n'+Array.from({length:12},(_,j)=>s(i*12+j,60+j*9)).join('\\n\\n')).join('\\n\\n')],'english.txt')])})()`); await until(p, `!!document.querySelector('#text section')`); await sleep(300); await jump(p, 6);
  const e = [...await flip(p, 6, 1), ...await flip(p, 6, -1)]; T('整本英文', fine(e) && await p.ev(`!!document.querySelector('#text p.en')`), e.join(' '));
  await p.ev(`openTxt([new File([Array.from({length:900},(_,i)=>['gene'+i,(i*37%100)/7,i%3?'up':'down',i*i].join('\\t')).join('\\n')],'table.txt')])`); await sleep(600); await focus(p);
  const t = [...await flip(p, 6, 1), ...await flip(p, 5, -1)]; T('表格（保留原样）', fine(t) && await p.ev(`document.querySelector('#text').classList.contains('raw')`), t.join(' '));
  await openFile(p, 'big_gb18030.txt'); await sleep(200); await jump(p, 700); for (let i = 0; i < 6; i++) { await space(p); await sleep(450); } const slow = await p.ev(TOP); await jump(p, 700); for (let i = 0; i < 6; i++) { await space(p); await sleep(40); } await sleep(700); const fast = await p.ev(TOP); T('连着快按 6 下，和慢慢按到的是同一行', slow.t === fast.t && Math.abs(slow.y - fast.y) < 3, JSON.stringify([slow, fast]));
  await space(p); await p.ev(`dispatchEvent(new Event('pagehide'))`); const at = await p.ev(TOP); await sleep(600); const st = await p.ev(TOP); T('刚按空格就关，记下的是翻完后的位置', at.t === st.t && Math.abs(at.y - st.y) < 3 && at.t !== fast.t);
  await p.ev(`document.querySelectorAll('#toc button')[720].focus()`); await space(p); await sleep(400); T('焦点在目录上时，空格是点那一章', await p.ev(`document.querySelector('#now').textContent===document.querySelectorAll('#toc button')[720].textContent`));
  await p.ev(`document.querySelectorAll('#toc button')[640].click()`); await sleep(300); await p.click('#toc [data-k="641"]'); await sleep(300); let c = await p.ev(LINES), v; await space(p); await settle(p); v = await p.ev(LINES); T('用鼠标在目录里点了一章，接着按空格就能翻', missed(c, v) === 0, `漏 ${missed(c, v)}`);
  c = v; await p.key('PageDown', { code: 'PageDown', vk: 34 }); await settle(p); v = await p.ev(LINES); const pd = missed(c, v); c = v; await p.key('PageUp', { code: 'PageUp', vk: 33 }); await settle(p); const pu = missed(c, await p.ev(LINES), -1); T('PageDown、PageUp 也不漏行', fine([pd, pu]), `${pd} ${pu}`);
  await jump(p, 0); await space(p); await sleep(450); for (let i = 0; i < 3; i++) { await space(p, 1); await sleep(450); } T('往回翻到开头就停住', await p.ev('scrollY') === 0);
  await p.ev(`(()=>{const B=document.querySelectorAll('#toc button');B[B.length-1].click()})()`); await sleep(300); await focus(p); const l = []; for (let i = 0; i < 9; i++) { await space(p); await sleep(400); l.push(await p.ev(`[Math.round(scrollY),document.querySelector('#pct').textContent,Math.round(document.querySelector('#tail').getBoundingClientRect().top)]`)); }
  T('往下翻到“全文完”就停住', l.at(-1)[1] === '100.0%' && l.at(-1)[0] === l.at(-2)[0] && l.at(-1)[2] < 860, JSON.stringify(l.slice(-3)));
  await jump(p, 500); const a = await p.ev(LINES); await p.ev(`window.requestAnimationFrame=()=>0`); await space(p); await sleep(600); T('没有动画帧时也能翻过去', missed(a, await p.ev(LINES)) === 0); done(p);
};
try { await Promise.all([layouts(), others()]); } finally { await Promise.all([b.close(), b2.close()]); }
