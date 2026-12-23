// 画应用图标：线装书封面 + 白签条 + 朱印。大尺寸用全图，32 像素以下用简化图。用法：node mac-app/icon.mjs [输出到哪里，默认同目录的 AppIcon.icns]
import fs from 'node:fs'; import { execFileSync } from 'node:child_process'; import { tmpdir } from 'node:os'; import { fileURLToPath } from 'node:url';
import { launch, sleep } from '../test/cdp.mjs';
const out = process.argv[2] || fileURLToPath(new URL('AppIcon.icns', import.meta.url)), dir = fs.mkdtempSync(tmpdir() + '/icon-') + '/AppIcon.iconset'; fs.mkdirSync(dir);
const plate = 'x="100" y="100" width="824" height="824" rx="186"';
const full = `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024"><defs>
<linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2f5a75"/><stop offset="1" stop-color="#17303f"/></linearGradient>
<filter id="t" x="0" y="0" width="1" height="1"><feTurbulence type="fractalNoise" baseFrequency=".32 .012" numOctaves="3" seed="4"/><feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  .55 0 0 0 -.2"/></filter>
<filter id="s" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="12" stdDeviation="14" flood-color="#000" flood-opacity=".34"/></filter>
<filter id="p" x="-20%" y="-20%" width="150%" height="140%"><feDropShadow dx="0" dy="6" stdDeviation="8" flood-color="#000" flood-opacity=".42"/></filter>
<clipPath id="c"><rect ${plate}/></clipPath></defs>
<rect ${plate} fill="url(#g)" filter="url(#s)"/>
<g clip-path="url(#c)"><rect x="100" y="100" width="824" height="824" filter="url(#t)" opacity=".5"/>
<g stroke="#efe8d6" stroke-width="11" fill="none" filter="url(#p)"><path d="M770 90V934M770 236H934M770 420H934M770 604H934M770 788H934"/></g></g>
<rect ${plate} fill="none" stroke="#fff" stroke-opacity=".13" stroke-width="3"/>
<g filter="url(#p)"><rect x="236" y="196" width="272" height="632" fill="#f6f1e4"/></g>
<rect x="254" y="214" width="236" height="596" fill="none" stroke="#1c1a17" stroke-width="9"/><rect x="269" y="229" width="206" height="566" fill="none" stroke="#1c1a17" stroke-width="3"/>
<g fill="#1c1a17" font-family="Palatino" font-weight="700" font-size="150" text-anchor="middle"><text x="372" y="366">T</text><text x="372" y="498">X</text><text x="372" y="630">T</text></g>
<rect x="318" y="668" width="108" height="108" rx="10" fill="#b8382c"/><text x="372" y="754" font-family="Weibei SC,Kaiti SC" font-weight="700" font-size="88" fill="#f8efe0" text-anchor="middle">阅</text></svg>`;
const small = `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2f5a75"/><stop offset="1" stop-color="#17303f"/></linearGradient><clipPath id="c"><rect x="64" y="64" width="896" height="896" rx="200"/></clipPath></defs>
<g clip-path="url(#c)"><rect width="1024" height="1024" fill="url(#g)"/><path d="M768 0V1024M768 256H1024M768 512H1024M768 768H1024" stroke="#efe8d6" stroke-width="44"/></g>
<rect x="224" y="192" width="352" height="640" fill="#f6f1e4"/><path d="M288 288H512M288 400H512" stroke="#1c1a17" stroke-width="56"/><rect x="304" y="544" width="192" height="192" fill="#b8382c"/></svg>`;
const b = await launch();
try {
  const p = await b.page('about:blank'); await p.send('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } });
  const draw = async (svg, px, name) => { await p.send('Emulation.setDeviceMetricsOverride', { width: 1024, height: 1024, deviceScaleFactor: px / 1024, mobile: false }); await p.ev(`document.documentElement.style.background='transparent';document.body.style.margin=0;document.body.innerHTML=${JSON.stringify(svg)}`); await sleep(200);
    const r = await p.send('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width: 1024, height: 1024, scale: 1 } }); fs.writeFileSync(dir + '/' + name, Buffer.from(r.data, 'base64')); };
  const S = { 'icon_16x16.png': 16, 'icon_16x16@2x.png': 32, 'icon_32x32.png': 32, 'icon_32x32@2x.png': 64, 'icon_128x128.png': 128, 'icon_128x128@2x.png': 256, 'icon_256x256.png': 256, 'icon_256x256@2x.png': 512, 'icon_512x512.png': 512, 'icon_512x512@2x.png': 1024 };
  for (const n in S) await draw(S[n] <= 32 ? small : full, S[n], n);
  execFileSync('iconutil', ['-c', 'icns', dir, '-o', out]); console.log(out);
} finally { await b.close(); fs.rmSync(dir.replace('/AppIcon.iconset', ''), { recursive: true }); }
