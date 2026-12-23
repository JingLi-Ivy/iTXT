import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { launch, sleep } from './cdp.mjs';
export { launch, sleep };
const at = p => new URL(p, import.meta.url);
export const U = at('../iTXT.html').href, PAGE = fileURLToPath(U), DATA = fileURLToPath(at('data/')), OUT = fileURLToPath(at('out/'));   // 成品网页；测试用的文本；截图和记录
mkdirSync(OUT, { recursive: true });
let ok = 0, bad = 0;
export const T = (name, cond, info = '') => { cond ? ok++ : bad++; console.log((cond ? '✓ ' : '✗ ') + name + (info !== '' ? '  ' + info : '')); };
export const done = p => { T('页面无报错', !p.errs.length, p.errs.slice(0, 3).join(' | ')); console.log(`—— 通过 ${ok}，失败 ${bad}`); };
export async function openFile(p, name, ms = 8000) {
  await p.files('#file', [].concat(name).map(n => n.startsWith('/') ? n : DATA + n));
  for (let t = 0; t < ms; t += 50) { if (await p.ev(`!document.querySelector('#reader').hidden&&document.querySelector('#busy').hidden&&!!document.querySelector('#text section')`)) return; await sleep(50); }
  throw new Error('没打开 ' + name);
}
// 视口顶端那一段：内容 + 距顶端的像素
export const TOP = `(()=>{for(const e of document.querySelectorAll('#text section>*')){const r=e.getBoundingClientRect();if(r.bottom>57&&r.height)return{t:e.textContent.slice(0,40),y:Math.round(r.top),h:Math.round(r.height)}}return null})()`;
export const NOW = `document.querySelector('#now').textContent`;
// 视口里有没有大块空白（没渲染出来）
export const HOLE = `(()=>{let y=57,max=0,last=57;for(const e of document.querySelectorAll('#text section>*')){const r=e.getBoundingClientRect();if(r.bottom<57||r.top>innerHeight)continue;max=Math.max(max,r.top-last);last=r.bottom}return Math.round(Math.max(max,innerHeight-last))})()`;

// 渲染出来的每一行文字和它的上下边。逐个字去量，不借用页面自己的算法（WebKit 会给折行后的第一个字多报一个零宽的框，要去掉）；i、j 是第一行和最后一行完整露出来的
export const LINES = `(()=>{const L=[];for(const e of document.querySelectorAll('#text section>*')){const w=document.createTreeWalker(e,NodeFilter.SHOW_TEXT);let l=null,n;while(n=w.nextNode())for(let i=0;i<n.length;i++){const r=document.createRange();r.setStart(n,i);r.setEnd(n,i+1);const b=[...r.getClientRects()].filter(q=>q.width).pop();if(!b)continue;
  if(l&&Math.min(l.b,b.bottom)-Math.max(l.t,b.top)>Math.min(l.b-l.t,b.height)/2){l.s+=n.data[i];l.t=Math.min(l.t,b.top);l.b=Math.max(l.b,b.bottom)}else L.push(l={s:n.data[i],t:b.top,b:b.bottom})}}
  const top=document.querySelector('.bar').getBoundingClientRect().bottom,ok=L.map(l=>l.t>=top-1&&l.b<=innerHeight+1);return{s:L.map(l=>l.s),i:ok.indexOf(true),j:ok.lastIndexOf(true)}})()`;
// 翻屏前后对照：往下翻时，新一屏的第一行应当紧接旧一屏最后一行。返回漏掉的行数，负数是重复的行数
export const missed = (a, z, dir = 1) => { const from = dir > 0 ? z.i : z.j, k = a.s.findIndex((_, n) => [0, 1, 2].every(d => a.s[n + d * dir] === z.s[from + d * dir])); return k < 0 ? NaN : dir > 0 ? k - a.j - 1 : a.i - k - 1; };

export const until = async (p, expr, ms = 8000) => { for (let t = 0; t < ms; t += 40) { if (await p.ev(expr)) return; await sleep(40); } throw new Error('等不到 ' + expr); };
export const guide = async p => { await until(p, `!document.querySelector('#home').hidden`); await p.click('#cover'); await until(p, `!!document.querySelector('#text section')`); await sleep(150); };
