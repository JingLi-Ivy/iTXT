// iTXT.app：用系统自带的 WebKit 显示 iTXT.html，并接住访达里双击、拖到程序坞图标上的文件。
// 书架、进度和设置由页面自己保存，数据在 ~/Library/WebKit/local.txtreader/。
// 应用标识 local.txtreader 和协议名 txtreader 不要改：数据是按它们存的，改了书架就空了。
// 改完运行同目录的 build.sh，会重新生成并装进“应用程序”。
import AppKit
import Carbon.HIToolbox
import UniformTypeIdentifiers
import WebKit

final class Page: WKWebView {
  override func willOpenMenu(_ menu: NSMenu, with event: NSEvent) {     // 右键菜单里去掉“重新载入”
    super.willOpenMenu(menu, with: event)
    menu.items.removeAll { $0.identifier?.rawValue == "WKMenuItemIdentifierReload" }
  }
}

class App: NSObject, NSApplicationDelegate, NSMenuItemValidation, WKNavigationDelegate, WKUIDelegate, WKURLSchemeHandler {
  let name = "iTXT", start = URL(string: "txtreader://app/")!, big = 200_000_000
  var window: NSWindow!, web: Page!, watch: [NSKeyValueObservation] = []
  var queue: [URL] = [], served: [String: Data] = [:], count = 0        // 等着打开的文件；已经读出来、等页面来取的内容
  var loaded = false, busy = false, reading = false, replied = false

  // MARK: 启动和退出

  func applicationDidFinishLaunching(_ n: Notification) {
    NSApp.mainMenu = menu()
    let conf = WKWebViewConfiguration()
    conf.setURLSchemeHandler(self, forURLScheme: start.scheme!)
    web = Page(frame: .zero, configuration: conf)
    web.navigationDelegate = self; web.uiDelegate = self
    web.alphaValue = 0                                                  // 内容准备好再显示，避免闪白
    window = makeWindow()
    window.contentView = web
    let dark = NSApp.effectiveAppearance.bestMatch(from: [.aqua, .darkAqua]) == .darkAqua
    tint(UserDefaults.standard.string(forKey: "paper").flatMap(color) ?? color(dark ? "27292b" : "f5f2ea"))
    watch = [
      web.observe(\.title) { [weak self] _, _ in self?.retitle() },
      web.observe(\.underPageBackgroundColor) { [weak self] w, _ in if self?.loaded == true { self?.tint(w.underPageBackgroundColor) } },
      NSApp.observe(\.effectiveAppearance, options: .initial) { [weak self] a, _ in self?.web.appearance = a.effectiveAppearance },   // 页面跟随系统深浅色，不受标题栏颜色影响
    ]
    load(); show(); hotkey()
  }

  func load() {
    let c = web.configuration.userContentController
    var js = fontScript()
    if !queue.isEmpty { js += "window.openTxtSoon = true;" }            // 双击文件启动：页面不必先打开上次那本
    c.removeAllUserScripts()
    c.addUserScript(WKUserScript(source: js, injectionTime: .atDocumentStart, forMainFrameOnly: true))
    loaded = false; web.load(URLRequest(url: start))
  }

  func applicationShouldTerminateAfterLastWindowClosed(_ a: NSApplication) -> Bool { true }

  func applicationShouldTerminate(_ a: NSApplication) -> NSApplication.TerminateReply {
    guard loaded else { return .terminateNow }
    window.orderOut(nil)
    let done = { if !self.replied { self.replied = true; a.reply(toApplicationShouldTerminate: true) } }
    web.evaluateJavaScript("dispatchEvent(new Event('pagehide'))") { _, _ in     // 让页面记下最后读到的位置
      self.after(0.8, done)                                             // 等 WebKit 写进磁盘
    }
    after(2.5, done)                                                    // 页面没有回应也照常退出
    return .terminateLater
  }
  func after(_ s: Double, _ f: @escaping () -> Void) {                  // 等待退出期间主队列可能被占住，用运行循环计时
    RunLoop.main.add(Timer(timeInterval: s, repeats: false) { _ in f() }, forMode: .common)
  }

  // MARK: 窗口

  func makeWindow() -> NSWindow {
    let v = NSScreen.main?.visibleFrame ?? NSRect(x: 0, y: 0, width: 1280, height: 800)
    let w = NSWindow(contentRect: NSRect(x: 0, y: 0, width: min(1240, v.width * 0.9), height: min(920, v.height * 0.88)),
                     styleMask: [.titled, .closable, .miniaturizable, .resizable], backing: .buffered, defer: false)
    w.title = name; w.minSize = NSSize(width: 420, height: 400)
    w.isReleasedWhenClosed = false; w.tabbingMode = .disallowed
    w.titlebarAppearsTransparent = true; w.collectionBehavior.insert(.fullScreenPrimary)
    if !w.setFrameUsingName("main") { w.center() }
    w.setFrameAutosaveName("main")
    return w
  }
  func show() { window.makeKeyAndOrderFront(nil); window.makeFirstResponder(web); NSApp.activate(ignoringOtherApps: true) }
  func reveal() { web.alphaValue = 1 }

  func color(_ hex: String) -> NSColor? {
    Int(hex, radix: 16).map { NSColor(srgbRed: CGFloat($0 >> 16 & 255) / 255, green: CGFloat($0 >> 8 & 255) / 255, blue: CGFloat($0 & 255) / 255, alpha: 1) }
  }
  func tint(_ c: NSColor?) {                                            // 标题栏跟着纸张颜色走
    guard let c = c?.usingColorSpace(.sRGB) else { return }
    let v = [c.redComponent, c.greenComponent, c.blueComponent]
    window.backgroundColor = c
    window.appearance = NSAppearance(named: v[0] * 0.299 + v[1] * 0.587 + v[2] * 0.114 < 0.5 ? .darkAqua : .aqua)
    UserDefaults.standard.set(v.map { String(format: "%02x", Int(($0 * 255).rounded())) }.joined(), forKey: "paper")
  }
  func retitle() {                                                      // 标题栏写书名，章名在页面里已经有了
    web.evaluateJavaScript("document.querySelector('#reader').hidden ? '' : document.querySelector('#bk').textContent") { v, _ in
      let t = v as? String ?? ""
      self.reading = !t.isEmpty; self.window.title = t.isEmpty ? self.name : t
    }
  }

  // MARK: ⌥空格 隐藏或呼出

  // 在哪个软件里按都有效，iTXT 要开着。用系统的快捷键登记接口，不需要“辅助功能”权限。
  // 不用 ⌃空格：系统默认拿它切换输入法。
  var hotMods: Int { optionKey }
  var hot: EventHotKeyRef?
  func hotkey() {
    var kind = EventTypeSpec(eventClass: OSType(kEventClassKeyboard), eventKind: UInt32(kEventHotKeyPressed))
    InstallEventHandler(GetApplicationEventTarget(), { _, _, me in Unmanaged<App>.fromOpaque(me!).takeUnretainedValue().toggle(); return noErr }, 1, &kind, Unmanaged.passUnretained(self).toOpaque(), nil)
    if UserDefaults.standard.object(forKey: "hotkey") as? Bool ?? true { listen(true) }
  }
  func listen(_ on: Bool) {
    if let h = hot { UnregisterEventHotKey(h); hot = nil }
    if on { RegisterEventHotKey(UInt32(kVK_Space), UInt32(hotMods), EventHotKeyID(signature: 0x69545854, id: 1), GetApplicationEventTarget(), 0, &hot) }
  }
  @objc func flip(_ s: Any?) { listen(hot == nil); UserDefaults.standard.set(hot != nil, forKey: "hotkey") }      // 菜单里的开关
  // 开着台前调度时，“最小化”只是把窗口缩到屏幕左边，系统仍说它看得见、没有最小化、应用是激活的；只有“没有窗口在接收键盘”能看出来
  var front: Bool { NSApp.isActive && NSApp.keyWindow != nil && window.isOnActiveSpace }
  func toggle() {
    if front { return NSApp.hide(nil) }                                 // 隐藏后，系统会回到刚才用的软件；页面这时会记下读到的位置
    NSApp.unhideWithoutActivation(); if window.isMiniaturized { window.deminiaturize(nil) }; show()
  }

  // MARK: 打开文件

  func application(_ a: NSApplication, open urls: [URL]) {
    queue += urls.filter(\.isFileURL)
    if window != nil { if window.isMiniaturized { window.deminiaturize(nil) }; show() }
    deliver()
  }

  func deliver(first: Bool = false) {                                   // 把排队的文件交给页面，一批一批来
    guard loaded, !busy, first || !queue.isEmpty else { return }
    var list: [[String]] = [], bad: [String] = []
    for u in queue {
      let file = u.lastPathComponent.precomposedStringWithCanonicalMapping
      do {
        let size = try u.resourceValues(forKeys: [.fileSizeKey]).fileSize ?? 0
        if size > big { bad.append("“\(file)”有 \(size / 1_000_000) MB，太大了，最多能打开 \(big / 1_000_000) MB 的文件。"); continue }
        count += 1; served["/open/\(count)"] = try Data(contentsOf: u); list.append(["/open/\(count)", file])
      } catch { bad.append("“\(file)”：\(error.localizedDescription)") }
    }
    queue = []; busy = true
    let js = "const files = []; for (const [u, n] of list) files.push(new File([await (await fetch(u)).blob()], n)); await openTxt(files);"
    web.callAsyncJavaScript(js, arguments: ["list": list], in: nil, in: .page) { r in
      if case .failure(let e) = r { bad.append(e.localizedDescription) }
      self.busy = false; self.reveal(); self.complain(bad); self.deliver()
    }
  }
  func complain(_ bad: [String]) {
    guard !bad.isEmpty else { return }
    let a = NSAlert(); a.messageText = "有文件没打开"; a.informativeText = bad.joined(separator: "\n"); a.addButton(withTitle: "好")
    a.window.preventsApplicationTerminationWhenModal = false            // 提示还开着也能退出、注销
    a.beginSheetModal(for: window)
  }

  func webView(_ w: WKWebView, start task: WKURLSchemeTask) {           // 页面和文件内容都从这里取
    let url = task.request.url!, path = url.path, file: Data?
    if path == "/" { file = Bundle.main.url(forResource: "index", withExtension: "html").flatMap { try? Data(contentsOf: $0) } }
    else if path.hasPrefix("/font/"), let i = Int(path.dropFirst(6)), fontFiles.indices.contains(i) { file = try? Data(contentsOf: URL(fileURLWithPath: fontFiles[i])) }
    else { file = served.removeValue(forKey: path) }
    guard let data = file else { return task.didFailWithError(URLError(.fileDoesNotExist)) }
    let type = path == "/" ? "text/html; charset=utf-8" : "application/octet-stream"
    task.didReceive(HTTPURLResponse(url: url, statusCode: 200, httpVersion: "HTTP/1.1", headerFields: ["Content-Type": type, "Content-Length": "\(data.count)"])!)
    task.didReceive(data); task.didFinish()
  }
  func webView(_ w: WKWebView, stop task: WKURLSchemeTask) {}

  func webView(_ w: WKWebView, didFinish n: WKNavigation!) {
    loaded = true; busy = false; deliver(first: true)
    DispatchQueue.main.asyncAfter(deadline: .now() + 1) { self.reveal() }        // 大文件要读一会儿，先让“正在打开”露出来
  }
  func webView(_ w: WKWebView, decidePolicyFor a: WKNavigationAction, decisionHandler d: @escaping (WKNavigationActionPolicy) -> Void) {
    d(a.request.url?.scheme == start.scheme ? .allow : .cancel)
  }
  func webViewWebContentProcessDidTerminate(_ w: WKWebView) { load() }

  func webView(_ w: WKWebView, runOpenPanelWith q: WKOpenPanelParameters, initiatedByFrame f: WKFrameInfo, completionHandler done: @escaping ([URL]?) -> Void) {
    done(nil); openDocument(nil)                                        // 页面里的“打开 TXT 文件”和菜单走同一条路
  }
  @objc func openDocument(_ s: Any?) {
    guard window.attachedSheet == nil else { return }
    let p = NSOpenPanel()
    p.allowedContentTypes = [.plainText]; p.allowsMultipleSelection = true; p.message = "选择要读的 TXT 文件，可以一次选几个"
    p.preventsApplicationTerminationWhenModal = false
    p.beginSheetModal(for: window) { if $0 == .OK { self.queue += p.urls; self.deliver() } }
  }

  // MARK: 字体

  // 页面进程读不到 ~/Library/Fonts，自己装的字体由应用把文件交给它。
  var fontFiles: [String] = []
  func fontScript() -> String {
    var own: [String: [String: Any]] = [:], faces: [[String]] = []
    fontFiles = Set((CTFontManagerCopyAvailableFontURLs() as? [URL] ?? []).map(\.path)).filter { !$0.hasPrefix("/System/") }.sorted()
    for (i, path) in fontFiles.enumerated() {
      let list = CTFontManagerCreateFontDescriptorsFromURL(URL(fileURLWithPath: path) as CFURL) as? [CTFontDescriptor] ?? []
      for d in list {
        let f = CTFontCreateWithFontDescriptor(d, 16, nil), family = CTFontCopyFamilyName(f) as String
        let shown = CTFontCopyLocalizedName(f, kCTFontFamilyNameKey, nil) as String? ?? family, has = CTFontCopyCharacterSet(f) as CharacterSet
        let zh = has.contains("永") && has.contains("的")
        guard !family.hasPrefix("."), zh || (has.contains("A") && has.contains("g")) else { continue }
        let heavy = (CTFontCopyTraits(f) as NSDictionary)[kCTFontWeightTrait] as? Double ?? 0
        let steps: [(Double, String)] = [(-0.7, "100"), (-0.5, "200"), (-0.2, "300"), (0.1, "400"), (0.26, "500"), (0.35, "600"), (0.5, "700"), (0.59, "800")]
        let weight = CTFontCopyVariationAxes(f) != nil ? "100 900" : steps.first { heavy < $0.0 }?.1 ?? "900"
        let url = "/font/\(i)" + (list.count > 1 ? "#\(CTFontCopyPostScriptName(f))" : "")
        for n in Set([family, shown]) { faces.append([n, url, weight, CTFontGetSymbolicTraits(f).contains(.traitItalic) ? "italic" : "normal"]) }
        if own[family] == nil { own[family] = ["f": family, "n": shown, "zh": zh] }
      }
    }
    // 这些 Windows 字体没装时，WebKit 会悄悄拿别的字体顶替，页面量宽度量不出来，由这里核对
    let fake = ["SimSun", "NSimSun", "SimHei", "KaiTi", "KaiTi_GB2312", "FangSong", "FangSong_GB2312", "Microsoft YaHei", "Microsoft JhengHei", "PMingLiU", "DFKai-SB"].filter {
      let d = CTFontDescriptorCreateWithAttributes([kCTFontFamilyNameAttribute: $0] as CFDictionary)
      return CTFontDescriptorCreateMatchingFontDescriptor(d, Set([kCTFontFamilyNameAttribute]) as CFSet) == nil
    }
    let info: [String: Any] = ["fake": fake, "own": own.keys.sorted().map { own[$0]! }, "faces": faces]
    guard let j = try? JSONSerialization.data(withJSONObject: info), let s = String(data: j, encoding: .utf8) else { return "" }
    return "window.macFonts = \(s); for (const [n, u, w, s] of macFonts.faces) document.fonts.add(new FontFace(n, `url(\"${u}\")`, { weight: w, style: s }));\n"
  }

  // MARK: 菜单

  func menu() -> NSMenu {
    func item(_ t: String, _ a: Selector, _ k: String = "", _ m: NSEvent.ModifierFlags = .command) -> NSMenuItem {
      let i = NSMenuItem(title: t, action: a, keyEquivalent: k); i.keyEquivalentModifierMask = m; return i
    }
    func act(_ t: String, _ button: String, _ k: String = "", hidden: Bool = false) -> NSMenuItem {   // 等于按页面上的那个按钮
      let i = item(t, #selector(press(_:)), k); i.representedObject = button; i.isHidden = hidden; i.allowsKeyEquivalentWhenHidden = hidden; return i
    }
    func sub(_ t: String, _ items: [NSMenuItem]) -> NSMenuItem {
      let m = NSMenu(title: t), i = NSMenuItem(title: t, action: nil, keyEquivalent: ""); m.items = items; i.submenu = m; return i
    }
    let win = sub("窗口", [item("最小化", #selector(NSWindow.performMiniaturize(_:)), "m"), item("缩放", #selector(NSWindow.performZoom(_:)))])
    let help = sub("帮助", [act("使用说明", "help", "?")]), bar = NSMenu()
    bar.items = [
      sub(name, [item("关于 \(name)", #selector(NSApplication.orderFrontStandardAboutPanel(_:))), .separator(), act("阅读设置…", "set", ","), .separator(),
                 item("隐藏 \(name)", #selector(NSApplication.hide(_:)), "h"), item("隐藏其他", #selector(NSApplication.hideOtherApplications(_:)), "h", [.command, .option]),
                 item("全部显示", #selector(NSApplication.unhideAllApplications(_:))), item("用 ⌥空格 隐藏或呼出", #selector(flip(_:))), .separator(), item("退出 \(name)", #selector(NSApplication.terminate(_:)), "q")]),
      sub("文件", [item("打开…", #selector(openDocument(_:)), "o"), act("回到书架", "home", "b"), .separator(), item("关闭窗口", #selector(NSWindow.performClose(_:)), "w")]),
      sub("编辑", [item("撤销", Selector(("undo:")), "z"), item("重做", Selector(("redo:")), "z", [.command, .shift]), .separator(),
                 item("剪切", #selector(NSText.cut(_:)), "x"), item("拷贝", #selector(NSText.copy(_:)), "c"), item("粘贴", #selector(NSText.paste(_:)), "v"), item("全选", #selector(NSText.selectAll(_:)), "a"),
                 .separator(), act("搜索全文", "find", "f")]),
      sub("显示", [act("目录", "toc", "t"), .separator(), act("放大文字", "more", "+"), act("放大文字", "more", "=", hidden: true), act("缩小文字", "less", "-"), .separator(),
                 item("进入全屏幕", #selector(NSWindow.toggleFullScreen(_:)), "f", [.command, .control])]),
      win, help]
    NSApp.windowsMenu = win.submenu; NSApp.helpMenu = help.submenu
    return bar
  }
  @objc func press(_ s: NSMenuItem) { web.evaluateJavaScript("document.querySelector('[data-do=\(s.representedObject as! String)]').click()") }
  func validateMenuItem(_ i: NSMenuItem) -> Bool {
    if i.action == #selector(flip(_:)) { i.state = hot == nil ? .off : .on }
    return i.action != #selector(press(_:)) || reading || i.representedObject as? String == "help"
  }
}

// 启动
let app = App()
NSApplication.shared.delegate = app
NSApplication.shared.run()
