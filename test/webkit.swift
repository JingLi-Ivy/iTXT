import WebKit
// 用系统 WebKit（Safari 同内核）打开页面，跑一段 JS，存一张图。数据只放内存，不留文件。
class D: NSObject, WKNavigationDelegate { var go: (() -> Void)?; func webView(_ w: WKWebView, didFinish n: WKNavigation!) { go?() } }
let a = CommandLine.arguments, url = URL(fileURLWithPath: a[1]), js = try! String(contentsOfFile: a[2], encoding: .utf8)
NSApplication.shared.setActivationPolicy(.prohibited)   // 不能跑到前台，免得抢走正在用的键盘
let c = WKWebViewConfiguration(); c.websiteDataStore = .nonPersistent()
let w = WKWebView(frame: NSRect(x: 0, y: 0, width: 1280, height: 820), configuration: c), d = D(); w.navigationDelegate = d
w.setValue(false, forKey: "windowOcclusionDetectionEnabled")   // 窗口在屏幕外也照常出动画帧
let win = NSWindow(contentRect: w.frame, styleMask: [.borderless], backing: .buffered, defer: false); win.contentView = w; win.setFrameOrigin(NSPoint(x: -5000, y: -5000)); win.orderFrontRegardless()
d.go = { w.callAsyncJavaScript(js, arguments: [:], in: nil, in: .page) { r in
  switch r { case .success(let v): print(v as? String ?? "\(v)"); case .failure(let e): print("失败", (e as NSError).userInfo) }
  let s = WKSnapshotConfiguration(); w.takeSnapshot(with: s) { img, _ in
    if let t = img?.tiffRepresentation, let b = NSBitmapImageRep(data: t), let p = b.representation(using: .png, properties: [:]) { try? p.write(to: URL(fileURLWithPath: a[3])) }; exit(0) } } }
w.loadFileURL(url, allowingReadAccessTo: url.deletingLastPathComponent())
DispatchQueue.main.asyncAfter(deadline: .now() + 90) { w.evaluateJavaScript("(window.__out||[]).join('\\n')") { r, _ in print("超时，已完成：\n\(r ?? "")"); exit(2) } }
NSApplication.shared.run()
