import AppKit
import Carbon.HIToolbox
import WebKit
// 测试版入口，由 run.sh 编译：同一个 App 类，窗口放在屏幕外；文件打开完后跑一段页面脚本（-js），结果写进文件（-out），再按正常流程退出或关窗口（-end）
final class Off: NSWindow { override func constrainFrameRect(_ r: NSRect, to s: NSScreen?) -> NSRect { r } }
func arg(_ k: String) -> String? { let a = CommandLine.arguments; return a.firstIndex(of: "-" + k).map { a[$0 + 1] } }
final class TestApp: App {
  var ran = false, fontTime = 0
  override func applicationDidFinishLaunching(_ n: Notification) {
    super.applicationDidFinishLaunching(n); web.setValue(false, forKey: "windowOcclusionDetectionEnabled")
    let t = Date(); _ = fontScript(); fontTime = Int(Date().timeIntervalSince(t) * 1000)
    web.configuration.userContentController.addUserScript(WKUserScript(source: """
      window.__seen = []; addEventListener('DOMContentLoaded', () => { const q = s => document.querySelector(s), f = () => { const s = !q('#busy').hidden ? 'busy' : !q('#home').hidden ? 'home' : !q('#reader').hidden ? '读:' + q('#bk').textContent : '空'; if ((__seen.at(-1) || [])[1] !== s) __seen.push([Math.round(performance.now()), s]); };
      new MutationObserver(f).observe(document.body, { subtree: true, childList: true, attributes: true, characterData: true }); f(); });
      """, injectionTime: .atDocumentStart, forMainFrameOnly: true))
  }
  override func makeWindow() -> NSWindow { let w = super.makeWindow(); object_setClass(w, Off.self); w.setFrame(NSRect(x: -6000, y: -6000, width: 1240, height: 888), display: false); return w }
  override func show() { window.orderFrontRegardless(); window.makeFirstResponder(web) }
  override var hotMods: Int { controlKey | optionKey | shiftKey | cmdKey }                // 换一个组合键，不和正式版抢 ⌥空格
  override var front: Bool { !NSApp.isHidden }                                            // 测试时不抢焦点，所以不看是不是当前应用
  func hotPress() { var e: EventRef?; CreateEvent(nil, OSType(kEventClassKeyboard), UInt32(kEventHotKeyPressed), 0, 0, &e); SendEventToEventTarget(e, GetApplicationEventTarget()); ReleaseEvent(e) }   // 和系统发来的是同一种事件
  override func reveal() { super.reveal(); if loaded, !busy, queue.isEmpty, !ran { ran = true; run() } }
  func texts(_ v: NSView) -> [String] { (v as? NSTextField).map { [$0.stringValue] } ?? v.subviews.flatMap(texts) }
  func finish(_ s0: String) {
    let s = s0 + (window.attachedSheet.map { "\n弹窗：" + texts($0.contentView!).joined(separator: " / ") } ?? "")
    if let o = arg("out") { try! s.write(toFile: o, atomically: true, encoding: .utf8) }
    if arg("end") == "close" { window.performClose(nil) } else { NSApp.terminate(nil) }
  }
  func run() {
    let js = "const $=s=>document.querySelector(s),zz=ms=>new Promise(r=>setTimeout(r,ms)),top=()=>{for(const e of document.querySelectorAll('#text section>*')){const r=e.getBoundingClientRect();if(r.bottom>57&&r.height)return[e.textContent.slice(0,24),Math.round(r.top)]}};" + arg("js")!
    web.callAsyncJavaScript(js, in: nil, in: .page) { r in
      switch r { case .success(let v): self.native(v as? String ?? "\(v)"); case .failure(let e): self.finish("失败 \((e as NSError).userInfo)") }
    }
  }
  var lines: [String] = []
  func ok(_ n: String, _ c: Bool, _ i: String = "") { lines.append((c ? "✓ " : "✗ ") + n + (i.isEmpty ? "" : "  " + i)) }
  func js(_ s: String) async -> String { (try? await web.callAsyncJavaScript("const $=s=>document.querySelector(s);" + s, in: nil, contentWorld: .page)).flatMap { $0 as? String } ?? "（无）" }
  func nap(_ ms: UInt64) async { try? await Task.sleep(nanoseconds: ms * 1_000_000) }
  func key(_ c: String, _ code: UInt16, _ m: NSEvent.ModifierFlags = .command) {       // 按 AppKit 的次序：先窗口里的网页，再菜单
    let e = NSEvent.keyEvent(with: .keyDown, location: .zero, modifierFlags: m, timestamp: ProcessInfo.processInfo.systemUptime, windowNumber: window.windowNumber, context: nil, characters: c, charactersIgnoringModifiers: c, isARepeat: false, keyCode: code)!
    if m.isEmpty || m == .shift { web.keyDown(with: e) } else if !window.performKeyEquivalent(with: e) { _ = NSApp.mainMenu!.performKeyEquivalent(with: e) }
  }
  func native(_ s: String) {
    guard arg("native") != nil else { return finish(s) }
    Task { @MainActor in
      lines.append(s)
      ok("标题栏是书名", window.title == "big_gb18030", window.title)
      @MainActor func paper() -> String { let c = window.backgroundColor.usingColorSpace(.sRGB)!; return [c.redComponent, c.greenComponent, c.blueComponent].map { String(format: "%02x", Int(($0 * 255).rounded())) }.joined() }
      ok("读字体名单不耽误启动", fontTime < 500, "\(fontTime) ms")
      let own = await js("const bad = []; for (const x of macFonts.own) if (!(await document.fonts.load(`20px \"${x.f}\"`, x.zh ? '永' : 'A')).length) bad.push(x.f); return `${macFonts.own.length} 种` + (bad.length ? '，读不了：' + bad.join('、') : '')")
      ok("自己装的字体页面都能用", own.contains("种") && !own.contains("读不了"), own)
      let sys = await js("return String(matchMedia('(prefers-color-scheme:dark)').matches)")
      for (i, want, dark) in [(8, "141d28", true), (3, "c7edcc", false), (1, "f5f2ea", false)] {
        _ = await js("$('.bar [data-do=set]').click(); document.querySelectorAll('#pp input')[\(i)].click(); $('.bar [data-do=set]').click(); return ''"); await nap(400)
        ok("标题栏跟随背景 \(want)", paper() == want && window.appearance?.name == (dark ? .darkAqua : .aqua), paper())
        if dark { let now = await js("return String(matchMedia('(prefers-color-scheme:dark)').matches)"); ok("页面看到的系统深浅色不受影响", now == sys, now) }
      }
      key("f", 3); await nap(400); let f = await js("return document.activeElement.id + ' ' + $('#paneF').hidden"); ok("⌘F 打开搜索，只触发一次", f == "q false", f)
      _ = await js("dispatchEvent(new KeyboardEvent('keydown')); $('#tabT').click(); document.activeElement.blur(); return ''")
      let c0 = await js("return JSON.parse(localStorage['txtr.set'] || '{}').cs + ''"); key("+", 24); await nap(200); key("=", 24); await nap(200); key("-", 27); await nap(300)
      let c1 = await js("return JSON.parse(localStorage['txtr.set'] || '{}').cs + ''"); ok("⌘+ ⌘= ⌘− 改字号", (Double(c1) ?? 0) == (Double(c0) ?? 20) + 1, "\(c0) → \(c1)")
      key("t", 17, []); await nap(300); let h1 = await js("return String($('#side').hidden)"); key("t", 17, []); await nap(300); let h2 = await js("return String($('#side').hidden)"); ok("T 键收放目录", h1 != h2, "\(h1) \(h2)")
      key("o", 31); await nap(1200); let p = window.attachedSheet; ok("⌘O 弹出打开面板", p is NSOpenPanel, "\(p.map { "\(type(of: $0))" } ?? "没有")")
      if let p = p as? NSOpenPanel { ok("面板可多选", p.allowsMultipleSelection); p.cancel(nil); await nap(500); ok("取消后面板收起，仍在读原来的书", window.attachedSheet == nil && window.title == "big_gb18030") }
      let menu = NSApp.mainMenu!.items.flatMap { $0.submenu!.items }.filter { $0.action == #selector(press(_:)) }
      ok("读书时菜单项都可用", menu.allSatisfy { validateMenuItem($0) }, "\(menu.count) 项")
      ok("拷贝、全选由网页接手", web.responds(to: #selector(NSText.copy(_:))) && web.responds(to: #selector(NSText.selectAll(_:))))
      // 真实的空格键：没显示完整的那一行，要接着出现在下一屏最上面
      let linesJS = try! String(contentsOfFile: arg("lib")!, encoding: .utf8), cut = linesJS.components(separatedBy: "export const LINES = `")[1].components(separatedBy: "`;")[0]
      _ = await js("window.__lines = () => \(cut); window.__lost = []; document.querySelectorAll('#toc button')[300].click(); return ''"); await nap(500)
      for dir in [1, 1, 1, 1, 1, -1, -1, -1, -1, -1] {
        _ = await js("window.__a = __lines(); return ''"); key(" ", 49, dir > 0 ? [] : .shift); await nap(700)
        _ = await js("const a = __a, z = __lines(), d = \(dir), f = d > 0 ? z.i : z.j, k = a.s.findIndex((_, n) => [0, 1, 2].every(x => a.s[n + x * d] === z.s[f + x * d])); __lost.push(k < 0 ? '?' : d > 0 ? k - a.j - 1 : a.i - k - 1); return ''")
      }
      let lost = await js("return __lost.join(' ')"); ok("空格往下、往回各翻 5 屏不漏行", lost.split(separator: " ").allSatisfy { Int($0).map { $0 <= 0 && $0 >= -2 } ?? false }, "每次漏掉的行数（负数是重复）：\(lost)")
      // 真实的 R 键：从目录跳走以后，回到刚才读的那一行
      _ = await js("window.__top = () => { for (const e of document.querySelectorAll('#text section>*')) { const r = e.getBoundingClientRect(); if (r.bottom > 57 && r.height) return [e.textContent.slice(0, 16), Math.round(r.top)] } }; document.querySelectorAll('#toc button')[600].click(); return ''"); await nap(400)
      _ = await js("if (!$('#ret').hidden) $('#ret [data-do=retX]').click(); scrollBy(0, 1600); return ''"); await nap(500); let n0 = await js("window.__t = __top(); return $('#now').textContent")
      _ = await js("document.querySelectorAll('#toc button')[5].click(); return ''"); await nap(400); let tip = await js("return $('#ret').hidden ? '没有提示' : $('#ret b').textContent"), n1 = await js("return $('#now').textContent")
      key("r", 15, []); await nap(400); let home = await js("const z = __top(); return String(__t[0] === z[0] && Math.abs(__t[1] - z[1]) < 15 && $('#ret').hidden) + ' ' + __t + ' → ' + z + ($('#ret').hidden ? '' : ' 还提示回到' + $('#ret b').textContent)")
      ok("跳走以后显示回到哪一章，按 R 回到那一行", tip == n0 && n1 != n0 && home.hasPrefix("true"), "回到\(tip) ← \(n1)，\(home)")
      // 隐藏和呼出
      let sw = NSApp.mainMenu!.items[0].submenu!.items.first { $0.action == #selector(flip(_:)) }!; _ = validateMenuItem(sw); ok("快捷键登记成功，菜单里打着勾", hot != nil && sw.state == .on, sw.title)
      let y0 = await js("return String(Math.round(scrollY))"); hotPress(); await nap(600); let gone = NSApp.isHidden && !window.isVisible, h3 = await js("return String(document.hidden)"); ok("按一下就隐藏，页面也知道（会记下位置）", gone && h3 == "true", "应用隐藏 \(gone)，页面 \(h3)")
      hotPress(); await nap(600); let y1 = await js("return Math.round(scrollY) + ' ' + document.hidden"); ok("再按一下就回来，还在原来那一行", !NSApp.isHidden && window.isVisible && y1 == y0 + " false", "\(y0) → \(y1)")
      key(" ", 49, []); await nap(500); let y2 = await js("return String(Math.round(scrollY))"); ok("回来以后空格照常翻页", (Int(y2) ?? 0) > (Int(y0) ?? 0) + 300, "\(y0) → \(y2)")
      let off = NSApp.sendAction(sw.action!, to: nil, from: sw); _ = validateMenuItem(sw); let was = (hot == nil, sw.state == .off, UserDefaults.standard.object(forKey: "hotkey") as? Bool == false)
      NSApp.sendAction(sw.action!, to: nil, from: sw); _ = validateMenuItem(sw); ok("菜单里能关掉、再打开，而且记得住", off && was == (true, true, true) && hot != nil && sw.state == .on && UserDefaults.standard.object(forKey: "hotkey") as? Bool == true)
      // 真实的滚轮事件：上下各滚一段，看文字移动量和滚轮量是否一致
      for (name, dy) in [("往下", Int32(-60)), ("往上", Int32(60))] {
        let r = await js("window.__e=[...document.querySelectorAll('#text section>*')].find(x=>x.getBoundingClientRect().top>\(dy < 0 ? 500 : 100)); window.__y=__e.getBoundingClientRect().top; window.__s=scrollY; window.__gap=0; window.__stop=0; (function t(){let y=57,last=57,max=0;for(const e of document.querySelectorAll('#text section>*')){const r=e.getBoundingClientRect();if(r.bottom<57||r.top>innerHeight)continue;max=Math.max(max,r.top-last);last=r.bottom}window.__gap=Math.max(__gap,max,innerHeight-last);window.__stop||requestAnimationFrame(t)})(); return ''"); _ = r
        var moved = 0.0
        for i in 0..<40 {
          let e = CGEvent(scrollWheelEvent2Source: nil, units: .pixel, wheelCount: 1, wheel1: dy, wheel2: 0, wheel3: 0)!; let w = NSScreen.screens[0].frame.height
          e.location = CGPoint(x: window.frame.midX, y: w - window.frame.midY); web.scrollWheel(with: NSEvent(cgEvent: e)!); await nap(16)
          if i % 5 == 4 { let d = await js("const m=__e.isConnected?__e.getBoundingClientRect().top-__y:NaN; window.__e=[...document.querySelectorAll('#text section>*')].find(x=>x.getBoundingClientRect().top>\(dy < 0 ? 500 : 100)); window.__y=__e.getBoundingClientRect().top; return String(m)"); moved += Double(d) ?? .nan }
        }
        await nap(500); let d = await js("window.__stop=1; return String(__e.getBoundingClientRect().top-__y)"); moved += Double(d) ?? .nan; let gap = await js("return String(Math.round(__gap))")
        ok("滚轮\(name) 40 格，文字正好移动这么多", abs(moved - Double(dy) * 40) < 6, "移动 \(Int(moved.isNaN ? -99999 : moved)) 应为 \(Int(dy) * 40)，最大空隙 \(gap)")
      }
      _ = await js("$('.bar [data-do=home]').click(); return ''"); await nap(500)
      ok("回书架后标题复原，读书用的菜单变灰", window.title == name && menu.filter { validateMenuItem($0) }.count == 1, window.title)
      finish(lines.joined(separator: "\n"))
    }
  }
}
let app: App = TestApp()
NSApplication.shared.delegate = app
DispatchQueue.main.asyncAfter(deadline: .now() + 50) { (app as! TestApp).finish("超时") }
NSApplication.shared.run()
