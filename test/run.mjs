// 跑网页的测试，需要 Node 22、Chrome 和 python3；有 swiftc 时再用系统 WebKit（Safari 同内核）跑一遍。
// 用法：node test/run.mjs            全部
//       node test/run.mjs books big  只跑这几个
import { spawn } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { LINES, missed } from './lib.mjs';
const at = p => fileURLToPath(new URL(p, import.meta.url));
const sh = (cmd, args) => new Promise(r => { let s = ''; const p = spawn(cmd, args); p.stdout.on('data', d => s += d); p.stderr.on('data', d => s += d); p.on('error', e => r([1, String(e)])); p.on('close', c => r([c, s])); });
if (!existsSync(at('data/huge.txt'))) { console.log('先生成测试用的文本'); const [c, s] = await sh('python3', ['-I', at('make-data.py')]); if (c) { console.log(s); process.exit(1); } }
let failed = 0;
const one = async n => {
  const t = Date.now();
  if (n === 'webkit') { const [c, s] = await sh('swiftc', [at('webkit.swift'), '-o', at('out/webkit')]); if (c) return console.log('— webkit  跳过，没有编译成功：' + s.split('\n')[0]); }
  if (n === 'webkit') writeFileSync(at('out/webkit.js'), `const LINES = () => ${LINES}, missed = ${missed};\n` + readFileSync(at('webkit.js'), 'utf8'));
  const [c, s] = n === 'webkit' ? await sh(at('out/webkit'), [at('../iTXT.html'), at('out/webkit.js'), at('out/webkit.png')]) : await sh(process.execPath, [at(n + '.mjs')]);
  const bad = s.split('\n').filter(l => l.startsWith('✗')), ok = (s.match(/^✓/gm) || []).length, wrong = c || bad.length; if (wrong) failed++;
  console.log(`${wrong ? '✗' : '✓'} ${n}  ${ok ? `通过 ${ok}，失败 ${bad.length}` : s.trim().split('\n')[0]}  ${((Date.now() - t) / 1000).toFixed(0)} 秒`); if (wrong) console.log(bad.join('\n') || s);
};
const all = ['core', 'place', 'big', 'large-type', 'paging', 'books', 'slow-db', 'huge', 'webkit', 'sandbox', 'search', 'fonts', 'limits', 'colors', 'trail', 'update'], todo = process.argv.length > 2 ? process.argv.slice(2) : all;
for (const n of ['core', 'place']) if (todo.includes(n)) await one(n);          // place 要量拖滑块跟不跟手，单独跑
const rest = todo.filter(n => !['core', 'place'].includes(n)); await Promise.all([1, 2, 3, 4].map(async () => { while (rest.length) await one(rest.shift()); }));
console.log(failed ? `${failed} 组没通过` : '全部通过'); process.exit(failed ? 1 : 0);
