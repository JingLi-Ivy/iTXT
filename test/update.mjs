// 连载更新：换了文件名、开头的“最新章节”变了、中间插了几段，都认得出是同一本，接着原来那一行读；不是同一本的不能混在一起
import { launch, sleep, U, T, done, TOP, NOW, until } from './lib.mjs';
// 在页面里造书：每句话都随机拼出来，种子不同内容就不同
const MAKE = `window.mk=(o={})=>{const{n=300,from=1,seed=7,head='',ad='',at=0,put='',len=2400}=o;const W='他她我众人少年老者城主夜色长街灯火风雪刀光剑影山河江湖故人旧事酒馆马蹄月光城墙钟声脚步书信地图远处近处缓缓忽然终于仍旧走过望向听见想起握住放下推开点燃';
  let s=head;for(let c=from;c<=n;c++){let x=(seed*7919+c*104729)>>>0;const r=k=>{x=(Math.imul(x,1664525)+1013904223)>>>0;return(x>>>8)%k};let t='第'+c+'章 '+W[r(60)]+W[r(60)]+W[r(60)]+'\\n',m=0;while(m<len){let l='　　';const k=2+r(5);for(let i=0;i<k;i++){const q=4+r(12);for(let j=0;j<q;j++)l+=W[r(W.length)];l+=i<k-1?'，':'。'}m+=l.length;t+=l+'\\n'}s+=t+(ad&&c%3===0?ad+'\\n':'')+(c===at?put+'\\n':'')+'\\n'}return s};
window.file=(name,s,enc)=>{if(enc==='utf-16le'){const u=new Uint8Array(s.length*2+2);u[0]=255;u[1]=254;for(let i=0;i<s.length;i++){u[2*i+2]=s.charCodeAt(i)&255;u[2*i+3]=s.charCodeAt(i)>>8}return new File([u],name)}return new File([s],name)};
window.pos=()=>JSON.parse(localStorage['txtr.pos']||'{}')`;
const H = (n, extra = '') => `《风雪长街》\\n作者：某某\\n最新章节：第${n}章\\n更新时间：2026-12-${n % 28 + 1}\\n${extra}\\n`, J = JSON.stringify;
const half = async go => {
  const b = await launch(); try {
    const p = await b.page(U); await until(p, `!document.querySelector('#home').hidden`); await p.ev(MAKE);
    const X = { p, q: s => p.ev(`(document.querySelector('${s}')||{textContent:''}).textContent`), top: () => p.ev(TOP), now: () => p.ev(NOW), tip: () => p.ev(`document.querySelector('#toast').hidden?'':document.querySelector('#toast').textContent`),
      open: async (...f) => { await p.ev(`openTxt([${f.join()}])`); await sleep(320); }, read: async (k, dy = 1500) => { await p.ev(`document.querySelectorAll('#toc button')[${k}].click()`); await sleep(250); await p.ev(`scrollBy(0,${dy})`); await sleep(300); return p.ev(TOP); },
      shelf: async () => { await p.ev(`document.querySelector('.bar [data-do=home]').click()`); await until(p, `!document.querySelector('#home').hidden`); return p.ev(`[...document.querySelectorAll('#shelf .row')].map(r=>r.querySelector('b').textContent+' '+r.querySelector('i').textContent)`); },
      wipe: async () => { await p.ev(`(async()=>{document.querySelector('.bar [data-do=home]').click();await new Promise(r=>setTimeout(r,150));for(let x;x=document.querySelector('#shelf .del');){x.click();await new Promise(r=>setTimeout(r,60))}document.querySelector('#toast').hidden=true})()`); },
      same: (x, y) => !!x && !!y && x.t === y.t && Math.abs(x.y - y.y) <= 14 };
    await go(X); return p.errs;
  } finally { await b.close(); }
};
const [e1, e2] = await Promise.all([half(async ({ p, q, top, now, tip, open, read, shelf, wipe, same }) => {
  await wipe(); await open(`file('风雪长街（1-300章）.txt',mk({head:'${H(300)}'}))`); const A = await read(150), a = await now();
  // 换了文件名，开头也变了
  await open(`file('风雪长街（1-320章）.txt',mk({n:320,head:'${H(320, '本站新书榜第一，感谢大家。')}'}))`); T('换了文件名、开头也变了：接着原来那一行', same(A, await top()) && await now() === a, J([A, await top()])); const t = await tip(); T('说明认出了哪一本', /认出这就是书架上的《风雪长街（1-300章）》，进度接着算/.test(t) && /不是同一本/.test(t), t); T('新章节都在', await p.ev(`[...document.querySelectorAll('#toc button')].at(-1).textContent.startsWith('第320章')`));
  let s = await shelf(); T('书架上只留新的，进度按新的篇幅算', s.length === 1 && /^风雪长街（1-320章） 4[67]\.\d%$/.test(s[0]), s.join('、')); T('没有留下旧的记录', await p.ev(`Object.keys(pos()).length`) === 1);
  // 说错了可以分开
  await p.ev(`document.querySelector('#cover').click()`); await sleep(300); await open(`file('风雪长街（1-340章）.txt',mk({n:340,head:'${H(340)}'}))`); await p.click('#toast button'); await sleep(300); T('点“不是同一本”：新的从头读', await p.ev('scrollY') === 0 && /分开/.test(await tip()), await tip()); s = await shelf(); T('原来那本带着进度回到书架', s.length === 2 && s.some(x => /^风雪长街（1-320章） 4[67]/.test(x)) && s.some(x => /^风雪长街（1-340章） (0\.0%|未读)$/.test(x)), s.join('、'));
  await p.ev(`[...document.querySelectorAll('#shelf .row')].find(x=>x.textContent.startsWith('风雪长街（1-320章）')).click()`); await sleep(350); T('打开原来那本，还在那一行', same(A, await top()), J(await top())); await open(`file('风雪长街（1-340章）.txt',mk({n:340,head:'${H(340)}'}))`); T('分开以后再打开，不会又合到一起', (await shelf()).length === 2 && !/认出/.test(await tip()));
  // 同名：开头变了；开头没变但前面插了几段
  await wipe(); await open(`file('连载.txt',mk({head:'${H(300)}'}))`); const B = await read(200); await open(`file('连载.txt',mk({n:305,head:'${H(305)}'}))`); T('同名、开头变了：接着原来那一行', same(B, await top()), J([B, await top()])); T('书架上还是一本', (await shelf()).length === 1); await p.ev(`document.querySelector('#cover').click()`); await sleep(300);
  await open(`file('连载.txt',mk({n:306,head:'${H(305)}',at:3,put:'　　作者补写的一大段。'.repeat(300)}))`); T('同名、前面补写了三千字：还是那一行', same(B, await top()), J([B, await top()]));
  // 编码变了，手动选过的编码不该跟过来捣乱
  await p.ev(`(()=>{const e=document.querySelector('#enc');e.value='utf-8';e.dispatchEvent(new Event('change'))})()`); await sleep(300); await open(`file('连载新版.txt',mk({n:310,head:'${H(310)}'}),'utf-16le')`); T('换成别的编码：不乱码，还是那一行', same(B, await top()) && await p.ev(`document.querySelector('#enc').value`) === '', J([B, await top(), await q('#enc option')]));
  // 正文里到处插了广告
  await open(`file('连载新版2.txt',mk({n:320,head:'${H(320)}',ad:'　　【本章由某某网首发，请记住网址，最新章节抢先看】'}))`); T('每隔几章插一条广告：还是那一行', same(B, await top()), J([B, await top()]));
  // 跳走以后更新，返回点也跟着换算
  await p.ev(`document.querySelectorAll('#toc button')[4].click()`); await sleep(260); await open(`file('连载新版3.txt',mk({n:330,head:'${H(330, '多一行。')}'}))`); const r = await q('#ret b'); await p.key('r', { vk: 82 }); await sleep(260); T('跳走以后才更新，照样能回到那一行', /^第200章/.test(r) && same(B, await top()), J([r, await top()]));
}), half(async ({ p, q, top, now, tip, open, read, shelf, wipe, same }) => {
  await wipe(); await open(`file('甲.txt',mk({head:'${H(300)}'}))`); const A = await read(150);
  // 不该合的
  await open(`file('乙.txt',mk({seed:8,head:'${H(300)}'}))`); T('开头一样、内容不同的书：分开', await p.ev('scrollY') === 0 && !/认出/.test(await tip())); await open(`file('甲（1-299章）.txt',mk({n:299,head:'${H(299)}'}))`); T('只少一章的旧版本，不会顶掉新的', !/认出/.test(await tip())); await open(`file('甲（1-250章）.txt',mk({n:250,head:'${H(250)}'}))`); T('少很多章的也不会', !/认出/.test(await tip()));
  await open(`file('全集.txt',mk({seed:9,n:200})+mk({head:'${H(300)}'}))`); T('合集里包含这本书，不算同一本', !/认出/.test(await tip())); let s = await shelf(); T('五本都在', s.length === 5 && s.some(x => /^甲 4\d\.\d%$/.test(x)), s.join('、'));
  await wipe(); await open(`file('清单一.txt',mk({n:3,len:900}))`); await open(`file('清单二.txt',mk({n:4,len:900}))`); T('很短的文件，名字不同就分开', (await shelf()).length === 2);
  // 改版以前放进来的书，没有指纹
  await wipe(); await open(`file('老书 1-300.txt',mk({seed:5,head:'${H(300)}'}))`); const C = await read(120); await open(`file('别的书.txt',mk({seed:6}))`); await p.ev(`(async()=>{const o=indexedDB.open('txtr',1);const db=await new Promise(r=>o.onsuccess=()=>r(o.result)),t=db.transaction('meta','readwrite'),m=t.objectStore('meta'),g=m.getAll();g.onsuccess=()=>{for(const x of g.result){delete x.top;m.put(x)}};await new Promise(r=>t.oncomplete=r);db.close()})()`);
  await p.reload(); await until(p, `!!document.querySelector('#text section')`); await p.ev(MAKE); await open(`file('老书 1-330.txt',mk({seed:5,n:330,head:'${H(330)}'}))`); T('以前就在书架上的书，也认得出', same(C, await top()), J([C, await top()])); T('书架：两本', (await shelf()).length === 2);
  // 没在读它、一次拖进来好几本
  await open(`file('老书 1-340.txt',mk({seed:5,n:340,head:'${H(340)}'}))`, `file('新书.txt',mk({seed:11}))`); const t = await tip(); s = await p.ev(`[...document.querySelectorAll('#shelf .row')].map(r=>r.querySelector('b').textContent+' '+r.querySelector('i').textContent)`); T('一次放进几本：说明哪些是更新', /2 本书放进了书架，其中 1 本是旧书的新版本/.test(t) && s.length === 3 && s.some(x => /^老书 1-340 3\d\.\d%$/.test(x)), J([t, s])); await p.click('#toast button'); await sleep(300); s = await p.ev(`[...document.querySelectorAll('#shelf .row b')].map(x=>x.textContent)`); T('也能分开放', s.length === 4 && s.includes('老书 1-330') && s.includes('老书 1-340'), s.join('、'));
  await wipe(); await open(`file('同批 1-300.txt',mk({seed:5,head:'${H(300)}'}))`, `file('同批 1-320.txt',mk({seed:5,n:320,head:'${H(320)}'}))`); await sleep(200); T('新旧两版一起拖进来：直接打开新的', await q('#bk') === '同批 1-320' && (await shelf()).length === 1, await q('#bk'));
  // 存不下新的，就不能丢了旧的
  await wipe(); await open(`file('存不下 1-300.txt',mk({seed:5,head:'${H(300)}'}))`); const D = await read(120); await p.ev(`(()=>{const o=IDBObjectStore.prototype.put;IDBObjectStore.prototype.put=function(...a){if(this.name==='data')throw new DOMException('满了','QuotaExceededError');return o.apply(this,a)}})()`);
  await open(`file('存不下 1-330.txt',mk({seed:5,n:330,head:'${H(330)}'}))`); T('磁盘满了存不下：照样接着读，并说明', same(D, await top()) && /没能存下来/.test(await tip()), await tip()); await p.ev(`(()=>{const e=document.querySelector('#mode');e.value='raw';e.dispatchEvent(new Event('change'))})()`); await sleep(300); await shelf(); await p.ev(`[...document.querySelectorAll('#shelf .row')].find(x=>x.textContent.startsWith('存不下 1-330')).click()`); await sleep(300); T('只在内存里的书，改了排版也还打得开', await q('#bk') === '存不下 1-330' && !/找不到/.test(await tip()), await tip());
  await p.reload(); await until(p, `!document.querySelector('#home').hidden||!!document.querySelector('#text section')`); await sleep(200); s = await shelf(); T('旧的还在书架上，进度没丢', s.length === 1 && /^存不下 1-300 3\d\.\d%$/.test(s[0]), s.join('、'));
})]);
done({ errs: [...e1, ...e2] });
