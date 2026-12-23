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

export const until = async (p, expr, ms = 8000) => { for (let t = 0; t < ms; t += 40) { if (await p.ev(expr)) return; await sleep(40); } throw new Error('等不到 ' + expr); };
export const guide = async p => { await until(p, `!document.querySelector('#home').hidden`); await p.click('#cover'); await until(p, `!!document.querySelector('#text section')`); await sleep(150); };
