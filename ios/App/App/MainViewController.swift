import Darwin
import Capacitor
import Network
import SwiftUI
import UIKit
import WebKit

class MainViewController: CAPBridgeViewController {
    private var debuggingBlocked = false
    private var debuggingTimer: Timer?
    private var developmentMode: Bool {
        bridge?.config.getPluginConfig("NativeSecurity").getBoolean("developmentMode", false) ?? false
    }

    private func isDebuggerBlocked() -> Bool {
        if developmentMode {
            return false
        } else {
            var process = kinfo_proc()
            var size = MemoryLayout<kinfo_proc>.stride
            var query: [Int32] = [CTL_KERN, KERN_PROC, KERN_PROC_PID, getpid()]
            let result = query.withUnsafeMutableBufferPointer { buffer in
                sysctl(buffer.baseAddress, UInt32(buffer.count), &process, &size, nil, 0)
            }
            // An unavailable check must not silently enable access.
            return result != 0 || (process.kp_proc.p_flag & P_TRACED) != 0
        }
    }

    private func updateDebuggingState() -> Bool {
        debuggingBlocked = isDebuggerBlocked()
        if debuggingBlocked, let hostingController = offlineHostingController {
            hostingController.rootView = OfflineView(
                retryAction: { [weak self] in self?.retryConnection() }, debuggingBlocked: true
            )
            bridge?.webView?.stopLoading()
            bridge?.webView?.isHidden = true
            hostingController.view.isHidden = false
            hostingController.view.accessibilityViewIsModal = true
            view.bringSubviewToFront(hostingController.view)
        }
        return debuggingBlocked
    }

    private let networkMonitor = NWPathMonitor()
    private let networkQueue = DispatchQueue(label: "com.metabase.portal.network-monitor")
    private let offlineBackgroundColor = UIColor(
        red: 248.0 / 255.0,
        green: 250.0 / 255.0,
        blue: 252.0 / 255.0,
        alpha: 1
    )
    private var connectivityTask: URLSessionDataTask?
    private var connectivityCheck = UUID()
    private let connectivitySession = URLSession(
        configuration: .ephemeral,
        delegate: ReachabilityRedirectPolicy(),
        delegateQueue: nil
    )
    private var offlineHostingController: UIHostingController<OfflineView>?

    override func webView(with frame: CGRect, configuration: WKWebViewConfiguration) -> WKWebView {
        let webView = DebuggingGuardWebView(frame: frame, configuration: configuration)
        webView.shouldBlock = { [weak self] in self?.isDebuggerBlocked() ?? true }
        return webView
    }

    override open func capacitorDidLoad() {
        super.capacitorDidLoad()
        bridge?.registerPluginInstance(AppUILibraryPlugin())
        bridge?.registerPluginInstance(TeyfReceiptPlugin())
        bridge?.registerPluginInstance(WidgetSecureStoragePlugin())
        if #available(iOS 16.4, *) {
            bridge?.webView?.isInspectable = bridge?.config
                .getPluginConfig("NativeSecurity").getBoolean("developmentMode", false) ?? false
        }
        installOfflineView()
        _ = updateDebuggingState()
        // Check late attachment without polling the BFF or session.
        debuggingTimer = Timer.scheduledTimer(withTimeInterval: 1, repeats: true) { [weak self] _ in
            if let self, UIApplication.shared.applicationState == .active,
               self.isDebuggerBlocked() != self.debuggingBlocked {
                self.recheckConnection()
            }
        }
        startNetworkMonitor()
        NotificationCenter.default.addObserver(
            self,
            selector: #selector(recheckConnection),
            name: UIApplication.didBecomeActiveNotification,
            object: nil
        )
    }

    deinit {
        debuggingTimer?.invalidate()
        networkMonitor.cancel()
        connectivityTask?.cancel()
        connectivitySession.invalidateAndCancel()
        NotificationCenter.default.removeObserver(self)
    }

    private func installOfflineView() {
        // Keep SwiftUI outside the WebView so hiding portal content cannot hide the error.
        if let webView = bridge?.webView {
            let container = UIView()
            view = container
            webView.translatesAutoresizingMaskIntoConstraints = false
            container.addSubview(webView)
            NSLayoutConstraint.activate([
                webView.leadingAnchor.constraint(equalTo: container.leadingAnchor),
                webView.trailingAnchor.constraint(equalTo: container.trailingAnchor),
                webView.topAnchor.constraint(equalTo: container.topAnchor),
                webView.bottomAnchor.constraint(equalTo: container.bottomAnchor),
            ])
        }
        view.backgroundColor = offlineBackgroundColor

        let rootView = OfflineView(
            retryAction: { [weak self] in self?.retryConnection() }
        )
        let hostingController = UIHostingController(rootView: rootView)

        addChild(hostingController)
        hostingController.view.backgroundColor = offlineBackgroundColor
        hostingController.view.isOpaque = true
        hostingController.view.alpha = 1
        hostingController.view.accessibilityViewIsModal = false
        hostingController.view.translatesAutoresizingMaskIntoConstraints = false
        hostingController.view.isHidden = true
        view.addSubview(hostingController.view)
        NSLayoutConstraint.activate([
            hostingController.view.leadingAnchor.constraint(equalTo: view.leadingAnchor),
            hostingController.view.trailingAnchor.constraint(equalTo: view.trailingAnchor),
            hostingController.view.topAnchor.constraint(equalTo: view.topAnchor),
            hostingController.view.bottomAnchor.constraint(equalTo: view.bottomAnchor),
        ])
        hostingController.didMove(toParent: self)
        offlineHostingController = hostingController
    }

    private func startNetworkMonitor() {
        networkMonitor.pathUpdateHandler = { [weak self] path in
            DispatchQueue.main.async {
                self?.checkConnectivity(pathAvailable: path.status == .satisfied, retryRequested: false)
            }
        }
        networkMonitor.start(queue: networkQueue)
    }

    private func retryConnection() {
        checkConnectivity(
            pathAvailable: networkMonitor.currentPath.status == .satisfied,
            retryRequested: true
        )
    }

    @objc private func recheckConnection() {
        checkConnectivity(
            pathAvailable: networkMonitor.currentPath.status == .satisfied,
            retryRequested: false
        )
    }

    private func checkConnectivity(pathAvailable: Bool, retryRequested: Bool) {
        connectivityTask?.cancel()
        let check = UUID()
        connectivityCheck = check

        if updateDebuggingState() {
            connectivityTask = nil
        } else if pathAvailable, let serverURL = bridge?.config.serverURL,
           let healthURL = URL(string: "/api/healthz", relativeTo: serverURL)?.absoluteURL {
            var request = URLRequest(url: healthURL, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 8)
            request.httpShouldHandleCookies = false
            request.setValue("application/json", forHTTPHeaderField: "Accept")
            let task = connectivitySession.dataTask(with: request) { [weak self] data, response, error in
                // A captive portal, redirect, TLS failure or proxy error is not BFF access.
                let http = response as? HTTPURLResponse
                let json = data.flatMap { body -> [String: Any]? in
                    if body.count <= 16384 {
                        return (try? JSONSerialization.jsonObject(with: body)) as? [String: Any]
                    } else {
                        return nil
                    }
                }
                let payload = json?["data"] as? [String: Any]
                let reachable = error == nil && http?.statusCode == 200 &&
                    json?["success"] as? Bool == true && payload?["status"] as? String == "ok"
                DispatchQueue.main.async {
                    if let self, self.connectivityCheck == check {
                        self.connectivityTask = nil
                        self.updateConnectivity(isConnected: reachable, retryRequested: retryRequested)
                    }
                }
            }
            connectivityTask = task
            task.resume()
        } else {
            updateConnectivity(isConnected: false, retryRequested: false)
        }
    }

    private func updateConnectivity(isConnected: Bool, retryRequested: Bool) {
        if !updateDebuggingState(), let hostingController = offlineHostingController,
           let offlineView = hostingController.view {
            hostingController.rootView = OfflineView(retryAction: { [weak self] in self?.retryConnection() })
            let wasOffline = !offlineView.isHidden
            bridge?.webView?.isHidden = false

            if isConnected {
                offlineView.accessibilityViewIsModal = false
                offlineView.isHidden = true

                if wasOffline || retryRequested {
                    bridge?.webView?.reload()
                }
            } else {
                offlineView.isHidden = false
                offlineView.alpha = 1
                offlineView.accessibilityViewIsModal = true
                view.bringSubviewToFront(offlineView)
                view.layoutIfNeeded()
            }
        }
    }
}

// Health checks must reach the configured BFF directly, never a captive portal.
private final class ReachabilityRedirectPolicy: NSObject, URLSessionTaskDelegate {
    func urlSession(
        _ session: URLSession,
        task: URLSessionTask,
        willPerformHTTPRedirection response: HTTPURLResponse,
        newRequest request: URLRequest,
        completionHandler: @escaping (URLRequest?) -> Void
    ) {
        completionHandler(nil)
    }
}

// Capacitor calls loadWebView after capacitorDidLoad; guard that first request too.
private final class DebuggingGuardWebView: WKWebView {
    var shouldBlock: (() -> Bool)?
    private var initialRequest: URLRequest?

    override func load(_ request: URLRequest) -> WKNavigation? {
        initialRequest = request
        if shouldBlock?() ?? true {
            return nil
        } else {
            return super.load(request)
        }
    }

    override func reload() -> WKNavigation? {
        if shouldBlock?() ?? true {
            return nil
        } else {
            // A blocked initial request leaves no URL for WKWebView.reload().
            if url == nil, let request = initialRequest {
                return super.load(request)
            } else {
                return super.reload()
            }
        }
    }
}
