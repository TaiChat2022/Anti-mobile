import SwiftUI
import SafariServices
import WebKit

@main
struct AntiMobileApp: App {
    var body: some Scene {
        WindowGroup {
            RustWebViewContainer()
                .ignoresSafeArea()
                .preferredColorScheme(.dark)
        }
    }
}

struct RustWebViewContainer: UIViewControllerRepresentable {
    func makeUIViewController(context: Context) -> RustWasmViewController {
        RustWasmViewController()
    }

    func updateUIViewController(_ uiViewController: RustWasmViewController, context: Context) {}
}

final class WwwSchemeHandler: NSObject, WKURLSchemeHandler {
    private let wwwRoot: URL?

    override init() {
        self.wwwRoot = Bundle.main.resourceURL?.appendingPathComponent("www")
        super.init()
    }

    func webView(_ webView: WKWebView, start urlSchemeTask: WKURLSchemeTask) {
        guard let reqUrl = urlSchemeTask.request.url, let root = wwwRoot else {
            urlSchemeTask.didFailWithError(NSError(domain: "AntiMobile", code: 404))
            return
        }

        var relPath = reqUrl.path
        if relPath.isEmpty || relPath == "/" {
            relPath = "/index.html"
        }
        let cleanRel = String(relPath.dropFirst())
        let fileUrl = root.appendingPathComponent(cleanRel)

        guard let data = try? Data(contentsOf: fileUrl) else {
            urlSchemeTask.didFailWithError(NSError(domain: "AntiMobile", code: 404))
            return
        }

        let mime = mimeType(for: fileUrl.pathExtension.lowercased())
        let response = HTTPURLResponse(
            url: reqUrl,
            statusCode: 200,
            httpVersion: "HTTP/1.1",
            headerFields: [
                "Content-Type": mime,
                "Content-Length": "\(data.count)",
                "Cache-Control": "no-cache"
            ]
        )!
        urlSchemeTask.didReceive(response)
        urlSchemeTask.didReceive(data)
        urlSchemeTask.didFinish()
    }

    func webView(_ webView: WKWebView, stop urlSchemeTask: WKURLSchemeTask) {}

    private func mimeType(for ext: String) -> String {
        switch ext {
        case "html": return "text/html; charset=utf-8"
        case "js", "mjs": return "application/javascript; charset=utf-8"
        case "wasm": return "application/wasm"
        case "css": return "text/css; charset=utf-8"
        case "svg": return "image/svg+xml"
        case "png": return "image/png"
        case "webmanifest", "json": return "application/json; charset=utf-8"
        default: return "application/octet-stream"
        }
    }
}

final class RustWasmViewController: UIViewController, WKScriptMessageHandler {
    private let stateKey = "anti_mobile_state_v2"
    private var webView: WKWebView!

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = UIColor(red: 9/255, green: 9/255, blue: 11/255, alpha: 1.0)

        let config = WKWebViewConfiguration()
        config.setURLSchemeHandler(WwwSchemeHandler(), forURLScheme: "antimobile")

        let initial = UserDefaults.standard.string(forKey: stateKey) ?? ""
        let escaped = (try? JSONEncoder().encode(initial)).flatMap { String(data: $0, encoding: .utf8) } ?? "\"\""
        let userScript = WKUserScript(
            source: "window.__ANTI_INITIAL_STATE__ = \(escaped);",
            injectionTime: .atDocumentStart,
            forMainFrameOnly: true
        )
        config.userContentController.addUserScript(userScript)
        config.userContentController.add(self, name: "antiNative")

        webView = WKWebView(frame: view.bounds, configuration: config)
        webView.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        webView.isOpaque = false
        webView.backgroundColor = UIColor(red: 9/255, green: 9/255, blue: 11/255, alpha: 1.0)
        webView.scrollView.backgroundColor = UIColor(red: 9/255, green: 9/255, blue: 11/255, alpha: 1.0)
        view.addSubview(webView)

        if let url = URL(string: "antimobile://localhost/index.html") {
            webView.load(URLRequest(url: url))
        }
    }

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        guard let body = message.body as? [String: Any],
              let action = body["action"] as? String else { return }

        if action == "saveState", let json = body["json"] as? String {
            UserDefaults.standard.set(json, forKey: stateKey)
            return
        }

        if (action == "openSession" || action == "openExternal"),
           let urlStr = body["url"] as? String,
           let url = URL(string: urlStr) {
            if let prompt = body["savedPrompt"] as? String, !prompt.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
                UIPasteboard.general.string = prompt
            }
            let safari = SFSafariViewController(url: url)
            safari.modalPresentationStyle = .fullScreen
            safari.preferredBarTintColor = UIColor(red: 9/255, green: 9/255, blue: 11/255, alpha: 1.0)
            safari.preferredControlTintColor = .white
            present(safari, animated: true)
        }
    }
}
